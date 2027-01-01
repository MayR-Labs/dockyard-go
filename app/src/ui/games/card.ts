// A result as a picture to share, with who it is from and where it comes from

import { KINDS } from '../../shared/games/texts.ts';
import type { Point, Result } from '../../shared/games/typing.ts';
import { LINKS } from '../../shared/about.ts';

export const SHAPES = { wide: ['Wide', 1200, 630], tall: ['Tall', 1080, 1350] } as const;
export type Shape = keyof typeof SHAPES;
/** From, to, and what stands out on it */
export const PAINTS = { sea: ['Sea', '#0a2433', '#14618a', '#ffd91c'], night: ['Night', '#0f1214', '#2b343b', '#ffd91c'], leaf: ['Leaf', '#0b2a1e', '#1f7a55', '#ffe066'], plum: ['Plum', '#2a1033', '#8a2f6b', '#ffd27a'] } as const;
export type Paint = keyof typeof PAINTS;
export interface Card { r: Result; graph: Point[]; /** It is the best of its kind so far */ best: boolean; name: string; shape: Shape; paint: Paint }

type Pen = CanvasRenderingContext2D;
const type = (size: number, weight = 600, soft = false) => `${weight} ${size}px ${soft ? "'Nunito'" : "'Hanken Grotesk'"}, system-ui, sans-serif`;
const faint = (n: number) => `rgba(255, 255, 255, ${n})`;
/** The mark of Dockyard, as in docs/assets/mark-white.svg */
function mark(c: Pen, x: number, y: number, high: number, one: string, rest: string): void {
  c.save();
  c.translate(x, y);
  c.scale(high / 63, high / 63);
  c.translate(-21.5, -18.5);
  [18.5, 40.7, 62.9].forEach((top, i) => { c.fillStyle = i ? rest : one; c.beginPath(); c.roundRect(21.5, top, 18.6, 18.6, 4.6); c.fill(); });
  c.fillStyle = rest;
  c.fill(new Path2D('M43.70 23.10a4.6 4.6 0 0 1 4.6-4.6h1.4a31.50 31.50 0 0 1 0 63.00h-1.4a4.6 4.6 0 0 1-4.6-4.6Z'));
  c.restore();
}
/** The speed over the test, with its surface under it */
function curve(c: Pen, graph: Point[], x: number, y: number, w: number, h: number, ink: string): void {
  if (graph.length < 3) return;
  const top = Math.max(...graph.map((p) => p.wpm), 1) * 1.05;
  const at = graph.map((p, i) => [x + (i / (graph.length - 1)) * w, y + h - (p.wpm / top) * h] as const);
  const line = new Path2D();
  at.forEach(([px, py], i) => { if (!i) return line.moveTo(px, py); const [qx, qy] = at[i - 1]!; const mid = (qx + px) / 2; line.bezierCurveTo(mid, qy, mid, py, px, py); });
  const under = new Path2D(line);
  under.lineTo(x + w, y + h);
  under.lineTo(x, y + h);
  const fill = c.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, `${ink}55`);
  fill.addColorStop(1, `${ink}00`);
  c.fillStyle = fill;
  c.fill(under);
  c.strokeStyle = ink;
  c.lineWidth = 6;
  c.lineJoin = c.lineCap = 'round';
  c.stroke(line);
}
/** What was typed, and for how long */
export const testOf = (r: Result): string => `${r.kind === 'own' ? 'A text of my own' : KINDS.find((k) => k[1] === r.kind)![0]}, ${r.seconds ? `${r.seconds} seconds` : 'the whole text'}`;
export const wordsOf = ({ r, best, name }: Pick<Card, 'r' | 'best' | 'name'>): string => `${name ? `${name}: ` : ''}${Math.round(r.wpm)} words a minute, ${r.accuracy}% right${best ? ', a new best' : ''}. ${testOf(r)}. Dockyard, ${LINKS.site.replace('https://', '')}`;

export async function cardOf(k: Card): Promise<HTMLCanvasElement> {
  const { r, graph, name } = k;
  const [, w, h] = SHAPES[k.shape];
  const [, from, to, ink] = PAINTS[k.paint];
  const tall = k.shape === 'tall';
  const all = `${name}0123456789`;
  await Promise.all([document.fonts.load(type(40, 900, true), all), document.fonts.load(type(40, 600), all), document.fonts.load(type(40, 700), all)]);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext('2d')!;
  const back = c.createLinearGradient(0, 0, w, h);
  back.addColorStop(0, from);
  back.addColorStop(1, to);
  c.fillStyle = back;
  c.fillRect(0, 0, w, h);
  const big = h * (tall ? 0.72 : 1.25);
  mark(c, w - big * 0.62, (h - big) / 2, big, faint(0.045), faint(0.045));

  const edge = tall ? 84 : 72;
  const say = (text: string, x: number, y: number, font: string, color = '#fff', align: CanvasTextAlign = 'left', most?: number) => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y, most); return c.measureText(text).width; };
  mark(c, edge, edge - 10, 56, '#ffd91c', '#fff');
  say('Dockyard', edge + 68, edge + 32, type(40, 900, true));
  say('Typing Test', w - edge, edge + 30, type(28), faint(0.8), 'right');

  const mid = tall ? 470 : 374;
  const size = tall ? 300 : 232;
  if (name) say(name, edge, mid - size * 0.8, type(tall ? 44 : 36, 700), '#fff', 'left', w - 2 * edge);
  const wide = say(String(Math.round(r.wpm)), edge - size * 0.03, mid, type(size, 900, true), ink);
  const beside = edge + wide + size * 0.07;
  if (k.best) { c.font = type(tall ? 30 : 26, 700); const bw = c.measureText('New best').width + 36; c.fillStyle = ink; c.beginPath(); c.roundRect(beside, mid - (tall ? 158 : 138), bw, tall ? 52 : 46, 26); c.fill(); say('New best', beside + 18, mid - (tall ? 122 : 106), type(tall ? 30 : 26, 700), from); }
  say('words', beside, mid - (tall ? 50 : 42), type(tall ? 50 : 40, 700));
  say('a minute', beside, mid, type(tall ? 50 : 40, 700));

  if (tall) curve(c, graph, edge, 570, w - 2 * edge, 270, ink);
  else { const x = Math.max(660, beside + 220); curve(c, graph, x, 196, w - edge - x, 178, ink); }

  const facts = [[`${r.accuracy}%`, 'right'], [`${Math.round(r.raw)}`, 'all keys, wpm'], [`${Math.round(r.steady)}%`, 'even pace']] as const;
  const y = tall ? 975 : 472, part = tall ? (w - 2 * edge) / 3 : 210;
  facts.forEach(([n, what], i) => { say(n, edge + i * part, y, type(tall ? 64 : 50, 900, true)); say(what, edge + i * part, y + (tall ? 42 : 34), type(tall ? 30 : 24), faint(0.78)); });

  c.fillStyle = faint(0.22);
  c.fillRect(edge, h - (tall ? 190 : 100), w - 2 * edge, 2);
  const day = new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  if (tall) { say(testOf(r), edge, h - 130, type(30), faint(0.85)); say(day, edge, h - 84, type(30), faint(0.85)); }
  else say(`${testOf(r)}, ${day}`, edge, h - 52, type(25), faint(0.85));
  say(LINKS.site.replace('https://', ''), w - edge, h - (tall ? 84 : 52), type(tall ? 32 : 27, 700), '#fff', 'right');
  return canvas;
}
export const pngOf = async (c: HTMLCanvasElement): Promise<Uint8Array> => new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('It is too large'))), 'image/png'))).arrayBuffer());
