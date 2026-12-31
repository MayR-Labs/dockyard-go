import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { newId } from '../shared/read.ts';
import { Colour } from '../ui/colour.tsx';
import { Drawn, even, Hold, type Look, lookOf, newShape, pictured, restyled, Styles, textSize, useFaces, Writing } from './items.tsx';
import { type Box, faceOf, type Item, LINE, type Point, scaled, shifted, straight } from './model.ts';
import { around, boxOf, inside, readScene, rubbed, type Scene, thinner } from './scene.ts';

const { pdf: room, board } = window as unknown as {
  pdf: { ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean }>; show(): Promise<void>; close(): Promise<void> };
  board: { load(): Promise<unknown>; keep(s: Scene): Promise<void>; save(kind: string, data: Uint8Array | string): Promise<string>; copy(png: Uint8Array): Promise<void> };
};
type Tool = 'pick' | 'draw' | 'marker' | 'shape' | 'text' | 'rub' | 'hand';
type Kind = 'draw' | 'marker' | 'shape' | 'text';
const START: Record<Kind, Look> = { draw: { color: '#1a1d1f', size: 3 }, marker: { color: '#ffe14d', size: 20 }, shape: { color: '#1254c4', size: 3, shape: 'box', fill: null, dash: false }, text: { color: '#1a1d1f', size: 28, face: 'hand' } };
const SIZES: Record<Kind, [string, number][]> = { draw: [['Thin', 1.5], ['Normal', 3], ['Thick', 7]], marker: [['Thin', 12], ['Normal', 20], ['Thick', 34]], shape: [['Thin', 1.5], ['Normal', 3], ['Thick', 6]], text: [] };
const PATHS = {
  pick: 'M4.500 2.800 15 9.600l-4.700 1.100-2.300 4.300Z', draw: 'M3 15.200l.8-3.400L12 3.600a1.800 1.800 0 0 1 2.600 2.600L6.400 14.400zM10.500 5.100l2.600 2.600', marker: 'm6 10 5.500-6.500 3 2.500L9 12.500H6zM3 15.500h12', shape: 'M2.500 7.500h8v8h-8zM7.500 5.500a4 4 0 1 1 5 5', text: 'M4 5V3.500h10V5M9 3.500v11M7 14.500h4', rub: 'M7 15h8M3.300 11.300l6.900-7a1.700 1.700 0 0 1 2.400 0l2.600 2.600a1.700 1.700 0 0 1 0 2.400L9.500 15H6.800l-3.500-3.500zM7 7.500l5 5',
  hand: 'M5.500 9.500V5a1.200 1.200 0 0 1 2.400 0v3V3.600a1.200 1.200 0 0 1 2.400 0V8 4.600a1.200 1.200 0 0 1 2.400 0V9.500 7a1.100 1.100 0 0 1 2.200 0v4c0 3-1.800 4.700-4.600 4.700-2.500 0-3.500-1-4.600-2.900L3.600 9.900a1.100 1.100 0 0 1 1.900-1.100z', image: 'M3 3.500h12v11H3zM3 12l3.500-3.500 3 3 2-2L15 13M6.500 6.500h.01',
  undo: 'M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7', redo: 'M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11', bin: 'M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10', plus: 'M9 4v10M4 9h10', minus: 'M4 9h10', close: 'm5 5 8 8M13 5l-8 8', twice: 'M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3', front: 'M9 14V4M5 8l4-4 4 4', back: 'M9 4v10M5 10l4 4 4-4',
};
const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d={PATHS[name]} /></svg>;
interface View { x: number; y: number; k: number }
const size = (t: Parameters<typeof textSize>[0]) => textSize(t);
const boxes = (i: Item) => boxOf(i, size);

