import { shuffled } from './index.ts';

export const FIELDS = { small: { w: 9, h: 9, mines: 10 }, medium: { w: 16, h: 16, mines: 40 }, large: { w: 30, h: 16, mines: 99 } } as const;
export type Size = keyof typeof FIELDS;
export interface Field { w: number; h: number; mines: number[]; open: number[]; flags: number[] }

export function around(f: { w: number; h: number }, i: number): number[] {
  const [x, y] = [i % f.w, Math.floor(i / f.w)];
  const all: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < f.w && y + dy >= 0 && y + dy < f.h) all.push((y + dy) * f.w + x + dx);
  return all;
}
export const near = (f: Field, i: number) => { const m = new Set(f.mines); return around(f, i).filter((j) => m.has(j)).length; };

/** The mines are laid after the first step, so that it is never on one, nor beside one */
export function lay(size: Size, first: number, random = Math.random): Field {
  const { w, h, mines } = FIELDS[size];
  const safe = new Set([first, ...around({ w, h }, first)]);
  return { w, h, mines: shuffled(Array.from({ length: w * h }, (_, i) => i).filter((i) => !safe.has(i)), random).slice(0, mines), open: [], flags: [] };
}

/** Opens a place, and everything around it while there are no mines near */
export function step(f: Field, at: number): Field {
  if (f.flags.includes(at)) return f;
  const mines = new Set(f.mines);
  const open = new Set(f.open);
  const flags = new Set(f.flags);
  const todo = [at];
  while (todo.length) {
    const i = todo.pop()!;
    if (open.has(i) || flags.has(i)) continue;
    open.add(i);
    if (mines.has(i)) continue;
    const beside = around(f, i);
    if (!beside.some((j) => mines.has(j))) todo.push(...beside);
  }
  return { ...f, open: [...open] };
}

/** On a number with as many flags around it, opens the rest of what is around */
export function clear(f: Field, at: number): Field {
  if (!f.open.includes(at)) return f;
  const beside = around(f, at);
  if (beside.filter((i) => f.flags.includes(i)).length !== near(f, at)) return f;
  return beside.reduce(step, f);
}
export const flag = (f: Field, at: number): Field => (f.open.includes(at) ? f : { ...f, flags: f.flags.includes(at) ? f.flags.filter((i) => i !== at) : [...f.flags, at] });
export const blown = (f: Field) => f.mines.some((i) => f.open.includes(i));
export const won = (f: Field) => !blown(f) && f.open.length === f.w * f.h - f.mines.length;
