import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Bad, formatOf, type Format, FORMATS, readJson, readXml } from '../shared/data.ts';
import { type Shown, show, shownOf, type Told } from './show.ts';

const { pdf: room, docs, seo } = window as unknown as {
  pdf: { ready(): Promise<Told & { file: { name: string; data: Uint8Array } | null; gone: boolean }>; name(n: string): Promise<void>; show(): Promise<void> };
  docs: { file(kind: string, name: string, text: string): Promise<string>; copy(html: string, text: string): Promise<void>; link(url: string): Promise<void>; on(run: (what: string) => void): void };
  seo: { keep(title: string, text: string): Promise<void> };
};
const MOST = 150_000_000;

/** Old spreadsheets don't write UTF-8 */
function textOf(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
async function read(format: Format, raw: string): Promise<Shown> {
  if (format === 'csv' || format === 'tsv') return {};
  if (format === 'json') { try { return { roots: [readJson(raw)] }; } catch (e) { if (e instanceof Bad) return { wrong: e }; return { wrong: { message: 'It is nested too deeply to be shown as a tree', line: 0, column: 0 } }; } }
  if (format === 'xml') {
    const page = new DOMParser().parseFromString(raw.replace(/^\s+/, ''), 'application/xml');
    const bad = page.querySelector('parsererror');
    if (!bad) return { roots: readXml(page as never) };
    const at = /error on line (\d+) at column (\d+): ([^\n<]+)/.exec(bad.textContent ?? '');
    return { wrong: { message: at?.[3] ?? 'It has a mistake in it', line: Number(at?.[1] ?? 0), column: Number(at?.[2] ?? 0) } };
  }
  return shownOf((await import('./read.ts')).read(format, raw));
}

function App() {
  const [told, setTold] = useState<Told | null>(null);
  const [open, setOpen] = useState(false);
  const [wrong, setWrong] = useState('');
  const [over, setOver] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const find = useRef<() => void>(() => {});
  const look = async (name: string, data: Uint8Array, as = told) => {
    const format = formatOf(name);
    if (!format || !as) return setWrong(`${name} is another kind of file. It opens ${Object.values(FORMATS).slice(0, -1).join(', ')} and Markdown.`);
    if (data.length > MOST) return setWrong(`${name} is too large to open here.`);
    setWrong('');
    const raw = textOf(data);
    const is = await read(format, raw);
    void room.name(name);
    setOpen(true);
    const base = name.replace(/\.\w+$/, '');
    show({
      told: as, name, where: name,
      copy: (text) => void docs.copy('', text),
      onFind: (run) => { find.current = run; },
      put: (el) => place.current!.replaceChildren(el),
      ...(format === 'md' ? { edit: () => void seo.keep(base, raw).catch(() => setWrong('It couldn’t be opened in the editor. Is it very long?')) } : {}),
      open: () => field.current!.click(),
      link: (url) => void docs.link(url),
    }, format, raw, is);
  };
  const take = async (f: File | undefined) => { if (f) await look(f.name, new Uint8Array(await f.arrayBuffer())); };
  useEffect(() => {
    void room.ready().then((r) => { setTold(r); if (r.gone) setWrong('That file isn’t there any more.'); if (r.file) void look(r.file.name, r.file.data, r); });
    const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); find.current(); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); field.current!.click(); } };
    window.addEventListener('keydown', keys);
    docs.on((what) => { if (what === 'print') window.print(); });
    return () => window.removeEventListener('keydown', keys);
  }, []);
  if (!told) return null;
  return (
    <main class={`viewroom ${told.dark ? 'dark' : ''} ${over ? 'over' : ''}`} style={Object.fromEntries(Object.entries(told.colors).map(([k, v]) => [`--${k}`, v]))}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer?.files[0]); }}>
      <input ref={field} id="data-file" type="file" hidden accept=".json,.jsonl,.ndjson,.geojson,.ipynb,.har,.xml,.rss,.atom,.kml,.gpx,.plist,.csv,.tsv,.tab,.yaml,.yml,.toml,.md,.markdown" onChange={(e) => { const x = e.currentTarget; void take(x.files?.[0]); x.value = ''; }} />
      <div ref={place} />
      {!open && <div class="empty">
        <div class="leaf"><svg aria-hidden="true" viewBox="0 0 38 38" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="28" height="24" rx="5" /><path d="M5 15h28M15 15v16M5 23h28" /></svg></div>
        <h1>Look into a file</h1>
        <p>CSV and TSV as a table that you can sort and search, JSON, XML, YAML and TOML as a tree, and Markdown as a page.</p>
        <button class="main" onClick={() => field.current!.click()}>Choose a file</button>
        <small>Or drop it here. It stays on this computer.</small>
      </div>}
      {wrong && <div class="says" role="alert"><span>{wrong}</span><button class="calm" onClick={() => setWrong('')}>Close</button></div>}
    </main>
  );
}
render(<App />, document.getElementById('root')!);
