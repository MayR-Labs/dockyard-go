import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { convert, longNumbers, type Out } from '../shared/convert.ts';
import { Bad, formatOf, type Format, FORMATS, fromCsv, guess, readCsv, readJson, readXml } from '../shared/data.ts';
import type { Fault } from './schema.ts';
import { type Screen, type Shown, show, shownOf, type Told } from './show.ts';
import { type Desk, desk } from './work.ts';

const { pdf: room, docs, seo } = window as unknown as {
  pdf: { ready(): Promise<Told & { file: { name: string; data: Uint8Array } | null; gone: boolean }>; name(n: string): Promise<void>; dirty(on: boolean): Promise<void>; show(): Promise<void> };
  docs: { file(kind: string, name: string, text: string, again: boolean): Promise<string>; copy(html: string, text: string): Promise<void>; link(url: string): Promise<void>; on(run: (what: string) => void): void };
  seo: { keep(title: string, text: string): Promise<void> };
};
const MOST = 150_000_000;
const OUTS: Out[] = ['json', 'yaml', 'toml', 'xml', 'csv', 'tsv'];
/** What a new one begins with */
const FRESH: Record<Out, string> = { json: '{}', csv: 'Column 1,Column 2,Column 3\n,,\n,,\n,,\n', tsv: 'Column 1\tColumn 2\tColumn 3\n\t\t\n\t\t\n', yaml: '', toml: '', xml: '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n</root>\n' };

/** How it was written, so that it can be written like that again. Old spreadsheets don't write UTF-8 */
interface Hand { text: string; mark: boolean; crlf: boolean; mixed: boolean; old: string }
function handOf(b: Uint8Array): Hand {
  const read = (): [string, string] => {
    if (b[0] === 0xff && b[1] === 0xfe) return [new TextDecoder('utf-16le').decode(b), 'UTF-16'];
    if (b[0] === 0xfe && b[1] === 0xff) return [new TextDecoder('utf-16be').decode(b), 'UTF-16'];
    try { return [new TextDecoder('utf-8', { fatal: true }).decode(b), '']; } catch { return [new TextDecoder('windows-1252').decode(b), 'Windows-1252']; }
  };
  const [raw, old] = read();
  return hand(raw, old, b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf);
}
function hand(raw: string, old = '', mark = false): Hand {
  const crlf = /\r\n/.test(raw) && !/(^|[^\r])\n|\r(?!\n)/.test(raw);
  return { text: crlf ? raw.replace(/\r\n/g, '\n') : raw, mark, crlf, mixed: !crlf && raw.includes('\r'), old };
}
const written = (x: Hand, text: string) => (x.mark ? '\ufeff' : '') + (x.crlf ? text.replace(/\n/g, '\r\n') : text);

