import type { KeySound } from './games/typing.ts';
import type { Sound } from './timer.ts';

// Every sound of Dockyard, drawn sample by sample, so there are no files to load and none to
// license. A key, or a wooden bar, is a body with many small resonances that something soft hits,
// in a small room. A burst of noise alone is what makes such sounds cheap.

export type Stereo = [Float32Array, Float32Array];
export type Play = 'place' | 'slide' | 'flip' | 'good' | 'bad' | 'win' | 'lose';

/** Chance that is the same every time, so that a key always sounds like itself */
function chance(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One resonance rings on after `hit`: hz, how loud, and the seconds in which it falls to a third */
function ringOn(out: Float32Array, hit: Float32Array, rate: number, hz: number, loud: number, fade: number): void {
  if (hz > rate * 0.45) return;
  const w = (2 * Math.PI * hz) / rate;
  const r = Math.exp(-1 / (fade * rate));
  const [a, b, g] = [2 * r * Math.cos(w), r * r, loud * Math.sin(w)];
  let [y1, y2] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    const y = (hit[i] ?? 0) * g + a * y1 - b * y2;
    y2 = y1;
    y1 = y;
    out[i]! += y;
  }
}

/** Takes away what is above hz, gently */
function soften(x: Float32Array, rate: number, hz: number): void {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let [a, b] = [0, 0];
  for (let i = 0; i < x.length; i++) {
    a += k * (x[i]! - a);
    b += k * (a - b);
    x[i] = b;
  }
}

/** The end goes to nothing, so that it doesn't click */
function finish(all: Stereo, rate: number, loud: number): Stereo {
  const top = Math.max(1e-9, ...all.map((c) => c.reduce((n, x) => Math.max(n, Math.abs(x)), 0)));
  const out = Math.min(all[0].length, Math.round(rate * 0.02));
  for (const c of all) for (let i = 0; i < c.length; i++) c[i]! *= (loud / top) * Math.min(1, (c.length - i) / out);
  return all;
}

/** The desk and the walls near by: a few early echoes, darker than the sound and different for each ear */
function near(dry: Float32Array, rate: number, wet: number): Stereo {
  const dark = dry.slice();
  soften(dark, rate, 2600);
  return ([[0.0031, 0.0079, 0.0137, 0.0211], [0.0043, 0.0067, 0.0159, 0.0239]] as const).map((echoes) => {
    const c = dry.slice();
    echoes.forEach((s, n) => {
      const at = Math.round(s * rate);
      const g = wet * 0.72 ** n;
      for (let i = at; i < c.length; i++) c[i]! += dark[i - at]! * g;
    });
    return c;
  }) as Stereo;
}

// ---------- keys ----------

interface Case { /** Where the body is loudest, and how wide that is in octaves */ body: number; wide: number; fade: number; /** How hard the touch is: seconds that it takes */ touch: number; /** The rustle of plastic */ air: number; airHz: number; top: number; /** A leaf that snaps before the key is down */ snap?: number; /** Metal */ metal?: number }
const CASES: Record<Exclude<KeySound, 'none'>, Case> = {
  soft: { body: 900, wide: 1.15, fade: 0.012, touch: 0.00075, air: 0.2, airHz: 3000, top: 6500 },
  clicky: { body: 1500, wide: 1.3, fade: 0.009, touch: 0.00042, air: 0.17, airHz: 5000, top: 11000, snap: 0.6 },
  deep: { body: 430, wide: 1.1, fade: 0.0175, touch: 0.0011, air: 0.13, airHz: 2000, top: 4200 },
  typewriter: { body: 1050, wide: 1.4, fade: 0.012, touch: 0.0004, air: 0.2, airHz: 4200, top: 9500, metal: 0.45 },
};

