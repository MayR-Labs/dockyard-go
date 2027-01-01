// Two fingers to the side on a trackpad go back and forward, unless the page has something to scroll there.
// Something comes out of the edge and follows them, such as a drop that sticks to it. Nothing happens until they let go, and who moves back first stays here
import { ipcRenderer } from 'electron';
import { BOX, type Dress } from '../shared/pull.ts';
import { Pulled } from '../shared/pulled.ts';

/** How far, in pixels, until letting go turns the page */
const FAR = 150;
/** The drop waits for this much, so that it doesn't look out while somebody scrolls down */
const START = 12;
/** Once it is that far, a hand that trembles doesn't undo it */
const BACK = 0.8;
/** It follows no further than this, so that moving back is felt at once */
const MOST = 1.3;
/** A short and quick one counts too: this far, and this fast in pixels per millisecond, at the end */
const FLICK = { far: 45, speed: 0.5, over: 80 };
/** So long without a movement, and the next one is another gesture */
const PAUSE = 160;
/** The last movements come with the next picture, after the word that the fingers are gone */
const SETTLE = 34;
/** The first movement of fingers is a small one. A wheel begins with a whole notch */
const NOTCH = 90;

interface Turns { back: boolean; forward: boolean; up: number | null; /** What it looks like */ dress: Dress }
interface Gesture {
  x: number; y: number;
  /** Where it goes: -1 is back. 0: not known yet */
  side: -1 | 0 | 1;
  /** It is far enough, so letting go turns the page */
  armed: boolean;
  /** It belongs to the page, or it is done */
  over: boolean;
  turns: Turns | null;
  /** When they let go */
  up: number;
  /** The last movements, for how fast it is, and how it was before each */
  steps: { t: number; x: number; was: { x: number; armed: boolean } }[];
  /** Where the pointer is. While two fingers move, it stays there */
  at: [number, number];
}
let now: Gesture | null = null;
let last = 0;

/** Whether something under the pointer moves to that side, or doesn't want this */
function moves(path: EventTarget[], x: number): boolean {
  const root = document.scrollingElement;
  return [...path, root].some((el) => {
    if (!(el instanceof HTMLElement)) return false;
    if (el instanceof HTMLInputElement && el.type === 'range') return true;
    const s = getComputedStyle(el);
    const whole = el === root || el === document.body || el === document.documentElement;
    if (s.overscrollBehaviorX !== 'auto' && (whole || /auto|scroll/.test(s.overflowX))) return true;
    const room = el.scrollWidth - el.clientWidth;
    if (room < 2 || (el === root ? /hidden|clip/.test(s.overflowX) : !/auto|scroll/.test(s.overflowX))) return false;
    const at = s.direction === 'rtl' ? el.scrollLeft + room : el.scrollLeft;
    return x < 0 ? at > 1 : at < room - 1;
  });
}

// ---------- the drop ----------

interface Drop { box: HTMLElement; is: Pulled }
let bubble: Drop | null = null;

function blow(side: -1 | 1, dress: Dress): Drop {
  if (bubble?.is.side === side) return bubble;
  drop();
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `all:initial;position:fixed;z-index:2147483647;top:calc(50% - ${(BOX.h * dress.scale) / 2}px);${side < 0 ? 'left' : 'right'}:0;width:${BOX.w * dress.scale}px;height:${BOX.h * dress.scale}px;pointer-events:none`;
  box.dataset.look = dress.look;
  const is = new Pulled(side, dress);
  // In a root of its own, the styles of the page don't reach it
  box.attachShadow({ mode: 'open' }).append(is.el);
  document.documentElement.append(box);
  return (bubble = { box, is });
}
function fill(b: Drop, armed: boolean): void { b.is.fill(armed); b.box.dataset.full = String(armed); }
function drop(): void { if (!bubble) return; bubble.is.end(); bubble.box.remove(); bubble = null; }
function leave(turned: boolean): void {
  const b = bubble;
  if (!b) return;
  bubble = null;
  if (!turned) b.box.dataset.full = 'false';
  b.is.leave(turned, () => b.box.remove());
}

