// What somebody puts on the pages of a PDF, and the order of those pages.
// Everything on a page is in points, from its top left corner, the way the page was when it was opened.

export type Point = [number, number];
export type Turn = 0 | 90 | 180 | 270;
interface Any { id: string }
export interface TextItem extends Any { kind: 'text'; x: number; y: number; size: number; color: string; text: string; /** So that it was upright for whoever wrote it on a page that had been turned */ turn: Turn }
export interface InkItem extends Any { kind: 'ink'; strokes: Point[][]; width: number; color: string; /** A marker: what is under it can still be read */ marker: boolean }
export interface ImageItem extends Any { kind: 'image'; x: number; y: number; w: number; h: number; src: string; turn: Turn }
export type Item = TextItem | InkItem | ImageItem;

export interface PageState {
  id: string;
  /** Which of the opened files it is from, and which page of that */
  doc: number;
  n: number;
  /** How far it was turned since, to the right */
  turn: Turn;
  items: Item[];
}

export const LINE = 1.25;
/** Where letters stand in a line, as Helvetica and Arial have it */
export const BASE = 0.97;
export const turned = (t: Turn, by: number): Turn => ((((t + by) % 360) + 360) % 360) as Turn;

/** From a place on the page as it is seen now, to the same place on the page as it was opened. w and h are of the page as it was opened */
export function unturn([u, v]: Point, turn: Turn, w: number, h: number): Point {
  return turn === 90 ? [v, h - u] : turn === 180 ? [w - u, h - v] : turn === 270 ? [w - v, u] : [u, v];
}

/** The curve through a line that was drawn by hand, in parts that both SVG and PDF know: from, two handles, to */
export function curve(p: Point[]): { from: Point; parts: [Point, Point, Point][] } {
  const [first] = p as [Point];
  if (p.length === 1) return { from: first, parts: [[first, first, [first[0] + 0.01, first[1]]]] };
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const third = (a: Point, b: Point): Point => [a[0] + (2 / 3) * (b[0] - a[0]), a[1] + (2 / 3) * (b[1] - a[1])];
  const parts: [Point, Point, Point][] = [];
  let at = first;
  for (let i = 1; i < p.length; i++) {
    const bend = p[i - 1]!;
    const to = i === p.length - 1 ? p[i]! : mid(p[i - 1]!, p[i]!);
    parts.push([third(at, bend), third(to, bend), to]);
    at = to;
  }
  return { from: first, parts };
}
const r = (n: number) => Math.round(n * 100) / 100;
export function svgPath(strokes: Point[][]): string {
  return strokes.map((s) => { const c = curve(s); return `M${r(c.from[0])} ${r(c.from[1])}${c.parts.map((p) => `C${p.flat().map(r).join(' ')}`).join('')}`; }).join('');
}

export interface Box { x: number; y: number; w: number; h: number }
export function inkBox(i: Pick<InkItem, 'strokes' | 'width'>): Box {
  const all = i.strokes.flat();
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [x, y] = [Math.min(...xs) - i.width / 2, Math.min(...ys) - i.width / 2];
  return { x, y, w: Math.max(...xs) + i.width / 2 - x, h: Math.max(...ys) + i.width / 2 - y };
}

export function shifted(i: Item, dx: number, dy: number): Item {
  return i.kind === 'ink' ? { ...i, strokes: i.strokes.map((s) => s.map(([x, y]): Point => [x + dx, y + dy])) } : { ...i, x: i.x + dx, y: i.y + dy };
}
/** Larger or smaller, from its top left corner */
export function scaled(i: Item, k: number): Item {
  if (i.kind === 'text') return { ...i, size: Math.max(4, Math.min(300, i.size * k)) };
  if (i.kind === 'image') return { ...i, w: Math.max(8, i.w * k), h: Math.max(8 * (i.h / i.w), i.h * k) };
  const b = inkBox(i);
  return { ...i, width: Math.max(0.3, i.width * k), strokes: i.strokes.map((s) => s.map(([x, y]): Point => [b.x + (x - b.x) * k, b.y + (y - b.y) * k])) };
}

/** A marker that goes nearly straight across is meant to be straight */
export function straight(p: Point[], width: number): Point[] {
  const ys = p.map((x) => x[1]);
  if (p.length < 2 || Math.max(...ys) - Math.min(...ys) > width * 0.8) return p;
  const y = ys.reduce((a, b) => a + b, 0) / ys.length;
  const xs = p.map((x) => x[0]);
  return [[Math.min(...xs), y], [Math.max(...xs), y]];
}

export interface Taken { doc: number; /** The pages that are used, in the order of that file */ pages: number[]; /** And where each of them goes */ to: number[] }
/** How the file that is saved is put together from those that were opened. Null if it is the first one, as it was */
export function plan(pages: Pick<PageState, 'doc' | 'n'>[], counts: number[]): Taken[] | null {
  if (pages.every((p, i) => p.doc === 0 && p.n === i) && pages.length === counts[0]) return null;
  return [...new Set(pages.map((p) => p.doc))].sort((a, b) => a - b).map((doc) => {
    const all = pages.flatMap((p, i) => (p.doc === doc ? [{ n: p.n, to: i }] : [])).sort((a, b) => a.n - b.n);
    return { doc, pages: all.map((x) => x.n), to: all.map((x) => x.to) };
  });
}
