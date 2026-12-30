import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adjusted, countdown, firstRun, inHours, leftOf, nextRun, paused, readDays, readRules, started, USUAL_RULES } from '../src/shared/timer.ts';

test('four rounds, short breaks between them and a long one after', () => {
  let r = firstRun(USUAL_RULES);
  const all = [`${r.phase}${r.round}`];
  for (let i = 0; i < 8; i++) { r = nextRun(r, USUAL_RULES); all.push(`${r.phase}${r.round}`); }
  assert.deepEqual(all, ['work1', 'short1', 'work2', 'short2', 'work3', 'short3', 'work4', 'long4', 'work1']);
});

test('a pause keeps what is left', () => {
  const on = started(firstRun(USUAL_RULES), 1000);
  assert.equal(leftOf(on, 61_000), 24 * 60_000);
  const off = paused(on, 61_000);
  assert.equal(leftOf(off, 9e9), 24 * 60_000);
  assert.equal(started(off, 100).ends, 100 + 24 * 60_000);
  assert.equal(leftOf(on, 9e12), 0);
});

test('other lengths count for a part that has not begun', () => {
  const rules = readRules({ work: 50, sound: 'siren', rounds: 99, volume: -3 }, USUAL_RULES);
  assert.deepEqual([rules.work, rules.sound, rules.rounds, rules.volume, rules.short], [50, 'bell', 12, 0, 5]);
  assert.equal(adjusted(firstRun(USUAL_RULES), rules).left, 50 * 60_000);
  const half = paused(started(firstRun(USUAL_RULES), 0), 60_000);
  assert.equal(adjusted(half, rules), half);
});

test('times and days in words', () => {
  assert.equal(countdown(1_499_100), '25:00');
  assert.equal(countdown(0), '00:00');
  assert.equal(countdown(5_400_000), '90:00');
  assert.equal(inHours(45), '45 min');
  assert.equal(inHours(125), '2 h 5 min');
  assert.deepEqual(readDays({ '2026-12-30': 50, x: 4, '2026-12-29': 'no', '2026-12-28': 9999 }), { '2026-12-28': 1440, '2026-12-30': 50 });
});
