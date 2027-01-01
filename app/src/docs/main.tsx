import { type ComponentChildren, render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Doc, docName, type DocStyle, fileBase, merged, MOST, type Pic, readStyle, slim } from '../shared/docs.ts';
import { newId } from '../shared/read.ts';
import { type FileOut, LetterBox, paperOf } from '../pdf/letter.tsx';
import { LinkIt } from '../pdf/room.tsx';
import type { Command, Editor } from './commands.ts';
import { LookPanel } from './look.tsx';
import { finished, inspect, knowPictures, splitFront, withPictures } from './md.ts';
import { makeFile, makePages, pageSize, scoped, variables } from './pages.ts';
import { forWord, type Ready } from './out.ts';
import { TEMPLATES } from './templates.ts';

interface Kept { docs: Doc[]; pics: Pic[] }
const { pdf: room, docs: kept } = window as unknown as {
  pdf: { ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean }>; show(): Promise<void>; name(n: string): Promise<void> };
  docs: {
    load(): Promise<Kept & { mode?: string }>; save(d: Doc, was: Doc | null): Promise<Doc[]>; remove(id: string): Promise<Doc[]>; picture(p: { id: string; src: string }): Promise<boolean>; mode(m: string): Promise<void>;
    page(id: string): Promise<{ on: boolean; link: string }>; publish(id: string, title: string, html: string): Promise<{ link: string } | { error: string }>;
    pdf(name: string): Promise<string>; paper(): Promise<void>; file(kind: string, name: string, text: string | Uint8Array): Promise<string>; copy(html: string, text: string): Promise<void>; link(url: string): Promise<void>; wanted(): Promise<string | null>; on(run: (what: string) => void): void;
  };
};

const MODES = { write: 'Write', split: 'Split', source: 'Source', pages: 'Pages' } as const;
type Mode = keyof typeof MODES;
const S = (d: ComponentChildren) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">{d}</svg>;
const p = (d: string) => S(<path d={d} />);
const T = (t: string, x = 9, size = 10, more = {}) => <text x={x} y="13" text-anchor="middle" stroke="none" fill="currentColor" font-size={size} font-weight="700" font-family="Hanken Grotesk, sans-serif" {...more}>{t}</text>;
const BAR: [string, [Command, string, ComponentChildren, string?][]][] = [
  ['History', [['undo', 'Undo', p('M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7'), 'Z'], ['redo', 'Redo', p('M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11')]]],
  ['Size of the text', [['text', 'Plain text', p('M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9')], ['h1', 'Heading 1', S(T('H1'))], ['h2', 'Heading 2', S(T('H2'))], ['h3', 'Heading 3', S(T('H3'))]]],
  ['Formatting', [['bold', 'Bold', S(T('B', 9, 13)), 'B'], ['italic', 'Italic', p('M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11'), 'I'], ['strike', 'Strikethrough', p('M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700')], ['code', 'Code in a line', p('m6 5-4 4 4 4M12 5l4 4-4 4'), 'E'], ['link', 'Link', p('M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1'), 'K']]],
  ['Lists', [['bullets', 'List', p('M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01')], ['numbers', 'Numbered list', S(<><path d="M8 4.500h7.500M8 9h7.500M8 13.500h7.500" /><path d="M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200" stroke-width="1.300" /></>)], ['tasks', 'Task list', p('m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500')], ['quote', 'Quote', p('M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5')]]],
  ['Put in', [['image', 'Picture', p('M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01')], ['table', 'Table', p('M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7')], ['codeBlock', 'Block of code', p('M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2')], ['maths', 'Equation', p('M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13')], ['diagram', 'Diagram', p('M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500')], ['pageBreak', 'New page', p('M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500')], ['divider', 'Line', p('M2.500 9h13')]]],
];
const ICON = { list: p('M2.500 3.500h13v11h-13zM7 3.500v11'), look: p('M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01'), bin: p('M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10'), plus: p('M9 4v10M4 9h10'), open: p('M2.500 14.500v-11h4.500l1.500 2h7v9z'), close: p('m5 5 8 8M13 5l-8 8') };
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const isText = (f: File) => /\.(md|markdown|mdown|mkd|txt)$/i.test(f.name);

