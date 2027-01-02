import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

// Putting things in another order by dragging them. A copy of the thing follows the pointer, the
// others move aside for it, and when it is let go it glides into its place. The browser's own
// drag and drop can do none of that.

interface Sorting {
  /** They lie side by side, and not under each other. In a grid they do both */
  flat: boolean | 'grid';
  /** What is in the box, in order. Each has the same `data-sort` */
  items: string[];
  /** Puts it before another one, or at the end */
  drop: (key: string, before: string | null) => unknown;
  /** While something is dragged, the window has to be over the pages */
  dragging?: (on: boolean) => void;
  /** Another place where it can be let go, such as a workspace */
  onto?: { at: string; of: (el: HTMLElement) => string | null; drop: (key: string, id: string) => unknown };
}

const GLIDE = 'cubic-bezier(.2, .8, .2, 1)';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where the others lie, from their first edge to their last, along the way they are listed */
export interface Span { from: number; to: number }

/** Which place something has when its middle is at a point. Its own place counts as one of them. */
export function placeAt(spans: Span[], own: number, middle: number): number {
  let n = 0;
  spans.forEach((s, i) => { if (i !== own && (s.from + s.to) / 2 < middle) n++; });
  return n;
}

/** How far each of the others moves aside, when what was at `own` goes to `to` */
export function aside(spans: Span[], own: number, to: number): number[] {
  const next = spans[own + 1] ?? spans[own - 1];
  const gap = next ? Math.max(0, own + 1 < spans.length ? next.from - spans[own]!.to : spans[own]!.from - next.to) : 0;
  const room = spans[own]!.to - spans[own]!.from + gap;
  return spans.map((_, i) => (i === own ? 0 : i > own && i <= to ? -room : i < own && i >= to ? room : 0));
}

/** In a grid: the place whose middle is closest to a point. The row counts first, so that beside the last one is the end */
export function placeIn(slots: { left: number; top: number; width: number; height: number }[], x: number, y: number): number {
  const far = slots.map((s) => Math.hypot(s.left + s.width / 2 - x, (s.top + s.height / 2 - y) * 4));
  return far.indexOf(Math.min(...far));
}

/** And how far each of the others moves there, to the place of the one before or after it */
export function asideIn(slots: { left: number; top: number }[], own: number, to: number): { x: number; y: number }[] {
  return slots.map((s, i) => {
    const next = slots[i === own ? i : i > own && i <= to ? i - 1 : i < own && i >= to ? i + 1 : i]!;
    return { x: next.left - s.left, y: next.top - s.top };
  });
}

