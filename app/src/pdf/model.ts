// What somebody puts on the pages of a PDF, and the order of those pages.
// Everything on a page is in points, from its top left corner, the way the page was when it was opened.

export type Point = [number, number];
export type Turn = 0 | 90 | 180 | 270;
interface Any { id: string }
export type Face = 'sans' | 'serif' | 'mono' | 'round' | 'hand';
/** How a text looks, besides its colour and size */
export interface Type { face?: Face; bold?: boolean; italic?: boolean; under?: boolean; strike?: boolean }
export interface TextItem extends Any, Type { kind: 'text'; x: number; y: number; size: number; color: string; text: string; /** So that it was upright for whoever wrote it on a page that had been turned */ turn: Turn }
export interface InkItem extends Any { kind: 'ink'; strokes: Point[][]; width: number; color: string; /** A marker: what is under it can still be read */ marker: boolean }
export interface ImageItem extends Any { kind: 'image'; x: number; y: number; w: number; h: number; src: string; turn: Turn; /** With its paper taken away: how it was before, and how much was taken */ cut?: { from: string; how: number }; /** It was brought as a signature, so it can be kept as one, also if there was no paper to take away */ sign?: true }
export const SHAPES = { box: 'Rectangle', oval: 'Ellipse', triangle: 'Triangle', diamond: 'Diamond', line: 'Line', arrow: 'Arrow' } as const;
export type Shape = keyof typeof SHAPES;
/** From one corner to the other one. A line may go up or to the left, so w and h can be less than zero */
export interface ShapeItem extends Any { kind: 'shape'; shape: Shape; x: number; y: number; w: number; h: number; color: string; width: number; fill: string | null; dash: boolean }
export type Item = TextItem | InkItem | ImageItem | ShapeItem;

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
/** The typefaces. The first three are in every program that shows PDFs. The others go in as a sharp picture. `base` is where the letters stand in a line */
export const FACES: Record<Face, { name: string; css: string; base: number; pdf: readonly [plain: string, bold: string, italic: string, both: string] | null }> = {
  sans: { name: 'Helvetica', css: "Helvetica, Arial, 'Liberation Sans', sans-serif", base: 0.97, pdf: ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'] },
  serif: { name: 'Times', css: "Times, 'Times New Roman', 'Liberation Serif', serif", base: 0.96, pdf: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'] },
  mono: { name: 'Courier', css: "Courier, 'Courier New', 'Liberation Mono', monospace", base: 0.9, pdf: ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'] },
  round: { name: 'Nunito', css: "Nunito, sans-serif", base: 0.95, pdf: null },
  hand: { name: 'Caveat', css: "Caveat, Nunito, cursive", base: 0.95, pdf: null },
};
export const faceOf = (t: Type) => FACES[t.face ?? 'sans'];
/** As CSS and a canvas want it */
export const fontOf = (t: Type, size: number) => `${t.italic ? 'italic ' : ''}${t.bold ? 700 : 400} ${size}px ${faceOf(t).css}`;
/** The lines under and through a text: how far from the top of its line, and how thick, for a size of 1 */
export function rules(t: Type): { y: number; h: number }[] {
  const h = t.bold ? 0.085 : 0.055;
  const { base } = faceOf(t);
  return [...(t.under ? [{ y: base + 0.09, h }] : []), ...(t.strike ? [{ y: base - 0.27 - h / 2, h }] : [])];
}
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

type Step = ['M', Point] | ['L', Point] | ['C', Point, Point, Point] | ['Z'];
/** What to draw for a shape, in steps that both SVG and PDF know */
export function outline({ shape, x, y, w, h, width }: Pick<ShapeItem, 'shape' | 'x' | 'y' | 'w' | 'h' | 'width'>): Step[] {
  const at = (u: number, v: number): Point => [x + u * w, y + v * h];
  switch (shape) {
    case 'box': return [['M', at(0, 0)], ['L', at(1, 0)], ['L', at(1, 1)], ['L', at(0, 1)], ['Z']];
    case 'triangle': return [['M', at(0.5, 0)], ['L', at(1, 1)], ['L', at(0, 1)], ['Z']];
    case 'diamond': return [['M', at(0.5, 0)], ['L', at(1, 0.5)], ['L', at(0.5, 1)], ['L', at(0, 0.5)], ['Z']];
    case 'oval': { const k = 0.276_142_37; return [['M', at(1, 0.5)], ['C', at(1, 0.5 + k), at(0.5 + k, 1), at(0.5, 1)], ['C', at(0.5 - k, 1), at(0, 0.5 + k), at(0, 0.5)], ['C', at(0, 0.5 - k), at(0.5 - k, 0), at(0.5, 0)], ['C', at(0.5 + k, 0), at(1, 0.5 - k), at(1, 0.5)], ['Z']]; }
    case 'line': return [['M', at(0, 0)], ['L', at(1, 1)]];
    default: {
      const long = Math.hypot(w, h) || 1;
      const head = Math.min(long * 0.6, 7 + width * 3);
      const turn = Math.atan2(h, w);
      const back = (by: number): Point => [x + w - head * Math.cos(turn + by), y + h - head * Math.sin(turn + by)];
      return [['M', at(0, 0)], ['L', at(1, 1)], ['M', back(0.5)], ['L', at(1, 1)], ['L', back(-0.5)]];
    }
  }
}
export const shapePath = (s: Parameters<typeof outline>[0]): string => outline(s).map(([c, ...p]) => c + (p as Point[]).flat().map(r).join(' ')).join('');
export const isOpen = (s: Shape): boolean => s === 'line' || s === 'arrow';
/** Dashes for a line of that width */
export const dashes = (width: number): [number, number] => [Math.max(3, width * 2.5), Math.max(4, width * 2.5)];

export interface Box { x: number; y: number; w: number; h: number }
export function inkBox(i: Pick<InkItem, 'strokes' | 'width'>): Box {
  const all = i.strokes.flat();
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [x, y] = [Math.min(...xs) - i.width / 2, Math.min(...ys) - i.width / 2];
  return { x, y, w: Math.max(...xs) + i.width / 2 - x, h: Math.max(...ys) + i.width / 2 - y };
}

export const shapeBox = (i: ShapeItem): Box => ({ x: Math.min(i.x, i.x + i.w) - i.width / 2, y: Math.min(i.y, i.y + i.h) - i.width / 2, w: Math.abs(i.w) + i.width, h: Math.abs(i.h) + i.width });

export function shifted<T extends Item>(i: T, dx: number, dy: number): T;
export function shifted(i: Item, dx: number, dy: number): Item {
  return i.kind === 'ink' ? { ...i, strokes: i.strokes.map((s) => s.map(([x, y]): Point => [x + dx, y + dy])) } : { ...i, x: i.x + dx, y: i.y + dy };
}
/** Larger or smaller, from its top left corner */
export function scaled(i: Item, k: number): Item {
  if (i.kind === 'text') return { ...i, size: Math.max(4, Math.min(300, i.size * k)) };
  if (i.kind === 'image') return { ...i, w: Math.max(8, i.w * k), h: Math.max(8 * (i.h / i.w), i.h * k) };
  if (i.kind === 'shape') return { ...i, w: i.w * k, h: i.h * k };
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
