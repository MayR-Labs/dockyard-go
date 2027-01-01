// The music of the video: an original, calm piece made here, so there is nobody to credit or to ask.
// node music.mjs  ->  composition/assets/music/calm.wav (72 BPM, 17.5 bars, 58.3 s)
import { writeFileSync } from 'node:fs';
const SR = 44100, BEAT = 60 / 72, BAR = BEAT * 4, LEN = 17.5 * BAR, N = Math.ceil(LEN * SR);
const dry = [new Float32Array(N), new Float32Array(N)], wet = [new Float32Array(N), new Float32Array(N)];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const put = (i, l, r, send) => { if (i < 0 || i >= N) return; dry[0][i] += l; dry[1][i] += r; wet[0][i] += l * send; wet[1][i] += r * send; };

// A felt piano: few partials, a soft start, and the high ones gone first
function piano(at, midi, vel, pan = 0) {
  const f = hz(midi), dur = Math.min(6, 9 - midi / 14), s = Math.round((at + (rnd() - 0.5) * 0.014) * SR), n = dur * SR;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const P = [[1, 1, 1], [2.001, 0.34, 1.7], [3.004, 0.12, 2.6], [4.009, 0.05, 3.8]];
  for (let k = 0; k < n; k++) {
    const t = k / SR, a = Math.min(1, t / 0.014), end = Math.min(1, (dur - t) / 0.3); let x = 0;
    for (const [m, g, d] of P) x += g * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t * d * (0.55 + midi / 130));
    x *= a * a * end * vel; put(s + k, x * gl, x * gr, 0.55);
  }
}
// A pad: voices a hair apart, left and right, that swell and go
function pad(at, dur, midi, vel) {
  const f = hz(midi), s = Math.round(at * SR), n = (dur + 1.6) * SR, p = rnd() * 6;
  for (let k = 0; k < n; k++) {
    const t = k / SR, e = Math.min(1, t / 1.3) * Math.min(1, (dur + 1.6 - t) / 1.6), env = e * e * (3 - 2 * e) * vel;
    const v = (q) => Math.sin(2 * Math.PI * f * q * t + p) + 0.28 * Math.sin(4 * Math.PI * f * q * t) + 0.09 * Math.sin(6 * Math.PI * f * q * t);
    put(s + k, env * (v(0.9985) + 0.5 * v(1)), env * (v(1.0015) + 0.5 * v(1)), 0.5);
  }
}
function bass(at, dur, midi, vel) {
  const f = hz(midi), s = Math.round(at * SR), n = dur * SR;
  for (let k = 0; k < n; k++) { const t = k / SR, e = Math.min(1, t / 0.05) * Math.min(1, (dur - t) / 0.4) * Math.exp(-t * 0.35) * vel; const x = e * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) + 0.1 * Math.sin(6 * Math.PI * f * t)); put(s + k, x, x, 0.1); }
}
// D major. Root, pad, and the notes that the piano walks over
const D = [38, [57, 62, 66, 73], [62, 66, 69, 73, 76]], B = [35, [57, 62, 66, 69], [59, 62, 66, 69, 74]], Gm = [43, [59, 62, 66, 69], [62, 66, 69, 71, 74]], A = [45, [57, 61, 64, 71], [61, 64, 69, 71, 76]], Em = [40, [59, 62, 67, 71], [59, 64, 67, 71, 74]];
const bars = [D, B, Gm, A, D, Em, Gm, A, B, Gm, D, A, Gm, Em, A, D, Gm, D];
const WALK = [[0, 0], [1, 2], [2, 4], [3, 6], [2, 9], [4, 11]].map(([n, e]) => [n, e / 3]); // in triplets of a beat: it rocks like a boat
const TUNE = { 2: [[0, 81], [2, 78]], 3: [[1, 76]], 4: [[0, 78], [2, 81], [3, 83]], 6: [[0, 83], [2, 81]], 7: [[1, 76]], 8: [[0, 78], [2, 76]], 9: [[0, 74], [2, 78]], 10: [[0, 81]], 11: [[0, 83], [2, 81]], 12: [[0, 78], [2, 74]], 13: [[0, 79], [2, 78]], 14: [[0, 76], [2, 81]], 15: [[0, 86], [2, 85]], 16: [[0, 83], [2, 78]], 17: [[0, 81]] };
bars.forEach(([root, chord, notes], b) => {
  const at = b * BAR, last = b === 17, dur = last ? BAR / 2 : BAR;
  chord.forEach((m) => pad(at - 0.25, dur, m, 0.032)); bass(at, dur, root, b < 2 ? 0.10 : 0.16);
  if (last) [50, 57, 62, 66, 69].forEach((m, i) => piano(at + i * 0.09, m, 0.13, (i - 2) * 0.15));
  else WALK.forEach(([n, beat], i) => piano(at + beat * BEAT, notes[n], (i ? 0.10 : 0.14) * (b === 0 ? 0.9 : 1), (n - 2) * 0.22));
  for (const [beat, m] of TUNE[b] ?? []) piano(at + beat * BEAT, m, 0.10, 0.12);
});
// The sea, far away: soft noise that comes and goes every two bars
{ let a = [0, 0], c = [0, 0]; for (let i = 0; i < N; i++) { const t = i / SR, sw = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / (2 * BAR)); for (const ch of [0, 1]) { a[ch] += (0.03 + 0.05 * sw) * (rnd() * 2 - 1 - a[ch]); c[ch] += 0.004 * (a[ch] - c[ch]); dry[ch][i] += (a[ch] - c[ch]) * (0.02 + 0.05 * sw); } } }
// A room: eight echoes that fade, then four that smear
const out = [0, 1].map((ch) => { const r = new Float32Array(N), sp = ch * 23;
  for (const L of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) { const buf = new Float32Array(L * 2 + sp); let i = 0, lp = 0; for (let k = 0; k < N; k++) { const y = buf[i]; lp = y * 0.62 + lp * 0.38; buf[i] = wet[ch][k] + lp * 0.86; r[k] += y * 0.125; if (++i === buf.length) i = 0; } }
  for (const L of [556, 441, 341, 225]) { const buf = new Float32Array(L + sp); let i = 0; for (let k = 0; k < N; k++) { const y = buf[i], x = r[k]; r[k] = y - 0.5 * x; buf[i] = x + 0.5 * r[k]; if (++i === buf.length) i = 0; } }
  return r.map((x, k) => dry[ch][k] + x * 0.55); });
// Fade in quickly, and out under the last picture
let peak = 0; for (let k = 0; k < N; k++) { const t = k / SR, g = Math.min(1, t / 0.15) * Math.min(1, (LEN - t) / 2.2); for (const o of out) { o[k] = Math.tanh(o[k] * g * 1.1); peak = Math.max(peak, Math.abs(o[k])); } }
const buf = Buffer.alloc(44 + N * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let k = 0; k < N; k++) for (const ch of [0, 1]) buf.writeInt16LE(Math.round(out[ch][k] / peak * 0.8 * 32767), 44 + k * 4 + ch * 2);
writeFileSync(new URL('./composition/assets/music/calm.wav', import.meta.url), buf);
// How loud each half second is, for the light behind the words
const H = SR / 2, e = []; for (let k = 0; k + H <= N; k += H) { let s = 0; for (let j = 0; j < H; j++) s += out[0][k + j] ** 2; e.push(Math.sqrt(s / H)); } const m = Math.max(...e);
writeFileSync(new URL('./composition/assets/music/energy.json', import.meta.url), JSON.stringify(e.map((x) => +(x / m).toFixed(2))));
console.log('peak', peak.toFixed(3), 'seconds', (N / SR).toFixed(2));
