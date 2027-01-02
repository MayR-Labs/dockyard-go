// How the workspaces and the tools share the top bar, with the search between them

/** One tool, or the three dots */
export const ICON = 42;
/** What is free on each side of the search, to take hold of the window there. In a narrow window it is less */
export const GAP = { wide: 24, small: 14 };

/** Each side gets half, so the search is in the middle. One that needs more takes what the other leaves */
export function share(free: number, left: number, right: number): { left: number; right: number } {
  const all = Math.max(0, free);
  const half = Math.floor(all / 2);
  const l = left <= half ? (right <= half ? half : Math.max(left, all - right)) : Math.max(half, Math.min(left, all - right));
  return { left: l, right: all - l };
}

/** Which ones fit beside each other, by their places. The one in `keep` always does. `more` is for the button that has the others */
export function fitting(widths: readonly number[], room: number, more: number, keep: number): number[] {
  const all = widths.map((_, i) => i);
  if (widths.reduce((n, w) => n + w, 0) <= room) return all;
  let left = room - more - (widths[keep] ?? 0);
  const out = new Set(keep in widths ? [keep] : []);
  for (const i of all) {
    if (out.has(i)) continue;
    left -= widths[i]!;
    if (left < 0) break;
    out.add(i);
  }
  return all.filter((i) => out.has(i));
}