// ---------- the fingers ----------

function stop(g: Gesture): void { g.over = true; leave(false); }

function draw(g: Gesture): void {
  if (g.over || !g.side || !g.turns || !(g.side < 0 ? g.turns.back : g.turns.forward)) return;
  const far = g.x * g.side;
  const armed = far >= FAR * (g.armed ? BACK : 1);
  if (far <= START && !bubble) return;
  const b = blow(g.side, g.turns.dress);
  b.is.pull(Math.max(0, far - START) / (FAR - START));
  if (armed !== g.armed) fill(b, armed);
  g.armed = armed;
}

/** They let go. It turns if the drop was full, or after a quick flick */
function settle(g: Gesture): void {
  if (g.over || !g.turns) return;
  draw(g);
  const quick = g.steps.filter((s) => s.t >= g.up - FLICK.over).reduce((sum, s) => sum + s.x, 0) * g.side / FLICK.over;
  const can = g.side !== 0 && (g.side < 0 ? g.turns.back : g.turns.forward);
  if (!can || !(g.armed || (g.x * g.side >= FLICK.far && quick >= FLICK.speed))) return stop(g);
  g.over = true;
  leave(true);
  ipcRenderer.send('page:turn', g.side);
}
function letGo(g: Gesture, at: number): void {
  g.up = performance.now() - Math.max(0, Date.now() - at);
  // Word of it can come after the page began to roll on. That wasn't the fingers, so it is taken back
  const rest = g.steps.findIndex((s) => s.t > g.up);
  if (rest >= 0) { ({ x: g.x, armed: g.armed } = g.steps[rest]!.was); g.steps.length = rest; }
  setTimeout(() => settle(g), SETTLE);
}

ipcRenderer.on('page:fingers', (_, what: unknown, at: number) => {
  const g = now;
  if (!g) return;
  // The first movement may be here before this word of it, and isn't thrown away
  if (what === 'down') { if (g.over) now = null; } else if (what === 'up') letGo(g, at); else stop(g);
});
window.addEventListener('pageshow', () => { now = null; drop(); });
// The pointer moves, so nobody swipes any more
window.addEventListener('mousemove', (e) => { if (e.isTrusted && now && !now.over && Math.hypot(e.screenX - now.at[0], e.screenY - now.at[1]) > 6) stop(now); }, { passive: true });

window.addEventListener('wheel', (e) => {
  if (!e.isTrusted) return;
  const t = performance.now();
  // Fingers may rest for as long as they like, and it is still the same gesture
  if (!now || (now.over && t - last > PAUSE)) {
    const own = e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.deltaMode !== 0 || Math.abs(e.deltaX) >= NOTCH;
    const g: Gesture = { x: 0, y: 0, side: 0, armed: false, over: own, turns: null, up: Infinity, steps: [], at: [e.screenX, e.screenY] };
    now = g;
    if (!own) void ipcRenderer.invoke('page:turns').then((x: Turns | null) => { g.turns = x; if (!x) return stop(g); draw(g); if (x.up !== null) letGo(g, x.up); });
  }
  last = t;
  const g = now;
  // What comes after they let go is only the page rolling on
  if (g.over || e.timeStamp > g.up) return;
  if (e.defaultPrevented) return stop(g);
  const was = { x: g.x, armed: g.armed };
  g.y += e.deltaY;
  g.x += e.deltaX;
  if (!g.side && g.x !== 0) {
    g.side = g.x < 0 ? -1 : 1;
    if (moves(e.composedPath(), g.x)) return stop(g);
  }
  if (g.side) g.x = g.side * Math.max(0, Math.min(FAR * MOST, g.x * g.side));
  // Up and down is scrolling, unless the drop is well on its way
  if (!g.armed && Math.abs(g.y) > Math.max(12, Math.abs(g.x) / 2)) return stop(g);
  g.steps.push({ t: e.timeStamp, x: e.deltaX, was });
  if (g.steps.length > 40) g.steps.shift();
  draw(g);
}, { passive: true });
