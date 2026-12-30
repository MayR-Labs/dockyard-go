import type { KeySound } from '../shared/games/typing.ts';
import { doneSound, keySound, type Play, playSound, ringSound, type Stereo } from '../shared/synth.ts';
import type { Sound } from '../shared/timer.ts';

// Plays what shared/synth.ts draws. Each sound is drawn once, when it is first needed or a little before.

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
function sound(b: AudioBuffer, loud: number, side = 0): void {
  const a = audio();
  const from = new AudioBufferSourceNode(a, { buffer: b });
  const g = new GainNode(a, { gain: loud });
  from.connect(g);
  (side ? g.connect(new StereoPannerNode(a, { pan: side })) : g).connect(end!);
  from.start();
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
const KEYS_ = 12; // so many are different. More can't be told apart
const TURNS = 3;
const bufferFor = (kind: Exclude<KeySound, 'none'>, key: string, turn: number, up: boolean) => {
  const big = key === ' ';
  const seed = big ? 40 : key.length > 1 ? 41 : key.toLowerCase().charCodeAt(0) % KEYS_;
  return drawn(`${kind} ${seed} ${turn} ${up}`, false, (rate) => keySound(rate, kind, seed, turn, big, up));
};
let turn = 0;
export function tap(kind: KeySound, volume: number, key = 'f', up = false): void {
  if (kind === 'none' || volume <= 0) return;
  turn = (turn + 1) % TURNS;
  sound(bufferFor(kind, key, up ? 0 : turn, up), loudness(volume), across(key) * 0.3);
}
const idle = (all: (() => void)[]): void => {
  const next = all.shift();
  if (next) requestIdleCallback(() => { next(); idle(all); });
};
/** Draws the keys while nothing else happens, so that the first ones come as quickly as the rest */
export function warm(kind: KeySound): void {
  if (kind === 'none') return;
  const keys = [' ', 'Backspace', ...Array.from({ length: KEYS_ }, (_, i) => String.fromCharCode(97 + i))];
  idle(keys.flatMap((k) => [0, 1, 2, 3].map((t) => () => void bufferFor(kind, k, t % 3, t === 3))));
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