/** `seed` is the key, and `turn` which of its few sounds this is: no two strokes are the same */
export function keySound(rate: number, kind: Exclude<KeySound, 'none'>, seed: number, turn: number, big: boolean, up: boolean): Stereo {
  const c = CASES[kind];
  const key = chance(seed * 7919 + 13);
  const now = chance(seed * 104_729 + turn * 131 + (up ? 7 : 0));
  const size = Math.ceil(rate * (big ? 0.26 : 0.2));
  const hit = new Float32Array(size);
  const start = c.snap && !up ? Math.round(rate * 0.0065) : 0;
  const long = Math.round(rate * c.touch * (up ? 0.7 : 1) * (0.94 + now() * 0.12));
  for (let i = 0; i < long; i++) hit[start + i] = Math.sin((Math.PI * i) / long) ** 2 * (0.75 + (now() * 2 - 1) * 0.35);

  const out = new Float32Array(size);
  // Every key has its own place on the plate, and a space bar has a big hollow one
  const tune = (big ? 0.66 : 1) * (0.92 + key() * 0.16) * (up ? 1.55 : 1) * (0.99 + now() * 0.02);
  const count = 22;
  for (let i = 0; i < count; i++) {
    const hz = 110 * 2 ** (((i + key() * 0.8) / count) * 5.6) * tune;
    const off = Math.log2(hz / (c.body * tune)) / c.wide;
    const loud = Math.exp(-off * off * 0.7) * (0.5 + key() * 0.5) * (0.85 + now() * 0.3) * (key() < 0.2 ? -1 : 1) * (hz / c.body) ** 0.6;
    ringOn(out, hit, rate, hz, loud, c.fade * Math.min(1.5, (c.body / hz) ** 0.55) * (big ? 1.35 : 1) * (up ? 0.6 : 1));
  }
  if (c.metal) for (const [hz, loud, fade] of [[1180, 0.9, 0.03], [1974, 0.7, 0.036], [2893, 0.5, 0.03], [4120, 0.3, 0.02]] as const) ringOn(out, hit, rate, hz * (0.97 + key() * 0.06), loud * c.metal * (up ? 0.4 : 1), fade);

  const top = out.reduce((n, x) => Math.max(n, Math.abs(x)), 0) || 1;
  // The touch of plastic on plastic: short, soft at both ends, and quiet
  const rub = new Float32Array(size);
  for (let i = 0; i < rate * 0.03; i++) { const t = i / rate; rub[start + i] = (now() * 2 - 1) * Math.min(1, t / 0.0004) * Math.exp(-t / 0.004); }
  soften(rub, rate, c.airHz);
  const rubTop = rub.reduce((n, x) => Math.max(n, Math.abs(x)), 0) || 1;
  for (let i = 0; i < size; i++) out[i] = out[i]! / top + (rub[i]! / rubTop) * c.air * 2;
  if (c.snap) {
    const tick = new Float32Array(size);
    const one = new Float32Array(size);
    for (let i = 0; i < rate * 0.0004; i++) one[i] = 1 - i / (rate * 0.0004);
    for (const [hz, loud, fade] of [[2350, 0.7, 0.0032], [3480, 1, 0.0028], [4900, 0.55, 0.0018]] as const) ringOn(tick, one, rate, hz * (0.97 + key() * 0.06), loud, fade);
    const tickTop = tick.reduce((n, x) => Math.max(n, Math.abs(x)), 0) || 1;
    for (let i = 0; i < size; i++) out[i]! += (tick[i]! / tickTop) * c.snap * (up ? 0.55 : 1);
  }
  soften(out, rate, c.top * (up ? 1.2 : 1));
  // A little louder or softer each time, as fingers are
  return finish(near(out, rate, 0.24), rate, (up ? 0.17 : 0.62) * (0.88 + now() * 0.12));
}

// ---------- notes ----------

type Bar = 'wood' | 'glass' | 'felt' | 'bell';
/** What rings with a note: how much higher, how loud, how long */
const BARS: Record<Bar, { parts: readonly (readonly [by: number, loud: number, long: number])[]; touch: number }> = {
  wood: { parts: [[1, 1, 1], [3.93, 0.16, 0.22], [9.2, 0.04, 0.09]], touch: 0.0035 },
  glass: { parts: [[1, 1, 1], [2.003, 0.2, 0.7], [3.01, 0.09, 0.45], [5.2, 0.03, 0.2]], touch: 0.005 },
  felt: { parts: [[1, 1, 1], [2.001, 0.28, 0.6], [3.003, 0.08, 0.35]], touch: 0.012 },
  // The hum an octave under, the third, the fifth: what makes a bell a bell
  bell: { parts: [[0.5, 0.35, 1.5], [1, 1, 1], [1.002, 0.35, 1.1], [1.19, 0.3, 0.75], [1.5, 0.2, 0.6], [2, 0.42, 0.5], [2.74, 0.12, 0.28], [4.1, 0.05, 0.15]], touch: 0.004 },
};
type Note = [bar: Bar, hz: number, at: number, loud: number, fade: number];

/** Many echoes that grow dark and die away, as in a room with a carpet */
function room(dry: Stereo, rate: number, wet: number, long: number): Stereo {
  const count = 6;
  const lines = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617].map((s) => new Float32Array(Math.round(s * rate)));
  const back = lines.map((l) => 10 ** ((-3 * l.length) / rate / long));
  const at = lines.map(() => 0);
  const low = new Float64Array(count);
  const k = 1 - Math.exp((-2 * Math.PI * 3000) / rate);
  const out: Stereo = [dry[0].slice(), dry[1].slice()];
  for (let i = 0; i < dry[0].length; i++) {
    let mean = 0;
    for (let n = 0; n < count; n++) mean += low[n]! += k * (lines[n]![at[n]!]! - low[n]!);
    mean /= count / 2;
    for (let n = 0; n < count; n++) {
      const l = lines[n]!;
      l[at[n]!] = dry[n & 1]![i]! * 0.4 + (low[n]! - mean) * back[n]!;
      if (++at[n]! === l.length) at[n] = 0;
      out[n & 1]![i]! += wet * low[n]!;
    }
  }
  return out;
}

