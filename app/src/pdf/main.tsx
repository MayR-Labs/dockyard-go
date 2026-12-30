import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as pdfjs from 'pdfjs-dist';
import { newId } from '../shared/read.ts';
import { put, useSort } from '../ui/sort.ts';
import { bake, type Matrix, type Pictured, unlock } from './bake.ts';
import { BASE, type ImageItem, inkBox, type InkItem, type Item, LINE, type PageState, plan, type Point, scaled, shifted, straight, svgPath, type TextItem, turned, unturn } from './model.ts';

interface Bridge {
  ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean; file: { name: string; data: Uint8Array } | null; gone: boolean }>;
  name(name: string): Promise<void>;
  dirty(on: boolean): Promise<void>;
  save(name: string, data: Uint8Array): Promise<string>;
  show(): Promise<void>;
}
const bridge = (window as unknown as { pdf: Bridge }).pdf;
pdfjs.GlobalWorkerOptions.workerSrc = 'worker.mjs';

interface PageSize { w: number; h: number; view: Matrix }
interface Doc { name: string; data: Uint8Array; pdf: pdfjs.PDFDocumentProxy; sizes: PageSize[] }
type Tool = 'pick' | 'text' | 'draw' | 'marker';

/** It has a password, or its maker allows no changes without one */
class Locked extends Error {
  readonly forbids: boolean;
  constructor(forbids: boolean) { super(); this.forbids = forbids; }
}

/** Opens a file. The bytes are kept, because what PDF.js is given is gone afterwards */
async function openPdf(name: string, data: Uint8Array, password?: string): Promise<Doc> {
  const task = pdfjs.getDocument({ data: data.slice(), ...(password ? { password } : {}), cMapUrl: 'cmaps/', cMapPacked: true, standardFontDataUrl: 'fonts/', wasmUrl: 'wasm/', iccUrl: 'iccs/', enableXfa: false, isEvalSupported: false } as Parameters<typeof pdfjs.getDocument>[0]);
  let pdf: pdfjs.PDFDocumentProxy;
  try {
    pdf = await task.promise;
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Locked(false);
    throw e;
  }
  const may = await pdf.getPermissions();
  if (!password && may && !may.has(pdfjs.PermissionFlag.MODIFY_CONTENTS)) { await task.destroy(); throw new Locked(true); }
  const { info } = await pdf.getMetadata();
  if (password || (info as { EncryptFilterName?: string | null }).EncryptFilterName) {
    // From here on it is a file without a password, as the copy will be
    await task.destroy();
    return openPdf(name, await unlock(data, password ?? ''));
  }
  const sizes: PageSize[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const v = (await pdf.getPage(i)).getViewport({ scale: 1 });
    sizes.push({ w: v.width, h: v.height, view: v.transform as Matrix });
  }
  return { name, data, pdf, sizes };
}

const COLORS: [string, string][] = [['Black', '#1a1d1f'], ['Blue', '#1254c4'], ['Red', '#c8321f'], ['Green', '#17753f'], ['Yellow', '#ffe14d'], ['Pink', '#ff9fcf'], ['Mint', '#9df0c0']];
const START: Record<Tool, { color: string; size: number }> = { pick: { color: '#1a1d1f', size: 14 }, text: { color: '#1a1d1f', size: 14 }, draw: { color: '#1254c4', size: 2 }, marker: { color: '#ffe14d', size: 14 } };
const SIZES: Record<Tool, [string, number][]> = {
  pick: [], text: [['Small', 10], ['Normal', 14], ['Large', 20], ['Huge', 32]], draw: [['Thin', 1.2], ['Normal', 2], ['Thick', 5]], marker: [['Thin', 8], ['Normal', 14], ['Thick', 24]],
};
const FACE = "Helvetica, Arial, 'Liberation Sans', sans-serif";

const PATHS = {
  pick: 'M4.500 2.800 15 9.600l-4.700 1.100-2.300 4.300Z', text: 'M4 5V3.500h10V5M9 3.500v11M7 14.500h4', draw: 'M3 14c2-6 4-9 5.500-8S6 12 8 12s2.500-3 4-3 .5 3 3 3', marker: 'm6 10 5.500-6.500 3 2.500L9 12.500H6zM3 15.500h12',
  image: 'M2.500 4h13v10h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M11.500 7h.01', sign: 'M2.500 12.500c3 0 5-9 7-9s-2.500 9 0 9 2-4 3.500-4 .5 3 2.500 3M2.500 15.500h13', add: 'M5 2.500h5.500L14 6v9.500H5zM9.500 7.500v5M7 10h5',
  undo: 'M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7', redo: 'M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11', turn: 'M14 6.500A5.500 5.500 0 1 0 14.500 10M14.500 3v4h-4', bin: 'M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10', plus: 'M9 4v10M4 9h10', minus: 'M4 9h10', close: 'm5 5 8 8M13 5l-8 8',
};
const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={PATHS[name]} /></svg>;

