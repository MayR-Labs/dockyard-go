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