function played(rate: number, notes: readonly Note[], loud: number, wet = 0.5, long = 1.1): Stereo {
  const ends = Math.max(...notes.map(([, , at, , fade]) => at + fade * 5));
  const size = Math.ceil(rate * (ends + long * 0.7));
  const dry: Stereo = [new Float32Array(size), new Float32Array(size)];
  notes.forEach(([bar, hz, at, much, fade], n) => {
    const from = Math.round(at * rate);
    const side = notes.length > 1 ? 0.5 + 0.22 * Math.sin(n * 2.1) : 0.5; // a little to the left, a little to the right
    for (const [by, l, f] of BARS[bar].parts) {
      const tau = fade * f;
      for (let i = 0; i < Math.min(size - from, rate * tau * 7); i++) {
        const t = i / rate;
        const v = Math.sin(2 * Math.PI * hz * by * t) * much * l * Math.exp(-t / tau) * (t < BARS[bar].touch ? Math.sin((t / BARS[bar].touch) * (Math.PI / 2)) ** 2 : 1);
        dry[0][from + i]! += v * (1 - side);
        dry[1][from + i]! += v * side;
      }
    }
  });
  return finish(room(dry, rate, wet, long), rate, loud);
}

const [C4, G4, A4, C5, D5, E5, G5, A5, C6, E6] = [261.63, 392, 440, 523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1318.51] as const;

/** For the games. All notes are of one scale, so that whatever comes together fits */
export function playSound(rate: number, what: Play, n = 0): Stereo {
  const some = [C5, D5, E5, G5, A5][n % 5]!;
  switch (what) {
    case 'place': return played(rate, [['wood', some * 0.5, 0, 1, 0.055]], 0.42, 0.22, 0.35);
    case 'slide': return played(rate, [['wood', G4 * (0.97 + (n % 5) * 0.015), 0, 1, 0.04]], 0.3, 0.2, 0.3);
    case 'flip': return played(rate, [['wood', A4 * (0.97 + (n % 5) * 0.015), 0, 0.9, 0.035], ['wood', C5, 0.035, 0.5, 0.03]], 0.28, 0.2, 0.3);
    case 'good': return played(rate, [['glass', E5, 0, 0.8, 0.24], ['glass', A5, 0.075, 0.9, 0.34]], 0.34);
    case 'bad': return played(rate, [['felt', 174.6, 0, 1, 0.11], ['felt', 164.8, 0.07, 0.7, 0.13]], 0.4, 0.2, 0.4);
    case 'win': return played(rate, ([C5, E5, G5, C6, E6] as const).map((hz, i): Note => ['glass', hz, i * 0.105, 0.75 + i * 0.05, 0.45 + i * 0.1]), 0.5, 0.75, 1.8);
    case 'lose': return played(rate, [['felt', G4, 0, 0.9, 0.4], ['felt', E5 / 2, 0.2, 0.85, 0.45], ['felt', C4, 0.42, 1, 0.7]], 0.42, 0.6, 1.4);
  }
}

/** What the end of a round sounds like */
export function ringSound(rate: number, sound: Exclude<Sound, 'none'>): Stereo {
  switch (sound) {
    case 'bell': return played(rate, [['bell', C5, 0, 1, 0.95], ['bell', C5, 1.25, 0.8, 1.05]], 0.7, 0.6, 2.4);
    case 'chime': return played(rate, ([E5, G5, A5, C6, E6] as const).map((hz, i): Note => ['glass', hz, i * 0.24, 0.9 - i * 0.06, 0.75]), 0.62, 0.8, 2.6);
    case 'marimba': return played(rate, ([G4, C5, E5, C5, G5, C6] as const).map((hz, i): Note => ['wood', hz, i * 0.17, i === 5 ? 1 : 0.8, 0.2]), 0.72, 0.5, 1.2);
    case 'beeps': return played(rate, [0, 0.22, 0.44, 1, 1.22, 1.44].map((at): Note => ['felt', A5, at, 1, 0.07]), 0.6, 0.3, 0.6);
  }
}
/** For the end of a test */
export const doneSound = (rate: number): Stereo => played(rate, [['glass', G5, 0, 0.7, 0.4], ['glass', C6, 0.1, 0.85, 0.65]], 0.45, 0.8, 1.6);