/** A page as it is in the file. It is drawn when it comes near, and let go when it is far, so that a long file stays light */
function Paper({ doc, n, scale }: { doc: Doc; n: number; scale: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { w, h } = doc.sizes[n]!;
  useEffect(() => {
    const o = new IntersectionObserver((all) => setNear(all.at(-1)!.isIntersecting), { rootMargin: '700px' });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const at = box.current!;
    if (!near) return void at.replaceChildren();
    let gone = false;
    let job: pdfjs.RenderTask | null = null;
    const t = setTimeout(async () => {
      const page = await doc.pdf.getPage(n + 1);
      if (gone) return;
      // Sharp on a dense screen, but never larger than a canvas can be
      const dense = Math.min(window.devicePixelRatio, Math.sqrt(16_000_000 / (w * h * scale * scale)));
      const viewport = page.getViewport({ scale: scale * dense });
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [Math.max(1, Math.floor(viewport.width)), Math.max(1, Math.floor(viewport.height))];
      job = page.render({ canvas, viewport });
      await job.promise.then(() => { if (!gone) at.replaceChildren(canvas); }, () => {});
    }, 60);
    return () => { gone = true; clearTimeout(t); job?.cancel(); };
  }, [near, scale, doc, n]);
  return <div ref={box} class="paper" />;
}

const place = (i: TextItem | ImageItem) => `translate(${i.x} ${i.y}) rotate(${-i.turn})`;
/** How large a text is, as the browser draws it */
const pen = document.createElement('canvas').getContext('2d')!;
function textSize(t: Pick<TextItem, 'text' | 'size'>): { w: number; h: number } {
  pen.font = `100px ${FACE}`;
  const lines = t.text.split('\n');
  return { w: Math.max(t.size * 0.6, ...lines.map((l) => (pen.measureText(l).width * t.size) / 100)), h: lines.length * LINE * t.size };
}
const sizeOf = (i: Item) => (i.kind === 'text' ? { x: 0, y: 0, ...textSize(i) } : i.kind === 'image' ? { x: 0, y: 0, w: i.w, h: i.h } : inkBox(i));

function Drawn({ i }: { i: Item }) {
  if (i.kind === 'text') return <g transform={place(i)}><text font-family={FACE} font-size={i.size} fill={i.color} style={{ whiteSpace: 'pre' }}>{i.text.split('\n').map((l, n) => <tspan key={n} x="0" y={(n * LINE + BASE) * i.size}>{l}</tspan>)}</text></g>;
  if (i.kind === 'image') return <image transform={place(i)} href={i.src} width={i.w} height={i.h} preserveAspectRatio="none" />;
  return <path d={svgPath(i.strokes)} fill="none" stroke={i.color} stroke-width={i.width} stroke-linecap="round" stroke-linejoin="round" style={i.marker ? { mixBlendMode: 'multiply' } : {}} />;
}

/** Where something can be taken hold of. A drawing is held by its line, so that what is inside a loop can be reached */
function Hold({ i }: { i: Item }) {
  if (i.kind === 'ink') return <path class="hold line" d={svgPath(i.strokes)} stroke-width={Math.max(12, i.width)} />;
  const s = sizeOf(i);
  return <rect class="hold" transform={place(i)} x={-3} y={-3} width={s.w + 6} height={s.h + 6} />;
}

/** Letters that the plain font of PDF lacks are put in as a sharp picture of them */
const pictured: Pictured = async (t) => {
  const { w, h } = textSize(t);
  const k = 5;
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.ceil(w * k) + 2 * k, Math.ceil(h * k)];
  const p = c.getContext('2d')!;
  p.scale(k, k);
  p.font = `${t.size}px ${FACE}`;
  p.fillStyle = t.color;
  t.text.split('\n').forEach((l, n) => p.fillText(l, 0, (n * LINE + BASE) * t.size));
  return { src: c.toDataURL('image/png'), w: c.width / k, h: c.height / k };
};

