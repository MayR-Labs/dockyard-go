import type { KeySound } from '../shared/games/typing.ts';
import type { Sound } from '../shared/timer.ts';

// All sounds are made here, note by note, so there are no files to load

let at: AudioContext | null = null;
export function audio(): AudioContext {
  at ??= new AudioContext({ latencyHint: 'interactive' });
  if (at.state === 'suspended') void at.resume();
  return at;
}

/** One note that starts at once and dies away */
function note(out: AudioNode, hz: number, from: number, long: number, loud: number, kind: OscillatorType = 'sine'): void {
  const a = audio();
  const o = new OscillatorNode(a, { type: kind, frequency: hz });
  const g = new GainNode(a, { gain: 0 });
  g.gain.setValueAtTime(0.0001, from);
  g.gain.exponentialRampToValueAtTime(loud, from + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, from + long);
  o.connect(g).connect(out);
  o.start(from);
  o.stop(from + long + 0.05);
}

/** What the end of a round sounds like */
export function ring(sound: Sound, volume: number): void {
  if (sound === 'none' || volume <= 0) return;
  const a = audio();
  const out = new GainNode(a, { gain: (volume / 100) ** 1.6 });
  out.connect(a.destination);
  const t = a.currentTime + 0.03;
  if (sound === 'bell') for (const [k, loud, long] of [[1, 0.5, 3.2], [2.0, 0.28, 2.2], [2.76, 0.2, 1.5], [5.4, 0.1, 0.7]] as const) { note(out, 528 * k, t, long, loud); note(out, 528 * k, t + 1.1, long, loud * 0.8); }
  if (sound === 'chime') [659.3, 784, 987.8, 1318.5].forEach((hz, i) => { note(out, hz, t + i * 0.22, 1.8, 0.4); note(out, hz * 2, t + i * 0.22, 0.9, 0.1); });
  if (sound === 'marimba') [392, 523.3, 659.3, 523.3, 784].forEach((hz, i) => { note(out, hz, t + i * 0.15, 0.55, 0.6); note(out, hz * 3.93, t + i * 0.15, 0.12, 0.18); });
  if (sound === 'beeps') for (let i = 0; i < 6; i++) note(out, 1046.5, t + i * 0.18 + (i > 2 ? 0.35 : 0), 0.11, 0.3, 'triangle');
}

// ---------- keys ----------

/** A key as it hits the bottom: a knock of noise, and the case that rings with it */
const KEYS: Record<Exclude<KeySound, 'none'>, { noise: number; hz: number; q: number; fade: number; body: [hz: number, loud: number, fade: number][]; click?: [at: number, loud: number]; up: number }> = {
  soft: { noise: 0.5, hz: 900, q: 0.7, fade: 0.012, body: [[190, 0.35, 0.03]], up: 0.18 },
  clicky: { noise: 0.55, hz: 2600, q: 0.9, fade: 0.009, body: [[320, 0.2, 0.025], [3900, 0.12, 0.006]], click: [0.007, 0.8], up: 0.5 },
  deep: { noise: 0.7, hz: 520, q: 1.1, fade: 0.016, body: [[118, 0.75, 0.05], [236, 0.25, 0.03]], up: 0.22 },
  typewriter: { noise: 0.9, hz: 1900, q: 0.8, fade: 0.014, body: [[420, 0.3, 0.03], [1730, 0.16, 0.045], [2870, 0.09, 0.05]], click: [0.018, 0.5], up: 0.3 },
};
const made = new Map<string, AudioBuffer>();

/** Drawn once, sample by sample. Four of each, because no two keys sound the same. */
function drawn(kind: Exclude<KeySound, 'none'>, n: number, big: boolean, up: boolean): AudioBuffer {
  const name = `${kind} ${n} ${big} ${up}`;
  const there = made.get(name);
  if (there) return there;
  const a = audio();
  const k = KEYS[kind];
  const rate = a.sampleRate;
  const b = a.createBuffer(1, Math.ceil(rate * 0.16), rate);
  const out = b.getChannelData(0);
  const tune = (big ? 0.72 : 1) * (0.94 + n * 0.04) * (up ? 1.35 : 1);
  // A resonant filter for the noise, two samples deep
  const w = (2 * Math.PI * k.hz * tune) / rate;
  const r = Math.exp(-w / (2 * k.q));
  let [y1, y2] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const hit = Math.exp(-t / k.fade) + (k.click && t > k.click[0] ? k.click[1] * Math.exp(-(t - k.click[0]) / 0.0025) : 0);
    const y = (Math.random() * 2 - 1) * hit * k.noise * (1 - r) * 2 + 2 * r * Math.cos(w) * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    let v = y;
    for (const [hz, loud, fade] of k.body) v += Math.sin(2 * Math.PI * hz * tune * t) * loud * Math.exp(-t / (fade * (big ? 1.4 : 1)));
    out[i] = Math.tanh(v * Math.min(1, t / 0.0008)) * (up ? k.up : 1);
  }
  made.set(name, b);
  return b;
}

export function tap(kind: KeySound, volume: number, big = false, up = false): void {
  if (kind === 'none' || volume <= 0) return;
  const a = audio();
  const from = new AudioBufferSourceNode(a, { buffer: drawn(kind, Math.floor(Math.random() * 4), big, up), playbackRate: 0.98 + Math.random() * 0.04 });
  from.connect(new GainNode(a, { gain: (volume / 100) ** 1.5 * 0.7 })).connect(a.destination);
  from.start();
}
/** For the end of a test, and of a line on a typewriter */
export function ding(volume: number): void {
  const a = audio();
  const out = new GainNode(a, { gain: (volume / 100) ** 1.6 * 0.5 });
  out.connect(a.destination);
  for (const [hz, loud, long] of [[1865, 0.5, 1.1], [3730, 0.2, 0.7], [5160, 0.12, 0.4]] as const) note(out, hz, a.currentTime + 0.01, long, loud);
}
