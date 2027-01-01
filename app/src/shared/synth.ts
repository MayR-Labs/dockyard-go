import type { Sound } from './timer.ts';

// The notes of Dockyard, drawn sample by sample: for games, rounds, and keys that play music. Keys that
// sound like keys are recordings (ui/keypacks.json), because drawn ones never sounded like the real thing.

export type Stereo = [Float32Array, Float32Array];
export type Play = 'place' | 'slide' | 'flip' | 'good' | 'bad' | 'win' | 'lose';

/** The end goes to nothing, so that it doesn't click */
function finish(all: Stereo, rate: number, loud: number): Stereo {
  const top = Math.max(1e-9, ...all.map((c) => c.reduce((n, x) => Math.max(n, Math.abs(x)), 0)));
  const out = Math.min(all[0].length, Math.round(rate * 0.02));
  for (const c of all) for (let i = 0; i < c.length; i++) c[i]! *= (loud / top) * Math.min(1, (c.length - i) / out);
  return all;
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

/** Keys that play: from the left to the right of the keyboard they go up, and every note fits every other */
const SCALE = [0, 2, 4, 7, 9] as const;
const stepUp = (root: number, n: number) => root * 2 ** (Math.floor(n / 5) + SCALE[n % 5]! / 12);
export function noteKey(rate: number, kind: 'marimba' | 'bubbles', n: number, big: boolean): Stereo {
  if (kind === 'marimba') return played(rate, big ? [['wood', 130.81, 0, 1, 0.16]] : [['wood', stepUp(C4, n), 0, 1, 0.13]], 0.21, 0.35, 0.7);
  // A drop that closes over a little air: the air rings, and higher the nearer it comes to the top
  const hz = big ? 210 : stepUp(C4 * 1.25, n), long = big ? 0.055 : 0.034;
  const size = Math.ceil(rate * 0.3), one = new Float32Array(size);
  let turn = 0;
  for (let i = 0; i < size; i++) {
    const t = i / rate;
    turn += (2 * Math.PI * hz * (1 + Math.min(t, 0.12) * (big ? 7 : 9))) / rate;
    one[i] = Math.sin(turn) * Math.exp(-t / long) * Math.min(1, t / 0.0015);
  }
  return finish(room([one, one], rate, 0.25, 0.4), rate, 0.25);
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
