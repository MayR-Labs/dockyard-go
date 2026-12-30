export type Mark = '' | 'X' | 'O';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;

export const line = (b: Mark[]): readonly number[] | null => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) ?? null;
export const full = (b: Mark[]) => b.every(Boolean);
export const free = (b: Mark[]) => b.flatMap((m, i) => (m ? [] : [i]));
const other = (m: Mark): Mark => (m === 'X' ? 'O' : 'X');

const seen = new Map<string, number>();
/** What a place is worth to the one who plays there: the sooner it wins, the better */
function worth(b: Mark[], at: number, me: Mark, depth: number): number {
  b[at] = me;
  const key = me + b.map((m) => m || '-').join('');
  const n = seen.get(key) ?? (line(b) ? 10 - depth : full(b) ? 0 : -Math.max(...free(b).map((i) => worth(b, i, other(me), depth + 1))));
  seen.set(key, n);
  b[at] = '';
  return n;
}

/** Easy plays anywhere, medium makes mistakes, and hard can't be beaten */
export function choose(board: Mark[], me: Mark, level: 'easy' | 'medium' | 'hard', random = Math.random): number {
  const b = [...board];
  const all = free(b);
  if (level === 'easy' || (level === 'medium' && random() < 0.35)) return all[Math.floor(random() * all.length)]!;
  const scored = all.map((i) => [i, worth(b, i, me, 9 - all.length)] as const);
  const best = scored.filter((s) => s[1] === Math.max(...scored.map((x) => x[1])));
  return best[Math.floor(random() * best.length)]![0];
}
