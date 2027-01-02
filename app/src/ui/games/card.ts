// A result as a picture to share, with who it is from and where it comes from

import { KINDS } from '../../shared/games/texts.ts';
import type { Point, Result } from '../../shared/games/typing.ts';
import { LINKS } from '../../shared/about.ts';
import { GAME_NAMES } from '../../shared/games/index.ts';
import type { Board, Score } from '../../shared/games/scores.ts';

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

/** What is different from card to card. `drawing` has the place for a picture, and the colour that stands out */
interface Sheet { game: string; name: string; shape: Shape; paint: Paint; big: string; unit: readonly string[]; badge: string; facts: readonly (readonly [string, string])[]; about: string; at: number; /** As high as it is wide, so it needs more room */ square?: boolean; drawing: (c: Pen, x: number, y: number, w: number, h: number, ink: string) => void }

async function sheet(k: Sheet): Promise<HTMLCanvasElement> {
  const { name } = k;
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
  say(k.game, w - edge, edge + 30, type(28), faint(0.8), 'right');

  const mid = tall ? 470 : 374;
  const full = tall ? 300 : 232;
  // A board stands on the right of a wide card, and what is large leaves it its place
  const right = k.square && !tall ? 380 : 0;
  const room = w - 2 * edge - right;
  const lines = type(tall ? 50 : 40, 700);
  c.font = lines;
  const unit = Math.max(...k.unit.map((x) => c.measureText(x).width));
  c.font = type(full, 900, true);
  const size = Math.min(full, Math.floor((full * (room - unit - full * 0.1)) / c.measureText(k.big).width));
  if (name) say(name, edge, mid - full * 0.8, type(tall ? 44 : 36, 700), '#fff', 'left', room);
  const wide = say(k.big, edge - size * 0.03, mid, type(size, 900, true), ink);
  const beside = edge + wide + size * 0.07;
  const step = tall ? 50 : 42;
  k.unit.forEach((x, i) => say(x, beside, mid - (k.unit.length - 1 - i) * step, lines));
  if (k.badge) {
    const top = mid - (tall ? 158 : 138) + (2 - k.unit.length) * step;
    c.font = type(tall ? 30 : 26, 700);
    const bw = c.measureText(k.badge).width + 36;
    c.fillStyle = ink;
    c.beginPath();
    c.roundRect(beside, top, bw, tall ? 52 : 46, 26);
    c.fill();
    say(k.badge, beside + 18, top + (tall ? 36 : 32), type(tall ? 30 : 26, 700), from);
  }

  if (tall) k.drawing(c, edge, k.square ? 530 : 570, w - 2 * edge, k.square ? 440 : 270, ink);
  else if (k.square) k.drawing(c, w - edge - 340, 138, 340, 362, ink);
  else { const x = Math.max(660, beside + 220); k.drawing(c, x, 196, w - edge - x, 178, ink); }

  const y = tall ? (k.square ? 1060 : 975) : 472, part = tall ? (w - 2 * edge) / 3 : k.square ? room / 3 : 210;
  k.facts.forEach(([n, what], i) => { say(n, edge + i * part, y, type(tall ? 64 : 50, 900, true), '#fff', 'left', part - 18); say(what, edge + i * part, y + (tall ? 42 : 34), type(tall ? 30 : 24), faint(0.78), 'left', part - 18); });

  c.fillStyle = faint(0.22);
  c.fillRect(edge, h - (tall ? 190 : 100), w - 2 * edge, 2);
  const day = new Date(k.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  if (tall) { say(k.about, edge, h - 130, type(30), faint(0.85)); say(day, edge, h - 84, type(30), faint(0.85)); }
  else say(`${k.about}, ${day}`, edge, h - 52, type(25), faint(0.85));
  say(LINKS.site.replace('https://', ''), w - edge, h - (tall ? 84 : 52), type(tall ? 32 : 27, 700), '#fff', 'right');
  return canvas;
}

export const cardOf = ({ r, graph, best, name, shape, paint }: Card): Promise<HTMLCanvasElement> => sheet({
  game: GAME_NAMES.typing, name, shape, paint, big: String(Math.round(r.wpm)), unit: ['words', 'a minute'], badge: best ? 'New best' : '', about: testOf(r), at: r.at,
  facts: [[`${r.accuracy}%`, 'right'], [`${Math.round(r.raw)}`, 'all keys, wpm'], [`${Math.round(r.steady)}%`, 'even pace']],
  drawing: (c, x, y, w, h, ink) => curve(c, graph, x, y, w, h, ink),
});

/** The board as the game left it. It is as large as its place lets it, and to the right on a wide card */
function board(c: Pen, b: Board, x: number, y: number, w: number, h: number, ink: string, dark: string, tall: boolean): void {
  const down = Math.ceil(b.squares.length / b.across);
  const high = b.high ?? 1;
  const one = Math.min(w / b.across, h / (down * high));
  const [left, top] = [tall ? x : x + w - one * b.across, y + (h - one * high * down) / 2];
  const gap = Math.max(1.5, one * (b.across > 12 ? 0.08 : 0.1));
  const fills = { ink, white: '#fff', pale: faint(0.3), soft: faint(0.13), red: '#ff6b5e', none: faint(0.06) };
  const inks = { dark, white: '#fff', ink, red: '#c8352b' };
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  b.squares.forEach((s, i) => {
    // A little more between the boxes of a sudoku
    const [col, row] = [i % b.across, Math.floor(i / b.across)];
    const px = left + col * one + gap / 2, py = top + row * one * high + gap / 2, pw = one - gap, ph = one * high - gap;
    c.fillStyle = b.box && (Math.floor(col / b.box) + Math.floor(row / b.box)) % 2 ? faint(0.05) : b.box ? faint(0.2) : fills[s.fill];
    c.beginPath();
    c.roundRect(px, py, pw, ph, s.round ? pw / 2 : pw * 0.16);
    c.fill();
    if (s.dot) { c.fillStyle = ink; c.beginPath(); c.arc(px + pw / 2, py + ph / 2, pw * 0.17, 0, 7); c.fill(); }
    if (!s.text) return;
    c.font = type(Math.min(pw * (high > 1 ? 0.44 : 0.58), (pw * 1.36) / s.text.length), 800);
    c.fillStyle = inks[s.of ?? 'white'];
    c.fillText(s.text, px + pw / 2, py + ph / 2 + pw * 0.03);
  });
  c.textBaseline = 'alphabetic';
}
export const scoreCard = (s: Score, { name, shape, paint }: { name: string; shape: Shape; paint: Paint }): Promise<HTMLCanvasElement> => sheet({
  game: GAME_NAMES[s.game], name, shape, paint, big: s.big, unit: s.unit, badge: s.best ? 'My best' : '', facts: s.facts, about: s.about, at: Date.now(), square: true,
  drawing: (c, x, y, w, h, ink) => board(c, s.board, x, y, w, h, ink, PAINTS[paint][1], shape === 'tall'),
});
export const pngOf = async (c: HTMLCanvasElement): Promise<Uint8Array> => new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('It is too large'))), 'image/png'))).arrayBuffer());
