import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { cutPaper, USUAL_CUT } from '../shared/ink.ts';
import { newId } from '../shared/read.ts';
import { type Ink, MOST_PHOTO } from '../shared/signs.ts';
import { put, useSort } from '../ui/sort.ts';
import { bake } from './bake.ts';
import { Drawn, even, Hold, isPlaced, type Look, lookOf, newShape, pictured, place, restyled, sizeOf, Styles, useFaces, Writing } from './items.tsx';
import { type FileOut, LetterBox } from './letter.tsx';
import { LinkIt } from './room.tsx';
import { KeepSign, Sign } from './signs.tsx';
import { type Doc, Locked, openPdf, Paper } from './paper.tsx';
import { type ImageItem, inkBox, type InkItem, type Item, LINE, type PageState, plan, type Point, scaled, shifted, straight, type TextItem, turned, unturn } from './model.ts';

interface Bridge {
  ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean; file: { name: string; data: Uint8Array } | null; gone: boolean }>;
  name(name: string): Promise<void>;
  dirty(on: boolean): Promise<void>;
  save(name: string, data: Uint8Array): Promise<string>;
  show(): Promise<void>;
}
const bridge = (window as unknown as { pdf: Bridge }).pdf;

type Tool = 'pick' | 'text' | 'draw' | 'marker' | 'shape';

const START: Record<Tool, Look> = { pick: { color: '#1a1d1f', size: 14 }, text: { color: '#1a1d1f', size: 14 }, draw: { color: '#1254c4', size: 2 }, marker: { color: '#ffe14d', size: 14 }, shape: { color: '#c8321f', size: 2, shape: 'box', fill: null, dash: false } };
const SIZES: Record<Tool, [string, number][]> = { pick: [], text: [], draw: [['Thin', 1.2], ['Normal', 2], ['Thick', 5]], marker: [['Thin', 8], ['Normal', 14], ['Thick', 24]], shape: [['Thin', 1], ['Normal', 2], ['Thick', 4]] };

const PATHS = {
  pick: 'M4.500 2.800 15 9.600l-4.700 1.100-2.300 4.300Z', text: 'M4 5V3.500h10V5M9 3.500v11M7 14.500h4', draw: 'M3 14c2-6 4-9 5.500-8S6 12 8 12s2.500-3 4-3 .5 3 3 3', shape: 'M2.500 7.500h8v8h-8zM7.500 5.500a4 4 0 1 1 5 5', marker: 'm6 10 5.500-6.500 3 2.500L9 12.500H6zM3 15.500h12',
  image: 'M2.500 4h13v10h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M11.500 7h.01', sign: 'M2.500 12.500c3 0 5-9 7-9s-2.500 9 0 9 2-4 3.500-4 .5 3 2.500 3M2.500 15.500h13', add: 'M5 2.500h5.500L14 6v9.500H5zM9.500 7.500v5M7 10h5',
  undo: 'M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7', redo: 'M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11', turn: 'M14 6.500A5.500 5.500 0 1 0 14.500 10M14.500 3v4h-4', bin: 'M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10', plus: 'M9 4v10M4 9h10', minus: 'M4 9h10', close: 'm5 5 8 8M13 5l-8 8',
};
const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={PATHS[name]} /></svg>;

