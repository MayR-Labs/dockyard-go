// Makes src/ui/keypacks.json: the sounds of the keys, cut out of recordings of real keyboards. It is committed, so
// nobody needs this to build Dockyard. `node keys.mjs <folder>` wants the recordings there, as <number>.mp3, and ffmpeg.
// All of them are on freesound.org under CC0. docs/third-party.md names who made them.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FROM = { soft: 546165, smooth: 546167, deep: 618596, clicky: 643557, laptop: 727890, typewriter: 371219 };
const DOWNS = 10, UPS = 5, WIDE = 2; // so many of each are different
const R = 48_000, MS = R / 1000;
const from = process.argv[2];
if (!from) throw new Error('Where are the recordings?');

const sound = (file) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(R), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
/** Without what is under hz: the rumble of a desk */
function above(x, hz) { const k = Math.exp((-2 * Math.PI * hz) / R); const y = new Float32Array(x.length); let [p, q] = [0, 0]; for (let i = 0; i < x.length; i++) { q = k * (q + x[i] - p); p = x[i]; y[i] = q; } return y; }
const middle = (all, at = 0.5) => all.toSorted((a, b) => a - b)[Math.floor((all.length - 1) * at)];
const db = (x) => 20 * Math.log10(x);

/** When something is hit, in milliseconds */
function hits(x) {
  const n = Math.floor(x.length / MS);
  const e = Float64Array.from({ length: n }, (_, i) => { let m = 0; for (let k = 0; k < MS; k++) m = Math.max(m, Math.abs(x[i * MS + k])); return m; });
  const quiet = middle([...e], 0.15), loud = middle([...e], 0.995), at = [];
  for (let i = 5; i < n; i++) {
    if (e[i] < loud * 0.06 || e[i] < quiet * 5) continue;
    const before = Math.max(...e.subarray(Math.max(0, i - 22), i - 1));
    if (e[i] > before * 2.2 && (!at.length || i - at.at(-1) > 30)) at.push(i);
  }
  return at;
}
/** One stroke, and its end goes to nothing. A finger touches the key before it hits the bottom. Of that only 10 ms stay, or it would seem late */
function cut(x, ms, most) {
  const a = ms * MS - 2 * MS, size = Math.round(most * MS);
  let [top, hit, first] = [0, a, a];
  for (let i = a; i < a + 40 * MS; i++) if (Math.abs(x[i] ?? 0) > top) { top = Math.abs(x[i]); hit = i; }
  while (Math.abs(x[first] ?? 0) < top * 0.08) first++;
  first = Math.max(first - Math.round(1.5 * MS), hit - 10 * MS);
  const out = x.slice(Math.max(0, first), Math.max(0, first) + size), end = Math.min(size, 45 * MS);
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, i / MS) * (i < size - end ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (i - size + end)) / end));
  return out;
}
/** How loud an ear would say it is, about, and whether it is dark or bright */
function heard(x) {
  const [all, high] = [above(x, 450), above(above(x, 2200), 2200)].map((y) => Math.sqrt(y.reduce((n, v) => n + v * v, 0)));
  return { loud: all, bright: high / all };
}

const packs = {};
for (const [name, number] of Object.entries(FROM)) {
  const x = above(sound(path.join(from, `${number}.mp3`)), 45);
  const at = hits(x);
  // Only keys that were pressed alone: nothing just before, the way up by itself, and nothing just after
  let all = at.flatMap((d, i) => {
    const up = at[i + 1] ?? Infinity, gap = up - d;
    return d - (at[i - 1] ?? -999) > 70 && gap >= 60 && gap <= 190 && (at[i + 2] ?? up + 999) - up > 70 ? [{ down: cut(x, d, Math.min(gap - 5, 150)), up: cut(x, up, 90) }] : [];
  }).map((s) => ({ ...s, ...heard(s.down), lift: heard(s.up).loud }));
  // What is most like all the others is surely a key. What is louder and darker than they are is the space bar
  const [l, b] = [middle(all.map((s) => db(s.loud))), middle(all.map((s) => db(s.bright)))];
  const odd = (s, dl = 0, db_ = 0) => Math.abs(db(s.loud) - l - dl) + Math.abs(db(s.bright) - b - db_) * 1.2;
  const keys = all.toSorted((p, q) => odd(p) - odd(q)).slice(0, DOWNS);
  const wide = all.filter((s) => !keys.includes(s)).toSorted((p, q) => odd(p, 2.5, -4) - odd(q, 2.5, -4)).slice(0, WIDE);
  const ups = [...keys].sort((p, q) => Math.abs(db(p.lift / p.loud) + 3) - Math.abs(db(q.lift / q.loud) + 3)).slice(0, UPS);
  // All of them about as loud as each other, and every pack as loud as the next
  const even = (y, loud, want) => y.map((v) => (v * want * (loud / 10 ** (l / 20)) ** 0.35) / loud);
  const parts = [...keys.map((s) => even(s.down, s.loud, 1)), ...wide.map((s) => even(s.down, s.loud, 1.15)), ...ups.map((s) => even(s.up, s.lift, 0.42))];
  const top = Math.max(...parts.map((y) => y.reduce((n, v) => Math.max(n, Math.abs(v)), 0)));
  packs[name] = { parts, top, rooms: all.length };
}
// As loud as the notes of synth.ts. The few sharpest hits are rounded off, so that none of them cracks
const gain = 1.62 / middle(Object.values(packs).map((p) => p.top), 1);
const soft = (v) => { const a = Math.abs(v); return a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); };
const made = {};
for (const [name, { parts, rooms }] of Object.entries(packs)) {
  const space = Math.round(0.02 * R), at = [];
  const whole = new Float32Array(parts.reduce((n, y) => n + y.length + space, space));
  let to = space;
  for (const y of parts) { whole.set(y.map((v) => soft(v * gain)), to); at.push([+(to / R).toFixed(5), +(y.length / R).toFixed(5)]); to += y.length + space; }
  const ogg = execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '112k', '-application', 'audio', '-map_metadata', '-1', '-f', 'ogg', '-'], { input: Buffer.from(whole.buffer), maxBuffer: 1 << 26 });
  made[name] = { keys: at.slice(0, DOWNS), wide: at.slice(DOWNS, DOWNS + WIDE), ups: at.slice(DOWNS + WIDE), ogg: ogg.toString('base64') };
  console.log(name.padEnd(11), `${rooms} strokes to choose from, ${parts.length} kept, ${Math.round(ogg.length / 1024)} KB`, `peak ${(packs[name].top * gain).toFixed(2)}`, parts.map((y) => Math.round(y.length / MS)).join(' '));
}
fs.writeFileSync('src/ui/keypacks.json', `${JSON.stringify(made)}\n`);
