// Two fingers to the side on a trackpad go back and forward, unless the page has something to scroll there
import { ipcRenderer } from 'electron';

/** How far, in pixels, until it goes */
const FAR = 220;
/** So long without a movement, and the next one is another gesture */
const PAUSE = 160;
/** A page that just came may get the rest of the movement that led to it */
const FRESH = 900;
/** The first movement of fingers is a small one. A wheel begins with a whole notch */
const NOTCH = 90;

interface Gesture { x: number; y: number; /** It belongs to the page, or it is done */ over: boolean; turns: { back: boolean; forward: boolean } | null }
let now: Gesture | null = null;
let last = 0;
let since = performance.now();
let end: ReturnType<typeof setTimeout> | undefined;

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

let mark: HTMLElement | null = null;
/** An arrow comes in from the side, and is whole when it goes */
function show(back: boolean, part: number): void {
  if (!mark) {
    mark = document.createElement('div');
    mark.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:calc(50% - 24px);width:48px;height:48px;border-radius:24px;pointer-events:none;background:#17242c;color:#fff;box-shadow:0 2px 14px rgba(0,0,0,.35)';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 18 18', width: '24', height: '24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' })) svg.setAttribute(k, v);
    svg.style.cssText = 'position:absolute;left:12px;top:12px';
    svg.append(line);
    mark.append(svg);
    mark.setAttribute('aria-hidden', 'true');
    document.documentElement.append(mark);
  }
  mark.querySelector('path')!.setAttribute('d', back ? 'M11 4 6 9l5 5' : 'm7 4 5 5-5 5');
  mark.style.left = back ? '0' : 'auto';
  mark.style.right = back ? 'auto' : '0';
  mark.style.opacity = String(0.35 + part * 0.65);
  mark.style.transform = `translateX(${(back ? 1 : -1) * (part * 64 - 48)}px)`;
}
function hide(): void { mark?.remove(); mark = null; }

window.addEventListener('pageshow', () => { since = performance.now(); now = null; hide(); });
window.addEventListener('wheel', (e) => {
  if (!e.isTrusted) return;
  const t = performance.now();
  if (!now || t - last > PAUSE) {
    const own = e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.deltaMode !== 0 || Math.abs(e.deltaX) >= NOTCH || t - since < FRESH;
    const g: Gesture = { x: 0, y: 0, over: own, turns: null };
    now = g;
    if (!own) void ipcRenderer.invoke('page:turns').then((x: Gesture['turns']) => { g.turns = x; if (!x) g.over = true; });
  }
  last = t;
  const g = now;
  if (g.over) return;
  const first = g.x === 0;
  g.x += e.deltaX;
  g.y += e.deltaY;
  if (e.defaultPrevented || (first && g.x !== 0 && moves(e.composedPath(), g.x)) || Math.abs(g.y) > Math.max(12, Math.abs(g.x) / 2)) { g.over = true; hide(); return; }
  clearTimeout(end);
  end = setTimeout(hide, PAUSE);
  const back = g.x < 0;
  if (!g.turns || !(back ? g.turns.back : g.turns.forward)) return hide();
  const part = Math.min(1, Math.abs(g.x) / FAR);
  if (part > 0.1) show(back, part); else hide();
  if (part < 1) return;
  g.over = true;
  ipcRenderer.send('page:turn', back ? -1 : 1);
}, { passive: true });
