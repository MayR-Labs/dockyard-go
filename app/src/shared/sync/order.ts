// The place of something in a list, as a word that sorts between those of its neighbours.
// Moving one thing then changes only that thing, also when two computers do it at the same time.

const D = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const at = (s: string, i: number) => D.indexOf(s[i]!);
/** Two computers that put something in the same place still make different words */
const tail = () => Array.from({ length: 2 }, () => D[1 + Math.floor(Math.random() * 61)]).join('');

/** A word after `a` and before `b`. Without them, it is after or before everything */
export function between(a: string | null, b: string | null): string {
  if (a !== null && b !== null && a >= b) throw new Error('Nothing is between those');
  let out = '';
  let end = b;
  for (let i = 0; ; i++) {
    const low = a !== null && i < a.length ? at(a, i) : 0;
    const high = end !== null ? (i < end.length ? at(end, i) : 0) : 62;
    if (low === high) { out += D[low]; continue; }
    if (high - low > 1) {
      // At the ends it goes on by one, so that a list that only grows keeps short words
      const mid = a === null && b === null ? 31 : end === null && i < (a?.length ?? 0) ? low + 1 : a === null && end !== null ? high - 1 : (low + high) >> 1;
      return out + D[mid] + tail();
    }
    out += D[low];
    end = null;
  }
}

/** Words for a list as it is now. Those that are still in order keep theirs, so that as few as possible change */
export function words(ids: string[], known: (id: string) => string | undefined): string[] {
  const old = ids.map(known);
  const keep = new Set<number>();
  // The longest part that still goes up
  const ends: number[] = [];
  const before: number[] = [];
  old.forEach((w, i) => {
    if (!w || !/^[0-9A-Za-z]*[1-9A-Za-z]$/.test(w)) return;
    let [lo, hi] = [0, ends.length];
    while (lo < hi) { const mid = (lo + hi) >> 1; if (old[ends[mid]!]! < w) lo = mid + 1; else hi = mid; }
    before[i] = lo ? ends[lo - 1]! : -1;
    ends[lo] = i;
  });
  for (let i = ends.at(-1) ?? -1; i >= 0; i = before[i]!) keep.add(i);
  const out: string[] = [];
  ids.forEach((_, i) => {
    if (keep.has(i)) return out.push(old[i]!);
    let next = i + 1;
    while (next < ids.length && !keep.has(next)) next++;
    return out.push(between(out[i - 1] ?? null, next < ids.length ? old[next]! : null));
  });
  return out;
}
