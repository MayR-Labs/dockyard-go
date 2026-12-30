// What a button does to the source. Brought over from MD2PDF
import { redo, undo } from "@codemirror/commands";
import {
  type ChangeSpec,
  EditorSelection,
  type EditorState,
  type TransactionSpec,
} from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { Command } from "./commands.ts";

const WRAPS: Partial<Record<Command, string>> = {
  bold: "**",
  italic: "*",
  strike: "~~",
  code: "`",
};

/** Any block mark at the start of a line, so one kind of block can replace another. */
const BLOCK_MARK =
  /^(\s*)(#{1,6}\s+|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+)?/;

const LINE_MARKS: Partial<Record<Command, (index: number) => string>> = {
  text: () => "",
  h1: () => "# ",
  h2: () => "## ",
  h3: () => "### ",
  bullets: () => "- ",
  numbers: (index) => `${index + 1}. `,
  tasks: () => "- [ ] ",
};

const BLOCKS: Partial<Record<Command, { text: string; caret: number }>> = {
  table: {
    text: "|  |  |  |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |",
    caret: 2,
  },
  codeBlock: { text: "```\n\n```", caret: 4 },
  maths: { text: "$$\n\n$$", caret: 3 },
  diagram: { text: "```mermaid\ngraph LR\n  Start --> Finish\n```", caret: 35 },
  pageBreak: { text: "<!-- pagebreak -->", caret: 18 },
  divider: { text: "---", caret: 3 },
};

function toggleWrap(state: EditorState, mark: string): TransactionSpec {
  const size = mark.length;
  return state.changeByRange(({ from, to }) => {
    const { doc } = state;
    const wrapped =
      doc.sliceString(from - size, from) === mark &&
      doc.sliceString(to, to + size) === mark &&
      // A single * next to another one belongs to bold, not italic.
      (mark !== "*" || doc.sliceString(from - 2, from) !== "**");
    if (wrapped) {
      return {
        changes: [
          { from: from - size, to: from },
          { from: to, to: to + size },
        ],
        range: EditorSelection.range(from - size, to - size),
      };
    }
    return {
      changes: [
        { from, insert: mark },
        { from: to, insert: mark },
      ],
      range: EditorSelection.range(from + size, to + size),
    };
  });
}

function selectedLines(state: EditorState) {
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from).number;
  const last = state.doc.lineAt(to).number;
  return Array.from({ length: last - first + 1 }, (_, i) =>
    state.doc.line(first + i),
  );
}

function toggleLineMark(
  state: EditorState,
  markFor: (index: number) => string,
): TransactionSpec {
  const lines = selectedLines(state);
  const found = lines.map((line) => {
    const [whole, indent = "", mark = ""] = BLOCK_MARK.exec(line.text) ?? [""];
    return { line, indent, mark, end: line.from + whole.length };
  });
  const on = found.every(
    (f, i) => f.mark !== "" && f.mark.trim() === markFor(i).trim(),
  );
  const changes: ChangeSpec[] = found.map((f, i) => ({
    from: f.line.from + f.indent.length,
    to: f.end,
    insert: on ? "" : markFor(i),
  }));
  return { changes };
}

function toggleQuote(state: EditorState): TransactionSpec {
  const lines = selectedLines(state);
  const on = lines.every((l) => l.text.startsWith(">"));
  return {
    changes: lines.map((l) =>
      on
        ? { from: l.from, to: l.from + (l.text.startsWith("> ") ? 2 : 1) }
        : { from: l.from, insert: "> " },
    ),
  };
}

/** Adds a block on lines of its own, below the line the caret is on. */
function insertBlock(
  state: EditorState,
  { text, caret }: { text: string; caret: number },
): TransactionSpec {
  const line = state.doc.lineAt(state.selection.main.head);
  const before = line.text.trim() ? "\n\n" : "";
  const at = before ? line.to : line.from;
  return {
    changes: { from: at, to: line.to, insert: `${before}${text}\n` },
    selection: { anchor: at + before.length + caret },
  };
}

function insertLink(state: EditorState, image: boolean): TransactionSpec {
  const { from, to } = state.selection.main;
  const label = state.doc.sliceString(from, to) || (image ? "" : "link");
  const open = image ? "![" : "[";
  const url = from + open.length + label.length + 2;
  return {
    changes: { from, to, insert: `${open}${label}](https://)` },
    selection: { anchor: url, head: url + "https://".length },
  };
}

/** The edit a command makes to the source, or null for one that isn't an edit. */
export function sourceEdit(
  state: EditorState,
  command: Command,
): TransactionSpec | null {
  const wrap = WRAPS[command];
  if (wrap) return toggleWrap(state, wrap);
  const mark = LINE_MARKS[command];
  if (mark) return toggleLineMark(state, mark);
  const block = BLOCKS[command];
  if (block) return insertBlock(state, block);
  if (command === "quote") return toggleQuote(state);
  if (command === "link") return insertLink(state, false);
  if (command === "image") return insertLink(state, true);
  return null;
}

export function runSourceCommand(view: EditorView, command: Command) {
  if (command === "undo") undo(view);
  else if (command === "redo") redo(view);
  else {
    const edit = sourceEdit(view.state, command);
    if (edit) view.dispatch(edit, { scrollIntoView: true, userEvent: "input" });
  }
  view.focus();
}
