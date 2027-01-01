// What comes out of the edge of a page when two fingers go to the side: its looks, their shapes, and how each of them moves.
// Nothing here knows of a page. What puts it on one, and into the settings, is shared/pulled.ts

import { oneOf, rec } from './read.ts';

/** Each with its name, and what it is like */
export const LOOKS = {
  slime: ['Slime', 'Thick and sticky. Its neck stretches, and never tears.'],
  drop: ['Droplet', 'Like water. It comes off the edge when it is far enough.'],
  wave: ['Wave', 'The whole edge swells up, and rolls back.'],
  band: ['Rubber band', 'Pulled tight between two points, and it twangs when you let go.'],
  ring: ['Ring', 'The calm one. A ring fills up, and nothing wobbles.'],
} as const satisfies Record<string, readonly [string, string]>;
export type PullLook = keyof typeof LOOKS;
/** Without a colour: pale, and dark once it is far enough. `theme`: the colour of the profile */
export const INKS = {
  plain: ['Light and dark', null], theme: ['The colour of your profile', null],
  blue: ['Blue', '#2b73c9'], green: ['Green', '#1f8450'], purple: ['Purple', '#7648d4'], pink: ['Pink', '#c9336f'], orange: ['Orange', '#bd5208'], red: ['Red', '#c22f2b'],
} as const satisfies Record<string, readonly [string, string | null]>;
export type PullInk = keyof typeof INKS;
export const SIZES = { small: ['Small', 0.8], usual: ['Medium', 1], large: ['Large', 1.3] } as const satisfies Record<string, readonly [string, number]>;
export type PullSize = keyof typeof SIZES;
/** What somebody chose */
export interface Pull { look: PullLook; ink: PullInk; size: PullSize }
export const USUAL_PULL: Pull = { look: 'slime', ink: 'plain', size: 'usual' };
const keys = <T extends object>(x: T) => Object.keys(x) as (keyof T)[];
export const LOOK_IDS = keys(LOOKS);
export const INK_IDS = keys(INKS);
export const SIZE_IDS = keys(SIZES);
export function readPull(raw: unknown, was: Pull): Pull {
  const x = rec(raw);
  return { look: oneOf(x.look, LOOK_IDS, was.look), ink: oneOf(x.ink, INK_IDS, was.ink), size: oneOf(x.size, SIZE_IDS, was.size) };
}
/** What a page is told of it: the colour itself, and not whose it is */
export interface Dress { look: PullLook; fill: string | null; scale: number }
export const dressOf = (x: Pull, theme: string): Dress => ({ look: x.look, fill: x.ink === 'theme' ? theme : INKS[x.ink][1], scale: SIZES[x.size][1] });

/** Its usual size, half across */
const R = 21;
/** How far its middle is from the edge when letting go turns the page */
const OUT = 45;
/** The box that it is drawn in. The edge is at 0, and its middle is half way down */
export const BOX = { w: 132, h: 230 } as const;

const keep = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const ease = (n: number) => { const x = keep(n, 0, 1); return x * x * (3 - 2 * x); };
const two = (n: number) => Math.round(n * 100) / 100;

/** What moves to a place as if something elastic held it */
class Spring {
  x: number; v = 0; to: number;
  constructor(x: number) { this.x = x; this.to = x; }
  step(dt: number, [hard, slow]: readonly [number, number]): void { this.v += (hard * (this.to - this.x) - slow * this.v) * dt; this.x += this.v * dt; }
  get still(): boolean { return Math.abs(this.to - this.x) < 0.15 && Math.abs(this.v) < 2; }
}
/** Hard and slow: the first pulls, the second brakes. Held by fingers it follows them, and let go it trembles, each look in its own way */
type Hold = readonly [number, number];
const MOVES: Record<PullLook, { held: Hold; free: Hold; foot: Hold; swell: Hold }> = {
  slime: { held: [620, 36], free: [210, 8.5], foot: [230, 15], swell: [420, 17] },
  drop: { held: [620, 34], free: [230, 9.5], foot: [230, 15], swell: [420, 15] },
  wave: { held: [480, 34], free: [190, 10.5], foot: [140, 12], swell: [300, 17] },
  band: { held: [760, 42], free: [950, 10], foot: [300, 24], swell: [420, 17] },
  ring: { held: [620, 50], free: [260, 33], foot: [260, 33], swell: [420, 41] },
};
/** How fast the two ends draw back after the neck of a droplet tore, and how soon they find each other again */
const TEAR: Hold = [520, 40];

