export const W = 24;
export const H = 16;
export type Way = 0 | 1 | 2 | 3; // up, right, down, left
export interface Snake { body: number[]; way: Way; food: number; over: boolean; walls: boolean; score: number }

export function feed(body: number[], random = Math.random): number {
  const taken = new Set(body);
  const open = Array.from({ length: W * H }, (_, i) => i).filter((i) => !taken.has(i));
  return open.length ? open[Math.floor(random() * open.length)]! : -1;
}
export function make(walls: boolean, random = Math.random): Snake {
  const y = Math.floor(H / 2) * W;
  const body = [y + 8, y + 7, y + 6, y + 5];
  return { body, way: 1, food: feed(body, random), over: false, walls, score: 0 };
}
/** It can't turn back into itself */
export const turns = (s: Snake, way: Way) => (way + 2) % 4 !== s.way;

export function move(s: Snake, random = Math.random): Snake {
  if (s.over) return s;
  const head = s.body[0]!;
  let x = (head % W) + [0, 1, 0, -1][s.way]!;
  let y = Math.floor(head / W) + [-1, 0, 1, 0][s.way]!;
  if (s.walls && (x < 0 || x >= W || y < 0 || y >= H)) return { ...s, over: true };
  x = (x + W) % W;
  y = (y + H) % H;
  const to = y * W + x;
  const eats = to === s.food;
  const rest = eats ? s.body : s.body.slice(0, -1);
  if (rest.includes(to)) return { ...s, over: true };
  const body = [to, ...rest];
  const food = eats ? feed(body, random) : s.food;
  return { ...s, body, food, score: s.score + (eats ? 1 : 0), over: food < 0 };
}
