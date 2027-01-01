import type { KeySound } from '../shared/games/typing.ts';
import { doneSound, noteKey, type Play, playSound, ringSound, type Stereo } from '../shared/synth.ts';
import type { Sound } from '../shared/timer.ts';

// Plays what shared/synth.ts draws, and the recorded keys of keypacks.json. Each sound is made ready once, when it is
// first needed or a little before.

let at: AudioContext | null = null;
let end: AudioNode | null = null;
function audio(): AudioContext {
  at ??= new AudioContext({ latencyHint: 'interactive' });
  // Many keys at once stay as loud as one, and nothing ever cracks
  end ??= (() => { const c = new DynamicsCompressorNode(at!, { threshold: -14, knee: 12, ratio: 4, attack: 0.002, release: 0.09 }); c.connect(at!.destination); return c; })();
  if (at.state === 'suspended') void at.resume();
  return at;
}

const made = new Map<string, AudioBuffer>();
/** Notes have nothing above 5 kHz, so half the rate is enough for them */
function drawn(name: string, half: boolean, draw: (rate: number) => Stereo): AudioBuffer {
  const there = made.get(name);
  if (there) return there;
  const a = audio();
  const rate = half ? 24_000 : a.sampleRate;
  const [l, r] = draw(rate);
  const b = a.createBuffer(2, l.length, rate);
  b.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
  b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
  made.set(name, b);
  return b;
}
function sound(b: AudioBuffer, loud: number, side = 0, part: { from: number; long: number; rate: number } | null = null): void {
  const a = audio();
  const from = new AudioBufferSourceNode(a, { buffer: b, playbackRate: part?.rate ?? 1 });
  const g = new GainNode(a, { gain: loud });
  from.connect(g);
  (side ? g.connect(new StereoPannerNode(a, { pan: side })) : g).connect(end!);
  if (part) from.start(0, part.from, part.long);
  else from.start();
}
const loudness = (volume: number) => (volume / 100) ** 1.5;

/** What the end of a round sounds like */
export function ring(s: Sound, volume: number): void {
  if (s !== 'none' && volume > 0) sound(drawn(`ring ${s}`, true, (rate) => ringSound(rate, s)), loudness(volume));
}
/** For the end of a test */
export const ding = (volume: number): void => sound(drawn('done', true, doneSound), loudness(volume));

// ---------- keys ----------
const ROWS = ['1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./'];
/** Where a key is, from the left to the right */
const across = (key: string): number => {
  for (const r of ROWS) { const i = r.indexOf(key.toLowerCase()); if (i >= 0) return i / 5.5 - 1; }
  return key === 'Backspace' ? 1 : 0;
};
type Notes = 'marimba' | 'bubbles';
type Real = Exclude<KeySound, 'none' | Notes>;
/** A recording with many strokes in it, and where each of them is */
interface Pack { keys: number[][]; wide: number[][]; ups: number[][]; whole: AudioBuffer }
const packs = new Map<Real, Promise<Pack | null>>();
const ready = new Map<Real, Pack>();
const isNotes = (k: KeySound): k is Notes => k === 'marimba' || k === 'bubbles';
const load = (kind: Real): Promise<Pack | null> => {
  const there = packs.get(kind);
  if (there) return there;
  const coming = import('./keypacks.json').then(async ({ default: all }) => {
    const { ogg, ...at } = all[kind];
    const p = { ...at, whole: await audio().decodeAudioData(Uint8Array.from(atob(ogg), (c) => c.charCodeAt(0)).buffer) };
    ready.set(kind, p);
    return p;
  }).catch(() => { packs.delete(kind); return null; });
  packs.set(kind, coming);
  return coming;
};
/** Notes go up from the left to the right, and from the lowest row to the highest */
const noteOf = (key: string): number => {
  const row = ROWS.findIndex((r) => r.includes(key.toLowerCase()));
  return row < 0 ? 4 : Math.min(14, Math.round((ROWS[row]!.indexOf(key.toLowerCase()) / 11) * 9 + (3 - row) * 1.6));
};
const noteFor = (kind: Notes, key: string) => { const big = key === ' ' || key === 'Backspace', n = big ? 0 : noteOf(key); return drawn(`${kind} ${big} ${n}`, true, (rate) => noteKey(rate, kind, n, big)); };

let turn = 0;
export function tap(kind: KeySound, volume: number, key = 'f', up = false): void {
  if (kind === 'none' || volume <= 0) return;
  const side = across(key) * 0.3, loud = loudness(volume);
  if (isNotes(kind)) { if (!up) sound(noteFor(kind, key), loud, side); return; }
  const p = ready.get(kind);
  if (!p) { void load(kind).then((x) => { if (x) tap(kind, volume, key, up); }); return; }
  // A key mostly sounds like itself, and never twice quite the same
  turn++;
  const all = up ? p.ups : key === ' ' ? p.wide : p.keys;
  const [from, long] = all[(key.toLowerCase().charCodeAt(0) + (turn % 3) * 3) % all.length]!;
  sound(p.whole, loud * (0.9 + Math.random() * 0.15), side, { from: from!, long: long!, rate: 0.98 + Math.random() * 0.04 });
}
const idle = (all: (() => void)[]): void => {
  const next = all.shift();
  if (next) requestIdleCallback(() => { next(); idle(all); });
};
/** Gets the keys while nothing else happens, so that the first ones come as quickly as the rest */
export function warm(kind: KeySound): void {
  if (kind === 'none') return;
  if (isNotes(kind)) idle([' ', ...ROWS.join('')].map((k) => () => void noteFor(kind, k)));
  else void load(kind);
}

// ---------- games ----------
let on = true;
let step = 0;
/** Whether games make a sound. It is the same for all of them. */
export const setPlaying = (yes: boolean): void => { on = yes; };
export function play(what: Play): void {
  if (!on) return;
  step = (step + 1) % 5;
  const n = what === 'place' || what === 'slide' || what === 'flip' ? step : 0;
  sound(drawn(`play ${what} ${n}`, true, (rate) => playSound(rate, what, n)), 0.55);
}
