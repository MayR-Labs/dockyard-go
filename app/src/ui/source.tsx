import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { defaultKeymap } from '@codemirror/commands';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { isPacked, tidy } from '../shared/tidy.ts';
import type { AppView, Source as Text, Toast } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { act, Icon } from './parts.tsx';

const colours = (dark: boolean) => syntaxHighlighting(HighlightStyle.define(dark ? [
  { tag: [tags.tagName, tags.keyword], color: '#ff9db0' }, { tag: [tags.attributeName, tags.propertyName], color: '#ffd48a' }, { tag: [tags.attributeValue, tags.string], color: '#a5e3b5' }, { tag: [tags.comment, tags.documentMeta, tags.processingInstruction], color: '#9fb0ba' }, { tag: [tags.angleBracket, tags.punctuation], color: '#9fb0ba' }, { tag: [tags.number, tags.bool, tags.null], color: '#8fc7ff' }, { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: '#c9b6ff' },
] : [
  { tag: [tags.tagName, tags.keyword], color: '#a5123a' }, { tag: [tags.attributeName, tags.propertyName], color: '#8a4b00' }, { tag: [tags.attributeValue, tags.string], color: '#17693a' }, { tag: [tags.comment, tags.documentMeta, tags.processingInstruction], color: '#5c6a73' }, { tag: [tags.angleBracket, tags.punctuation], color: '#5c6a73' }, { tag: [tags.number, tags.bool, tags.null], color: '#1254c4' }, { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: '#5b2fd0' },
]));
const theme = EditorView.theme({
  '&': { height: '100%', color: 'var(--ink)' }, '&.cm-focused': { outline: 'none' }, '.cm-scroller': { fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace", fontSize: '13px', lineHeight: '1.65' },
  '.cm-gutters': { background: 'var(--surface)', color: 'var(--ink2)', border: '0', paddingLeft: '6px' }, '.cm-content': { padding: '10px 0 40vh' }, '.cm-line': { padding: '0 18px 0 10px' }, '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { background: 'color-mix(in srgb, var(--accentInk) 28%, transparent)' },
  '.cm-panels': { background: 'var(--soft)', color: 'var(--ink)', borderColor: 'var(--line)' }, '.cm-panel.cm-search': { padding: '8px 36px 8px 12px', fontSize: '14px' }, '.cm-panel.cm-search [name=close]': { fontSize: '20px', padding: '0 10px' },
  '.cm-textfield, .cm-button': { backgroundImage: 'none', background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line2)', borderRadius: '8px', padding: '5px 10px' }, '.cm-searchMatch': { background: 'rgba(255, 217, 28, .35)' }, '.cm-searchMatch-selected': { background: 'rgba(255, 170, 28, .6)' },
});
/** The menu has the key for finding, and asks for it here */
export const FIND = 'find-in-source';
const weight = (n: number) => (n < 1000 ? `${n} letters` : n < 1_000_000 ? `${Math.round(n / 1000)} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

/** What a page is made of, in the place of the page. That goes on running under it */
export function Source({ a, close, say }: { a: AppView; close: () => void; say: (t: Toast) => void }) {
  const [how, setHow] = useState<'sent' | 'now'>('sent');
  const [got, set] = useState<Text | { bad: string } | null>(null);
  const [neat, setNeat] = useState<boolean | null>(null);
  const [wrap, setWrap] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const view = useRef<EditorView | null>(null);
  const asked = useRef('');
  useEffect(() => {
    // Again once it was loaded again, but a page that never ends loading has a source too
    if (a.loading && asked.current === how) return;
    let gone = false;
    if (asked.current !== how) set(null);
    asked.current = how;
    act('source', a.id, how).then((x) => { if (!gone) set(x as Text); }, () => { if (!gone) set({ bad: 'The source couldn’t be read. Is the page still open, and is there internet?' }); });
    return () => { gone = true; };
  }, [how, a.loading]);
  const text = got && 'text' in got ? got : null;
  const packed = useMemo(() => Boolean(text && isPacked(text.text)), [text]);
  const on = neat ?? packed;
  const shown = useMemo(() => (text ? (on ? tidy(text.text, text.kind) : text.text) : ''), [text, on]);
  useEffect(() => {
    if (!text || !box.current) return;
    const dark = Boolean(box.current.closest('.dark'));
    const v = new EditorView({ parent: box.current, state: EditorState.create({ doc: shown, extensions: [
      EditorState.readOnly.of(true), lineNumbers(), drawSelection(), search({ top: true }), ...(wrap ? [EditorView.lineWrapping] : []), text.kind === 'html' ? html() : text.kind === 'code' ? javascript() : [], colours(dark), theme,
      keymap.of([...searchKeymap, ...defaultKeymap]), EditorView.contentAttributes.of({ 'aria-label': `Source of ${hostOf(text.url)}`, 'aria-readonly': 'true' }),
    ] }) });
    view.current = v;
    if (!document.querySelector('[role=dialog]')) v.focus();
    return () => { view.current = null; v.destroy(); };
  }, [text, shown, wrap]);
  useEffect(() => {
    const find = () => { if (view.current) openSearchPanel(view.current); };
    window.addEventListener(FIND, find);
    if (!document.querySelector('[role=dialog]')) root.current?.focus();
    return () => window.removeEventListener(FIND, find);
  }, []);
  const save = () => void act('keepFile', `${hostOf(a.address)} source`, text!.kind === 'html' ? 'html' : 'txt', shown).then((file) => say({ text: 'The source is in your Downloads', detail: 'Click to show it', file: String(file) }), () => say({ text: 'It couldn’t be saved', detail: 'Is the disk full?' }));
  return (
    <section ref={root} class="source" tabIndex={-1} aria-label={`Source of ${a.name}`} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); }}>
      <div class="top">
        <div class="choice" role="group" aria-label="Which source">{([['As it was sent', 'sent'], ['As it is now', 'now']] as const).map(([name, x]) => <button key={x} class={how === x ? 'on' : ''} aria-pressed={how === x} title={x === 'sent' ? 'What the site sent, before any script ran' : 'After its scripts changed it'} onClick={() => setHow(x)}>{name}</button>)}</div>
        <button class={`calm ${on ? 'on' : ''}`} aria-pressed={on} disabled={!text || text.kind === 'text'} title="Each part on its own line. Only the spaces between them change" onClick={() => setNeat(!on)}>Tidy</button>
        <button class={`calm ${wrap ? 'on' : ''}`} aria-pressed={wrap} title="Long lines go on below" onClick={() => setWrap(!wrap)}>Wrap</button>
        <span class="size_ grow">{text && `${weight(text.text.length)}${text.cut ? ', and there is more' : ''}`}</span>
        <button class="icon" aria-label="Find in the source" title="Find" disabled={!text} onClick={() => view.current && openSearchPanel(view.current)}><Icon name="find" /></button>
        <button class="calm" disabled={!text} onClick={() => void act('copyText', shown).then(() => say({ text: 'The source is copied' }))}>Copy</button>
        <button class="calm" disabled={!text} onClick={save}>Save</button>
        <button class="main" onClick={close}>Show the page</button>
      </div>
      {text ? <div class="code" ref={box} /> : <p class="wait" role="status">{got && 'bad' in got ? got.bad : 'Reading the source'}</p>}
    </section>
  );
}
