import { shuffled } from './index.ts';

/** 81 numbers, 0 for an empty place */
export type Grid = number[];
export const LEVELS = { easy: 42, medium: 34, hard: 29, expert: 25 } as const;
export type Level = keyof typeof LEVELS;

const box = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
export const peers: readonly (readonly number[])[] = Array.from({ length: 81 }, (_, i) => Array.from({ length: 81 }, (_, j) => j).filter((j) => j !== i && (Math.floor(i / 9) === Math.floor(j / 9) || i % 9 === j % 9 || box(i) === box(j))));

const ALL = 0x3fe; // a bit for each of 1 to 9
/** Fills the grid in every way there is, up to so many, and gives back how many it found. The last one stays in it. */
function fill(g: Grid, limit: number, random?: () => number): number {
  const rows = Array<number>(9).fill(ALL);
  const cols = Array<number>(9).fill(ALL);
  const boxes = Array<number>(9).fill(ALL);
  for (let i = 0; i < 81; i++) {
    if (!g[i]) continue;
    const bit = 1 << g[i]!;
    const [r, c, b] = [Math.floor(i / 9), i % 9, box(i)];
    if (!(rows[r]! & cols[c]! & boxes[b]! & bit)) return 0;
    rows[r]! &= ~bit; cols[c]! &= ~bit; boxes[b]! &= ~bit;
  }
  let found = 0;
  const go = (): boolean => {
    let at = -1;
    let can = 0;
    let least = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = rows[Math.floor(i / 9)]! & cols[i % 9]! & boxes[box(i)]!;
      let n = 0;
      for (let m = mask; m; m &= m - 1) n++;
      if (n < least) { least = n; at = i; can = mask; if (n < 2) break; }
    }
    if (at < 0) return ++found >= limit;
    let digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => can & (1 << d));
    if (random) digits = shuffled(digits, random);
    const [r, c, b] = [Math.floor(at / 9), at % 9, box(at)];
    for (const d of digits) {
      const bit = 1 << d;
      g[at] = d;
      rows[r]! ^= bit; cols[c]! ^= bit; boxes[b]! ^= bit;
      if (go()) return true;
      rows[r]! ^= bit; cols[c]! ^= bit; boxes[b]! ^= bit;
      g[at] = 0;
    }
    return false;
  };
  go();
  return found;
}

export function solve(g: Grid): Grid | null {
  const s = [...g];
  return fill(s, 1) ? s : null;
}
export const ways = (g: Grid) => fill([...g], 2);

/** A puzzle that has exactly one answer */
export function make(level: Level, random = Math.random): { puzzle: Grid; answer: Grid } {
  const answer: Grid = Array<number>(81).fill(0);
  fill(answer, 1, random);
  const puzzle = [...answer];
  let left = 81;
  for (const i of shuffled(Array.from({ length: 81 }, (_, k) => k), random)) {
    if (left <= LEVELS[level]) break;
    const was = puzzle[i]!;
    puzzle[i] = 0;
    if (ways(puzzle) === 1) left--;
    else puzzle[i] = was;
  }
  return { puzzle, answer };
}

/** Places whose number is there twice in a row, a column or a box */
export const clashes = (g: Grid): Set<number> => new Set(g.flatMap((d, i) => (d && peers[i]!.some((j) => g[j] === d) ? [i] : [])));
