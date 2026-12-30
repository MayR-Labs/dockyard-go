// The document as it looks, written in directly. The way it is put together is that of MD2PDF
import { EditorView } from "@codemirror/view";
import { CrepeBuilder } from "@milkdown/crepe/builder";
import { blockEdit } from "@milkdown/crepe/feature/block-edit";
import { codeMirror } from "@milkdown/crepe/feature/code-mirror";
import { cursor } from "@milkdown/crepe/feature/cursor";
import { imageBlock } from "@milkdown/crepe/feature/image-block";
import { latex } from "@milkdown/crepe/feature/latex";
import { linkTooltip } from "@milkdown/crepe/feature/link-tooltip";
import { listItem } from "@milkdown/crepe/feature/list-item";
import { placeholder } from "@milkdown/crepe/feature/placeholder";
import { table } from "@milkdown/crepe/feature/table";
import { toolbar } from "@milkdown/crepe/feature/toolbar";
import { codeBlockConfig } from "@milkdown/kit/component/code-block";
import { imageBlockSchema } from "@milkdown/kit/component/image-block";
import { linkTooltipAPI } from "@milkdown/kit/component/link-tooltip";
import {
  commandsCtx,
  editorViewCtx,
  editorViewOptionsCtx,
} from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import { redoCommand, undoCommand } from "@milkdown/kit/plugin/history";
import {
  codeBlockSchema,
  hrSchema,
  setBlockTypeCommand,
  toggleBlockquoteCommand,
  toggleBulletListCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleOrderedListCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInHeadingCommand,
} from "@milkdown/kit/preset/commonmark";
import {
  createTable,
  toggleStrikethroughCommand,
  toggleTaskListCommand,
} from "@milkdown/kit/preset/gfm";
import type { Node } from "@milkdown/kit/prose/model";
import { type Transaction, Selection } from "@milkdown/kit/prose/state";
import { insert as insertText } from "@milkdown/kit/utils";
import type { Command, Editor, Wants } from "./commands.ts";
import { drawDiagram } from "./diagrams.ts";
import { languages } from "./languages.ts";
import { pictureAt, tidy } from "./md.ts";

/**
 * Adds a block where the caret is: in place of an empty paragraph, otherwise below the current
 * block. In a table it goes below the whole table, because a block inside a cell would split it.
 */
function insertBlock(tr: Transaction, node: Node): Transaction {
  const { $from, to } = tr.selection;
  let from = to;
  let end = to;

  if ($from.depth > 0) {
    let depth = $from.depth;
    for (let d = 1; d <= $from.depth; d++) {
      if ($from.node(d).type.spec.tableRole === "table") {
        depth = d;
        break;
      }
    }
    const block = $from.node(depth);
    const replace = block.type.name === "paragraph" && block.childCount === 0;
    from = replace ? $from.before(depth) : $from.after(depth);
    end = $from.after(depth);
  }

  tr.replaceWith(from, end, node);
  return tr
    .setSelection(Selection.near(tr.doc.resolve(from + 1)))
    .scrollIntoView();
}

/** Whether the caret is in a table cell, which can only hold a line of text. */
function inTable({ selection: { $from } }: Transaction): boolean {
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.spec.tableRole === "table") return true;
  }
  return false;
}

