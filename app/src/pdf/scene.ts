// A drawing of the board: where everything is, and what is kept of it

import { isColor, list, num, rec, str } from '../shared/read.ts';
import { type Box, type Face, FACES, inkBox, type Item, type Point, type Shape, shapeBox, SHAPES, type TextItem } from './model.ts';

export interface Scene { items: Item[]; paper: string | null }
const has = <T extends object>(all: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(all, k);
/** From the file. What isn't right is left out, and a picture is never an address */
export function readScene(raw: unknown): Scene {
  const r = rec(raw);
  const seen = new Set<string>();
  const items = list(r.items).slice(0, 20_000).map(rec).flatMap((x): Item[] => {
    const id = str(x.id, '');
    if (!id || id.length > 40 || seen.has(id)) return [];
    seen.add(id);
    const at = (k: string, or = 0) => Math.max(-1e6, Math.min(1e6, num(x[k], or)));
    const color = isColor(x.color) ? x.color : '#1a1d1f';
    if (x.kind === 'text') return typeof x.text === 'string' && x.text ? [{ id, kind: 'text', x: at('x'), y: at('y'), size: Math.max(4, Math.min(300, at('size', 14))), color, text: x.text.slice(0, 20_000), turn: 0, ...(has(FACES, x.face) ? { face: x.face as Face } : {}), bold: x.bold === true, italic: x.italic === true, under: x.under === true, strike: x.strike === true }] : [];
    if (x.kind === 'image') return typeof x.src === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(x.src) && at('w') > 0 && at('h') > 0 ? [{ id, kind: 'image', x: at('x'), y: at('y'), w: at('w'), h: at('h'), src: x.src, turn: 0 }] : [];
    if (x.kind === 'shape') return has(SHAPES, x.shape) ? [{ id, kind: 'shape', shape: x.shape as Shape, x: at('x'), y: at('y'), w: at('w'), h: at('h'), color, width: Math.max(0.3, Math.min(100, at('width', 2))), fill: isColor(x.fill) ? x.fill : null, dash: x.dash === true }] : [];
    if (x.kind !== 'ink') return [];
    const strokes = list(x.strokes).map((s) => list(s).filter((p): p is Point => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n)))).filter((s) => s.length);
    return strokes.length ? [{ id, kind: 'ink', strokes, width: Math.max(0.3, Math.min(200, at('width', 2))), color, marker: x.marker === true }] : [];
  });
  return { items, paper: r.paper === null ? null : isColor(r.paper) ? r.paper : '#ffffff' };
}

/** The place that something takes on the board. How large a text is, only the browser knows */
export const boxOf = (i: Item, size: (t: TextItem) => { w: number; h: number }): Box => (i.kind === 'ink' ? inkBox(i) : i.kind === 'shape' ? shapeBox(i) : { x: i.x, y: i.y, ...(i.kind === 'text' ? size(i) : { w: i.w, h: i.h }) });
export function around(all: Box[]): Box | null {
  if (!all.length) return null;
  const [x, y] = [Math.min(...all.map((b) => b.x)), Math.min(...all.map((b) => b.y))];
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
}
export const inside = (b: Box, o: Box): boolean => b.x >= o.x && b.y >= o.y && b.x + b.w <= o.x + o.w && b.y + b.h <= o.y + o.h;

const near = (p: Point, a: Point, b: Point) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
/** What the rubber takes out: of a drawing the lines that it touches, of everything else the whole of it */
export function rubbed(i: Item, p: Point, r: number, size: (t: TextItem) => { w: number; h: number }): Item | null {
  const b = boxOf(i, size);
  if (p[0] < b.x - r || p[1] < b.y - r || p[0] > b.x + b.w + r || p[1] > b.y + b.h + r) return i;
  if (i.kind === 'ink') {
    const left = i.strokes.filter((s) => !(s.length === 1 ? Math.hypot(p[0] - s[0]![0], p[1] - s[0]![1]) < r + i.width / 2 : s.some((q, n) => n > 0 && near(p, s[n - 1]!, q) < r + i.width / 2)));
    return left.length === i.strokes.length ? i : left.length ? { ...i, strokes: left } : null;
  }
  if (i.kind === 'shape' && (i.shape === 'line' || i.shape === 'arrow')) return near(p, [i.x, i.y], [i.x + i.w, i.y + i.h]) < r + i.width / 2 ? null : i;
  // Inside an empty shape one can rub without losing it
  if (i.kind === 'shape' && !i.fill) { const e = r + i.width; return p[0] > b.x + e && p[1] > b.y + e && p[0] < b.x + b.w - e && p[1] < b.y + b.h - e ? i : null; }
  return null;
}

/** Fewer points for the same line: a hand gives hundreds a second */
export function thinner(p: Point[], off: number): Point[] {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const todo: [number, number][] = [[0, p.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    let [far, at] = [off, -1];
    for (let i = a + 1; i < b; i++) { const d = near(p[i]!, p[a]!, p[b]!); if (d > far) [far, at] = [d, i]; }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
