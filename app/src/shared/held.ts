// The numbers that appear on apps, workspaces or tabs while ⌘, ⌥⌘ or ⌃ is held down

export type Held = 'apps' | 'workspaces' | 'tabs';
/** What a key press says, as Electron tells it */
export interface Press { type: string; key: string; meta: boolean; control: boolean; alt: boolean; shift: boolean }

/** Long enough that a quick shortcut shows nothing */
export const HOLD = 550;
const NAMES: Record<string, 'meta' | 'control' | 'alt' | 'shift'> = { Meta: 'meta', Control: 'control', Alt: 'alt', Shift: 'shift' };

/** Which numbers work with the keys that are down now. The keys are those of `appN`, `workspaceN` and `tabN` */
export function heldBy(p: Press, mac: boolean): Held | null {
  const down = { meta: p.meta, control: p.control, alt: p.alt, shift: p.shift };
  // Systems differ in whether a key counts itself, so what happens to it decides
  const own = NAMES[p.key];
  if (own) down[own] = p.type !== 'keyUp';
  const { meta, control, alt, shift } = down;
  if (mac) return shift ? null : meta && !control ? (alt ? 'workspaces' : 'apps') : control && !meta && !alt ? 'tabs' : null;
  if (shift) return control && !alt && !meta ? 'tabs' : null;
  // Both at once are AltGr, which writes letters
  return meta || control === alt ? null : control ? 'apps' : 'workspaces';
}

/** Shows them after a moment, and takes them away when the keys are let go or do something else */
export class Holding {
  #shown: Held | null = null;
  #now: Held | null = null;
  /** The keys were used for something, so nothing comes until they are let go */
  #used = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  readonly #show: (what: Held | null) => void;
  readonly #mac: boolean;
  readonly #after: number;
  constructor(show: (what: Held | null) => void, mac: boolean, after = HOLD) { this.#show = show; this.#mac = mac; this.#after = after; }

  press(p: Press): void {
    const now = heldBy(p, this.#mac);
    if (!(p.key in NAMES)) {
      // Another number may follow the first, so they stay for that
      if (p.type === 'keyUp' || !now || (this.#shown && /^\d$/.test(p.key))) return;
      this.#used = true;
      return this.#set(null);
    }
    if (now === this.#now) return;
    this.#now = now;
    clearTimeout(this.#timer);
    if (!now) { this.#used = false; return this.#set(null); }
    if (this.#used) return;
    if (this.#shown) return this.#set(now);
    this.#timer = setTimeout(() => this.#set(now), this.#after);
  }
  /** The window isn't in front any more, so nobody says when they are let go */
  end(): void { this.#now = null; this.#used = false; this.#set(null); }

  #set(what: Held | null): void {
    clearTimeout(this.#timer);
    if (what === this.#shown) return;
    this.#shown = what;
    this.#show(what);
  }
}