interface PageProps {
  p: PageState; doc: Doc; number: number; scale: number; tool: Tool; look: { color: string; size: number };
  picked: string | null; pick: (id: string | null) => void; change: (items: Item[]) => void; writing: string | null; write: (id: string | null) => void; done: () => void;
}
function PageView({ p, doc, number, scale, tool, look, picked, pick, change, writing, write, done }: PageProps) {
  const { w, h } = doc.sizes[p.n]!;
  const box = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<Point[] | null>(null);
  const [held, setHeld] = useState<Item | null>(null); // while it is moved or scaled
  const side = p.turn % 180 !== 0;
  const at = (e: { clientX: number; clientY: number }): Point => {
    const r = box.current!.getBoundingClientRect();
    return unturn([(e.clientX - r.left) / scale, (e.clientY - r.top) / scale], p.turn, w, h);
  };
  const follow = (e: PointerEvent, move: (to: Point) => void, end: () => void) => {
    const el = box.current!;
    el.setPointerCapture(e.pointerId);
    const moved = (x: PointerEvent) => { for (const y of x.getCoalescedEvents?.().length ? x.getCoalescedEvents() : [x]) move(at(y)); };
    const up = () => { el.removeEventListener('pointermove', moved); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end(); };
    el.addEventListener('pointermove', moved);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const replace = (i: Item) => change(p.items.map((x) => (x.id === i.id ? i : x)));
  const down = (e: PointerEvent) => {
    if (e.button || (e.target as Element).closest('textarea')) return;
    if (writing) return write(null);
    const start = at(e);
    if (tool === 'text') {
      e.preventDefault();
      const t: TextItem = { id: newId(), kind: 'text', x: start[0], y: start[1], size: look.size, color: look.color, text: '', turn: p.turn };
      const [dx, dy] = unturn([0, (-LINE * look.size) / 2], p.turn, 0, 0); // the pointer is in the middle of the line
      change([...p.items, shifted(t, dx, dy)]);
      pick(t.id);
      write(t.id);
      return;
    }
    if (tool === 'draw' || tool === 'marker') {
      const all: Point[] = [start];
      setLine([...all]);
      follow(e, (to) => { const last = all.at(-1)!; if (Math.hypot(to[0] - last[0], to[1] - last[1]) > 0.6 / scale) { all.push(to); setLine([...all]); } }, () => {
        setLine(null);
        change([...p.items, { id: newId(), kind: 'ink', strokes: [tool === 'marker' ? straight(all, look.size) : all], width: look.size, color: look.color, marker: tool === 'marker' }]);
      });
      return;
    }
    const hit = (e.target as Element).closest<SVGElement>('[data-item]')?.dataset.item;
    const item = p.items.find((i) => i.id === hit);
    pick(item?.id ?? null);
    if (!item) return;
    box.current!.focus({ preventScroll: true });
    const bigger = (e.target as Element).closest('[data-corner]');
    let now = item;
    const b = sizeOf(item);
    const from: Point = item.kind === 'ink' ? [b.x, b.y] : [item.x, item.y];
    const long = Math.hypot(b.w, b.h) || 1;
    const grip = Math.hypot(start[0] - from[0], start[1] - from[1]) - long;
    follow(e, (to) => {
      now = bigger ? scaled(item, Math.max(0.05, (Math.hypot(to[0] - from[0], to[1] - from[1]) - grip) / long)) : shifted(item, to[0] - start[0], to[1] - start[1]);
      setHeld(now);
    }, () => { setHeld(null); if (now !== item) replace(now); });
  };
  const items = held ? p.items.map((i) => (i.id === held.id ? held : i)) : p.items;
  const chosen = items.find((i) => i.id === picked);
  const text = items.find((i): i is TextItem => i.id === writing && i.kind === 'text');
  const b = chosen && sizeOf(chosen);
  return (
    <div ref={box} class={`sheet t-${tool}`} data-sheet={p.id} tabIndex={-1} role="group" aria-label={`Page ${number}`} style={{ width: `${(side ? h : w) * scale}px`, height: `${(side ? w : h) * scale}px` }} onPointerDown={down}
      onDblClick={(e) => { const id = (e.target as Element).closest<SVGElement>('[data-item]')?.dataset.item; if (tool === 'pick' && p.items.find((i) => i.id === id)?.kind === 'text') write(id!); }}>
      <div class="flat" style={{ width: `${w * scale}px`, height: `${h * scale}px`, transform: `translate(-50%, -50%) rotate(${p.turn}deg)` }}>
        <Paper doc={doc} n={p.n} scale={scale} />
        <svg viewBox={`0 0 ${w} ${h}`}>
          {items.map((i) => i.id !== writing && <g key={i.id} data-item={i.id}><Drawn i={i} />{tool === 'pick' && <Hold i={i} />}</g>)}
          {line && <Drawn i={{ id: '', kind: 'ink', strokes: [line], width: look.size, color: look.color, marker: tool === 'marker' }} />}
          {chosen && b && !writing && (
            <g data-item={chosen.id} transform={chosen.kind === 'ink' ? undefined : place(chosen)}>
              <rect class={`chosen ${chosen.kind === 'ink' ? 'line' : ''}`} x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} stroke-width={1.5 / scale} rx={3 / scale} />
              <circle data-corner="1" class="corner" cx={b.x + b.w + 4} cy={b.y + b.h + 4} r={7 / scale} stroke-width={2 / scale} />
            </g>
          )}
        </svg>
        {text && (
          <textarea aria-label="Text on the page" spellcheck={false} value={text.text} wrap="off" ref={(el) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } }}
            style={{ left: `${text.x * scale}px`, top: `${text.y * scale}px`, fontSize: `${text.size * scale}px`, lineHeight: LINE, color: text.color, fontFamily: FACE, transform: `rotate(${-text.turn}deg)`, minWidth: `${text.size * scale * 4}px` }}
            onInput={(e) => replace({ ...text, text: e.currentTarget.value })} onBlur={() => write(null)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); write(null); done(); } }} />
        )}
      </div>
    </div>
  );
}

