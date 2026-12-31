import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace } from '../src/shared/sync/pace.ts';

const M = 60_000;
const T = 1_000 * M;
const other = [T];

test('changes wait for a pause, and then for each other', () => {
  const p = new Pace();
  p.saved(T);
  assert.deepEqual(p.next(T), { at: T, look: true }, 'the first time it looks at once');
  p.met(T, false, other);
  p.saved(T + M);
  p.saved(T + 2 * M);
  assert.deepEqual(p.next(T + 2 * M), { at: T + 15 * M, look: true });
  p.met(T + 15 * M, false, other);
  p.saved(T + 40 * M);
  assert.deepEqual(p.next(T + 40 * M), { at: T + 41 * M, look: false });
});

test('somebody who never stops writing is sent every quarter of an hour', () => {
  const p = new Pace();
  p.met(T, false, []);
  let sent = 0;
  for (let now = T; now < T + 120 * M; now += M / 2) {
    p.saved(now);
    if (p.next(now)!.at <= now) { sent++; p.met(now, false, []); }
  }
  assert.ok(sent >= 6 && sent <= 8, `${sent} times in two hours`);
});

test('what waits goes soon after somebody left, and nobody looks while they are away', () => {
  const p = new Pace();
  p.met(T, false, other);
  p.left(T + 6 * M);
  assert.equal(p.next(T + 6 * M), null);
  p.saved(T + 6 * M);
  assert.deepEqual(p.next(T + 6 * M), { at: T + 7 * M, look: false });
  p.met(T + 7 * M, false, other);
  p.saved(T + 8 * M);
  assert.equal(p.next(T + 8 * M)!.at, T + 12 * M);
});

test('it looks when somebody was away for a while, and not for each glance at another program', () => {
  const p = new Pace();
  p.met(T, false, other);
  p.left(T + M);
  assert.equal(p.back(T + 3 * M), false);
  p.left(T + 4 * M);
  assert.equal(p.back(T + 10 * M), true);
});

test('it looks less and less often while nothing comes', () => {
  const p = new Pace();
  let now = T;
  const gaps = [];
  for (let i = 0; i < 4; i++) { p.met(now, false, [now]); const n = p.next(now)!; gaps.push((n.at - now) / M); now = n.at; }
  assert.deepEqual(gaps, [15, 30, 60, 60]);
  p.met(now, true, [now]);
  assert.equal(p.next(now)!.at, now + 15 * M);
});

test('with one computer there is nothing to look for', () => {
  const p = new Pace();
  p.met(T, false, []);
  assert.equal(p.next(T), null);
  assert.equal(p.back(T + 30 * M), false);
  assert.equal(p.back(T + 60 * M), true);
  p.met(T, false, [T - 31 * 24 * 60 * M]);
  assert.equal(p.next(T), null, 'one that is long gone doesn’t count');
});

test('a change that came to nothing is forgotten', () => {
  const p = new Pace();
  p.met(T, false, []);
  p.saved(T + M);
  p.nothing();
  assert.equal(p.next(T + M), null);
});
