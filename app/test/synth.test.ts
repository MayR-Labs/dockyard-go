import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEYS } from '../src/shared/games/typing.ts';
import { noteKey, playSound, ringSound, type Stereo } from '../src/shared/synth.ts';
import packs from '../src/ui/keypacks.json' with { type: 'json' };

const RATE = 24_000;
const top = (s: Stereo) => s[0].reduce((n, x) => Math.max(n, Math.abs(x)), 0);
function whole(name: string, s: Stereo): void {
  for (const c of s) assert.ok(c.every((x) => Number.isFinite(x) && Math.abs(x) <= 1), `${name} is a sound, and doesn't crack`);
  assert.ok(top(s) > 0.05, `${name} can be heard`);
  assert.ok(Math.abs(s[0].at(-1)!) < 0.002 && Math.abs(s[1].at(-1)!) < 0.002, `${name} ends in silence`);
}

test('keys that play go up from one to the next, start at once and end in silence', () => {
  for (const kind of ['marimba', 'bubbles'] as const) for (const n of [0, 7, 14]) {
    const s = noteKey(RATE, kind, n, false);
    whole(`${kind} ${n}`, s);
    assert.ok(s[0].findIndex((x) => Math.abs(x) > top(s) / 4) < RATE * 0.008, `${kind} is not late`);
  }
  const turns = (n: number) => { const c = noteKey(RATE, 'marimba', n, false)[0].slice(0, RATE * 0.1); return c.reduce((m, x, i) => m + (i && x > 0 !== c[i - 1]! > 0 ? 1 : 0), 0); };
  assert.ok(turns(10) > turns(0) * 2, 'two octaves are higher');
});

test('every recorded keyboard has all its strokes, within the recording', () => {
  for (const [, kind] of KEYS) {
    if (kind === 'none' || kind === 'marimba' || kind === 'bubbles') continue;
    const p = packs[kind];
    assert.deepEqual([p.keys.length, p.wide.length, p.ups.length], [10, 2, 5], kind);
    const all = [...p.keys, ...p.wide, ...p.ups];
    for (const [i, [from, long]] of all.entries()) assert.ok(long! > 0.03 && long! <= 0.15 && from! >= (i ? all[i - 1]![0]! + all[i - 1]![1]! : 0), `${kind} ${i}`);
    assert.equal(Buffer.from(p.ogg, 'base64').subarray(0, 4).toString(), 'OggS');
  }
});

test('games and rounds have their sounds', () => {
  for (const p of ['place', 'slide', 'flip', 'good', 'bad', 'win', 'lose'] as const) whole(p, playSound(RATE, p));
  for (const r of ['bell', 'chime', 'marimba', 'beeps'] as const) whole(r, ringSound(RATE, r));
});