interface PageProps {
  p: PageState; doc: Doc; number: number; scale: number; tool: Tool; look: Look; faces: number;
  picked: string | null; pick: (id: string | null) => void; change: (items: Item[]) => void; writing: string | null; write: (id: string | null) => void; done: () => void;
}
function PageView({ p, doc, number, scale, tool, look, faces, picked, pick, change, writing, write, done }: PageProps) {
  const { w, h } = doc.sizes[p.n]!;
  const box = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<Point[] | null>(null);
  const [held, setHeld] = useState<Item | null>(null); // while it is moved or scaled
  const side = p.turn % 180 !== 0;
  const at = (e: { clientX: number; clientY: number }): Point => {
    const r = box.current!.getBoundingClientRect();
    return unturn([(e.clientX - r.left) / scale, (e.clientY - r.top) / scale], p.turn, w, h);
  };
  const follow = (e: PointerEvent, move: (to: Point, e: PointerEvent) => void, end: () => void) => {
    const el = box.current!;
    el.setPointerCapture(e.pointerId);
    const moved = (x: PointerEvent) => { for (const y of x.getCoalescedEvents?.().length ? x.getCoalescedEvents() : [x]) move(at(y), y); };
    const up = () => { el.removeEventListener('pointermove', moved); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end(); };
    el.addEventListener('pointermove', moved);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const replace = (i: Item) => change(p.items.map((x) => (x.id === i.id ? i : x)));
  const down = (e: PointerEvent) => {
    if (e.button || (e.target as Element).closest('textarea, .styles')) return;
    if (writing) return write(null);
    const start = at(e);
    if (tool === 'text') {
      e.preventDefault();
      const t: TextItem = { id: newId(), kind: 'text', x: start[0], y: start[1], ...look, text: '', turn: p.turn };
      const [dx, dy] = unturn([0, (-LINE * look.size) / 2], p.turn, 0, 0); // the pointer is in the middle of the line
      change([...p.items, shifted(t, dx, dy)]);
      pick(t.id);
      write(t.id);
      return;
    }
    if (tool === 'shape') {
      let s = newShape(newId(), ...start, look);
      follow(e, (to, x) => { s = { ...s, w: to[0] - start[0], h: to[1] - start[1] }; if (x.shiftKey) s = even(s); setHeld(s); }, () => { setHeld(null); if (Math.hypot(s.w, s.h) > 4) { change([...p.items, s]); pick(s.id); } });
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
    const from: Point = isPlaced(item) || item.kind === 'shape' ? [item.x, item.y] : [b.x, b.y];
    const long = Math.hypot(b.w, b.h) || 1;
    const grip = Math.hypot(start[0] - from[0], start[1] - from[1]) - long;
    follow(e, (to, x) => {
      if (bigger && item.kind === 'shape') { now = { ...item, w: to[0] - item.x, h: to[1] - item.y }; if (x.shiftKey) now = even(now as typeof item); return setHeld(now); }
      now = bigger ? scaled(item, Math.max(0.05, (Math.hypot(to[0] - from[0], to[1] - from[1]) - grip) / long)) : shifted(item, to[0] - start[0], to[1] - start[1]);
      setHeld(now);
    }, () => { setHeld(null); if (now !== item) replace(now); });
  };
  const items = !held ? p.items : p.items.some((i) => i.id === held.id) ? p.items.map((i) => (i.id === held.id ? held : i)) : [...p.items, held];
  const chosen = items.find((i) => i.id === picked);
  const text = items.find((i): i is TextItem => i.id === writing && i.kind === 'text');
  const b = chosen && sizeOf(chosen);
  return (
    <div ref={box} class={`sheet t-${tool}`} data-sheet={p.id} tabIndex={-1} role="group" aria-label={`Page ${number}`} style={{ width: `${(side ? h : w) * scale}px`, height: `${(side ? w : h) * scale}px` }} onPointerDown={down}
      onDblClick={(e) => { const id = (e.target as Element).closest<SVGElement>('[data-item]')?.dataset.item; if (tool === 'pick' && p.items.find((i) => i.id === id)?.kind === 'text') write(id!); }}>
      <div class="flat" style={{ width: `${w * scale}px`, height: `${h * scale}px`, transform: `translate(-50%, -50%) rotate(${p.turn}deg)` }}>
        <Paper doc={doc} n={p.n} scale={scale} />
        <svg viewBox={`0 0 ${w} ${h}`}>
          {items.map((i) => i.id !== writing && <g key={i.id} data-item={i.id}><Drawn i={i} faces={faces} />{tool === 'pick' && <Hold i={i} />}</g>)}
          {line && <Drawn i={{ id: '', kind: 'ink', strokes: [line], width: look.size, color: look.color, marker: tool === 'marker' }} />}
          {chosen && b && !writing && (
            <g data-item={chosen.id} transform={isPlaced(chosen) ? place(chosen) : undefined}>
              <rect class={`chosen ${isPlaced(chosen) ? '' : 'line'}`} x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} stroke-width={1.5 / scale} rx={3 / scale} />
              <circle data-corner="1" class="corner" cx={chosen.kind === 'shape' ? chosen.x + chosen.w : b.x + b.w + 4} cy={chosen.kind === 'shape' ? chosen.y + chosen.h : b.y + b.h + 4} r={7 / scale} stroke-width={2 / scale} />
            </g>
          )}
        </svg>
        {text && <Writing t={text} scale={scale} change={(x) => replace({ ...text, text: x })} stop={(all) => { write(null); if (all) done(); }} />}
      </div>
    </div>
  );
}

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); [c.width, c.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))]; return c; };
/** Without its paper, if there is any. `close` leaves out what is empty around the ink, also of the one with paper */
function withoutPaper(c: HTMLCanvasElement, how: number, close: boolean): { src: string; from: string; w: number; h: number } | null {
  const pen = c.getContext('2d', { willReadFrequently: true })!;
  const made = cutPaper(pen.getImageData(0, 0, c.width, c.height), how);
  if (!made) return null;
  const { x, y, w, h } = close ? made.box : { x: 0, y: 0, w: c.width, h: c.height };
  const [ink, whole] = [canvas(w, h), canvas(w, h)];
  ink.getContext('2d')!.putImageData(new ImageData(made.data, c.width, c.height), -x, -y);
  whole.getContext('2d')!.drawImage(c, -x, -y);
  return { src: ink.toDataURL('image/png'), from: whole.toDataURL('image/jpeg', 0.92), w, h };
}

