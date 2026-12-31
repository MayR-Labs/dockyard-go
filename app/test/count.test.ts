import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clockOf, countLeft, countMore, countOn, countPaused, inWords, lengthFrom, newCount, readCount, timerFrom } from '../src/shared/count.ts';

const M = 60_000;
test('a length is read as people write it', () => {
  for (const [text, min] of [['90', 90], ['1h', 60], ['1h 30m', 90], ['1h30', 90], ['1:30', 90], ['0:45', 45], ['1.5 hours', 90], ['1,5 h', 90], ['1½ hours', 90], ['45 min', 45], ['2 hours and 5 minutes', 125], ['half an hour', 30], ['an hour', 60], ['one hour and a half', 90], ['30s', 0.5], ['1:00:30', 60.5], ['24h', 1440]] as const) assert.equal(lengthFrom(text), min * M, text);
  for (const text of ['', '0', 'tea', '25h', '5 apples', '1h tea', '-5', '1:75', 'h', '3 monkeys']) assert.equal(lengthFrom(text), null, text);
});
test('a timer is found in what somebody types', () => {
  for (const [text, min, name] of [['timer 1h', 60, ''], ['1h timer', 60, ''], ['set a timer for 45 minutes', 45, ''], ['timer 25', 25, ''], ['20 min tea', 20, 'tea'], ['timer 1h 20m for the report', 80, 'the report'], ['Timer for 10 minutes to call Ada', 10, 'call Ada'], ['half an hour', 30, '']] as const) assert.deepEqual(timerFrom(text), { ms: min * M, name }, text);
  for (const text of ['timer', '25', 'mail', '3 monkeys', '2026', '10:30', 'timer now', 'figma 2']) assert.equal(timerFrom(text), null, text);
});
test('it says the time in figures and in words', () => {
  assert.deepEqual([clockOf(3_600_000), clockOf(3_599_001), clockOf(61_000), clockOf(0)], ['1:00:00', '1:00:00', '01:01', '00:00']);
  assert.deepEqual([inWords(90 * M), inWords(M), inWords(30_000), inWords(125 * M)], ['1 hour 30 minutes', '1 minute', '30 seconds', '2 hours 5 minutes']);
});
test('it stops, goes on, and gets longer', () => {
  const c = newCount(10 * M, 'tea', 0);
  const p = countPaused(c, 4 * M);
  assert.deepEqual([countLeft(p, 9 * M), countLeft(countOn(p, 9 * M), 10 * M)], [6 * M, 5 * M]);
  const more = countMore(c, 5 * M, 4 * M);
  assert.deepEqual([countLeft(more, 4 * M), more.total], [11 * M, 15 * M]);
  assert.deepEqual(countMore({ ...c, over: true, ends: null, left: 0 }, 5 * M, 100), newCount(5 * M, 'tea', 100));
});
test('it goes on where it was, and one that ended meanwhile is over', () => {
  const c = newCount(10 * M, 'tea', 1000);
  assert.deepEqual(readCount(JSON.parse(JSON.stringify(c)), 5000), c);
  assert.deepEqual(readCount(c, 60 * M), { ...c, left: 0, ends: null, over: true });
  assert.deepEqual(readCount({ ...c, ends: 1e15 }, 0)!.ends, null);
  for (const bad of [null, {}, { total: 'x' }, { total: 1e12 }, []]) assert.equal(readCount(bad, 0), null);
});