/** What Word or RTF can't keep */
function Lost({ w, close, go }: { w: Ready & { kind: 'docx' | 'rtf' }; close: () => void; go: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current!.showModal(); }, []);
  const all = w.kind === 'rtf' ? [...w.lost, ...w.plain] : w.lost;
  return (
    <dialog ref={box} class="lost_" aria-labelledby="lost-title" onCancel={(e) => { e.preventDefault(); close(); }}>
      <h2 id="lost-title">{w.kind === 'docx' ? 'Save for Word' : 'Save as RTF'}</h2>
      {all.length ? <><p>This can’t be kept:</p><ul>{all.map((x) => <li key={x}>{x}.</li>)}</ul></> : <p>Everything in it is kept.</p>}
      <div><button type="button" onClick={close}>Cancel</button><button type="button" class="main" autofocus onClick={go}>Save in Downloads</button></div>
    </dialog>
  );
}
/** On real pages, as wide as there is room for */
function Pages({ text, title, style }: { text: string; title: string; style: DocStyle }) {
  const frame = useRef<HTMLDivElement>(null);
  const sheets = useRef<HTMLDivElement>(null);
  const [room_, setRoom] = useState(0);
  const [count, setCount] = useState(0);
  const { width } = pageSize(style);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => requestAnimationFrame(() => setRoom(e!.contentRect.width))); o.observe(frame.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      const all = await makePages({ text, title, style }).catch((e: unknown) => { console.error(e); return null; });
      if (!alive || !all) return;
      sheets.current?.replaceChildren(...all);
      setCount(all.length);
    }, sheets.current?.childElementCount ? 250 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [text, title, style]);
  const go = (e: MouseEvent) => {
    const a = (e.target as Element).closest('a');
    const href = a?.getAttribute('href');
    if (!href) return;
    e.preventDefault();
    if (href.startsWith('#')) sheets.current?.querySelector(`[id="${CSS.escape(href.slice(1))}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    else void kept.link(href);
  };
  return <div class="pages_" tabIndex={0} role="region" aria-label="The pages"><div ref={frame}><style>{scoped(style.css)}</style><div ref={sheets} onClick={go} class="sheets_" style={{ ...variables(style), width, zoom: room_ ? Math.min(1.1, room_ / width) : 1 }} />{count > 0 && <p>{count === 1 ? '1 page' : `${count} pages`}</p>}</div></div>;
}

function App() {
  const [ready, setReady] = useState<Awaited<ReturnType<typeof room.ready>> | null>(null);
  const [all, setAll] = useState<Doc[]>([]);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [turn, setTurn] = useState(0); // the editor is made anew when it has to take another text
  const [mode, setMode_] = useState<Mode>('write');
  const [left, setLeft] = useState<null | 'docs' | 'outline'>('docs');
  const [look, setLook] = useState(false);
  const [menu, setMenu] = useState(false);
  const [saving, setSaving] = useState(false);
  const [says, say] = useState<{ text: string; file?: boolean; back?: Doc } | null>(null);
  const now = useRef<Doc | null>(null);
  const was = useRef<Doc | null>(null); // as it was when it was last the same here and there
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const editor = useRef<Editor | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const pics = useRef<HTMLInputElement>(null);
  const work = useRef<Promise<unknown>>(Promise.resolve());
  const ready_ = useRef(false); // before that, the first one it shows is the one that is wanted
  const latest = useRef(all);
  latest.current = all;
  const put = (docs: Doc[]) => { latest.current = docs; setAll(docs); };

  const show = (d: Doc | null) => { now.current = was.current = d; setDoc(d); setTurn((n) => n + 1); };
  const store = () => {
    clearTimeout(later.current);
    later.current = undefined;
    const d = now.current;
    if (!d || (d === was.current)) return work.current;
    const before = was.current;
    was.current = d;
    work.current = work.current.then(() => kept.save(d, before)).then((docs) => {
      put(docs);
      const there = docs.find((x) => x.id === d.id);
      // Another computer changed something of it as well
      if (there && was.current === d && JSON.stringify([there.title, there.text, there.style]) !== JSON.stringify([d.title, d.text, d.style])) {
        if (there.text === d.text) { was.current = there; now.current = now.current === d ? there : merged(now.current!, d, there); setDoc(now.current); }
        else { editor.current?.flush(); if (now.current === d) show(there); }
      }
      if (!later.current) setSaving(false);
    }).catch((e: unknown) => { console.error(e); if (was.current === d) was.current = before; say({ text: 'It couldn’t be saved. Dockyard tries again when you write on.' }); });
    return work.current;
  };
  const change = (x: Partial<Doc>) => {
    if (!now.current || (Object.keys(x).length === 1 && x.text === now.current.text)) return;
    if (x.text !== undefined && x.text.length > MOST.text) { say({ text: 'This document is as long as one can be. Go on in a new one.' }); x = { ...x, text: x.text.slice(0, MOST.text) }; }
    now.current = { ...now.current, ...x, at: Date.now() };
    setDoc(now.current);
    setSaving(true);
    clearTimeout(later.current);
    later.current = setTimeout(store, 700);
  };
  const open = async (id: string) => { editor.current?.flush(); await store(); const next = latest.current.find((d) => d.id === id); if (next) show(next); };
  const make = async (text = '', title = '', style: Partial<DocStyle> = {}) => {
    editor.current?.flush();
    await store();
    if (latest.current.length >= MOST.docs) { say({ text: `${MOST.docs} documents are the most there can be. Delete some first.` }); return false; }
    const d: Doc = { id: newId(), title, text, at: Date.now(), style: slim(readStyle(style)) };
    try { put(await kept.save(d, null)); } catch (e) { console.error(e); say({ text: 'It couldn’t be saved. Is the disk full?' }); return false; }
    show(d);
    return true;
  };
  const remove = async (d: Doc) => {
    if (d.id === now.current?.id) { editor.current?.flush(); await store(); }
    const gone = latest.current.find((x) => x.id === d.id) ?? d;
    const docs = await kept.remove(d.id);
    put(docs);
    if (d.id === now.current?.id) show(docs.toSorted((a, b) => b.at - a.at)[0] ?? null);
    say({ text: `“${docName(d)}” is deleted.`, back: gone });
  };
  const picture = async (f: File): Promise<string | null> => {
    const bitmap = await createImageBitmap(f).catch(() => null);
    if (!bitmap) { say({ text: 'That file isn’t a picture that can be read.' }); return null; }
    // Small enough to go along to your other computers. Lines stay sharp as PNG, and photos are smaller as WebP
    let src = '';
    for (const [most, kind, q] of [[1800, 'image/webp', 0.86], [1400, 'image/webp', 0.8], [1000, 'image/webp', 0.72], [700, 'image/webp', 0.6]] as const) {
      const k = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
      const c = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k)));
      c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
      const blob = await c.convertToBlob({ type: kind, quality: q });
      src = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.readAsDataURL(blob); });
      if (src.length <= MOST.pic) break;
    }
    const pic = { id: newId(), src };
    if (!(await kept.picture(pic).catch(() => false))) { say({ text: 'There is no room for more pictures. Delete a document that has some, or link to one on the web.' }); return null; }
    knowPictures([pic]);
    return `image:${pic.id}`;
  };
  const take = async (list: FileList | File[] | null | undefined) => {
    for (const f of [...(list ?? [])]) {
      if (isText(f)) {
        const text = f.size > MOST.text * 4 ? '' : (await f.text()).replaceAll('\r\n', '\n');
        if (f.size > MOST.text * 4 || text.length > MOST.text) say({ text: `${f.name} is too large to open here.` });
        else if (!(await make(text, f.name.replace(/\.[^.]+$/, '').slice(0, MOST.title)))) return;
      }
      else say({ text: 'It opens Markdown and text files.' });
    }
  };
  const setMode = (m: Mode) => { editor.current?.flush(); setMode_(m); void kept.mode(m); };

  useEffect(() => {
    void Promise.all([room.ready(), kept.load()]).then(async ([r, k]) => {
      knowPictures(k.pics);
      setReady(r);
      put(k.docs);
      ready_.current = true;
      if (k.mode && Object.hasOwn(MODES, k.mode)) setMode_(k.mode as Mode);
      const first = await kept.wanted();
      show(k.docs.find((d) => d.id === first) ?? k.docs.toSorted((a, b) => b.at - a.at)[0] ?? null);
    });
    const act = { print: () => void paper(), open: async () => { if (!ready_.current) return; const id = await kept.wanted(); if (id) await open(id); }, changed: async () => {
      await work.current;
      const k = await kept.load();
      knowPictures(k.pics);
      put(k.docs);
      editor.current?.flush(); // what was typed in the last moment counts too
      // Another computer has written on it. What isn't saved yet here is merged when it is
      const mine = now.current;
      const there = mine && k.docs.find((d) => d.id === mine.id);
      if (mine && mine === was.current && !later.current) { if (!there) show(k.docs.toSorted((a, b) => b.at - a.at)[0] ?? null); else if (there.text !== mine.text) show(there); else if (JSON.stringify(there) !== JSON.stringify(mine)) { now.current = was.current = there; setDoc(there); } }
    } };
    kept.on((what) => act[what as keyof typeof act]?.());
    const leave = async () => {
      editor.current?.flush();
      for (let i = 0; i < 3 && now.current !== was.current; i++) await store();
      await work.current;
      return now.current === was.current;
    };
    Object.assign(window, { leave }); // the window asks for it before it closes
    window.addEventListener('blur', leave);
    return () => { window.removeEventListener('blur', leave); };
  }, []);

  const rich = mode === 'write';
  const editing = mode !== 'pages' && Boolean(doc);
  useLayoutEffect(() => {
    const at = field.current;
    const d = now.current;
    if (!at || !d || !editing) return;
    let gone = false;
    let made: Editor | null = null;
    const { front, body } = splitFront(d.text);
    const wants = { text: rich ? body : d.text, change: (text: string) => { if (now.current?.id === d.id) change({ text: rich ? front + text : text }); }, picture };
    void (rich ? import('./rich.ts').then((m) => m.openRich(at, wants)) : import('./source.ts').then((m) => (gone ? null : m.openSource(at, wants)))).then((e) => { if (gone) e?.close(); else { made = editor.current = e; } }).catch((e: unknown) => { console.error(e); say({ text: 'This editor couldn’t open the document. Try “Source”.' }); });
    return () => { gone = true; made?.close(); if (editor.current === made) editor.current = null; at.replaceChildren(); };
  }, [turn, rich, editing]);
  const name = doc ? docName(doc) : '';
  useEffect(() => { void room.name(name || 'Markdown'); }, [name]);
  useEffect(() => { if (!says || says.file) return; const t = setTimeout(() => say(null), says.back ? 12_000 : 6000); return () => clearTimeout(t); }, [says]);
  const style = useMemo(() => readStyle(doc?.style), [doc?.style]);
  const seen = useMemo(() => (doc ? inspect(doc.text) : null), [doc?.text]);

  const source = () => { editor.current?.flush(); const d = now.current!; return { text: d.text, title: docName(d), style: readStyle(d.style) }; };
  /** The pages are put where only a printer sees them */
  const onPages = async <R,>(f: () => Promise<R>): Promise<R> => {
    const s = source();
    const size = pageSize(s.style);
    const host = document.createElement('div');
    host.id = 'print';
    for (const [k, v] of Object.entries(variables(s.style))) host.style.setProperty(k, v);
    const css = document.createElement('style');
    css.textContent = `@page{size:${size.widthMm}mm ${size.heightMm}mm;margin:0}${scoped(s.style.css)}`;
    host.append(css, ...(await makePages(s)));
    // First in the page: links and the heads of arrows go to the first thing with their name, and what is hidden has none
    document.body.prepend(host);
    try { await document.fonts.ready; return await f(); } finally { host.remove(); }
  };
  const does = async (f: () => Promise<{ text: string; file?: boolean } | null>) => { setMenu(false); if (!now.current) return; say({ text: 'One moment…' }); try { say(await f()); } catch (e) { console.error(e); say({ text: 'That didn’t work.' }); } };
  const saved = (file: string) => ({ text: `Saved in your Downloads as ${file}.`, file: true });
  const base = () => fileBase(docName(now.current!));
  const paper = () => does(() => onPages(async () => { say(null); await kept.paper(); return null; }));
  const [letter, setLetter] = useState<FileOut[] | null>(null);
  /** What a word processor can't keep is said before it is saved */
  const [word, setWord] = useState<(Ready & { kind: 'docx' | 'rtf'; name: string }) | null>(null);
  const toWord = (kind: 'docx' | 'rtf') => does(async () => { setWord({ ...(await forWord(source())), kind, name: base() }); return null; });
  const keepWord = (w: NonNullable<typeof word>) => { setWord(null); return does(async () => saved(await kept.file(w.kind, w.name, w.kind === 'docx' ? await (await import('./word.ts')).docx(w.paper, navigator.language) : (await import('./rtf.ts')).rtf(w.paper)))); };
  const [page, setPage] = useState({ on: false, link: '' });
  useEffect(() => { if (menu && now.current) void kept.page(now.current.id).then(setPage); }, [menu]);
  const OUT: [string, string, () => Promise<unknown>][] = [
    ['PDF', 'With real text, links and contents', () => does(() => onPages(async () => saved(await kept.pdf(base()))))],
    ['Email', 'As a PDF, from your own address', () => does(() => onPages(async () => { setLetter(await paperOf(base())); return null; }))],
    ['Word', 'To go on with it there, with real headings and equations', () => toWord('docx')],
    ['RTF', 'For any other word processor', () => toWord('rtf')],
    ['Web page', 'One HTML file with everything in it', () => does(async () => saved(await kept.file('html', base(), await makeFile(source()))))],
    ...(page.on ? [[page.link ? 'Publish the changes' : 'Publish', page.link ? 'The page keeps its address' : 'A page on the web, for all who have the link', () => does(async () => { const d = now.current!; const x = await kept.publish(d.id, docName(d), await makeFile(source())); if ('link' in x) setPage({ on: true, link: x.link }); return { text: 'error' in x ? x.error : `The link is copied: ${x.link}` }; })] as [string, string, () => Promise<unknown>]] : []),
    ['Markdown', 'The source, with its pictures', () => does(async () => saved(await kept.file('md', base(), withPictures(source().text))))],
    ['Copy as text with its form', 'For a mail or a word processor', () => does(async () => { const s = source(); await kept.copy(await finished(s.text), s.text); return { text: 'Copied.' }; })],
    ['Print', '', paper],
  ];
  const run = (c: Command) => { if (c === 'image') pics.current!.click(); else editor.current?.run(c); };
  const find = () => { if (editor.current?.find) editor.current.find(); else { setMode('source'); const t = setInterval(() => { if (editor.current?.find) { clearInterval(t); editor.current.find(); } }, 50); setTimeout(() => clearInterval(t), 3000); } };
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.key === 'Escape' && menu) return setMenu(false);
    if (!(e.metaKey || e.ctrlKey) || e.defaultPrevented) return;
    const f = ({ n: () => void make(), o: () => files.current!.click(), s: () => { editor.current?.flush(); void store(); say({ text: 'It saves itself. Everything is saved.' }); }, p: () => void paper(), f: find } as Record<string, () => void>)[e.key.toLowerCase()];
    if (f && !e.shiftKey && !e.altKey) { e.preventDefault(); f(); }
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  if (!ready) return null;
  const m = ready.mac ? '⌘' : 'Ctrl+';
  const sorted = all.toSorted((a, b) => b.at - a.at);
  return (
    <div class={`editor docs ${ready.dark ? 'dark' : ''}`} style={Object.fromEntries(Object.entries(ready.colors).map(([k, x]) => [`--${k}`, x]))} onDragOver={(e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { const f = [...(e.dataTransfer?.files ?? [])].filter(isText); if (f.length && !e.defaultPrevented) { e.preventDefault(); void take(f); } }}>
      <input ref={files} type="file" id="text-file" class="gone" tabIndex={-1} aria-hidden="true" multiple accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain" onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(f); }} />
      <input ref={pics} type="file" id="picture-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/*" onChange={async (e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; const url = f && (await picture(f)); if (url) editor.current?.put(`![](${url})`); }} />
      <header>
        <button class={`icon ${left ? 'on' : ''}`} aria-pressed={Boolean(left)} aria-label="Documents and outline" title="Documents and outline" onClick={() => setLeft(left ? null : 'docs')}>{ICON.list}</button>
        {doc && <input class="title_" aria-label="Name of the document" value={doc.title} placeholder={name} maxLength={MOST.title} onInput={(e) => change({ title: e.currentTarget.value.replace(/\s+/g, ' ') })} />}
        <span class="grow" />
        {doc && <><div class="modes_" role="group" aria-label="View">{(Object.keys(MODES) as Mode[]).map((x) => <button key={x} class={mode === x ? 'on' : ''} aria-pressed={mode === x} onClick={() => setMode(x)}>{MODES[x]}</button>)}</div>
          <span class="grow" />
          <button class={`calm look_ ${look ? 'on' : ''}`} aria-pressed={look} onClick={() => setLook(!look)}>{ICON.look}Look</button>
          <span class="out_"><button class="main" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu(!menu)}>Save as</button>
            {menu && <><div class="behind_" onClick={() => setMenu(false)} /><div class="menu_" role="group" aria-label="Save as">{OUT.map(([n, what, f]) => <button key={n} onClick={() => void f()}><b>{n}{n === 'Print' && <kbd>{m}P</kbd>}</b>{what && <span>{what}</span>}</button>)}</div></>}</span></>}
      </header>
      {editing && <div class="bar_" role="toolbar" aria-label="Formatting">{BAR.map(([g, tools]) => <div key={g} role="group" aria-label={g}>{tools.map(([c, n, icon, k]) => <button key={c} aria-label={n} title={k ? `${n} ${m}${k}` : n} onMouseDown={(e) => e.preventDefault()} onClick={() => run(c)}>{icon}</button>)}</div>)}</div>}
      <div class="under">
        {left && <aside class="side_" aria-label="Documents and outline">
          <div class="modes_" role="group" aria-label="What is shown"><button class={left === 'docs' ? 'on' : ''} aria-pressed={left === 'docs'} onClick={() => setLeft('docs')}>Documents</button><button class={left === 'outline' ? 'on' : ''} aria-pressed={left === 'outline'} onClick={() => setLeft('outline')}>Outline</button></div>
          {left === 'docs' ? <>
            <div class="make_"><button class="calm" title={`${m}N`} onClick={() => void make()}>{ICON.plus}New</button><button class="calm" title={`${m}O`} onClick={() => files.current!.click()}>{ICON.open}Open</button></div>
            <ul>{sorted.map((d) => { const n = d.id === doc?.id ? name : docName(d); return <li key={d.id} class={d.id === doc?.id ? 'on' : ''}><button aria-current={d.id === doc?.id ? 'true' : undefined} onClick={() => void open(d.id)}><b>{n}</b><span>{when.format(d.at)}</span></button><button class="icon" aria-label={`Delete ${n}`} title="Delete" onClick={() => void remove(d)}>{ICON.bin}</button></li>; })}</ul>
            <details open={!all.length}><summary>Begin with a template</summary><ul>{TEMPLATES.map((t) => <li key={t.id}><button onClick={() => void make(t.markdown, '', t.style)}><b>{t.name}</b><span>{t.what}</span></button></li>)}</ul></details>
          </> : seen?.headings.length ? <ul>{seen.headings.map((h, i) => <li key={`${i}${h.text}`}><button style={{ paddingLeft: `${4 + h.depth * 12}px` }} onClick={() => { if (editor.current) editor.current.goTo(i, h.line); else document.querySelectorAll('.pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)')[i]?.scrollIntoView({ behavior: 'smooth' }); }}>{h.text}</button></li>)}</ul> : <p>The headings of the document are listed here.</p>}
        </aside>}
        {!doc ? <div class="empty"><h1>Write in Markdown</h1><p>With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them.</p><button class="main" onClick={() => void make()}>New document</button><small>or drop a Markdown file here</small></div> : <>
          {editing && <div key={rich ? 'rich' : 'source'} class={rich ? 'rich_' : 'source_'} style={rich ? variables(style) : undefined}>{rich && <style>{scoped(style.css)}</style>}<div ref={field} class="field_" /></div>}
          {(mode === 'split' || mode === 'pages') && <Pages text={doc.text} title={name} style={style} />}
        </>}
        {look && doc && <LookPanel style={style} change={(s) => change({ style: slim({ ...readStyle(now.current?.style), ...s }) })} picture={picture} close={() => setLook(false)} />}
      </div>
      {seen && <footer>{seen.words === 1 ? '1 word' : `${seen.words.toLocaleString()} words`}<span>{saving ? 'Saving…' : 'Saved'}</span></footer>}
      {word && <Lost w={word} close={() => setWord(null)} go={() => void keepWord(word)} />}
      {letter && <LetterBox start={{ to: [], subject: letter[0]!.name.replace(/\.pdf$/, ''), text: 'Hello,\n\nHere is the document.\n\nBest wishes' }} files={letter} close={() => setLetter(null)} sent={(to) => { setLetter(null); say({ text: `It is on its way to ${to}.` }); }} />}
      {says && <div class="says" role="status"><span>{says.text}</span>{says.file && <><button class="calm" onClick={() => void room.show()}>Show it</button><LinkIt say={say} /></>}{says.back && <button class="calm" onClick={async () => { const d = says.back!; say(null); await store(); put(await kept.save(d, null)); show(d); }}>Bring it back</button>}<button class="icon" aria-label="Close" onClick={() => say(null)}>{ICON.close}</button></div>}
    </div>
  );
}
render(<App />, document.getElementById('root')!);