/** The typefaces that Dockyard brings go along in the drawing. Anywhere else they may not be there */
async function facesFor(items: Item[]): Promise<string> {
  const used = new Set(items.flatMap((i) => (i.kind === 'text' && !faceOf(i).pdf ? [i.face!] : [])));
  const files = { round: ['round', 'Nunito', '200 1000'], hand: ['hand', 'Caveat', '400 700'] } as const;
  const ranges = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122', 'latin-ext': 'U+0100-02BA,U+0300-0304,U+0323,U+0329,U+1E00-1EFF,U+20A0-20AB' };
  const all = await Promise.all([...used].flatMap((f) => Object.entries(ranges).map(async ([set, range]) => {
    const [file, name, weight] = files[f as 'round' | 'hand'];
    const data = new Uint8Array(await (await fetch(`${file}-${set}.woff2`)).arrayBuffer());
    let text = '';
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
    return `@font-face{font-family:${name};src:url(data:font/woff2;base64,${btoa(text)}) format("woff2");font-weight:${weight};unicode-range:${range}}`;
  })));
  return all.join('');
}
/** Everything that is on the board, with a small edge around it */
async function svgOf({ items, paper }: Scene): Promise<{ svg: string; w: number; h: number }> {
  const b = around(items.map(boxes))!;
  const [x, y, w, h] = [Math.floor(b.x - 24), Math.floor(b.y - 24), Math.ceil(b.w + 48), Math.ceil(b.h + 48)];
  const box = document.createElement('div');
  render(<svg xmlns="http://www.w3.org/2000/svg" viewBox={`${x} ${y} ${w} ${h}`} width={w} height={h}>{paper && <rect x={x} y={y} width={w} height={h} fill={paper} />}{items.map((i) => <Drawn key={i.id} i={i} />)}</svg>, box);
  const el = box.querySelector('svg')!;
  const fonts = await facesFor(items);
  if (fonts) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'style'); s.textContent = fonts; el.prepend(s); }
  const svg = new XMLSerializer().serializeToString(el);
  render(null, box);
  return { svg, w, h };
}
async function pngOf(s: Scene): Promise<Uint8Array> {
  // A typeface that is inside a picture may come too late, and then its letters are missing. So these are drawn before
  const items = await Promise.all(s.items.map(async (i): Promise<Item> => { if (i.kind !== 'text' || faceOf(i).pdf) return i; const { src, w, h } = await pictured(i); return { id: i.id, kind: 'image', x: i.x, y: i.y, w, h, src, turn: 0 }; }));
  const { svg, w, h } = await svgOf({ ...s, items });
  const k = Math.min(2, 8000 / Math.max(w, h));
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await image.decode();
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(w * k), Math.round(h * k)];
  c.getContext('2d')!.drawImage(image, 0, 0, c.width, c.height);
  URL.revokeObjectURL(image.src);
  return new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((x) => (x ? done(x) : no(new Error('It is too large'))), 'image/png'))).arrayBuffer());
}