export function useSort<T extends HTMLElement>(what: Sorting) {
  const box = useRef<T>(null);
  const now = useRef(what);
  now.current = what;
  /** Stops what is going on, without a drop */
  const cancel = useRef<(() => void) | null>(null);
  /** Lets go of the places that the last drop left behind. They stay until the new order is drawn, so nothing jumps */
  const settle = useRef<(() => void) | null>(null);
  const order = what.items.join(' ');
  useLayoutEffect(() => { settle.current?.(); cancel.current?.(); }, [order]);
  useEffect(() => () => { settle.current?.(); cancel.current?.(); }, []);

  const press = (key: string, e: PointerEvent) => {
    if (e.button !== 0 || e.pointerType === 'touch' || cancel.current) return;
    const held = e.currentTarget as HTMLElement;
    const all = [...box.current!.querySelectorAll<HTMLElement>('[data-sort]')];
    const el = all.find((x) => x.dataset.sort === key);
    if (!el) return;
    settle.current?.();
    const flat = now.current.flat === true;
    const grid = now.current.flat === 'grid';
    const own = all.indexOf(el);
    const start = { x: e.clientX, y: e.clientY };
    let at = start;
    let to = own;
    let on: HTMLElement | null = null;
    let ghost: HTMLElement | null = null;
    let spans: Span[] = [];
    let slots: DOMRect[] = [];
    let first = el.getBoundingClientRect();
    let frame = 0;
    const scrolled = () => (flat ? box.current!.scrollLeft : box.current!.scrollTop);
    let scroll0 = 0;
    let base = { x: 0, y: 0 };

    const lift = () => {
      // Not before: whoever has the pointer gets the click too, and the button inside would never hear of it
      hold(e.pointerId);
      held.addEventListener('lostpointercapture', again);
      first = el.getBoundingClientRect();
      scroll0 = scrolled();
      slots = all.map((x) => x.getBoundingClientRect());
      spans = slots.map((r) => (flat ? { from: r.left, to: r.right } : { from: r.top, to: r.bottom }));
      ghost = document.createElement('div');
      ghost.className = 'lifted';
      Object.assign(ghost.style, { width: `${first.width}px`, height: `${first.height}px` });
      const copy = el.cloneNode(true) as HTMLElement;
      copy.removeAttribute('data-sort');
      copy.setAttribute('aria-hidden', 'true');
      copy.setAttribute('tabindex', '-1');
      ghost.append(copy);
      // Beside the box, where the same styles count and nothing is cut off
      box.current!.parentElement!.append(ghost);
      // Glass around it makes `fixed` begin at the glass, and not at the window
      const zero = ghost.getBoundingClientRect();
      base = { x: zero.left, y: zero.top };
      el.classList.add('left-behind');
      for (const x of all) if (x !== el) x.style.transition = still() ? 'none' : `transform .24s ${GLIDE}`;
      document.documentElement.classList.add('is-sorting');
      now.current.dragging?.(true);
    };
    const draw = () => {
      if (!ghost) return;
      ghost.style.transform = `translate3d(${first.left + at.x - start.x - base.x}px, ${first.top + at.y - start.y - base.y}px, 0)`;
      const { onto } = now.current;
      const under = onto ? document.elementsFromPoint(at.x, at.y).map((x) => x.closest<HTMLElement>(onto.at)).find((x) => x && onto.of(x)) ?? null : null;
      if (under !== on) {
        on?.classList.remove('takes-it');
        under?.classList.add('takes-it');
        ghost.classList.toggle('going', Boolean(under));
        on = under;
      }
      if (grid) {
        to = on ? all.length - 1 : placeIn(slots, first.left + first.width / 2 + at.x - start.x, first.top + first.height / 2 + at.y - start.y + scrolled() - scroll0);
        asideIn(slots, own, to).forEach((by, i) => { if (i !== own) all[i]!.style.transform = by.x || by.y ? `translate(${by.x}px, ${by.y}px)` : ''; });
        return;
      }
      const middle = (flat ? first.left + first.width / 2 + at.x - start.x : first.top + first.height / 2 + at.y - start.y) + scrolled() - scroll0;
      to = on ? all.length - 1 : placeAt(spans, own, middle);
      aside(spans, own, to).forEach((by, i) => { if (i !== own) all[i]!.style.transform = by ? `translate${flat ? 'X' : 'Y'}(${by}px)` : ''; });
    };
    // A long list goes on when something is held at its end
    const follow = () => {
      const r = box.current!.getBoundingClientRect();
      const [p, low, high] = flat ? [at.x, r.left, r.right] : [at.y, r.top, r.bottom];
      const by = p < low + 30 ? (p - low - 30) / 4 : p > high - 30 ? (p - high + 30) / 4 : 0;
      if (by && !on) {
        const was = scrolled();
        box.current![flat ? 'scrollLeft' : 'scrollTop'] += Math.max(-14, Math.min(14, by));
        if (scrolled() !== was) draw();
      }
      frame = requestAnimationFrame(follow);
    };
    const free = () => {
      for (const x of all) Object.assign(x.style, { transition: '', transform: '' });
      el.classList.remove('left-behind');
      ghost?.remove();
      ghost = null;
    };

    const move = (x: PointerEvent) => {
      if (x.pointerId !== e.pointerId) return;
      if (!x.buttons) return stop(); // it was let go where nobody could tell us
      at = { x: x.clientX, y: x.clientY };
      if (!ghost) {
        if (Math.hypot(at.x - start.x, at.y - start.y) < 5) return;
        lift();
        frame = requestAnimationFrame(follow);
      }
      draw();
    };
    const end = (kept: boolean) => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', stop, true);
      held.removeEventListener('lostpointercapture', again);
      window.removeEventListener('keydown', esc, true);
      cancelAnimationFrame(frame);
      cancel.current = null;
      if (!ghost) return;
      // Letting go is a click too, and that is not meant
      const quiet = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', quiet, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', quiet, true));
      document.documentElement.classList.remove('is-sorting');
      on?.classList.remove('takes-it');
      const g = ghost;
      const target = kept ? on : null;
      const before = all.filter((x) => x !== el)[to]?.dataset.sort ?? null;
      const changed = kept && (target !== null || to !== own);
      const moved = scrolled() - scroll0;
      const s = spans[kept ? to : own]!;
      const long = flat ? first.width : first.height;
      const lies = (kept && to > own ? s.to - long : s.from) - moved;
      const goal = target ? (() => { const r = target.getBoundingClientRect(); return { x: r.left + r.width / 2 - first.width / 2, y: r.top + r.height / 2 - first.height / 2 }; })() : grid ? { x: slots[kept ? to : own]!.left, y: slots[kept ? to : own]!.top - moved } : flat ? { x: lies, y: first.top } : { x: first.left, y: lies };
      if (!kept) for (const x of all) x.style.transform = '';
      g.classList.add('landing');
      const glide = g.animate([{ transform: g.style.transform }, { transform: `translate3d(${goal.x - base.x}px, ${goal.y - base.y}px, 0)${target ? ' scale(.3)' : ''}`, opacity: target ? 0 : 1 }], { duration: still() ? 0 : 210, easing: GLIDE, fill: 'forwards' });
      let over = false;
      const done = () => {
        if (over) return;
        over = true;
        const { drop, onto, dragging } = now.current;
        const late = setTimeout(() => settle.current?.(), 700);
        settle.current = () => { clearTimeout(late); settle.current = null; free(); };
        dragging?.(false);
        if (!changed) settle.current();
        else if (target) void onto!.drop(key, onto!.of(target)!);
        else void drop(key, before);
      };
      // Something else that begins at once doesn't lose this drop
      settle.current = () => { done(); settle.current?.(); };
      glide.finished.then(done, done);
    };
    const up = (x: PointerEvent) => { if (x.pointerId === e.pointerId) end(true); };
    // The window goes over the pages when something is lifted, and the pointer may be lost by that
    const hold = (id: number) => { try { held.setPointerCapture(id); } catch { /* the window hears it anyway */ } };
    const again = (x: PointerEvent) => { if (x.buttons && held.isConnected) hold(x.pointerId); };
    const stop = () => end(false);
    const esc = (k: KeyboardEvent) => {
      if (k.key !== 'Escape' || !ghost) return;
      k.stopPropagation();
      k.preventDefault();
      stop();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', stop, true);
    window.addEventListener('keydown', esc, true);
    cancel.current = stop;
  };
  return { box, grab: (key: string) => ({ 'data-sort': key, onPointerDown: (e: PointerEvent) => press(key, e) }) };
}

/** A list of ids with one of them put before another, or at the end */
export const put = (all: string[], id: string, before: string | null): string[] => {
  const rest = all.filter((x) => x !== id);
  const at = before === null ? -1 : rest.indexOf(before);
  return rest.toSpliced(at < 0 ? rest.length : at, 0, id);
};