/** The browser says it in the words of a programmer */
const plainXml = (m: string): string => m.trim()
  .replace(/^Opening and ending tag mismatch: (\S+) line (\d+) and (\S+)$/, '<$1> from line $2 isn’t closed before </$3>')
  .replace(/^Premature end of data in tag (\S+) line (\d+)$/, '<$1> from line $2 is never closed').replace(/^Extra content at the end of the document$/, 'There is something after the end. Only one element can be the outermost')
  .replace(/^(Document is empty|Start tag expected, '<' not found)$/, 'It has to begin with an element, such as <root>').replace(/^xmlParseEntityRef: no name$/, 'An & on its own has to be written as &amp;').replace(/^EntityRef: expecting ';'$/, 'An & has to be written as &amp;')
  .replace(/^AttValue: (" or ' expected|.*)$/, 'The value of an attribute has to be in quotes').replace(/^Attribute (\S+) redefined$/, 'The attribute $1 is there twice').replace(/^StartTag: invalid element name$/, 'A name can’t begin like this. A < in a text has to be written as &lt;');
async function read(format: Format, raw: string): Promise<Shown> { return readNow(format, raw) ?? shownOf((await import('./read.ts')).read(format, raw)); }
function readNow(format: Format, raw: string): Shown | null {
  if (format === 'csv' || format === 'tsv') return { sheet: readCsv(raw, format === 'tsv') };
  if (format === 'json') { try { return { roots: [readJson(raw)] }; } catch (e) { if (e instanceof Bad) return { wrong: e }; return { wrong: { message: 'It is nested too deeply to be shown as a tree', line: 0, column: 0 } }; } }
  if (format === 'xml') {
    const page = new DOMParser().parseFromString(raw.replace(/^\s+/, ''), 'application/xml');
    const bad = page.querySelector('parsererror');
    if (!bad) return { roots: readXml(page as never) };
    const at = /error on line (\d+) at column (\d+): ([^\n<]+)/.exec(bad.textContent ?? '');
    const skipped = /^\s*/.exec(raw)![0].split('\n').length - 1;
    return { wrong: { message: plainXml(at?.[3] ?? 'It has a mistake in it'), line: Number(at?.[1] ?? 0) + (at ? skipped : 0), column: Number(at?.[2] ?? 0) } };
  }
  return null;
}

function Box({ name, done, wide, children }: { name: string; done(): void; wide?: boolean; children: ComponentChildren }) {
  const el = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { el.current!.showModal(); }, []);
  return <dialog ref={el} class={`box-e ${wide ? 'wide-e' : ''}`} aria-label={name} onCancel={(e) => { e.preventDefault(); done(); }}><h2>{name}</h2>{children}</dialog>;
}

interface Doc { name: string; format: Format; desk: Desk | null; hand: Hand; kept: Out | null }
type Asked = { kind: 'save'; is: Shown; then?: () => void } | { kind: 'schema'; is: Shown } | { kind: 'long'; title: string; text: string; done(x: string | null): void } | { kind: 'leave'; then(): void };
const base = (name: string) => name.replace(/\.\w+$/, '') || 'Data';

function Save({ doc, is, done, save, copy }: { doc: Doc; is: Shown; done(): void; save(kind: Out, name: string, text: string, all: boolean): Promise<void>; copy(t: string): void }) {
  const from = doc.format as Out;
  const [kind, setKind] = useState<Out>(doc.kept ?? from);
  const [name, setName] = useState(base(doc.name));
  const raw = doc.desk!.text.get();
  const roots = useMemo(() => is.roots ?? [], []);
  const made = useMemo(() => {
    if (kind === from) return { text: raw, lost: [] };
    if (is.wrong) return { no: `There is a mistake on line ${is.wrong.line}. Mend it first, or save it as ${FORMATS[from]}.` };
    try { return convert(is.sheet ? [fromCsv(is.sheet.rows, screen?.spot().names ?? true)] : roots, from, raw, kind); } catch { return { no: 'It is nested too deeply for that.' }; }
  }, [kind]);
  const long = useMemo(() => (kind === from || is.wrong ? 0 : longNumbers(roots)), [kind]);
  return (
    <Box name="Save as" done={done}>
      <form onSubmit={(e) => { e.preventDefault(); if ('text' in made) void save(kind, name.trim() || 'Data', made.text, !made.lost.length); }}>
        <label class="field-e">Name<input value={name} maxLength={120} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <fieldset class="kinds-e"><legend>Kind</legend>{OUTS.map((x) => <label key={x}><input type="radio" name="kind" checked={kind === x} onChange={() => setKind(x)} /><span>{FORMATS[x]}</span></label>)}</fieldset>
        <div class="lost-e" role="status">
          {'no' in made ? <p><b>That can’t be {FORMATS[kind]}</b>{made.no}</p>
            : made.lost.length ? <><b>What {FORMATS[kind]} can’t keep</b><ul>{made.lost.map((x) => <li key={x}>{x}</li>)}</ul></>
              : <p>{kind === from ? (is.wrong ? `It has a mistake${is.wrong.line ? ` on line ${is.wrong.line}` : ''}, so other programs may not read it.` : 'Just as you see it in Text.') : 'Nothing is lost.'}</p>}
          {long > 0 && 'text' in made && !made.lost.some((x) => x.includes('too long')) && <p>{long === 1 ? 'One long number keeps' : `${long} long numbers keep`} all digits here. Many programs round such numbers when they read them.</p>}
          {kind === from && doc.hand.old && <p>It was written as {doc.hand.old}, and is saved as UTF-8, which all programs of today read.</p>}
        </div>
        <div class="row-e"><button type="button" class="calm" onClick={done}>Cancel</button>{'text' in made && <button type="button" class="calm" onClick={() => copy(made.text)}>Copy it</button>}<button class="main" disabled={'no' in made}>Save in Downloads</button></div>
      </form>
    </Box>
  );
}

let lastSchema = '';
function Schema({ is, done, go }: { is: Shown; done(): void; go(f: Fault): void }) {
  const [text, setText] = useState(lastSchema);
  const [found, setFound] = useState<{ faults: Fault[] } | { wrong: string } | null>(null);
  const [path, setPath] = useState<((f: Fault) => string) | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const look = async (t = text) => {
    lastSchema = t;
    const [{ check }, { pathOf }] = await Promise.all([import('./schema.ts'), import('../shared/data.ts')]);
    setPath(() => (f: Fault) => pathOf(f.n) || 'Everything');
    try { setFound(check(t, is.roots![0]!)); } catch { setFound({ wrong: 'It is nested too deeply to be checked.' }); }
  };
  return (
    <Box name="Check against a JSON Schema" done={done} wide>
      <input ref={field} type="file" hidden accept=".json,.schema" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void f.text().then((t) => { setText(t); void look(t); }); e.currentTarget.value = ''; }} />
      <label class="field-e">The schema<textarea rows={7} spellcheck={false} value={text} placeholder="Paste it here, or choose its file" onInput={(e) => { setText(e.currentTarget.value); setFound(null); }} /></label>
      <div class="lost-e" role="status">{found && ('wrong' in found ? <p>{found.wrong}</p> : !found.faults.length ? <p><b>All is as the schema says.</b></p> : <><b>{found.faults.length === 1 ? 'One thing isn’t' : `${found.faults.length} things aren’t`} as the schema says</b>
        <ul class="faults-e">{found.faults.map((f, i) => <li key={i}><button type="button" onClick={() => go(f)}><code>{path?.(f)}</code><span>{f.says}</span></button></li>)}</ul></>)}</div>
      <div class="row-e"><button type="button" class="calm" onClick={done}>Close</button><button type="button" class="calm" onClick={() => field.current!.click()}>Choose a file</button><button type="button" class="main" disabled={!text.trim()} onClick={() => void look()}>Check</button></div>
    </Box>
  );
}
function Long({ title, text, done }: { title: string; text: string; done(x: string | null): void }) {
  const [now, setNow] = useState(text);
  return <Box name={title} done={() => done(null)} wide><textarea class="long-e" aria-label={title} rows={14} value={now} onInput={(e) => setNow(e.currentTarget.value)} /><div class="row-e"><button type="button" class="calm" onClick={() => done(null)}>Cancel</button><button type="button" class="main" onClick={() => done(now)}>Keep it</button></div></Box>;
}

