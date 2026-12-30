export const COLS = 7;
export const ROWS = 6;
export type Disc = 0 | 1 | 2;
/** Row by row, from the top */
export type Board = Disc[];

const FOURS: number[][] = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
      const [er, ec] = [r + 3 * dr, c + 3 * dc];
      if (er < ROWS && ec >= 0 && ec < COLS) FOURS.push([0, 1, 2, 3].map((k) => (r + k * dr) * COLS + c + k * dc));
    }
  }
}
export const empty = (): Board => Array<Disc>(COLS * ROWS).fill(0);
export const four = (b: Board): number[] | null => FOURS.find(([a, x, y, z]) => b[a!] && b[a!] === b[x!] && b[a!] === b[y!] && b[a!] === b[z!]) ?? null;
/** Where a disc in this column lands, or -1 */
export function lands(b: Board, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + col]) return r * COLS + col;
  return -1;
}

function value(b: Board, me: Disc): number {
  let n = 0;
  for (const f of FOURS) {
    let mine = 0;
    let theirs = 0;
    for (const i of f) { if (b[i] === me) mine++; else if (b[i]) theirs++; }
    if (mine && theirs) continue;
    n += [0, 1, 6, 30, 0][mine]! - [0, 1, 6, 34, 0][theirs]!;
  }
  return n;
}
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function look(b: Board, me: Disc, depth: number, low: number, high: number): number {
  if (four(b)) return -10_000 - depth; // the other one just made it
  const open = ORDER.filter((c) => !b[c]);
  if (!open.length) return 0;
  if (!depth) return value(b, me);
  for (const c of open) {
    const at = lands(b, c);
    b[at] = me;
    low = Math.max(low, -look(b, (3 - me) as Disc, depth - 1, -high, -low));
    b[at] = 0;
    if (low >= high) break;
  }
  return low;
}

export function choose(board: Board, me: Disc, depth: number, random = Math.random): number {
  const b = [...board];
  const scored = ORDER.filter((c) => !b[c]).map((c) => {
    const at = lands(b, c);
    b[at] = me;
    const n = -look(b, (3 - me) as Disc, depth - 1, -1e9, 1e9);
    b[at] = 0;
    return [c, n] as const;
  });
  const most = Math.max(...scored.map((s) => s[1]));
  const best = scored.filter((s) => s[1] === most);
  return best[Math.floor(random() * best.length)]![0];
}
