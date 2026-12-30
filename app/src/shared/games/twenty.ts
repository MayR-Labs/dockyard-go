/** A tile keeps its number while it moves, so that it can be drawn moving */
export interface Tile { id: number; at: number; n: number; /** It was made by two that met */ met?: boolean; /** It goes away where two met */ gone?: boolean }
export type Way = 'left' | 'right' | 'up' | 'down';
export interface Table { tiles: Tile[]; score: number; next: number }

const live = (t: Table) => t.tiles.filter((x) => !x.gone);

export function drop(t: Table, random = Math.random): Table {
  const taken = new Set(live(t).map((x) => x.at));
  const open = Array.from({ length: 16 }, (_, i) => i).filter((i) => !taken.has(i));
  if (!open.length) return t;
  return { ...t, next: t.next + 1, tiles: [...t.tiles, { id: t.next, at: open[Math.floor(random() * open.length)]!, n: random() < 0.9 ? 2 : 4 }] };
}
export const make = (random = Math.random): Table => drop(drop({ tiles: [], score: 0, next: 1 }, random), random);

/** Everything slides as far as it goes, and two of the same become one, once. Null if nothing moves. */
export function push(t: Table, way: Way): Table | null {
  const place = (line: number, k: number) => ({ left: line * 4 + k, right: line * 4 + 3 - k, up: k * 4 + line, down: (3 - k) * 4 + line })[way];
  const at = new Map(live(t).map((x) => [x.at, x]));
  const tiles: Tile[] = [];
  let { score, next } = t;
  let moved = false;
  for (let line = 0; line < 4; line++) {
    let to = 0;
    let last: Tile | null = null;
    for (let k = 0; k < 4; k++) {
      const x = at.get(place(line, k));
      if (!x) continue;
      if (last && last.n === x.n) {
        const here = last.at;
        last.gone = true;
        tiles.push({ id: x.id, at: here, n: x.n, gone: true }, { id: next++, at: here, n: x.n * 2, met: true });
        score += x.n * 2;
        moved = true;
        last = null;
        continue;
      }
      last = { id: x.id, at: place(line, to++), n: x.n };
      if (last.at !== x.at) moved = true;
      tiles.push(last);
    }
  }
  return moved ? { tiles, score, next } : null;
}
export const stuck = (t: Table) => (['left', 'right', 'up', 'down'] as const).every((w) => !push(t, w));
export const highest = (t: Table) => Math.max(0, ...live(t).map((x) => x.n));