let screen: Screen | null = null;

function App() {
  const [told, setTold] = useState<Told | null>(null);
  const [open, setOpen] = useState(false);
  const [wrong, setWrong] = useState('');
  const [saved, setSaved] = useState('');
  const [over, setOver] = useState(false);
  const [asked, setAsked] = useState<Asked | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const find = useRef<() => void>(() => {});
  const doc = useRef<Doc | null>(null);
  const dirty = useRef(false);
  const told_ = useRef<Told | null>(null);
  const setDirty = (on: boolean) => { if (dirty.current !== on) { dirty.current = on; void room.dirty(on); } };
  /** What was changed is asked for, before something else takes its place */
  const before = (then: () => void) => { if (dirty.current) setAsked({ kind: 'leave', then }); else then(); };

  const save = async (again: boolean) => {
    const d = doc.current;
    if (!d?.desk) return;
    const is = await d.desk.now();
    // Once it has a file, ⌘S writes it there again
    if (again && d.kept === d.format) { await keep(d.format as Out, base(d.name), d.desk.text.get(), true, true); return; }
    setAsked({ kind: 'save', is });
  };
  const keep = async (kind: Out, name: string, text: string, all: boolean, again = false) => {
    const d = doc.current!;
    try {
      const file = await docs.file(kind, name, kind === d.format ? written(d.hand, text) : text, again);
      const then = asked?.kind === 'save' ? asked.then : undefined;
      d.kept = kind;
      if (kind === d.format) { d.name = file; void room.name(file); }
      if (kind === d.format || all) setDirty(false);
      setAsked(null);
      setWrong('');
      setSaved(file);
      then?.();
    } catch { setWrong('It couldn’t be saved. Is the disk full?'); }
  };
  const put = async (name: string, format: Format, x: Hand, made = false) => {
    const as = told_.current!;
    doc.current?.desk?.close();
    setWrong('');
    setSaved('');
    const d: Doc = { name, format, desk: null, hand: x, kept: null };
    doc.current = d;
    setDirty(false);
    const raw = x.text.replace(/^\ufeff/, '');
    const common = {
      told: as, name, where: name, copy: (text: string) => void docs.copy('', text), onFind: (run: () => void) => { find.current = run; },
      put: (el: HTMLElement) => place.current!.replaceChildren(el), open: () => field.current!.click(), link: (url: string) => void docs.link(url),
    };
    if (format === 'md') {
      const is = await read(format, raw);
      setOpen(true);
      void room.name(name);
      show({ ...common, edit: () => void seo.keep(base(name), raw).catch(() => setWrong('It couldn’t be opened in the editor. Is it very long?')) }, format, raw, is);
      return;
    }
    const it = await desk({
      format, text: raw, mixed: x.mixed, mac: as.mac,
      read: (f, t) => (t.trim() === '' && f !== 'csv' && f !== 'tsv' ? (f === 'json' || f === 'xml' ? { wrong: { message: 'There is nothing in it yet', line: 0, column: 0 } } : { roots: [] }) : (readNow(f, t) ?? read(f, t))),
      changed: () => { setDirty(true); setSaved(''); }, copy: common.copy,
      long: (title, text) => new Promise((done) => setAsked({ kind: 'long', title, text, done: (v) => { setAsked(null); done(v); } })),
      save: () => void save(false), schema: () => void it.now().then((is) => { if (is.roots?.[0]) setAsked({ kind: 'schema', is }); }), fresh: () => OUTS.map((k) => ({ name: FORMATS[k], run: () => before(() => void put(`New.${k}`, k, hand(FRESH[k]), true)) })),
    });
    d.desk = it;
    setOpen(true);
    void room.name(name);
    screen = show({ ...common, work: it.work }, format, raw, it.first);
    it.on(screen);
    if (made && format !== 'json' && format !== 'csv' && format !== 'tsv') screen.go('text');
  };
  const look = (name: string, data: Uint8Array) => {
    const format = formatOf(name);
    if (!format) return setWrong(`${name} is another kind of file. It opens ${Object.values(FORMATS).slice(0, -1).join(', ')} and Markdown.`);
    if (data.length > MOST) return setWrong(`${name} is too large to open here.`);
    before(() => void put(name, format, handOf(data)));
  };
  const take = async (f: File | undefined) => { if (f) look(f.name, new Uint8Array(await f.arrayBuffer())); };
  const fresh = (k: Out) => void put(`New.${k}`, k, hand(FRESH[k]), true);
  const now = useRef({ save, put, look });
  now.current = { save, put, look };
  useEffect(() => {
    void room.ready().then((r) => { setTold(r); told_.current = r; if (r.gone) setWrong('That file isn’t there any more.'); if (r.file) now.current.look(r.file.name, r.file.data); });
    const keys = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      if (k === 'f') { e.preventDefault(); if (!doc.current?.desk?.find()) find.current(); }
      if (k === 'o') { e.preventDefault(); field.current!.click(); }
      if (k === 's' && doc.current?.desk) { e.preventDefault(); void now.current.save(!e.shiftKey); }
    };
    const paste = (e: ClipboardEvent) => {
      if ((e.composedPath()[0] as Element).closest?.('input, textarea, .cm-editor') || document.querySelector('dialog[open]')) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      const file = e.clipboardData?.files[0];
      if (!doc.current && file) { void file.arrayBuffer().then((b) => now.current.look(file.name, new Uint8Array(b))); return; }
      if (doc.current) { if (doc.current.desk?.paste(text)) e.preventDefault(); return; }
      if (!text.trim()) return;
      const format = guess(text);
      if (!format) { setWrong('It isn’t clear what kind of data this is. Begin a new one of the right kind, and paste it there.'); return; }
      void now.current.put(`Pasted.${format}`, format, hand(text)).then(() => setDirty(format !== 'md'));
    };
    window.addEventListener('keydown', keys);
    document.addEventListener('paste', paste);
    docs.on((what) => { if (what === 'print') window.print(); });
    return () => { window.removeEventListener('keydown', keys); document.removeEventListener('paste', paste); };
  }, []);
  if (!told) return null;
  const d = doc.current;
  return (
    <main class={`viewroom ${told.dark ? 'dark' : ''} ${over ? 'over' : ''}`} style={Object.fromEntries(Object.entries(told.colors).map(([k, v]) => [`--${k}`, v]))}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer?.files[0]); }}>
      <input ref={field} id="data-file" type="file" hidden accept=".json,.jsonl,.ndjson,.geojson,.ipynb,.har,.xml,.rss,.atom,.kml,.gpx,.plist,.csv,.tsv,.tab,.yaml,.yml,.toml,.md,.markdown" onChange={(e) => { const x = e.currentTarget; void take(x.files?.[0]); x.value = ''; }} />
      <div ref={place} />
      {!open && <div class="empty">
        <div class="leaf"><svg aria-hidden="true" viewBox="0 0 38 38" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="28" height="24" rx="5" /><path d="M5 15h28M15 15v16M5 23h28" /></svg></div>
        <h1>Read and change data</h1>
        <p>CSV and TSV as a table, JSON as a tree or as text, and XML, YAML, TOML and Markdown. Nothing is lost without a word.</p>
        <button class="main" onClick={() => field.current!.click()}>Choose a file</button>
        <small>Or drop it here, or paste with {told.mac ? '⌘V' : 'Ctrl+V'}. It stays on this computer.</small>
        <div class="fresh-e" role="group" aria-label="Begin with nothing"><span>Begin a new</span>{OUTS.map((k) => <button key={k} class="calm soft" onClick={() => fresh(k)}>{FORMATS[k]}</button>)}</div>
      </div>}
      {wrong ? <div class="says" role="alert"><span>{wrong}</span><button class="calm" onClick={() => setWrong('')}>Close</button></div>
        : saved && <div class="says" role="status"><span>{saved} is in your Downloads</span><button class="calm" onClick={() => void room.show()}>Show</button><button class="calm" onClick={() => setSaved('')}>Close</button></div>}
      {asked?.kind === 'save' && d?.desk && <Save doc={d} is={asked.is} done={() => setAsked(null)} save={keep} copy={(t) => { void docs.copy('', t); setAsked(null); screen?.say('Copied'); }} />}
      {asked?.kind === 'schema' && <Schema is={asked.is} done={() => setAsked(null)} go={(f) => { setAsked(null); screen?.go('tree'); screen?.choose(f.n); screen?.focus(); }} />}
      {asked?.kind === 'long' && <Long title={asked.title} text={asked.text} done={asked.done} />}
      {asked?.kind === 'leave' && <Box name={`Save what you changed in ${d?.name ?? 'it'}?`} done={() => setAsked(null)}><p>It is lost otherwise.</p><div class="row-e">
        <button type="button" class="calm" onClick={() => setAsked(null)}>Cancel</button><button type="button" class="calm" onClick={() => { const { then } = asked; setAsked(null); setDirty(false); then(); }}>Don’t save</button>
        <button type="button" class="main" onClick={() => { const { then } = asked; void d!.desk!.now().then((is) => setAsked({ kind: 'save', is, then })); }}>Save…</button></div></Box>}
    </main>
  );
}
render(<App />, document.getElementById('root')!);
