import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayNumber, hereToday, idle, idles, tidied } from '../src/shared/bar.ts';
import { firstState, type Pin, readState } from '../src/shared/model.ts';
import { flatten } from '../src/shared/sync/records.ts';

const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);

test('only days on which somebody was here count', () => {
  assert.equal(idle(days(100, 5), 100), 4);
  assert.equal(idle([100, 101, 130], 100), 2, 'a month away is one more day');
  assert.equal(idle(days(100, 5), undefined), 0);
  assert.deepEqual(hereToday([1, 2], 2), [1, 2]);
  assert.deepEqual(hereToday(days(1, 20), 21), days(2, 20), 'the oldest is forgotten');
  assert.deepEqual(hereToday([5, 9], 7), [5, 7], 'a clock that was wrong doesn’t count');
});

test('what nobody uses leaves after ten days, and news stay', () => {
  const pins: Pin[] = ['pdf', 'notifications', 'calc', 'games'];
  const used = { pdf: 100, notifications: 1, calc: 109 };
  const at = tidied(pins, used, days(100, 11), 110);
  assert.deepEqual(at.pins, ['notifications', 'calc', 'games']);
  assert.deepEqual(at.gone, ['pdf']);
  assert.equal(at.used.games, 110, 'one that was never seen begins today');
  assert.deepEqual(tidied(pins, used, days(100, 10), 109).gone, [], 'nine days are not ten');
  assert.deepEqual(idles(pins, used, days(100, 11)), { pdf: 10, calc: 1, games: 0 });
});

test('a day begins at midnight where the person is', () => {
  const d = new Date(2026, 11, 31, 0, 5);
  assert.equal(dayNumber(new Date(2026, 11, 31, 23, 55)), dayNumber(d));
  assert.equal(dayNumber(new Date(2027, 0, 1, 0, 5)), dayNumber(d) + 1);
});

test('it is kept, and what is wrong in a file is left out', () => {
  const s = firstState();
  s.profiles[0]!.used = { pdf: 20_000 };
  s.here = [19_999, 20_000];
  const again = readState({ ...JSON.parse(JSON.stringify(s)), here: [19_999, 'x', -1, 20_000] });
  assert.deepEqual(again.here, [19_999, 20_000]);
  assert.deepEqual(again.profiles[0]!.used, { pdf: 20_000 });
  const old = JSON.parse(JSON.stringify(s));
  delete old.profiles[0].used; delete old.here; delete old.profiles[0].look.tidy;
  const from = readState(old);
  assert.deepEqual([from.profiles[0]!.used, from.here, from.profiles[0]!.look.tidy], [{}, [], true]);
});

test('that it is tidy is only told to others once somebody turned it off', () => {
  const s = firstState();
  const key = `profile:${s.profiles[0]!.id}`;
  const how = { device: 'devicedevice', ownLayout: false, others: {} };
  assert.equal('look.tidy' in flatten(s, {}, how)[key]!, false);
  s.profiles[0]!.look.tidy = false;
  assert.equal(flatten(s, {}, how)[key]!['look.tidy'], false);
});
