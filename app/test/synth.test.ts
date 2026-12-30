import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keySound, playSound, ringSound, type Stereo } from '../src/shared/synth.ts';

const RATE = 24_000;
const top = (s: Stereo) => s[0].reduce((n, x) => Math.max(n, Math.abs(x)), 0);
function whole(name: string, s: Stereo): void {
  for (const c of s) assert.ok(c.every((x) => Number.isFinite(x) && Math.abs(x) <= 1), `${name} is a sound, and doesn't crack`);
  assert.ok(top(s) > 0.05, `${name} can be heard`);
  assert.ok(Math.abs(s[0].at(-1)!) < 0.002 && Math.abs(s[1].at(-1)!) < 0.002, `${name} ends in silence`);
}

test('every key starts at once, is short, and comes up more quietly', () => {
  for (const kind of ['soft', 'clicky', 'deep', 'typewriter'] as const) {
    const down = keySound(RATE, kind, 3, 0, false, false);
    whole(kind, down);
    whole(`${kind} space`, keySound(RATE, kind, 40, 0, true, false));
    const up = keySound(RATE, kind, 3, 0, false, true);
    whole(`${kind} up`, up);
    assert.ok(top(up) < top(down) / 2);
    const loud = top(down);
    assert.ok(down[0].findIndex((x) => Math.abs(x) > loud / 4) < RATE * 0.008, `${kind} is not late`);
    assert.ok(down[0].findLastIndex((x) => Math.abs(x) > loud / 30) < RATE * 0.09, `${kind} doesn't ring on`);
  }
});

test('a key sounds like itself, and no two are the same', () => {
  const one = keySound(RATE, 'soft', 3, 0, false, false)[0];
  assert.deepEqual(keySound(RATE, 'soft', 3, 0, false, false)[0], one);
  assert.notDeepEqual(keySound(RATE, 'soft', 3, 1, false, false)[0], one);
  assert.notDeepEqual(keySound(RATE, 'soft', 4, 0, false, false)[0], one);
});

test('games and rounds have their sounds', () => {
  for (const p of ['place', 'slide', 'flip', 'good', 'bad', 'win', 'lose'] as const) whole(p, playSound(RATE, p));
  for (const r of ['bell', 'chime', 'marimba', 'beeps'] as const) whole(r, ringSound(RATE, r));
});
