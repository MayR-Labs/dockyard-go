// Two fingers to the side go back and forward, once they let go. The page follows how far they are (preload/swipe.ts),
// and this knows when they let go, which a page is never told. See src/native/fingers.m

import { createRequire } from 'node:module';
import path from 'node:path';
import type { InputEvent, WebContents } from 'electron';

interface Now { /** Of the gesture */ number: number; down: boolean; /** Milliseconds since they let go */ ago: number; /** The system took it away */ lost: boolean }
interface Native { start(done: () => void): void; now(): Now }
/** What a page may do. `up`: when the fingers left, if they did already */
export interface Turns { back: boolean; forward: boolean; up: number | null }

/** A quick swipe can be over before a busy page asks. What comes later is only the page rolling on */
const LATE = 300;
/** Without the Mac's own word, what moves so soon after a turn is the rest of the same swipe */
const FRESH = 900;

export class Fingers {
  readonly #native: Native | null = load();
  /** The page that follows them now */
  #who: WebContents | null = null;
  #asked = -1;
  #turned = 0;
  #deaf: (() => void) | null = null;

  constructor() {
    this.#native?.start(() => {
      const n = this.#native!.now();
      if (!n.down) return this.#tell(n.lost ? 'lost' : 'up', Date.now() - n.ago);
      // The page may have asked about this one already, faster than the word of it came here
      if (n.number !== this.#asked) this.#tell('down');
    });
  }

  /** A page feels a movement, and asks whether it may follow. Null: it may not */
  ask(wc: WebContents): Turns | null {
    const h = wc.navigationHistory;
    const can = { back: h.canGoBack(), forward: h.canGoForward() };
    if (this.#native) {
      const n = this.#native.now();
      // Each gesture is for one page, and only once: what rolls on after it isn't another one
      if (!n.number || n.number === this.#asked || n.lost || n.ago > LATE) return null;
      this.#asked = n.number;
      this.#who = wc;
      return { ...can, up: n.down ? null : Date.now() - n.ago };
    }
    this.#deaf?.();
    if (Date.now() - this.#turned < FRESH) return null;
    this.#who = wc;
    // The engine ends its scrolling when they let go, or when the page stops rolling after that
    const hear = (_: unknown, e: InputEvent) => { if (e.type === 'gestureScrollEnd' || e.type === 'gestureFlingStart') { this.#deaf?.(); this.#tell('up'); } };
    wc.on('input-event', hear);
    this.#deaf = () => { this.#deaf = null; if (!wc.isDestroyed()) wc.off('input-event', hear); };
    return { ...can, up: null };
  }

  turn(wc: WebContents, by: unknown): void {
    const h = wc.navigationHistory;
    this.#turned = Date.now();
    if (by === -1 && h.canGoBack()) h.goBack();
    else if (by === 1 && h.canGoForward()) h.goForward();
  }

  /** The word may be late, so it says when it was */
  #tell(what: 'down' | 'up' | 'lost', at = Date.now()): void {
    if (this.#who && !this.#who.isDestroyed()) this.#who.send('page:fingers', what, at);
  }
}

function load(): Native | null {
  // The tests have no fingers, and say it themselves
  if (process.env.DOCKYARD_HOME && process.env.DOCKYARD_TEST_FINGERS) return pretend();
  if (process.platform !== 'darwin') return null;
  try { return createRequire(path.join(import.meta.dirname, 'main.mjs'))('./fingers.node') as Native; } catch (e) { console.error('Dockyard can’t ask macOS about the trackpad', e); return null; }
}

function pretend(): Native {
  let n = { number: 0, down: false, lost: false };
  let ended = 0;
  return {
    start: (done) => { process.on('dockyard-fingers' as 'exit', ((down: boolean, lost = false) => { n = { number: n.number + (down ? 1 : 0), down, lost }; ended = Date.now(); done(); }) as never); },
    now: () => ({ ...n, ago: n.down ? 0 : Date.now() - ended }),
  };
}
