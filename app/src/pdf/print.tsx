import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { type Printer, type PrintLook, ranges } from '../shared/print.ts';
import { type Doc, openPdf, Paper } from './paper.tsx';

interface Bridge { look(): Promise<{ look: PrintLook; name: string; printers: Printer[]; papers: string[] }>; make(l: PrintLook): Promise<Uint8Array>; save(): Promise<string>; edit(): Promise<void>; send(l: PrintLook, printer: string | null): Promise<string> }
const { paper: bridge, pdf: room } = window as unknown as { paper: Bridge; pdf: { ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean }>; show(): Promise<void>; close(): Promise<void> } };
const PDF = '';

function Print() {
  const [ready, setReady] = useState<Awaited<ReturnType<typeof room.ready>> | null>(null);
  const [from, setFrom] = useState<Awaited<ReturnType<Bridge['look']>> | null>(null);
  const [l, setL] = useState<PrintLook | null>(null);
  const [printer, setPrinter] = useState(PDF);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [state, setState] = useState<'making' | 'there' | 'gone' | 'bad'>('making');
  const [says, say] = useState<{ text: string; file?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(600);
  const scroll = useRef<HTMLDivElement>(null);
  const n = useRef(0);
  useEffect(() => { void Promise.all([room.ready(), bridge.look()]).then(([r, x]) => { setReady(r); setFrom(x); setL(x.look); }); }, []);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const o = new ResizeObserver(() => setWidth(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, [Boolean(l)]);
  const wrong = l ? ranges(l.pages) === null : false;
  const { copies: _, colour: __, sides: ___, ...shape } = l ?? ({} as PrintLook);
  useEffect(() => {
    if (!l || wrong) return;
    const me = ++n.current;
    setState('making');
    const t = setTimeout(async () => {
      try {
        const made = await openPdf(from!.name, await bridge.make(l));
        if (me !== n.current) return void made.pdf.loadingTask.destroy();
        setDoc((was) => { void was?.pdf.loadingTask.destroy(); return made; });
        setState('there');
      } catch (e) {
        if (me === n.current) setState(/GONE/.test(String(e)) ? 'gone' : 'bad');
      }
    }, 250);
    return () => clearTimeout(t);
  }, [JSON.stringify(shape), wrong]);
  const change = (x: Partial<PrintLook>) => setL({ ...l!, ...x });
  const does = async (f: () => Promise<{ text: string; file?: boolean } | null>) => {
    if (busy) return;
    setBusy(true);
    say(null);
    try { say(await f()); } catch (e) { console.error(e); say({ text: 'That didn’t work. Is the printer on, or the disk full?' }); }
    setBusy(false);
  };
  const go = () => does(async () => {
    if (printer === PDF) return { text: `Saved in your Downloads as ${await bridge.save()}.`, file: true };
    await bridge.send(l!, printer);
    return { text: 'It is on its way to the printer.' };
  });
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.key === 'Escape') void room.close();
    if (e.key === 'Enter' && !(e.target as Element).closest('button, select') && state === 'there') { e.preventDefault(); void go(); }
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  if (!ready || !from || !l) return null;

  const count = doc?.sizes.length ?? 0;
  const check = (name: string, on: boolean, set: (on: boolean) => void) => <label class="check"><input type="checkbox" checked={on} onChange={(e) => set(e.currentTarget.checked)} />{name}</label>;
  const select = <T extends string>(name: string, value: T, all: readonly (readonly [T, string])[], set: (v: T) => void) => <label class="line_"><span>{name}</span><select value={value} onChange={(e) => set(e.currentTarget.value as T)}>{all.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>;
  const w = Math.min(width - 64, 760);
  return (
    <div class={`editor printer ${ready.dark ? 'dark' : ''}`} style={Object.fromEntries(Object.entries(ready.colors).map(([k, x]) => [`--${k}`, x]))}>
      <div class="under">
        <main ref={scroll} tabIndex={0} aria-label="How it will look">
          {state === 'gone' || state === 'bad' ? <p class="none" role="alert">{state === 'gone' ? 'The page was closed or put to sleep. Open it again, and print it from there.' : 'This page can’t be printed like this. Are there as many pages as you wrote?'}</p>
            : doc ? <div class={state === 'making' ? 'old' : ''}>{doc.sizes.map((s, i) => <div key={i} class="sheet" role="img" aria-label={`Page ${i + 1}`} style={{ width: `${w}px`, height: `${(w * s.h) / s.w}px` }}><Paper doc={doc} n={i} scale={w / s.w} /></div>)}</div> : <p class="none">Putting it on paper</p>}
        </main>
        <aside>
          <h1>Print</h1>
          <p class="name" title={from.name}>{from.name}</p>
          <p class="sum" role="status">{state === 'making' ? 'Putting it on paper' : state === 'there' ? (count === 1 ? '1 page' : `${count} pages`) : ''}</p>
          {select('Where to', printer, [[PDF, 'Save as a PDF'], ...from.printers.map((p) => [p.name, p.title] as const)], setPrinter)}
          <label class="line_"><span>Pages</span><input value={l.pages} placeholder="All, or 1-3, 5" aria-invalid={wrong} onInput={(e) => change({ pages: e.currentTarget.value })} /></label>
          {wrong && <p class="wrong" role="alert">Write them like 1-3, 5</p>}
          {printer !== PDF && <><label class="line_"><span>Copies</span><input type="number" min={1} max={99} value={l.copies} onInput={(e) => change({ copies: Math.max(1, Math.min(99, Number(e.currentTarget.value) || 1)) })} /></label>
            {select('Colour', l.colour ? 'yes' : 'no', [['yes', 'In colour'], ['no', 'Black and white']], (x) => change({ colour: x === 'yes' }))}
            {select('Sides', l.sides, [['one', 'On one side'], ['long', 'Both, like a book'], ['short', 'Both, like a calendar']], (sides) => change({ sides }))}</>}
          {select('Direction', l.landscape ? 'wide' : 'high', [['high', 'Upright'], ['wide', 'On its side']], (x) => change({ landscape: x === 'wide' }))}
          {select('Paper', l.paper, from.papers.map((x) => [x as PrintLook['paper'], x] as const), (paper) => change({ paper }))}
          {select('Margins', l.margins, [['usual', 'Usual'], ['narrow', 'Narrow'], ['none', 'None']], (margins) => change({ margins }))}
          <label class="line_"><span>Size</span><span class="both"><input type="range" min={20} max={200} step={5} value={l.scale} aria-label="Size in percent" onInput={(e) => change({ scale: Number(e.currentTarget.value) })} /><b>{l.scale}%</b></span></label>
          {check('Colours and pictures behind the text', l.background, (background) => change({ background }))}
          {check('Date, title, address and page numbers', l.lines, (lines) => change({ lines }))}
          <span class="grow" />
          {says && <p class="told" role="status">{says.text}{says.file && <button class="calm" onClick={() => void room.show()}>Show it</button>}</p>}
          <button class="calm wide" disabled={busy || state !== 'there'} onClick={() => void does(async () => { await bridge.edit(); return null; })}>Write on it first</button>
          <button class="calm wide" disabled={busy || state !== 'there'} onClick={() => void does(async () => { await bridge.send(l, null); return null; })}>Use the print window of the computer</button>
          <button class="main wide" disabled={busy || state !== 'there'} onClick={() => void go()}>{printer === PDF ? 'Save the PDF' : 'Print'}</button>
        </aside>
      </div>
    </div>
  );
}
render(<Print />, document.getElementById('root')!);
