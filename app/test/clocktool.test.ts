import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Alarm, alarmFrom, daysText, flipped, GRACE, lapped, lapsOf, lapsText, looked, missedText, nextOf, partsOf, readAlarms, readWatch, ringsAt, watched, watchText, whenText } from '../src/shared/clocktool.ts';
import * as m from '../src/shared/model.ts';

// Monday, 3 May 2027, 06:30 by the clock of this computer
const now = new Date(2027, 4, 3, 6, 30).getTime();
const at = (day: number, hour: number, minute = 0) => new Date(2027, 4, day, hour, minute).getTime();
const alarm = (x: Partial<Alarm> = {}): Alarm => ({ ...alarmFrom({ hour: 7, minute: 0 }, 'a', now)!, ...x });

test('the stopwatch runs, stands still, and keeps its laps', () => {
  let w = flipped(null, 1000);
  w = lapped(w, 3000);
  w = lapped(w, 8500);
  assert.equal(watched(w, 9000), 8000);
  w = flipped(w, 9000);
  assert.equal(watched(w, 99_000), 8000);
  assert.equal(lapped(w, 99_000), w, 'no lap while it stands still');
  w = flipped(w, 100_000);
  assert.equal(watched(w, 101_000), 9000);
  assert.deepEqual(lapsOf(w), [{ took: 2000, at: 2000 }, { took: 5500, at: 7500 }]);
  assert.equal(lapsText(w), 'Lap\tTime\tTotal\n1\t00:02.00\t00:02.00\n2\t00:05.50\t00:07.50');
  assert.deepEqual(readWatch(JSON.parse(JSON.stringify(w)), 200_000), w, 'it goes on after a restart');
  for (const bad of [null, {}, { from: 'x' }, { from: 5e15, had: 0 }, { had: -4 }]) assert.equal(readWatch(bad, now), null);
});
test('the time of a stopwatch', () => {
  assert.deepEqual([0, 7429, 59_999, 3_909_000].map((x) => watchText(x)), ['00:00.00', '00:07.42', '00:59.99', '1:05:09.00']);
  assert.equal(watchText(59_999, false), '00:59');
});
test('an alarm is next at its time, on its days', () => {
  assert.equal(nextOf({ hour: 7, minute: 0, days: [] }, now), at(3, 7));
  assert.equal(nextOf({ hour: 6, minute: 0, days: [] }, now), at(4, 6));
  assert.equal(nextOf({ hour: 6, minute: 30, days: [1] }, now), at(10, 6, 30), 'on the same day a week later');
  assert.equal(nextOf({ hour: 7, minute: 0, days: [0, 6] }, now), at(8, 7));
});
test('it rings in time, and not hours later', () => {
  const a = alarm();
  assert.equal(looked(a, now + 60_000), null);
  const rang = looked(a, at(3, 7) + 1000)!;
  assert.deepEqual([rang.rings, rang.missed, rang.alarm.on, rang.alarm.rang], [true, false, false, at(3, 7)]);
  assert.equal(looked(rang.alarm, at(4, 8)), null, 'once is once');
  const late = looked(a, at(3, 7) + GRACE)!;
  assert.deepEqual([late.rings, late.missed, late.alarm.on, late.alarm.missed], [false, true, false, { at: at(3, 7), n: 1 }]);
});
test('after days away it says how many were missed, and still rings for the one that is now', () => {
  const daily = alarm({ days: [0, 1, 2, 3, 4, 5, 6] });
  const away = looked(daily, at(6, 9))!;
  assert.deepEqual([away.rings, away.alarm.on, away.alarm.missed], [false, true, { at: at(6, 7), n: 4 }]);
  assert.equal(missedText(away.alarm.missed!, at(6, 9)), '07:00 today, and 3 more before that');
  const back = looked(daily, at(6, 7) + 5000)!;
  assert.deepEqual([back.rings, back.alarm.missed], [true, { at: at(5, 7), n: 3 }]);
  assert.equal(ringsAt(back.alarm), at(7, 7));
});
test('snoozed, it rings again, and then goes on as before', () => {
  const a = alarm({ on: false, again: at(3, 7, 10) });
  assert.equal(ringsAt(a), at(3, 7, 10));
  const x = looked(a, at(3, 7, 10))!;
  assert.deepEqual([x.rings, x.alarm.again, x.alarm.on], [true, null, false]);
});
test('what is read from the file is an alarm, or nothing', () => {
  const a = alarm({ days: [1, 5], name: 'Stand-up', sound: 'chime' });
  assert.deepEqual(readAlarms({ all: JSON.parse(JSON.stringify([a])) }, now), [a]);
  assert.deepEqual(readAlarms({ all: [a, a, { id: 'b', hour: 25, minute: 0 }, { id: '', hour: 1, minute: 1 }, null] }, now), [a]);
  assert.deepEqual(readAlarms({ all: [alarm({ rang: now })] }, now + 60_000)[0]!.missed, { at: now, n: 1 }, 'it rang when Dockyard ended, and nobody heard it');
  assert.equal(readAlarms({ all: [alarm({ from: now + 9e9 })] }, now)[0]!.from, now, 'a clock that was wrong doesn’t silence it');
});
test('days and moments in words', () => {
  assert.deepEqual([[], [1, 2, 3, 4, 5], [0, 6], [0, 1, 2, 3, 4, 5, 6], [2], [5, 1]].map(daysText), ['Once', 'On weekdays', 'At the weekend', 'Every day', 'Every Tuesday', 'Mon, Fri']);
  assert.deepEqual([at(3, 7), at(4, 7), at(2, 7), at(6, 7), at(20, 7)].map((x) => whenText(x, now)), ['07:00 today', '07:00 tomorrow', '07:00 yesterday', '07:00 on Thursday', '07:00 on 20 May']);
});

test('the two timers are one button, and are still written down as two', () => {
  const look = m.defaultLook();
  assert.deepEqual(m.barPins(['home', 'count', 'tasks', 'timer']), ['home', 'clock', 'tasks']);
  assert.deepEqual(m.barPins(['home', 'timer'], ['timer']), ['home'], 'it was put away');
  assert.deepEqual(m.readLook({ pins: ['tasks', 'clock'] }, look).pins, ['tasks', 'timer', 'count']);
  assert.deepEqual(m.readLook({ pins: ['tasks', 'clock'] }, { ...look, pins: ['count'] }).pins, ['tasks', 'count'], 'whoever had one still has one');
  assert.deepEqual(m.readLook({ pins: ['clock'] }, { ...look, pins: [] }).pins, ['timer', 'count']);
});
test('what was put away stays away', () => {
  assert.deepEqual(m.offOf([]), []);
  assert.deepEqual(m.offOf(['timer', 'qr']), ['timer', 'qr']);
  assert.ok(m.offOf(['timer', 'count']).includes('clock'));
  assert.deepEqual([...m.offOf(['clock'])].sort(), ['clock', 'count', 'timer']);
  assert.deepEqual(partsOf(['timer']), ['count', 'watch', 'alarm', 'world']);
  assert.deepEqual((['focus', 'alarm', 'clock', 'count'] as const).map(m.toolOf), ['timer', 'clock', 'clock', 'count']);
});