/** What can be done with a picture: without its paper, a signature lies on the page as if it was written there */
function Paperless({ i, cut, keep, remove }: { i: ImageItem; cut: (i: ImageItem, how: number | null) => Promise<unknown>; keep: () => void; remove: () => void }) {
  const [how, setHow] = useState(i.cut?.how ?? USUAL_CUT);
  const [busy, setBusy] = useState(false);
  const does = (x: number | null) => { setBusy(true); setTimeout(() => void cut(i, x).finally(() => setBusy(false)), 20); };
  useEffect(() => { if (i.cut) setHow(i.cut.how); }, [i.cut?.how]);
  return (
    <div class="styles" role="group" aria-label="The picture">
      <button type="button" class={`size ${i.cut ? 'on' : ''}`} aria-pressed={Boolean(i.cut)} disabled={busy} title="For something written on paper: only the ink stays" onClick={() => does(i.cut ? null : how)}>{busy ? 'One moment' : 'Remove the paper'}</button>
      {i.cut && <label class="much">How much<input type="range" min={0} max={100} step={5} value={Math.round(how * 100)} aria-valuetext={`${Math.round(how * 100)} percent`} disabled={busy} onInput={(e) => setHow(Number(e.currentTarget.value) / 100)} onChange={(e) => does(Number(e.currentTarget.value) / 100)} /></label>}
      {(i.cut || i.sign) && <button type="button" class="size keep_" disabled={busy} title="As a signature, locked with a password. With sync also on your other computers" onClick={keep}>Keep it for next time</button>}
      <i /><button type="button" class="icon" aria-label="Delete it" title="Delete it" onClick={remove}><Icon name="bin" /></button>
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
  const [asks, setAsks] = useState<null | 'sign' | { keep: Ink } | { name: string; data: Uint8Array; wrong: boolean; forbids: boolean; then: (d: Doc) => void }>(null);
  const [busy, setBusy] = useState('');
  const [says, say] = useState<{ text: string; file?: boolean } | null>(null);
  const clean = useRef(pages); // the very same list, or an empty window would count as changed and ask before it closes
  const scroll = useRef<HTMLDivElement>(null);
  const faces = useFaces();
  const files = useRef<HTMLInputElement>(null);
  const pictures = useRef<HTMLInputElement>(null);
  /** The next picture is of a signature */
  const signs = useRef(false);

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
      if (e instanceof Locked) setAsks({ name, data, wrong: Boolean(password), forbids: e.forbids || Boolean(asks && asks !== 'sign' && 'forbids' in asks && asks.forbids), then });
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
  const picture = async (f: File, sign = false) => {
    if (!here) return;
    const size = docs.current[here.doc]!.sizes[here.n]!;
    const bitmap = await createImageBitmap(f).catch(() => null);
    if (!bitmap) return say({ text: 'That file isn’t a picture that can be read.' });
    // Large photos would make a large file, and nobody sees more than this on paper
    const k = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const c = canvas(bitmap.width * k, bitmap.height * k);
    c.getContext('2d', { willReadFrequently: true })!.drawImage(bitmap, 0, 0, c.width, c.height);
    const ink = sign ? withoutPaper(c, USUAL_CUT, true) : null;
    if (sign && !ink) say({ text: 'There was no paper to take away from that picture, so it is as it was. You can still keep it for next time.' });
    const src = ink?.src ?? (f.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png'));
    const [wide, high] = ink ? [ink.w, ink.h] : [c.width, c.height];
    const seen = here.turn % 180 ? size.h : size.w;
    const w = sign ? Math.min(170, (80 * wide) / high) : Math.min(seen * 0.5, wide * 0.75);
    const h = (w * high) / wide;
    const m = middle(here);
    const [x, y] = unturn([m[0] - w / 2, m[1] - h / 2], here.turn, size.w, size.h);
    add(here, { id: newId(), kind: 'image', x, y, w, h, src, turn: here.turn, ...(ink ? { cut: { from: ink.from, how: USUAL_CUT } } : {}), ...(sign ? { sign: true } : {}) });
    if (ink) say({ text: 'To sign with it again, choose “Keep it for next time” above.' });
  };
  /** Takes the paper of a picture away, more or less of it, or puts it back with `null` */
  const cut = async (i: ImageItem, how: number | null) => {
    const { cut: was, ...plain } = i;
    const put = (next: ImageItem) => setPages((now) => { const all = now.map((p) => (p.items.includes(i) ? { ...p, items: p.items.map((x) => (x === i ? next : x)) } : p)); past.current = [...past.current.slice(-99), now]; future.current = []; return all; });
    if (how === null) return was && put({ ...plain, src: was.from });
    const image = new Image();
    image.src = was?.from ?? i.src;
    await image.decode();
    const c = canvas(image.naturalWidth, image.naturalHeight);
    c.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0);
    const made = withoutPaper(c, how, false);
    if (!made) return say({ text: was ? 'Nothing would be left with that much taken away.' : 'There is no paper to take away from this picture. It works for something written or drawn on paper.' });
    put({ ...plain, src: made.src, cut: { from: was?.from ?? i.src, how } });
  };
  /** Large ones are made smaller: on paper a signature is no wider than a hand */
  const keepCut = async (i: ImageItem) => {
    const image = new Image();
    image.src = i.src;
    await image.decode();
    // It also goes through the sync, so one that has a lot in it is made smaller still
    for (let k = Math.min(1, 1000 / image.naturalWidth, 600 / image.naturalHeight); ; k *= 0.8) {
      const c = canvas(image.naturalWidth * k, image.naturalHeight * k);
      c.getContext('2d')!.drawImage(image, 0, 0, c.width, c.height);
      const src = c.toDataURL('image/png');
      if (src.length <= MOST_PHOTO || c.width < 100) return setAsks({ keep: { kind: 'image', src, w: c.width, h: c.height } });
    }
  };
  const signed = (ink: Ink) => {
    setAsks(null);
    if (!here) return;
    const size = docs.current[here.doc]!.sizes[here.n]!;
    if (ink.kind === 'image') {
      const w = Math.min(170, (80 * ink.w) / ink.h);
      const h = (w * ink.h) / ink.w;
      const m = middle(here);
      const [x, y] = unturn([m[0] - w / 2, m[1] - h / 2], here.turn, size.w, size.h);
      return add(here, { id: newId(), kind: 'image', x, y, w, h, src: ink.src, turn: here.turn });
    }
    const { strokes } = ink;
    const b = inkBox({ strokes, width: 0 });
    const k = Math.min(170 / Math.max(1, b.w), 70 / Math.max(1, b.h));
    const m = middle(here);
    const at = strokes.map((s) => s.map(([x, y]): Point => unturn([m[0] + (x - b.x - b.w / 2) * k, m[1] + (y - b.y - b.h / 2) * k], here.turn, size.w, size.h)));
    add(here, { id: newId(), kind: 'ink', strokes: at, width: 1.6, color: '#14233b', marker: false } satisfies InkItem);
  };

  /** All of it as one file, with what was changed */
  const whole = async (): Promise<Uint8Array> => {
    const parts = plan(pages, docs.current.map((d) => d.sizes.length));
    const base = parts?.[0]?.doc ?? 0;
    const data = parts ? await docs.current[base]!.pdf.extractPages(parts.map((t) => ({ document: t.doc === base ? null : docs.current[t.doc]!.data.slice(), includePages: t.pages, pageIndices: t.to }))) : docs.current[0]!.data;
    return bake(data, pages.map((p) => ({ items: p.items.filter((i) => i.kind !== 'text' || i.text.trim()), turn: p.turn, view: docs.current[p.doc]!.sizes[p.n]!.view })), pictured);
  };
  const [letter, setLetter] = useState<FileOut[] | null>(null);
  const mail = async () => {
    if (!pages.length || busy) return;
    stopWriting(null);
    setBusy('One moment');
    try { const file = docs.current[0]!.name.replace(/\.pdf$/i, ''); setLetter([{ name: `${file}.pdf`, data: new Uint8Array(await whole()) }]); } catch (e) { console.error(e); say({ text: 'That didn’t work. Is the file protected?' }); }
    setBusy('');
  };
  const save = async () => {
    if (!pages.length || busy) return;
    stopWriting(null);
    setBusy('Saving a copy');
    try {
      const made = await whole();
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
    const to = ({ v: 'pick', t: 'text', d: 'draw', h: 'marker', s: 'shape' } as Record<string, Tool>)[k];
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
  const kind: Tool = found ? (found.i.kind === 'ink' ? (found.i.marker ? 'marker' : 'draw') : found.i.kind === 'image' ? 'pick' : found.i.kind) : tool;
  const seen = (found && lookOf(found.i)) ?? looks[kind];
  const restyle = (x: Partial<Look>) => {
    setLooks({ ...looks, [kind]: { ...looks[kind], ...x } });
    if (found) items(found.p.id, found.p.items.map((y) => (y === found.i ? restyled(y, x) : y)));
  };
  const toolButton = (t: Tool, name: string, key: string) => <button key={t} class={`tool ${tool === t ? 'on' : ''}`} aria-pressed={tool === t} title={`${name} (${key})`} onClick={() => choose(t)}><Icon name={t} /><span>{name}</span></button>;
  return (
    <div class={`editor ${ready.dark ? 'dark' : ''}`} style={vars} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const all = [...(e.dataTransfer?.files ?? [])]; const image = all.find((f) => f.type.startsWith('image/')); if (image && pages.length) void picture(image); else void take(all.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))); }}>
      {letter && <LetterBox start={{ to: [], subject: letter[0]!.name.replace(/\.pdf$/, ''), text: 'Hello,\n\nHere is the document.\n\nBest wishes' }} files={letter} close={() => setLetter(null)} sent={(to) => { setLetter(null); say({ text: `It is on its way to ${to}` }); }} />}
      <input ref={files} type="file" id="pdf-file" class="gone" tabIndex={-1} aria-hidden="true" accept="application/pdf,.pdf" multiple onChange={(e) => { const all = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(all); }} />
      <input ref={pictures} type="file" id="picture-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; const sign = signs.current; signs.current = false; if (f) { setAsks(null); void picture(f, sign); } }} />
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
            <div class="group" role="group" aria-label="Tools">{toolButton('pick', 'Select', 'V')}{toolButton('text', 'Text', 'T')}{toolButton('draw', 'Draw', 'D')}{toolButton('marker', 'Highlight', 'H')}{toolButton('shape', 'Shape', 'S')}
              <button class="tool" title="Put a picture on the page" onClick={() => { signs.current = false; pictures.current!.click(); }}><Icon name="image" /><span>Picture</span></button>
              <button class="tool" title="Sign with your hand" onClick={() => { choose('pick'); setAsks('sign'); }}><Icon name="sign" /><span>Sign</span></button>
            </div>
            <span class="grow" />
            <button class="icon" aria-label="Undo" title={`Undo ${mod}Z`} disabled={!past.current.length} onClick={undo}><Icon name="undo" /></button>
            <button class="icon" aria-label="Redo" title={ready.mac ? 'Redo ⇧⌘Z' : 'Redo Ctrl+Y'} disabled={!future.current.length} onClick={redo}><Icon name="redo" /></button>
            <button class="icon" aria-label="Smaller" title={`Smaller ${mod}-`} onClick={() => zoomBy(1 / 1.2)}><Icon name="minus" /></button>
            <button class="zoom" aria-label="As wide as the window" title={`As wide as the window ${mod}0`} onClick={() => setZoom(null)}>{Math.round(scale * 100)}%</button>
            <button class="icon" aria-label="Larger" title={`Larger ${mod}+`} onClick={() => zoomBy(1.2)}><Icon name="plus" /></button>
            <button class="icon" aria-label="Send it by email" title="Send it by email" disabled={Boolean(busy)} onClick={() => void mail()}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.500 4.500h13v9.500h-13zM2.500 5l6.500 5 6.500-5" /></svg></button>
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
                        <span class="small" style={{ width: '104px', height: `${(side ? s.w : s.h) * k}px` }}><span class="flat" style={{ width: `${s.w * k}px`, height: `${s.h * k}px`, transform: `translate(-50%, -50%) rotate(${p.turn}deg)` }}><Paper doc={doc} n={p.n} scale={k} /><svg viewBox={`0 0 ${s.w} ${s.h}`}>{p.items.map((x) => <Drawn key={x.id} i={x} faces={faces} />)}</svg></span></span>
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
              {pages.map((p, i) => <PageView key={p.id} p={p} doc={docs.current[p.doc]!} number={i + 1} scale={scale} tool={tool} faces={faces} look={looks[tool]} picked={picked} pick={pick} writing={writing} write={stopWriting} done={() => setTool('pick')} change={(all) => items(p.id, all, writing !== null)} />)}
            </main>
            {kind !== 'pick' && (
              <Styles kind={kind} look={seen} sizes={SIZES[kind]} set={restyle}>{found && <button type="button" class="icon" aria-label="Delete it" title="Delete it" onClick={remove}><Icon name="bin" /></button>}</Styles>
            )}
            {kind === 'pick' && found?.i.kind === 'image' && <Paperless key={found.i.id} i={found.i} cut={cut} keep={() => void keepCut(found.i as ImageItem)} remove={remove} />}
            {(tool === 'draw' || tool === 'marker') && <p class="warn">To hide something for good, drawing over it isn’t enough: it stays in the file.</p>}
          </div>
          {says && <div class="says" role="status"><span>{says.text}</span>{says.file && <><button class="calm" onClick={() => void bridge.show()}>Show it</button><LinkIt say={say} /></>}<button class="icon" aria-label="Close" onClick={() => say(null)}><Icon name="close" /></button></div>}
        </>
      )}
      {asks === 'sign' && <Sign close={() => setAsks(null)} use={signed} photo={() => { signs.current = true; pictures.current!.click(); }} />}
      {asks && asks !== 'sign' && 'keep' in asks && <KeepSign ink={asks.keep} close={() => setAsks(null)} done={() => { setAsks(null); say({ text: 'It is kept. Next time it is under Sign.' }); }} />}
      {asks && asks !== 'sign' && 'then' in asks && <Password name={asks.name} wrong={asks.wrong} forbids={asks.forbids} close={() => setAsks(null)} tell={(word) => void load(asks.name, asks.data, asks.then, word)} />}
    </div>
  );
}
render(<Editor />, document.getElementById('root')!);