/** A small field to write one's name in, with a mouse, a finger or a pen */
function Sign({ close, use }: { close: () => void; use: (strokes: Point[][]) => void }) {
  const [all, setAll] = useState<Point[][]>([]);
  const box = useRef<SVGSVGElement>(null);
  const on = useRef(false);
  const at = (e: PointerEvent): Point => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  return (
    <div class="cover" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <section role="dialog" aria-label="Your signature" class="ask">
        <h2>Your signature</h2>
        <svg ref={box} class="pad" onPointerDown={(e) => { on.current = true; box.current!.setPointerCapture(e.pointerId); const p = at(e); setAll((x) => [...x, [p]]); }}
          onPointerMove={(e) => { if (!on.current) return; const p = at(e); setAll((x) => [...x.slice(0, -1), [...x.at(-1)!, p]]); }} onPointerUp={() => { on.current = false; }} onPointerCancel={() => { on.current = false; }}>
          <path d={svgPath(all)} fill="none" stroke="#14233b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <p>It is a drawing of your name, as on paper. Dockyard doesn’t keep it. Where the law or a bank asks for a digital signature with a certificate, this isn’t one.</p>
        <div class="row"><button class="calm" onClick={() => setAll([])} disabled={!all.length}>Clear</button><span class="grow" /><button class="calm" ref={(el) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } }} onClick={close}>Cancel</button><button class="main" disabled={!all.length} onClick={() => use(all)}>Put it on the page</button></div>
      </section>
    </div>
  );
}

function Password({ name, wrong, forbids, close, tell }: { name: string; wrong: boolean; forbids: boolean; close: () => void; tell: (word: string) => void }) {
  return (
    <div class="cover" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <form class="ask" aria-label="Password" onSubmit={(e) => { e.preventDefault(); tell(String(new FormData(e.currentTarget).get('word'))); }}>
        <h2>{name} is locked</h2>
        <label for="word">Its password</label>
        <input id="word" name="word" type="password" autocomplete="off" ref={(el) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } }} />
        <p role="alert">{wrong ? 'That isn’t its password.' : forbids ? 'Whoever made it allows no changes without the owner’s password.' : 'The copy that you save won’t have a password.'}</p>
        <div class="row"><span class="grow" /><button type="button" class="calm" onClick={close}>Cancel</button><button class="main">Open it</button></div>
      </form>
    </div>
  );
}

