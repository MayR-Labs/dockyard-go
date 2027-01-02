// The text of the data, with its mistakes on their line
import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, type LanguageSupport, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { Annotation, Compartment, EditorState, type Extension, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { Format } from '../shared/data.ts';
import type { Patch } from '../shared/edit.ts';
import type { Wrong } from './read.ts';

const highlight = HighlightStyle.define([
  { tag: [tags.propertyName, tags.definition(tags.propertyName), tags.tagName, tags.typeName], color: 'var(--name)', fontWeight: '600' }, { tag: [tags.string, tags.content, tags.attributeValue], color: 'var(--string)' }, { tag: tags.number, color: 'var(--number)' },
  { tag: [tags.bool, tags.keyword, tags.atom], color: 'var(--bool)' }, { tag: tags.null, color: 'var(--null)' }, { tag: [tags.comment, tags.meta, tags.processingInstruction], color: 'var(--ink2)' }, { tag: [tags.attributeName, tags.labelName], color: 'var(--attr)' },
]);
const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--surface)', color: 'var(--ink)' }, '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '13px', lineHeight: '1.65' }, '.cm-content': { padding: '10px 0 40vh', caretColor: 'var(--ink)' }, '.cm-line': { padding: '0 16px 0 6px' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)', borderLeftWidth: '2px' }, '.cm-placeholder': { color: 'var(--ink2)' }, '.cm-gutters': { backgroundColor: 'var(--surface)', color: 'var(--ink2)', border: '0', borderRight: '1px solid var(--line)' }, '.cm-lineNumbers .cm-gutterElement': { padding: '0 6px 0 16px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'color-mix(in srgb, var(--ink) 5%, transparent)' }, '.cm-wrong': { backgroundColor: 'color-mix(in srgb, var(--danger) 17%, transparent) !important' }, '.cm-wrongat': { textDecoration: 'underline wavy var(--danger)', textUnderlineOffset: '4px' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--fill) 30%, transparent)', outline: '0' }, '.cm-foldPlaceholder': { background: 'var(--soft)', border: '0', color: 'var(--ink2)', padding: '0 7px' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--accentInk) 28%, transparent)' },
  '.cm-panels': { backgroundColor: 'var(--soft)', color: 'var(--ink)', borderColor: 'var(--line)' }, '.cm-panel.cm-search': { padding: '10px 36px 10px 12px', fontSize: '14px' }, '.cm-panel.cm-search [name=close]': { fontSize: '20px', padding: '0 10px' },
  '.cm-textfield, .cm-button': { backgroundImage: 'none', backgroundColor: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line2)', borderRadius: '8px', padding: '5px 10px' },
  '.cm-searchMatch': { backgroundColor: 'rgba(255, 217, 28, .35)' }, '.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 170, 28, .6)' },
});
const mark = StateEffect.define<Wrong | null>();
const wrongs = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(now, tr) {
    for (const e of tr.effects) if (e.is(mark)) {
      if (!e.value?.line) return Decoration.none;
      const line = tr.state.doc.line(Math.min(e.value.line, tr.state.doc.lines));
      const at = Math.min(line.from + Math.max(0, e.value.column - 1), Math.max(line.from, line.to - 1));
      return Decoration.set([Decoration.line({ class: 'cm-wrong' }).range(line.from), ...(line.length ? [Decoration.mark({ class: 'cm-wrongat' }).range(at, Math.min(line.to, at + 1))] : [])]);
    }
    return now.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});
/** A change that came from the tree or the table, which know of it already */
const ours = Annotation.define<boolean>();
const LANGUAGES: Partial<Record<Format, () => Promise<LanguageSupport | Extension>>> = {
  json: () => import('@codemirror/lang-json').then((m) => m.json()), yaml: () => import('@codemirror/lang-yaml').then((m) => m.yaml()), xml: () => import('@codemirror/lang-xml').then((m) => m.xml()),
  toml: () => import('@codemirror/legacy-modes/mode/toml').then((m) => StreamLanguage.define(m.toml)),
};
/** From here on, colours would make it slow */
const PLAIN = 4_000_000;

export interface Text {
  el: HTMLElement;
  get(): string;
  put(p: Patch): void;
  mark(w: Wrong | null): void;
  /** Where the last change was that came from here, such as one that was undone */
  last: number;
  undo(): void; redo(): void; can(): [boolean, boolean];
  goTo(from: number, to?: number): void; line(n: number, column: number): void; at(): number;
  find(): void; focus(): void; close(): void;
}
/** Its lines end in \n here. What they ended in before is put back when it is saved */
export function openText(format: Format, text: string, mixed: boolean, changed: () => void): Text {
  const language = new Compartment();
  let doc: { of: unknown; text: string } | null = null;
  const long = /[^\n]{20000}/.test(text);
  const view = new EditorView({ state: EditorState.create({ doc: text, extensions: [
    ...(mixed ? [EditorState.lineSeparator.of('\n')] : []),
    lineNumbers(), foldGutter(), history(), drawSelection(), highlightSpecialChars(), highlightActiveLine(), highlightActiveLineGutter(), bracketMatching({ maxScanDistance: 5000 }), search({ top: true }), placeholder('Paste or write here'), language.of([]), syntaxHighlighting(highlight), theme, wrongs,
    ...(format === 'csv' || format === 'tsv' || long ? [] : [EditorView.lineWrapping]), EditorState.tabSize.of(2),
    keymap.of([...searchKeymap, ...historyKeymap, ...foldKeymap, ...defaultKeymap, indentWithTab]),
    EditorView.contentAttributes.of({ 'aria-label': 'The text', spellcheck: 'false' }),
    EditorView.updateListener.of((u) => {
      if (!u.docChanged || u.transactions.some((t) => t.annotation(ours))) return;
      u.changes.iterChangedRanges((_, __, from) => { me.last = from; });
      changed();
    }),
  ] }) });
  if (text.length < PLAIN && !long) void LANGUAGES[format]?.().then((x) => view.dispatch({ effects: language.reconfigure(x) }));
  const see = (from: number, to = from) => { view.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: 'center' }) }); view.focus(); };
  const me: Text = {
    el: view.dom, last: 0,
    get: () => { const { doc: now } = view.state; if (doc?.of !== now) doc = { of: now, text: now.toString() }; return doc.text; },
    put: (p) => view.dispatch({ changes: p, annotations: [ours.of(true), isolateHistory.of('full')] }),
    mark: (w) => view.dispatch({ effects: mark.of(w) }),
    undo: () => { undo(view); }, redo: () => { redo(view); }, can: () => [undoDepth(view.state) > 0, redoDepth(view.state) > 0],
    goTo: see, line: (n, column) => { const l = view.state.doc.line(Math.max(1, Math.min(n, view.state.doc.lines))); see(Math.min(l.to, l.from + Math.max(0, column - 1))); }, at: () => view.state.selection.main.head,
    find: () => { openSearchPanel(view); }, focus: () => view.focus(), close: () => view.destroy(),
  };
  return me;
}