function runCommand(ctx: Ctx, command: Command) {
  const commands = ctx.get(commandsCtx);
  const view = ctx.get(editorViewCtx);
  const insert = (node: Node) =>
    view.dispatch(insertBlock(view.state.tr, node));
  view.focus();
  switch (command) {
    case "undo":
      return commands.call(undoCommand.key);
    case "redo":
      return commands.call(redoCommand.key);
    case "h1":
      return commands.call(wrapInHeadingCommand.key, 1);
    case "h2":
      return commands.call(wrapInHeadingCommand.key, 2);
    case "h3":
      return commands.call(wrapInHeadingCommand.key, 3);
    case "text":
      return commands.call(turnIntoTextCommand.key);
    case "bold":
      return commands.call(toggleStrongCommand.key);
    case "italic":
      return commands.call(toggleEmphasisCommand.key);
    case "strike":
      return commands.call(toggleStrikethroughCommand.key);
    case "code":
      return commands.call(toggleInlineCodeCommand.key);
    case "link": {
      const { from, to, empty } = view.state.selection;
      if (empty) {
        // A link needs text to sit on, so start with some and select it.
        view.dispatch(view.state.tr.insertText("link", from));
        return ctx.get(linkTooltipAPI.key).addLink(from, from + 4);
      }
      return ctx.get(linkTooltipAPI.key).addLink(from, to);
    }
    case "bullets":
      return commands.call(toggleBulletListCommand.key);
    case "numbers":
      return commands.call(toggleOrderedListCommand.key);
    case "tasks":
      return commands.call(toggleTaskListCommand.key);
    case "quote":
      return commands.call(toggleBlockquoteCommand.key);
    case "image":
      return insert(imageBlockSchema.type(ctx).create());
    case "table":
      return insert(createTable(ctx, 3, 3));
    case "codeBlock":
      // Turns the current text into code, unless that text is a table cell.
      return inTable(view.state.tr)
        ? insert(codeBlockSchema.type(ctx).create())
        : commands.call(setBlockTypeCommand.key, {
            nodeType: codeBlockSchema.type(ctx),
          });
    case "maths":
      return insert(codeBlockSchema.type(ctx).create({ language: "LaTeX" }));
    case "diagram": {
      const type = codeBlockSchema.type(ctx);
      const text = view.state.schema.text("graph LR\n  Start --> Finish");
      return insert(type.create({ language: "mermaid" }, text));
    }
    case "pageBreak": {
      const { paragraph, html } = view.state.schema.nodes;
      return insert(
        paragraph.create(null, html.create({ value: "<!-- pagebreak -->" })),
      );
    }
    case "divider":
      return insert(hrSchema.type(ctx).create());
  }
}


/** It keeps every part of the source that nobody changed exactly as it was written */
export async function openRich(parent: HTMLElement, w: Wants): Promise<Editor> {
  let alive = true;
  let typed = false; // something was done that it hasn't told of yet: it waits a moment for more
  let last = w.text;
  const said = (text: string) => { typed = false; const t = tidy(text); if (t !== last) { last = t; w.change(t); } };
  const crepe = new CrepeBuilder({ root: parent, defaultValue: w.text, preserveSource: true });
  crepe.editor.config((ctx) => {
    ctx.update(editorViewOptionsCtx, (prev) => ({ ...prev, attributes: { class: "md-doc", "aria-label": "Document", spellcheck: "true" } }));
  });
  crepe
    .addFeature(codeMirror, {
      languages,
      extensions: [EditorView.lineWrapping],
      // What is there already is shown as maths, until somebody changes it
      previewOnlyByDefault: true,
      renderPreview: (language, source, apply) => {
        if (language.toLowerCase() !== "mermaid" || !source.trim()) return null;
        drawDiagram(source).then(apply, () => apply("This diagram has a mistake in it."));
      },
    })
    .addFeature(listItem)
    .addFeature(linkTooltip)
    .addFeature(cursor)
    .addFeature(imageBlock, { onUpload: async (f) => (await w.picture(f)) ?? "", proxyDomURL: pictureAt, blockCaptionPlaceholderText: "Caption" })
    .addFeature(blockEdit)
    .addFeature(placeholder, { text: "Start writing, or press / for blocks", mode: "doc" })
    .addFeature(toolbar)
    .addFeature(table)
    .addFeature(latex)
    .on((listener) => { listener.markdownUpdated((_, text, before) => { if (alive && text !== before) said(text); }); });
  const editor = await crepe.create();
  // New ones begin open. Otherwise they would close with the first key
  editor.action((ctx) => ctx.update(codeBlockConfig.key, (prev) => ({ ...prev, previewOnlyByDefault: false })));
  const did = () => { typed = true; };
  for (const e of ["beforeinput", "keydown", "drop", "paste", "cut", "click"]) parent.addEventListener(e, did, true);
  const flush = () => { if (alive && typed) said(crepe.getMarkdown()); };
  return {
    run: (c) => { typed = true; editor.action((ctx) => { runCommand(ctx, c); }); },
    put: (text) => { typed = true; editor.action(insertText(text)); },
    goTo: (index) => { parent.querySelectorAll(".ProseMirror :is(h1,h2,h3,h4,h5,h6)")[index]?.scrollIntoView({ block: "start" }); },
    flush,
    // Whoever closes it has asked for what was typed before: here the document may already be another one
    close: () => { alive = false; void crepe.destroy(); },
  };
}
