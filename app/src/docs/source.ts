// The Markdown as it is
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, keymap, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { Command, Editor, Wants } from './commands.ts';
import { languages } from './languages.ts';
import { runSourceCommand } from './source-commands.ts';

const highlight = HighlightStyle.define([
  { tag: [tags.processingInstruction, tags.contentSeparator], color: 'var(--accentInk)' }, { tag: tags.heading, fontWeight: '700' }, { tag: tags.heading1, fontSize: '1.35em' }, { tag: tags.heading2, fontSize: '1.15em' },
  { tag: tags.strong, fontWeight: '700' }, { tag: tags.emphasis, fontStyle: 'italic' }, { tag: tags.strikethrough, textDecoration: 'line-through' }, { tag: [tags.link, tags.url, tags.keyword, tags.labelName], color: 'var(--accentInk)' },
  { tag: [tags.string, tags.number], color: 'var(--good, #1f7a4d)' }, { tag: tags.comment, color: 'var(--ink2)' },
]);
const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--surface)', color: 'var(--ink)' }, '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: "'JetBrains Mono Variable', Menlo, Consolas, monospace", fontSize: '14px', lineHeight: '1.75' },
  '.cm-content': { padding: '32px clamp(16px, 4vw, 48px) 40vh', maxWidth: '860px', margin: '0 auto', caretColor: 'var(--ink)' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)', borderLeftWidth: '2px' }, '.cm-placeholder': { color: 'var(--ink2)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--accentInk) 28%, transparent)' },
  '.cm-panels': { backgroundColor: 'var(--soft)', color: 'var(--ink)', borderColor: 'var(--line)', fontFamily: "'Hanken Grotesk', system-ui, sans-serif" }, '.cm-panel.cm-search': { padding: '10px 36px 10px 12px', fontSize: '14px' }, '.cm-panel.cm-search [name=close]': { fontSize: '20px', padding: '0 10px' },
  '.cm-textfield, .cm-button': { backgroundImage: 'none', backgroundColor: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line2)', borderRadius: '8px', padding: '5px 10px' },
  '.cm-searchMatch': { backgroundColor: 'rgba(255, 217, 28, .35)' }, '.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 170, 28, .6)' },
});
const shortcut = (key: string, c: Command) => ({ key, run: (v: EditorView) => { runSourceCommand(v, c); return true; } });

export function openSource(parent: HTMLElement, w: Wants): Editor {
  const take = (v: EditorView, files: FileList | undefined, at: number) => {
    const all = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
    if (!all.length) return false;
    void Promise.all(all.map(w.picture)).then((urls) => v.dispatch({ changes: { from: Math.min(at, v.state.doc.length), insert: urls.filter(Boolean).map((u) => `![](${u})`).join('\n\n') } }));
    return true;
  };
  const view = new EditorView({ parent, state: EditorState.create({ doc: w.text, extensions: [
    history(), drawSelection(), search({ top: true }), EditorView.lineWrapping, placeholder('Start writing in Markdown'), markdown({ base: markdownLanguage, codeLanguages: languages }), syntaxHighlighting(highlight), theme,
    Prec.high(keymap.of([shortcut('Mod-b', 'bold'), shortcut('Mod-i', 'italic'), shortcut('Mod-e', 'code'), shortcut('Mod-k', 'link'), shortcut('Mod-Alt-1', 'h1'), shortcut('Mod-Alt-2', 'h2'), shortcut('Mod-Alt-3', 'h3')])),
    keymap.of([...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
    EditorView.domEventHandlers({ paste: (e, v) => take(v, e.clipboardData?.files, v.state.selection.main.head), drop: (e, v) => take(v, e.dataTransfer?.files, v.posAtCoords(e) ?? v.state.doc.length) }),
    EditorView.contentAttributes.of({ 'aria-label': 'Markdown source', spellcheck: 'true' }),
    EditorView.updateListener.of((u) => { if (u.docChanged) w.change(u.state.doc.toString()); }),
  ] }) });
  view.focus();
  return {
    run: (c) => runSourceCommand(view, c),
    find: () => { openSearchPanel(view); },
    put: (text) => { view.dispatch(view.state.replaceSelection(text)); view.focus(); },
    goTo: (_, line) => { const { from } = view.state.doc.line(Math.min(line, view.state.doc.lines)); view.dispatch({ selection: { anchor: from }, effects: EditorView.scrollIntoView(from, { y: 'start', yMargin: 24 }) }); view.focus(); },
    flush() {},
    close: () => view.destroy(),
  };
}
