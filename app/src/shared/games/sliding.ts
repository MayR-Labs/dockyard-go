import { shuffled } from './index.ts';

/** The tiles from the top left, 0 for the gap. Solved is 1, 2, 3 … 0. */
export type Tiles = number[];
export const solved = (t: Tiles) => t.every((n, i) => n === (i + 1) % t.length);

/** Half of all orders can never be solved. An even number of swaps away from the end, and one can. */
export function solvable(t: Tiles, size: number): boolean {
  let swaps = 0;
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (t[i] && t[j] && t[i]! > t[j]!) swaps++;
  if (size % 2) return swaps % 2 === 0;
  const row = size - Math.floor(t.indexOf(0) / size); // from below
  return (swaps + row) % 2 === 1;
}

export function make(size: number, random = Math.random): Tiles {
  for (;;) {
    const t = shuffled(Array.from({ length: size * size }, (_, i) => i), random);
    if (solvable(t, size) && !solved(t)) return t;
  }
}

/** Slides a tile, and those between it and the gap. Null if it isn't in line with the gap. */
export function slide(t: Tiles, size: number, at: number): Tiles | null {
  const gap = t.indexOf(0);
  if (at === gap || at < 0 || at >= t.length) return null;
  const sameRow = Math.floor(at / size) === Math.floor(gap / size);
  if (!sameRow && at % size !== gap % size) return null;
  const by = (sameRow ? 1 : size) * Math.sign(at - gap);
  const next = [...t];
  for (let i = gap; i !== at; i += by) next[i] = next[i + by]!;
  next[at] = 0;
  return next;
}