function Board() {
  const [ready, setReady] = useState<Awaited<ReturnType<typeof room.ready>> | null>(null);
  const [scene, setScene] = useState<Scene>({ items: [], paper: '#ffffff' });
  const past = useRef<Scene[]>([]);
  const future = useRef<Scene[]>([]);
  const [tool, setTool] = useState<Tool>('draw');
  const [looks, setLooks] = useState(START);
  const [picked, pick] = useState<string[]>([]);
  const [writing, setWriting] = useState<string | null>(null);
  const [held, setHeld] = useState<Map<string, Item | null> | null>(null); // while it is moved, scaled, drawn or rubbed out
  const [frame, setFrame] = useState<Box | null>(null);
  const [at, setAt] = useState<View>({ x: 0, y: 0, k: 1 });
  const [says, say] = useState<{ text: string; file?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [space, setSpace] = useState(false);
  const faces = useFaces();
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const now = useRef(scene);
  now.current = scene;
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const loaded = useRef(false);

  const fit = (items = now.current.items) => {
    const b = around(items.map(boxes));
    const r = box.current!.getBoundingClientRect();
    if (!b) return setAt({ x: 0, y: 0, k: 1 });
    const k = Math.max(0.1, Math.min(1, (r.width - 80) / b.w, (r.height - 160) / b.h));
    setAt({ k, x: r.width / 2 - (b.x + b.w / 2) * k, y: (r.height - 60) / 2 - (b.y + b.h / 2) * k });
  };
  useEffect(() => { void Promise.all([room.ready(), board.load()]).then(([r, s]) => { const all = readScene(s); setReady(r); setScene(all); loaded.current = true; if (all.items.length) requestAnimationFrame(() => fit(all.items)); }); }, []);
  // It is kept by itself, and is there again the next time
  const keep = (): Promise<boolean> => { clearTimeout(later.current); later.current = undefined; return board.keep(now.current).then(() => true, (e: unknown) => { console.error(e); later.current = setTimeout(keep, 20_000); say({ text: 'The drawing couldn’t be saved. Is the disk full, or are there very many pictures in it?' }); return false; }); };
  // At once, and not after the next picture of the screen: somebody may close it before that
  useLayoutEffect(() => { if (!loaded.current) return; clearTimeout(later.current); later.current = setTimeout(keep, 600); }, [scene]);
  useEffect(() => { const f = () => { if (later.current) void keep(); }; Object.assign(window, { leave: () => (later.current ? keep() : undefined) }); window.addEventListener('blur', f); return () => { window.removeEventListener('blur', f); }; }, []);
  useEffect(() => { if (!says || says.file) return; const t = setTimeout(() => say(null), 6000); return () => clearTimeout(t); }, [says]);

  const set = (next: Partial<Scene>, quiet = false) => {
    if (!quiet) { past.current = [...past.current.slice(-199), now.current]; future.current = []; }
    setScene({ ...now.current, ...next });
  };
  const back = (from: typeof past, to: typeof past) => {
    const was = from.current.at(-1);
    if (!was) return;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, scene];
    setWriting(null);
    pick(picked.filter((id) => was.items.some((i) => i.id === id)));
    setScene(was);
  };
  const [undo, redo] = [() => back(past, future), () => back(future, past)];
  const write = (id: string | null) => {
    if (!id && writing) { const left = now.current.items.filter((i) => i.id !== writing || i.kind !== 'text' || i.text.trim()); if (left.length !== now.current.items.length) { set({ items: left }, true); pick([]); } }
    setWriting(id);
  };
  const choose = (t: Tool) => { write(null); pick([]); setTool(t); };

  const where = (e: { clientX: number; clientY: number }): Point => { const r = box.current!.getBoundingClientRect(); return [(e.clientX - r.left - at.x) / at.k, (e.clientY - r.top - at.y) / at.k]; };
  const zoom = (k: number, x?: number, y?: number) => setAt((a) => { const r = box.current!.getBoundingClientRect(); const [cx, cy] = [x === undefined ? r.width / 2 : x - r.left, y === undefined ? r.height / 2 : y - r.top]; const n = Math.max(0.1, Math.min(8, a.k * k)); return { k: n, x: cx - ((cx - a.x) * n) / a.k, y: cy - ((cy - a.y) * n) / a.k }; });
  const follow = (e: PointerEvent, move: (to: Point, e: PointerEvent) => void, end: () => void) => {
    const el = box.current!;
    el.setPointerCapture(e.pointerId);
    const moved = (x: PointerEvent) => { for (const y of x.getCoalescedEvents?.().length ? x.getCoalescedEvents() : [x]) move(where(y), y); };
    const up = () => { el.removeEventListener('pointermove', moved); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end(); };
    el.addEventListener('pointermove', moved);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const settle = (all: Map<string, Item | null>) => { setHeld(null); set({ items: [...now.current.items.flatMap((i) => { const x = all.get(i.id); return x === null ? [] : [x ?? i]; }), ...[...all].filter(([id, x]) => x && !now.current.items.some((i) => i.id === id)).map(([, x]) => x!)] }); };

  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest('textarea')) return;
    if (e.button === 1 || tool === 'hand' || space) {
      e.preventDefault();
      const [x, y] = [e.clientX - at.x, e.clientY - at.y];
      return follow(e, (_, m) => setAt((a) => ({ ...a, x: m.clientX - x, y: m.clientY - y })), () => {});
    }
    if (e.button) return;
    box.current!.focus({ preventScroll: true });
    if (writing) return write(null);
    const start = where(e);
    if (tool === 'text') {
      e.preventDefault();
      const t: Item = { id: newId(), kind: 'text', x: start[0], y: start[1] - (LINE * looks.text.size) / 2, ...looks.text, text: '', turn: 0 };
      set({ items: [...scene.items, t] });
      pick([t.id]);
      return setWriting(t.id);
    }
    if (tool === 'shape') {
      let s = newShape(newId(), ...start, looks.shape);
      return follow(e, (to, x) => { s = { ...s, w: to[0] - start[0], h: to[1] - start[1] }; if (x.shiftKey) s = even(s); setHeld(new Map([[s.id, s]])); }, () => { if (Math.hypot(s.w, s.h) * at.k > 4) settle(new Map([[s.id, s]])); else setHeld(null); });
    }
    if (tool === 'draw' || tool === 'marker') {
      const l = looks[tool];
      const all: Point[] = [start];
      const made = (p: Point[]): Item => ({ id: 'new', kind: 'ink', strokes: [p], width: l.size, color: l.color, marker: tool === 'marker' });
      setHeld(new Map([['new', made([...all])]]));
      return follow(e, (to, x) => { const last = all.at(-1)!; if (x.shiftKey) all.splice(1, all.length, to); else if (Math.hypot(to[0] - last[0], to[1] - last[1]) > 0.8 / at.k) all.push(to); setHeld(new Map([['new', made([...all])]])); }, () => {
        const p = thinner(all, 0.35 / at.k);
        const id = newId();
        settle(new Map([[id, { ...made(tool === 'marker' ? straight(p, l.size) : p), id }]]));
      });
    }
    if (tool === 'rub') {
      const gone = new Map<string, Item | null>();
      const rub = (p: Point) => { let any = false; for (const i of now.current.items) { const x = gone.has(i.id) ? gone.get(i.id)! : i; if (!x) continue; const y = rubbed(x, p, 8 / at.k, size); if (y !== x) { gone.set(i.id, y); any = true; } } if (any) setHeld(new Map(gone)); };
      rub(start);
      return follow(e, rub, () => { if (gone.size) settle(gone); });
    }
    const hit = (e.target as Element).closest<SVGElement>('[data-item]')?.dataset.item;
    const corner = (e.target as Element).closest('[data-corner]');
    if (!hit && !corner) {
      // A frame around what is meant
      const old = e.shiftKey ? picked : [];
      pick(old);
      let f: Box | null = null;
      return follow(e, (to) => { f = { x: Math.min(start[0], to[0]), y: Math.min(start[1], to[1]), w: Math.abs(to[0] - start[0]), h: Math.abs(to[1] - start[1]) }; setFrame(f); pick([...new Set([...old, ...now.current.items.filter((i) => inside(boxes(i), f!)).map((i) => i.id)])]); }, () => setFrame(null));
    }
    if (e.shiftKey && hit && !corner) return pick(picked.includes(hit) ? picked.filter((x) => x !== hit) : [...picked, hit]);
    const ids = corner || (hit && picked.includes(hit)) ? picked : [hit!];
    pick(ids);
    const all = scene.items.filter((i) => ids.includes(i.id));
    const b = around(all.map(boxes))!;
    const one = all.length === 1 ? all[0]! : null;
    let next: Map<string, Item> | null = null;
    const copy = e.altKey && !corner;
    const fresh = new Map(all.map((i) => [i.id, copy ? newId() : i.id]));
    follow(e, (to, x) => {
      let [dx, dy] = [to[0] - start[0], to[1] - start[1]];
      if (!next && Math.hypot(dx, dy) * at.k < 3) return;
      if (corner && one?.kind === 'shape') { const s = { ...one, w: to[0] - one.x, h: to[1] - one.y }; next = new Map([[one.id, x.shiftKey ? even(s) : s]]); }
      else if (corner) { const k = Math.max(0.05, Math.max((to[0] - b.x) / Math.max(b.w, 1), (to[1] - b.y) / Math.max(b.h, 1))); next = new Map(all.map((i) => { const o = boxes(i); const s = scaled(i, k); const p = boxes(s); return [i.id, shifted(s, b.x + (o.x - b.x) * k - p.x, b.y + (o.y - b.y) * k - p.y)]; })); }
      else { if (x.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } next = new Map(all.map((i) => [fresh.get(i.id)!, { ...shifted(i, dx, dy), id: fresh.get(i.id)! }])); }
      setHeld(next);
    }, () => { if (next) { settle(next); pick([...next.keys()]); } });
  };

  const chosen = scene.items.filter((i) => picked.includes(i.id));
  const change = (f: (i: Item) => Item) => set({ items: scene.items.map((i) => (picked.includes(i.id) ? f(i) : i)) });
  const remove = () => { if (chosen.length) { set({ items: scene.items.filter((i) => !picked.includes(i.id)) }); pick([]); } };
  const twice = () => { if (!chosen.length) return; const more = chosen.map((i) => ({ ...shifted(i, 18, 18), id: newId() })); set({ items: [...scene.items, ...more] }); pick(more.map((i) => i.id)); };
  const layer = (front: boolean) => { const rest = scene.items.filter((i) => !picked.includes(i.id)); set({ items: front ? [...rest, ...chosen] : [...chosen, ...rest] }); };
  const picture = async (f: File) => {
    const bitmap = await createImageBitmap(f).catch(() => null);
    if (!bitmap) return say({ text: 'That file isn’t a picture that can be read.' });
    const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k))];
    c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
    const r = box.current!.getBoundingClientRect();
    const w = Math.min((r.width * 0.5) / at.k, c.width / at.k);
    const h = (w * c.height) / c.width;
    const m = where({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    const src = f.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.88) : c.toDataURL('image/png');
    if (now.current.items.reduce((n, x) => n + (x.kind === 'image' ? x.src.length : 0), src.length) > 50_000_000) return say({ text: 'There is no room for more pictures on this board. Take one away first.' });
    const i: Item = { id: newId(), kind: 'image', x: m[0] - w / 2, y: m[1] - h / 2, w, h, src, turn: 0 };
    set({ items: [...now.current.items, i] });
    setTool('pick');
    pick([i.id]);
  };
  const does = async (f: () => Promise<{ text: string; file?: boolean }>) => { if (busy || !scene.items.length) return; write(null); setBusy(true); try { say(await f()); } catch (e) { console.error(e); say({ text: 'That didn’t work. Is the disk full?' }); } setBusy(false); };
  const save = (kind: 'png' | 'svg') => does(async () => ({ text: `Saved in your Downloads as ${await board.save(kind, kind === 'png' ? await pngOf(now.current) : (await svgOf(now.current)).svg)}.`, file: true }));
  const copy = () => does(async () => { await board.copy(await pngOf(now.current)); return { text: 'Copied as a picture.' }; });

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    const run = (f: () => unknown) => { e.preventDefault(); void f(); };
    if (mod && k === 's') return run(() => save('png'));
    if ((e.target as Element).closest('input, textarea, select')) return;
    if (mod && k === 'z') return run(e.shiftKey ? redo : undo);
    if (mod && k === 'y') return run(redo);
    if (mod && k === 'a') return run(() => { setTool('pick'); pick(scene.items.map((i) => i.id)); });
    if (mod && k === 'd') return run(twice);
    if (mod && k === 'c' && !getSelection()?.toString()) return run(copy);
    if (mod && (k === '=' || k === '+')) return run(() => zoom(1.25));
    if (mod && k === '-') return run(() => zoom(0.8));
    if (mod && k === '0') return run(() => fit());
    if (mod || e.altKey) return;
    if (k === ' ' && !(e.target as Element).closest('button')) { e.preventDefault(); return setSpace(true); }
    if (k === 'backspace' || k === 'delete') return run(remove);
    if (k === 'escape') return pick([]);
    if (k === ']' || k === '[') return run(() => layer(k === ']'));
    if (chosen.length && k.startsWith('arrow')) { const n = e.shiftKey ? 20 : 2; const [dx, dy] = ({ arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] } as Record<string, [number, number]>)[k]!; return run(() => change((i) => shifted(i, dx, dy))); }
    if (k === 'enter' && chosen.length === 1 && chosen[0]!.kind === 'text' && !(e.target as Element).closest('button')) return run(() => setWriting(chosen[0]!.id));
    const shape = ({ r: 'box', o: 'oval', l: 'line', a: 'arrow' } as const)[k];
    if (shape) { choose('shape'); return setLooks({ ...looks, shape: { ...looks.shape, shape } }); }
    const to = ({ v: 'pick', p: 'draw', d: 'draw', h: 'marker', t: 'text', e: 'rub', s: 'shape' } as Record<string, Tool>)[k];
    if (to) choose(to);
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e);
    const up = (e: KeyboardEvent) => { if (e.key === ' ') setSpace(false); };
    const paste = (e: ClipboardEvent) => { const p = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (p) { e.preventDefault(); void picture(p); } };
    window.addEventListener('keydown', f);
    window.addEventListener('keyup', up);
    window.addEventListener('paste', paste);
    return () => { window.removeEventListener('keydown', f); window.removeEventListener('keyup', up); window.removeEventListener('paste', paste); };
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY / 180), e.clientX, e.clientY); else setAt((a) => ({ ...a, x: a.x - (e.shiftKey ? e.deltaY : e.deltaX), y: a.y - (e.shiftKey ? 0 : e.deltaY) })); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [Boolean(ready)]);

  const items = useMemo(() => (held ? [...scene.items.flatMap((i) => { const x = held.get(i.id); return x === null ? [] : [x ?? i]; }), ...[...held].filter(([id, x]) => x && !scene.items.some((i) => i.id === id)).map(([, x]) => x!)] : scene.items), [scene.items, held]);
  if (!ready) return null;
  const seen = items.filter((i) => picked.includes(i.id));
  const b = around(seen.map(boxes));
  const text = items.find((i) => i.id === writing);
  const only = seen.length && seen.every((i) => i.kind === seen[0]!.kind && i.kind !== 'image') ? seen[0]! : null;
  const kind: Kind | null = only ? (only.kind === 'ink' ? (only.marker ? 'marker' : 'draw') : (only.kind as Kind)) : tool in START && !seen.length ? (tool as Kind) : null;
  const restyle = (x: Partial<Look>) => { setLooks({ ...looks, [kind!]: { ...looks[kind!], ...x } }); if (only) change((i) => restyled(i, x)); };
  const mod = ready.mac ? '⌘' : 'Ctrl+';
  const button = (t: Tool, name: string, key: string) => <button key={t} class={`tool ${tool === t ? 'on' : ''}`} aria-pressed={tool === t} title={key ? `${name} (${key})` : name} aria-label={name} onClick={() => choose(t)}><Icon name={t} /></button>;
  const about = seen.length > 0 && <><button type="button" class="icon" aria-label="Another one of it" title={`Another one of it ${mod}D`} onClick={twice}><Icon name="twice" /></button><button type="button" class="icon" aria-label="To the front" title="To the front (])" onClick={() => layer(true)}><Icon name="front" /></button><button type="button" class="icon" aria-label="To the back" title="To the back ([)" onClick={() => layer(false)}><Icon name="back" /></button><button type="button" class="icon" aria-label="Delete it" title="Delete it" onClick={remove}><Icon name="bin" /></button></>;
  return (
    <div class={`editor board ${ready.dark ? 'dark' : ''}`} style={Object.fromEntries(Object.entries(ready.colors).map(([k, x]) => [`--${k}`, x]))} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) void picture(f); }}>
      <input ref={file} type="file" id="picture-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void picture(f); }} />
      <header>
        <div class="group" role="group" aria-label="Tools">{button('pick', 'Select', 'V')}{button('draw', 'Pen', 'P')}{button('marker', 'Highlighter', 'H')}{button('shape', 'Shapes', 'S, R, O, L, A')}{button('text', 'Text', 'T')}{button('rub', 'Rubber', 'E')}{button('hand', 'Move the board', 'Space')}
          <button class="tool" title="Put a picture on it" aria-label="Picture" onClick={() => file.current!.click()}><Icon name="image" /></button></div>
        <button class="icon" aria-label="Undo" title={`Undo ${mod}Z`} disabled={!past.current.length} onClick={undo}><Icon name="undo" /></button>
        <button class="icon" aria-label="Redo" title={ready.mac ? 'Redo ⇧⌘Z' : 'Redo Ctrl+Y'} disabled={!future.current.length} onClick={redo}><Icon name="redo" /></button>
        <span class="grow" />
        <span class="paper_"><Colour name="The paper" value={scene.paper ?? '#ffffff'} set={(paper) => set({ paper }, now.current.paper !== '#ffffff' && now.current.paper !== null)} /><button class={`size ${scene.paper === null ? 'on' : ''}`} aria-pressed={scene.paper === null} title="Nothing behind it in the picture that you save" onClick={() => set({ paper: scene.paper === null ? '#ffffff' : null })}>See-through</button></span>
        <button class="icon" aria-label="Smaller" title={`Smaller ${mod}-`} onClick={() => zoom(0.8)}><Icon name="minus" /></button>
        <button class="zoom" aria-label="Show all of it" title={`Show all of it ${mod}0`} onClick={() => fit()}>{Math.round(at.k * 100)}%</button>
        <button class="icon" aria-label="Larger" title={`Larger ${mod}+`} onClick={() => zoom(1.25)}><Icon name="plus" /></button>
        <button class="calm" disabled={!scene.items.length} title="An empty board. Undo brings this one back" onClick={() => { write(null); pick([]); set({ items: [] }); setTool('draw'); setAt({ x: 0, y: 0, k: 1 }); }}>New</button>
        <button class="calm" disabled={!scene.items.length || busy} title={`${mod}C`} onClick={() => void copy()}>Copy</button>
        <button class="calm" disabled={!scene.items.length || busy} onClick={() => void save('svg')}>SVG</button>
        <button class="main" disabled={!scene.items.length || busy} title={`${mod}S`} onClick={() => void save('png')}>Save as PNG</button>
      </header>
      <div class="under">
        <div ref={box} class={`plate p-${space ? 'hand' : tool} ${scene.paper === null ? 'clear' : ''}`} tabIndex={0} role="application" aria-label="Drawing board" style={{ '--paper': scene.paper ?? '#ffffff', backgroundSize: `${24 * at.k}px ${24 * at.k}px`, backgroundPosition: `${at.x}px ${at.y}px` }} onPointerDown={down}
          onDblClick={(e) => { const id = (e.target as Element).closest<SVGElement>('[data-item]')?.dataset.item; if (tool === 'pick' && scene.items.find((i) => i.id === id)?.kind === 'text') setWriting(id!); }}>
          <svg><g transform={`translate(${at.x} ${at.y}) scale(${at.k})`}>
            {items.map((i) => i.id !== writing && <g key={i.id} data-item={i.id}><Drawn i={i} faces={faces} />{tool === 'pick' && <Hold i={i} near={12 / at.k} />}</g>)}
            {tool === 'pick' && seen.length > 1 && seen.map((i) => { const x = boxes(i); return <rect key={i.id} class="chosen line" x={x.x} y={x.y} width={x.w} height={x.h} stroke-width={1 / at.k} stroke-dasharray={`${4 / at.k}`} />; })}
            {b && !writing && <g><rect class="chosen line" x={b.x - 4 / at.k} y={b.y - 4 / at.k} width={b.w + 8 / at.k} height={b.h + 8 / at.k} stroke-width={1.5 / at.k} rx={3 / at.k} />{tool === 'pick' && <circle data-corner="1" class="corner" cx={only?.kind === 'shape' && seen.length === 1 ? only.x + only.w : b.x + b.w + 4 / at.k} cy={only?.kind === 'shape' && seen.length === 1 ? only.y + only.h : b.y + b.h + 4 / at.k} r={7 / at.k} stroke-width={2 / at.k} />}</g>}
            {frame && <rect class="frame" x={frame.x} y={frame.y} width={frame.w} height={frame.h} stroke-width={1 / at.k} />}
          </g></svg>
          {text?.kind === 'text' && <div class="over_" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}><Writing t={text} scale={at.k} change={(x) => set({ items: now.current.items.map((i) => (i.id === text.id ? { ...text, text: x } : i)) }, true)} stop={(done) => { write(null); if (done) setTool('pick'); }} /></div>}
          {!scene.items.length && !held && <p class="hint_">Draw something. It stays here until you begin a new one.</p>}
        </div>
        {kind ? <Styles kind={kind} look={(only && lookOf(only)) ?? looks[kind]} sizes={SIZES[kind]} set={restyle}>{about}</Styles> : about ? <div class="styles" role="group" aria-label="What is chosen">{about}</div> : null}
      </div>
      {says && <div class="says" role="status"><span>{says.text}</span>{says.file && <button class="calm" onClick={() => void room.show()}>Show it</button>}<button class="icon" aria-label="Close" onClick={() => say(null)}><Icon name="close" /></button></div>}
    </div>
  );
}
render(<Board />, document.getElementById('root')!);