function Editor() {
  const [ready, setReady] = useState<Awaited<ReturnType<Bridge['ready']>> | null>(null);
  const docs = useRef<Doc[]>([]);
  const [pages, setPages] = useState<PageState[]>([]);
  const past = useRef<PageState[][]>([]);
  const future = useRef<PageState[][]>([]);
  const [tool, setTool] = useState<Tool>('pick');
  const [looks, setLooks] = useState(START);
  const [zoom, setZoom] = useState<number | null>(null); // null follows the window
  const [room, setRoom] = useState(800);
  const [picked, pick] = useState<string | null>(null);
  const [writing, write] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [asks, setAsks] = useState<null | 'sign' | { name: string; data: Uint8Array; wrong: boolean; forbids: boolean; then: (d: Doc) => void }>(null);
  const [busy, setBusy] = useState('');
  const [says, say] = useState<{ text: string; file?: boolean } | null>(null);
  const clean = useRef(pages); // the very same list, or an empty window would count as changed and ask before it closes
  const scroll = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const pictures = useRef<HTMLInputElement>(null);

  useEffect(() => { void bridge.dirty(pages !== clean.current); }, [pages]);
  const set = (next: PageState[], quiet = false) => {
    if (!quiet) { past.current = [...past.current.slice(-99), pages]; future.current = []; }
    setPages(next);
  };
  const back = (from: typeof past, to: typeof past) => {
    const was = from.current.at(-1);
    if (!was) return;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, pages];
    write(null);
    setPages(was);
  };
  const undo = () => back(past, future);
  const redo = () => back(future, past);

  const load = async (name: string, data: Uint8Array, then: (d: Doc) => void, password?: string) => {
    setBusy('Opening it');
    try {
      then(await openPdf(name, data, password));
      setAsks(null);
    } catch (e) {
      if (e instanceof Locked) setAsks({ name, data, wrong: Boolean(password), forbids: e.forbids || Boolean(asks && asks !== 'sign' && asks.forbids), then });
      else say({ text: `${name} couldn’t be opened. It may be damaged, or not a PDF.` });
    }
    setBusy('');
  };
  const pagesOf = (d: Doc, doc: number): PageState[] => d.sizes.map((_, n) => ({ id: newId(), doc, n, turn: 0, items: [] }));
  const first = (d: Doc) => {
    docs.current = [d];
    const all = pagesOf(d, 0);
    clean.current = all;
    past.current = [];
    future.current = [];
    setPages(all);
    void bridge.name(d.name);
  };
  const more = (d: Doc) => {
    docs.current = [...docs.current, d];
    setPages((was) => { past.current = [...past.current, was]; future.current = []; return [...was, ...pagesOf(d, docs.current.length - 1)]; });
    say({ text: `${d.name} is at the end. Drag its pages on the left to where you want them.` });
  };
  const take = async (list: File[]) => {
    for (const f of list) {
      const data = new Uint8Array(await f.arrayBuffer());
      await load(f.name, data, docs.current.length ? more : first);
    }
  };

  useEffect(() => {
    void bridge.ready().then((r) => {
      setReady(r);
      if (r.file) void load(r.file.name, r.file.data, first);
      if (r.gone) say({ text: 'That file isn’t there any more.' });
    });
  }, []);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const o = new ResizeObserver(() => setRoom(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, [pages.length > 0]);
  useEffect(() => {
    if (!says || says.file) return;
    const t = setTimeout(() => say(null), 7000);
    return () => clearTimeout(t);
  }, [says]);

  // A text without letters is nothing
  const stopWriting = (id: string | null) => {
    if (!id && writing) setPages((was) => { const next = was.map((p) => (p.items.some((i) => i.id === writing && i.kind === 'text' && !i.text.trim()) ? { ...p, items: p.items.filter((i) => i.id !== writing) } : p)); return next.some((p, i) => p !== was[i]) ? next : was; });
    write(id);
  };
  const widest = Math.max(1, ...pages.map((p) => { const s = docs.current[p.doc]!.sizes[p.n]!; return p.turn % 180 ? s.h : s.w; }));
  const scale = zoom ?? Math.max(0.2, Math.min(2, (room - 64) / widest));
  const zoomBy = (k: number) => setZoom(Math.max(0.2, Math.min(5, scale * k)));
  const here = pages[Math.min(now, pages.length - 1)];
  const found = pages.flatMap((p) => p.items.filter((i) => i.id === picked).map((i) => ({ p, i })))[0];
  const items = (id: string, all: Item[], quiet = false) => set(pages.map((p) => (p.id === id ? { ...p, items: all } : p)), quiet);
  const turn = (id: string, by: number) => set(pages.map((p) => (p.id === id ? { ...p, turn: turned(p.turn, by) } : p)));
  const drop = (id: string) => { if (pages.length > 1) set(pages.filter((p) => p.id !== id)); };
  const remove = () => { if (found) { items(found.p.id, found.p.items.filter((i) => i !== found.i)); pick(null); } };
  const order = pages.map((p) => p.id);
  const sort = useSort<HTMLOListElement>({ flat: false, items: order, drop: (id, before) => { const to = put(order, id, before); set(to.map((x) => pages.find((p) => p.id === x)!)); } });
  const show = (id: string) => document.querySelector(`[data-sheet="${id}"]`)?.scrollIntoView({ block: 'start' });

  /** In the middle of what is in sight of a page */
  const middle = (p: PageState): Point => {
    const r = document.querySelector(`[data-sheet="${p.id}"]`)!.getBoundingClientRect();
    const s = scroll.current!.getBoundingClientRect();
    const y = (Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2;
    return [r.width / 2 / scale, (y - r.top) / scale];
  };
  const add = (p: PageState, i: Item) => { items(p.id, [...p.items, i]); setTool('pick'); pick(i.id); };
  const picture = async (f: File) => {
    if (!here) return;
    const size = docs.current[here.doc]!.sizes[here.n]!;
    const bitmap = await createImageBitmap(f).catch(() => null);
    if (!bitmap) return say({ text: 'That file isn’t a picture that can be read.' });
    // Large photos would make a large file, and nobody sees more than this on paper
    const k = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k))];
    c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
    const src = f.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png');
    const seen = here.turn % 180 ? size.h : size.w;
    const w = Math.min(seen * 0.5, c.width * 0.75);
    const h = (w * c.height) / c.width;
    const m = middle(here);
    const [x, y] = unturn([m[0] - w / 2, m[1] - h / 2], here.turn, size.w, size.h);
    add(here, { id: newId(), kind: 'image', x, y, w, h, src, turn: here.turn });
  };
  const signed = (strokes: Point[][]) => {
    setAsks(null);
    if (!here) return;
    const size = docs.current[here.doc]!.sizes[here.n]!;
    const b = inkBox({ strokes, width: 0 });
    const k = Math.min(170 / Math.max(1, b.w), 70 / Math.max(1, b.h));
    const m = middle(here);
    const at = strokes.map((s) => s.map(([x, y]): Point => unturn([m[0] + (x - b.x - b.w / 2) * k, m[1] + (y - b.y - b.h / 2) * k], here.turn, size.w, size.h)));
    add(here, { id: newId(), kind: 'ink', strokes: at, width: 1.6, color: '#14233b', marker: false } satisfies InkItem);
  };

  const save = async () => {
    if (!pages.length || busy) return;
    stopWriting(null);
    setBusy('Saving a copy');
    try {
      const parts = plan(pages, docs.current.map((d) => d.sizes.length));
      const base = parts?.[0]?.doc ?? 0;
      const data = parts ? await docs.current[base]!.pdf.extractPages(parts.map((t) => ({ document: t.doc === base ? null : docs.current[t.doc]!.data.slice(), includePages: t.pages, pageIndices: t.to }))) : docs.current[0]!.data;
      const made = await bake(data, pages.map((p) => ({ items: p.items.filter((i) => i.kind !== 'text' || i.text.trim()), turn: p.turn, view: docs.current[p.doc]!.sizes[p.n]!.view })), pictured);
      const name = await bridge.save(docs.current[0]!.name, made);
      clean.current = pages;
      void bridge.dirty(false);
      say({ text: `Saved in your Downloads as ${name}. The first file is as it was.`, file: true });
    } catch (e) {
      console.error(e);
      say({ text: 'It couldn’t be saved. Is the disk full, or is the file protected?' });
    }
    setBusy('');
  };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    const does = (f: () => void) => { e.preventDefault(); f(); };
    if (mod && k === 's') return does(() => void save());
    if (asks || !pages.length) return;
    if (mod && k === 'z') return does(e.shiftKey ? redo : undo);
    if (mod && k === 'y') return does(redo);
    if (mod && (k === '=' || k === '+')) return does(() => zoomBy(1.2));
    if (mod && k === '-') return does(() => zoomBy(1 / 1.2));
    if (mod && k === '0') return does(() => setZoom(null));
    if (mod || e.altKey || (e.target as Element).closest('input, textarea')) return;
    if (found && (k === 'backspace' || k === 'delete')) return does(remove);
    if (found && k.startsWith('arrow')) { const n = e.shiftKey ? 10 : 1; const [dx, dy] = { arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] }[k] ?? [0, 0]; const [ox, oy] = unturn([dx!, dy!], found.p.turn, 0, 0); return does(() => items(found.p.id, found.p.items.map((i) => (i === found.i ? shifted(i, ox, oy) : i)))); }
    if (found && k === 'enter' && found.i.kind === 'text' && !(e.target as Element).closest('button')) return does(() => write(found.i.id));
    if (k === 'escape') { pick(null); setTool('pick'); }
    const to = ({ v: 'pick', t: 'text', d: 'draw', h: 'marker' } as Record<string, Tool>)[k];
    if (to) choose(to);
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  const choose = (t: Tool) => { stopWriting(null); pick(null); setTool(t); };

  if (!ready) return null;
  const vars = Object.fromEntries(Object.entries(ready.colors).map(([k, x]) => [`--${k}`, x]));
  const mod = ready.mac ? '⌘' : 'Ctrl+';
  // What is chosen on a page can be changed too, not only what comes next
  const kind: Tool = found ? (found.i.kind === 'text' ? 'text' : found.i.kind === 'ink' ? (found.i.marker ? 'marker' : 'draw') : 'pick') : tool;
  const seen = found && found.i.kind !== 'image' ? { color: found.i.color, size: found.i.kind === 'text' ? found.i.size : found.i.width } : looks[kind];
  const restyle = (x: Partial<{ color: string; size: number }>) => {
    setLooks({ ...looks, [kind]: { ...looks[kind], ...x } });
    if (!found || found.i.kind === 'image') return;
    const i = found.i;
    const next: Item = i.kind === 'text' ? { ...i, color: x.color ?? i.color, size: x.size ?? i.size } : { ...i, color: x.color ?? i.color, width: x.size ?? i.width };
    items(found.p.id, found.p.items.map((y) => (y === i ? next : y)));
  };
  const toolButton = (t: Tool, name: string, key: string) => <button key={t} class={`tool ${tool === t ? 'on' : ''}`} aria-pressed={tool === t} title={`${name} (${key})`} onClick={() => choose(t)}><Icon name={t} /><span>{name}</span></button>;
  return (
    <div class={`editor ${ready.dark ? 'dark' : ''}`} style={vars} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const all = [...(e.dataTransfer?.files ?? [])]; const image = all.find((f) => f.type.startsWith('image/')); if (image && pages.length) void picture(image); else void take(all.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))); }}>
      <input ref={files} type="file" id="pdf-file" class="gone" tabIndex={-1} aria-hidden="true" accept="application/pdf,.pdf" multiple onChange={(e) => { const all = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(all); }} />
      <input ref={pictures} type="file" id="picture-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void picture(f); }} />
      {!pages.length ? (
        <main class="empty">
          <div class="leaf" aria-hidden="true"><Icon name="add" /></div>
          <h1>{busy || 'Open a PDF'}</h1>
          <p>Write on it, draw, highlight and sign. Put its pages in another order, turn them, take some out, or add those of another PDF. It all happens on this computer.</p>
          <button class="main" disabled={Boolean(busy)} onClick={() => files.current!.click()}>Choose a file</button>
          <small>Or drop one here</small>
          {says && <p role="alert" class="wrong">{says.text}</p>}
        </main>
      ) : (
        <>
          <header>
            <div class="group" role="group" aria-label="Tools">{toolButton('pick', 'Select', 'V')}{toolButton('text', 'Text', 'T')}{toolButton('draw', 'Draw', 'D')}{toolButton('marker', 'Highlight', 'H')}
              <button class="tool" title="Put a picture on the page" onClick={() => pictures.current!.click()}><Icon name="image" /><span>Picture</span></button>
              <button class="tool" title="Sign with your hand" onClick={() => { choose('pick'); setAsks('sign'); }}><Icon name="sign" /><span>Sign</span></button>
            </div>
            <span class="grow" />
            <button class="icon" aria-label="Undo" title={`Undo ${mod}Z`} disabled={!past.current.length} onClick={undo}><Icon name="undo" /></button>
            <button class="icon" aria-label="Redo" title={ready.mac ? 'Redo ⇧⌘Z' : 'Redo Ctrl+Y'} disabled={!future.current.length} onClick={redo}><Icon name="redo" /></button>
            <button class="icon" aria-label="Smaller" title={`Smaller ${mod}-`} onClick={() => zoomBy(1 / 1.2)}><Icon name="minus" /></button>
            <button class="zoom" aria-label="As wide as the window" title={`As wide as the window ${mod}0`} onClick={() => setZoom(null)}>{Math.round(scale * 100)}%</button>
            <button class="icon" aria-label="Larger" title={`Larger ${mod}+`} onClick={() => zoomBy(1.2)}><Icon name="plus" /></button>
            <button class="main" disabled={Boolean(busy)} title={`${mod}S`} onClick={() => void save()}>{busy || 'Save a copy'}</button>
          </header>
          <div class="under">
            <nav aria-label="Pages">
              <ol ref={sort.box}>
                {pages.map((p, i) => {
                  const doc = docs.current[p.doc]!;
                  const s = doc.sizes[p.n]!;
                  const side = p.turn % 180 !== 0;
                  const k = 104 / (side ? s.h : s.w);
                  return (
                    <li key={p.id} data-sort={p.id} class={i === now ? 'on' : ''} onPointerDown={(e) => { if (!(e.target as Element).closest('.does')) sort.grab(p.id).onPointerDown(e); }}>
                      <button class="thumb" aria-label={`Go to page ${i + 1}`} title="Drag it to another place, or press Alt and an arrow" aria-current={i === now} onClick={() => show(p.id)}
                        onKeyDown={(e) => { const by = e.altKey ? ({ ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0) : 0; const to = i + by; if (!by || to < 0 || to >= pages.length) return; e.preventDefault(); const all = pages.filter((x) => x !== p); all.splice(to, 0, p); set(all); }}>
                        <span class="small" style={{ width: '104px', height: `${(side ? s.w : s.h) * k}px` }}><span class="flat" style={{ width: `${s.w * k}px`, height: `${s.h * k}px`, transform: `translate(-50%, -50%) rotate(${p.turn}deg)` }}><Paper doc={doc} n={p.n} scale={k} /><svg viewBox={`0 0 ${s.w} ${s.h}`}>{p.items.map((x) => <Drawn key={x.id} i={x} />)}</svg></span></span>
                      </button>
                      <span class="does"><b>{i + 1}</b><button class="icon" aria-label={`Turn page ${i + 1}`} title="Turn it" onClick={() => turn(p.id, 90)}><Icon name="turn" /></button><button class="icon" aria-label={`Take page ${i + 1} out`} title={pages.length > 1 ? 'Take it out' : 'A PDF needs a page'} disabled={pages.length < 2} onClick={() => drop(p.id)}><Icon name="bin" /></button></span>
                    </li>
                  );
                })}
              </ol>
              <button class="calm add" onClick={() => files.current!.click()}><Icon name="plus" />Add another PDF</button>
            </nav>
            <main ref={scroll} onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(Math.exp(-e.deltaY / 220)); } }}
              onScroll={(e) => { const top = e.currentTarget.getBoundingClientRect().top + e.currentTarget.clientHeight / 3; const i = [...e.currentTarget.querySelectorAll('[data-sheet]')].findLastIndex((x) => x.getBoundingClientRect().top <= top); setNow(Math.max(0, i)); }}>
              {pages.map((p, i) => <PageView key={p.id} p={p} doc={docs.current[p.doc]!} number={i + 1} scale={scale} tool={tool} look={looks[tool]} picked={picked} pick={pick} writing={writing} write={stopWriting} done={() => setTool('pick')} change={(all) => items(p.id, all, writing !== null)} />)}
            </main>
            {kind !== 'pick' && (
              <div class="styles" role="group" aria-label="Colour and size">
                {COLORS.map(([name, c]) => <button key={c} class={`dot ${seen.color === c ? 'on' : ''}`} aria-label={name} title={name} aria-pressed={seen.color === c} style={{ background: c }} onClick={() => restyle({ color: c })} />)}
                <i />
                {SIZES[kind].map(([name, n]) => <button key={name} class={`size ${Math.abs(seen.size - n) < 0.05 ? 'on' : ''}`} aria-pressed={Math.abs(seen.size - n) < 0.05} onClick={() => restyle({ size: n })}>{name}</button>)}
                {found && <button class="icon" aria-label="Delete it" title="Delete it" onClick={remove}><Icon name="bin" /></button>}
              </div>
            )}
            {kind === 'pick' && found && <div class="styles"><button class="size" onClick={remove}>Delete it</button></div>}
            {(tool === 'draw' || tool === 'marker') && <p class="warn">To hide something for good, drawing over it isn’t enough: it stays in the file.</p>}
          </div>
          {says && <div class="says" role="status"><span>{says.text}</span>{says.file && <button class="calm" onClick={() => void bridge.show()}>Show it</button>}<button class="icon" aria-label="Close" onClick={() => say(null)}><Icon name="close" /></button></div>}
        </>
      )}
      {asks === 'sign' && <Sign close={() => setAsks(null)} use={signed} />}
      {asks && asks !== 'sign' && <Password name={asks.name} wrong={asks.wrong} forbids={asks.forbids} close={() => setAsks(null)} tell={(word) => void load(asks.name, asks.data, asks.then, word)} />}
    </div>
  );
}
render(<Editor />, document.getElementById('root')!);
