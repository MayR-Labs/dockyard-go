// Measures the top bar, and says what of it fits: see shared/topbar.ts

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fitting, GAP, ICON, share } from '../shared/topbar.ts';
import type { WorkspaceView } from '../shared/view.ts';

/** The button with the workspaces that don’t fit */
const MORE = 58;
/** Pages to read have a place beside the workspaces, and can be scrolled there */
const READS = 190;
const SEARCH = { wide: 240, small: 44 };

/** A workspace is as wide as what is in it. Those that aren’t drawn are as wide as they were, or about that */
/** The longest name. style.css has the same */
const most = () => Math.min(200, Math.floor(innerWidth * .16));
const keyOf = (w: WorkspaceView) => `${most()} ${w.id} ${w.name} ${w.badge} ${JSON.stringify(w.emblem)} ${w.identity}`;
const about = (w: WorkspaceView) => 36 + Math.min(most(), w.name.length * 9) + (w.emblem ? 26 : 0) + (w.badge ? 30 : 0);

export function useBar(x: { spaces: readonly WorkspaceView[]; here: string; /** The tools that want to be there */ pins: number; /** Those of them that are open, and can’t go */ open: number; wide: boolean }) {
  const bar = useRef<HTMLElement>(null);
  const widths = useRef(new Map<string, number>());
  const [is, set] = useState({ free: 0, reads: 0, extra: 0, n: '' });
  const measure = () => {
    const el = bar.current;
    if (!el) return;
    const css = getComputedStyle(el);
    const who = el.querySelector<HTMLElement>('.who')!;
    for (const b of el.querySelectorAll<HTMLElement>('[data-workspace]')) { const w = x.spaces.find((s) => s.id === b.dataset.workspace); if (w) widths.current.set(keyOf(w), b.offsetWidth + 4); }
    const pins = el.querySelector<HTMLElement>('.pins')!;
    const wide = [...el.querySelectorAll<HTMLElement>('.tab.read')].reduce((n, r) => n + r.offsetWidth + 4, 0);
    const next = {
      free: Math.floor(el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - who.offsetWidth - (x.wide ? SEARCH.wide : SEARCH.small) - 10 - 2 * (x.wide ? GAP.wide : GAP.small)),
      reads: Math.min(READS, wide && wide + 20),
      // The time of a round, and such, are wider than a button
      extra: Math.max(0, pins.offsetWidth - ICON * pins.querySelectorAll('.icon').length),
      n: x.spaces.map((w) => widths.current.get(keyOf(w)) ?? 0).join(' '),
    };
    set((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  };
  const now = useRef(measure);
  now.current = measure;
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    const again = new ResizeObserver(() => now.current());
    for (const el of [bar.current!, ...bar.current!.querySelectorAll('.who, .pins')]) again.observe(el);
    void document.fonts.ready.then(() => { widths.current.clear(); now.current(); });
    return () => again.disconnect();
  }, []);

  const all = x.spaces.map((w) => widths.current.get(keyOf(w)) ?? about(w));
  const left = all.reduce((n, w) => n + w, 0) + ICON + is.reads;
  const sides = share(is.free, left, x.pins * ICON + is.extra + ICON);
  const at = x.spaces.findIndex((w) => w.id === x.here);
  // In a narrow window the menu of the others has the way to a new one too
  const plus = (some: boolean) => (some && !x.wide ? 0 : ICON);
  // However little there is, the workspace one is in has a place, and so have two tools
  const least = left > sides.left ? Math.min(left, (all[at] ?? 0) + MORE + plus(true) + is.reads) : 0;
  const room = Math.max(2, Math.floor((Math.min(sides.right, is.free - least) - is.extra - ICON) / ICON));
  // What is open can't go, so then it is a little wider than its share
  const right = Math.max(Math.min(sides.right, is.free - least), Math.min(x.pins, Math.max(room, x.open)) * ICON + is.extra + ICON);
  const space = is.free - right - is.reads;
  const whole = fitting(all, space - ICON, MORE, at);
  const fits = whole.length === all.length ? whole : fitting(all, space - plus(true), MORE, at);
  return { bar, room, right, shown: fits.map((i) => x.spaces[i]!), rest: x.spaces.filter((_, i) => !fits.includes(i)), plus: plus(fits.length < all.length) > 0 };
}