export interface Drawn {
  /** What is filled */
  path: string;
  /** A line over it, for a band or a ring, and how thick it is */
  line: string; thick: number;
  /** The middle of the drop, for the arrow on it */ x: number; /** How large the arrow is, and how wide against how high */ size: number; wide: number; high: number;
}

export class Pulling {
  readonly look: PullLook;
  readonly #by;
  /** The middle of the drop */
  readonly #drop = new Spring(-R - 6);
  /** Where it holds on to the edge. It comes after the drop, as something thick does */
  readonly #foot = new Spring(-R - 6);
  /** In hundredths, so that it is still at about the same time as the others */
  readonly #swell = new Spring(0);
  /** Whether the neck of a droplet is torn, in hundredths */
  readonly #torn = new Spring(0);
  held = true;
  constructor(look: PullLook = 'slime') { this.look = look; this.#by = MOVES[look]; }

  /** 0 is behind the edge, and 1 is where letting go turns the page. Past that it only gives way a little */
  pull(part: number): void { this.#drop.to = -R + (R + OUT) * (part <= 1 ? 1 - (1 - Math.max(0, part)) ** 2 : 1 + (part - 1) * 0.75); }
  fill(full: boolean): void { this.#swell.to = full ? 100 : 0; }
  /** Nobody holds it any more. It goes back behind the edge, after a last jump if the page turns */
  free(jump = false): void { this.held = false; if (!jump) this.back(); else if (this.look !== 'ring') this.#drop.v += 560; }
  back(): void { this.#drop.to = -R - 1; this.#swell.to = 0; }
  /** For those who want nothing to move by itself */
  rest(): void { for (const s of [this.#drop, this.#foot, this.#swell]) { s.x = s.to; s.v = 0; } this.#foot.x = this.#drop.x; this.#tear(); this.#torn.x = this.#torn.to; }
  get still(): boolean { return this.#drop.still && this.#foot.still && this.#swell.still && this.#torn.still; }
  /** Torn when it is nearly far enough, and whole again a little sooner than it tore */
  #tear(): void { if (this.look === 'drop') this.#torn.to = (this.#drop.x + R) / (R + OUT) > (this.#torn.to ? 0.9 : 0.99) ? 100 : 0; }

  /** So many seconds later. In small steps, because a page that was busy would throw it off the screen */
  step(seconds: number): void {
    for (let left = Math.min(seconds, 0.064); left > 0; left -= 1 / 240) {
      const dt = Math.min(left, 1 / 240);
      this.#drop.step(dt, this.held ? this.#by.held : this.#by.free);
      this.#foot.to = this.#drop.x;
      this.#foot.step(dt, this.#by.foot);
      this.#swell.step(dt, this.#by.swell);
      this.#tear();
      this.#torn.step(dt, TEAR);
    }
  }

  draw(): Drawn { return this.#draws[this.look](); }
  readonly #draws: Record<PullLook, () => Drawn> = { slime: () => this.#slime(), drop: () => this.#droplet(), wave: () => this.#wave(), band: () => this.#band(), ring: () => this.#ring() };

  /** What the looks have in common: where it is, and how large */
  #body() {
    const x = this.#drop.x;
    const r = R + keep(this.#swell.x / 100, -0.3, 1.5) * 4.5;
    // Fast is long and thin, and when it is stopped it is short and round for a moment
    const long = keep(this.#drop.v / 2600, -0.16, 0.24);
    return { x, r, a: r * (1 + long), b: r * (1 - long * 0.75), near: (x + R) / (R + OUT) };
  }
  #slime(): Drawn {
    const { x, r, a, b, near } = this.#body();
    const foot = keep((this.#foot.x + R) / (R + OUT), 0, 1.35);
    // The foot grows wide while the drop comes out of it, and is drawn together as it is pulled away
    const half = two(b + 14 + 40 * ease(foot / 0.6) - 30 * ease((foot - 0.55) / 0.75));
    // Where the neck meets the drop: in front at first, so that it is only a swelling of the edge, and far behind it at the end
    const cos = keep(Math.max(Math.cos(((26 + 108 * keep(near, 0, 1.08) ** 0.8) * Math.PI) / 180), (0.4 * (x + a) - x) / a), -0.9, 0.995);
    const sin = Math.sqrt(1 - cos * cos);
    const [px, py] = [x + a * cos, b * sin];
    const size = Math.hypot(a * sin, b * cos);
    // However far it is pulled, the neck never tears
    const reach = Math.min(Math.max(2, Math.hypot(px, half - py) * 0.46), cos < 0 ? ((py - 4) * size) / (-b * cos) : 99);
    const [qx, qy] = [px - (reach * a * sin) / size, py + (reach * b * cos) / size];
    const hold = two(half - Math.max(6, (half - py) * 0.62));
    const m = BOX.h / 2;
    const p = (n: number) => two(m + n);
    return {
      path: `M-2 ${p(-half)}L0 ${p(-half)}C0 ${p(-hold)} ${two(qx)} ${p(-qy)} ${two(px)} ${p(-py)}A${two(a)} ${two(b)} 0 ${cos < 0 ? 1 : 0} 1 ${two(px)} ${p(py)}C${two(qx)} ${p(qy)} 0 ${p(hold)} 0 ${p(half)}L-2 ${p(half)}Z`,
      line: '', thick: 0, x: two(x), size: two(keep(0.55 + near * 0.45, 0.4, 1) * (r / R)), wide: two(a / r), high: two(b / r),
    };
  }

  /** A hill on the edge and a drop with a tail. They meet in a neck, until that is so thin that it tears */
  #droplet(): Drawn {
    const { x, r, a, b, near } = this.#body();
    if (x + a < 0.5) return { path: 'M0 0', line: '', thick: 0, x: two(x), size: 0.4, wide: 1, high: 1 }; // all of it is behind the edge
    const torn = keep(this.#torn.x / 100, 0, 1) * ease((near - 0.25) / 0.3); // at the edge it is one again
    const thin = ease((near - 0.28) / 0.71);
    const half = (b + 16 + 20 * ease(near / 0.5)) * (1 - 0.3 * thin) * (1 - 0.35 * torn);
    const behind = Math.max(Math.cos(((26 + 122 * keep(near, 0, 1) ** 0.8) * Math.PI) / 180), (0.4 * (x + a) - x) / a);
    const cos = keep(behind + (-0.9 - behind) * torn, -0.9, 0.995);
    const sin = Math.sqrt(1 - cos * cos);
    const [px, py] = [x + a * cos, b * sin];
    const size = Math.hypot(a * sin, b * cos);
    const meet = px * 0.5;
    const neck = (py + (half - py) * 0.24) * (1 - thin) + 1.6 * thin * (1 - torn);
    // How steep the side is where the two meet. A neck that is nearly torn is level there
    const steep = ((half - py) / Math.max(0.5, px)) * (1 - thin);
    const hill = meet * (1 - torn) + 5 * torn;
    const tail = meet * (1 - torn) + (x - a * 0.99) * torn;
    const m = BOX.h / 2;
    const p = (n: number) => two(m + n);
    const [h1, h2] = [hill * 0.5, neck + Math.min(steep * hill * 0.5, (half - neck) * 0.5)];
    const reach = (px - tail) * 0.45;
    const [t1, t2] = [tail + reach, keep(neck - steep * reach, 0, neck)];
    const back = Math.min((px - tail) * 0.55, cos < 0 ? (py * size) / (-b * cos) : 99);
    const [qx, qy] = [px - (back * a * sin) / size, py + (back * b * cos) / size];
    const on = half * 0.55;
    return {
      path: `M-2 ${p(-half)}L0 ${p(-half)}C0 ${p(-on)} ${two(h1)} ${p(-h2)} ${two(hill)} ${p(-neck)}L${two(hill)} ${p(neck)}C${two(h1)} ${p(h2)} 0 ${p(on)} 0 ${p(half)}L-2 ${p(half)}Z`
        + `M${two(tail)} ${p(-neck)}C${two(t1)} ${p(-t2)} ${two(qx)} ${p(-qy)} ${two(px)} ${p(-py)}A${two(a)} ${two(b)} 0 ${cos < 0 ? 1 : 0} 1 ${two(px)} ${p(py)}C${two(qx)} ${p(qy)} ${two(t1)} ${p(t2)} ${two(tail)} ${p(neck)}Z`,
      line: '', thick: 0, x: two(x), size: two(keep(0.55 + near * 0.45, 0.4, 1) * (r / R)), wide: two(a / r), high: two(b / r),
    };
  }

  /** The edge itself, as high as it is pulled. Its foot comes after it, so it is narrow while it rises and wide when it falls */
  #wave(): Drawn {
    const { x, r, near } = this.#body();
    const high = Math.max(0, (x + R) * 0.94 + (r - R));
    const late = keep((this.#foot.x - x) / (R + OUT), -0.5, 0.5);
    const half = keep(82 + 26 * keep(near, 0, 1) + 34 * late, 50, BOX.h / 2 - 2);
    const top = half * keep(0.42 + 0.22 * late, 0.25, 0.6);
    const m = BOX.h / 2;
    const p = (n: number) => two(m + n);
    const h = two(high);
    return {
      path: `M-2 ${p(-half)}L0 ${p(-half)}C0 ${p(-half * 0.5)} ${h} ${p(-top)} ${h} ${p(0)}C${h} ${p(top)} 0 ${p(half * 0.5)} 0 ${p(half)}L-2 ${p(half)}Z`,
      line: '', thick: 0, x: two(high - 21), size: two(keep(0.5 + near * 0.5, 0.4, 1) * (r / R)), wide: 1, high: 1,
    };
  }

  /** A line from one point of the edge to another, and around what pulls it */
  #band(): Drawn {
    const { x, r: full, near } = this.#body();
    const r = full * 0.84;
    const ends = 96;
    // The longer it is pulled, the thinner it is
    const thick = two(Math.max(0, 7.5 - 3.5 * keep(near, 0, 1.2)) * ease(near * 5));
    const m = BOX.h / 2;
    const away = Math.hypot(x, ends);
    const turn = Math.atan2(ends, x) - Math.asin((r + thick / 2) / away);
    const far = Math.sqrt(away ** 2 - (r + thick / 2) ** 2);
    const [tx, ty] = [two(far * Math.cos(turn)), -ends + far * Math.sin(turn)];
    const round = two(r + thick / 2);
    return {
      path: `M${two(x - r)} ${m}a${two(r)} ${two(r)} 0 1 1 ${two(2 * r)} 0a${two(r)} ${two(r)} 0 1 1 ${two(-2 * r)} 0Z`,
      line: `M0 ${m - ends}L${tx} ${two(m + ty)}A${round} ${round} 0 0 1 ${tx} ${two(m - ty)}L0 ${m + ends}`,
      thick, x: two(x), size: two(keep(0.55 + near * 0.45, 0.4, 1) * (full / R) * 0.9), wide: 1, high: 1,
    };
  }

  /** A disc, and a line around it that is closed when it is far enough */
  #ring(): Drawn {
    const { x: at, r: full, near } = this.#body();
    const x = at - 6;
    const r = full * 0.86;
    const round = r + 5.5;
    const part = keep((1 - Math.sqrt(1 - keep(near, 0, 1)) - 0.12) / 0.84, 0, 1); // as far as the fingers are, and it is closed when they are far enough
    const m = BOX.h / 2;
    const end = part * Math.PI * 2;
    return {
      path: `M${two(x - r)} ${m}a${two(r)} ${two(r)} 0 1 1 ${two(2 * r)} 0a${two(r)} ${two(r)} 0 1 1 ${two(-2 * r)} 0Z`,
      line: part > 0.995 ? `M${two(x)} ${two(m - round)}a${two(round)} ${two(round)} 0 1 1 0 ${two(2 * round)}a${two(round)} ${two(round)} 0 1 1 0 ${two(-2 * round)}Z`
        : part ? `M${two(x)} ${two(m - round)}A${two(round)} ${two(round)} 0 ${part > 0.5 ? 1 : 0} 1 ${(x + round * Math.sin(end)).toFixed(3)} ${(m - round * Math.cos(end)).toFixed(3)}` : '',
      thick: part ? 3.5 : 0, x: two(x), size: two(keep(0.55 + near * 0.45, 0.4, 1) * (full / R) * 0.92), wide: 1, high: 1,
    };
  }
}
