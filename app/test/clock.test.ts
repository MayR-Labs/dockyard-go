import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateText, dayOfYear, figures, hands, inSpeech, newClock, partOf, percent, readClock, weekOf } from '../src/shared/clock.ts';
import { dayOf } from '../src/shared/home.ts';
import { easter, nextDay, readSeasons, SEASON_IDS, seasonOf, SEASONS, type SeasonId } from '../src/shared/season.ts';

const d = (y: number, m: number, n: number, h = 12, min = 0, s = 0) => new Date(y, m - 1, n, h, min, s);

test('the figures of a clock, and where its hands stand', () => {
  assert.deepEqual(figures(d(2026, 1, 1, 0, 5, 9), false), { hours: '12', minutes: '05', seconds: '09', half: 'AM' });
  assert.deepEqual(figures(d(2026, 1, 1, 15, 30), false), { hours: '3', minutes: '30', seconds: '00', half: 'PM' });
  assert.equal(figures(d(2026, 1, 1, 9), true).hours, '09');
  assert.deepEqual(hands(d(2026, 1, 1, 15, 30, 30)), { hour: 105, minute: 183, second: 180 });
});
test('the time in words', () => {
  for (const [h, m, says] of [[12, 0, 'twelve o’clock'], [0, 1, 'twelve o’clock'], [3, 15, 'quarter past three'], [15, 31, 'half past three'], [15, 40, 'twenty to four'], [23, 58, 'twelve o’clock'], [11, 45, 'quarter to twelve'], [7, 25, 'twenty-five past seven']] as const) assert.equal(inSpeech(d(2026, 1, 1, h, m)), says);
});
test('how much of a day, a week, a month and a year is over', () => {
  assert.equal(partOf(d(2026, 7, 9, 12), 'day'), 0.5);
  assert.equal(partOf(d(2026, 7, 6, 0), 'week'), 0, 'Monday is the first');
  assert.equal(partOf(d(2026, 7, 12, 12), 'week').toFixed(3), (6.5 / 7).toFixed(3));
  assert.equal(partOf(d(2026, 4, 16, 0), 'month'), 0.5);
  assert.equal(percent(partOf(d(2026, 12, 31, 23, 59, 59), 'year')), '99', 'it isn’t over before it is over');
  assert.equal(percent(0.5833, 1), '58.3');
});
test('the date in every way', () => {
  const x = d(2026, 12, 31);
  assert.deepEqual((['long', 'short', 'day', 'month', 'iso', 'week', 'none'] as const).map((k) => dateText(x, k)), ['Thursday 31 December', 'Thu 31 Dec 2026', '31/12/2026', '12/31/2026', '2026-12-31', 'Thursday, week 53, day 365', '']);
  assert.deepEqual([weekOf(d(2027, 1, 1)), weekOf(d(2027, 1, 4)), weekOf(d(2024, 12, 30)), dayOfYear(d(2024, 12, 31))], [53, 1, 1, 366]);
});
test('settings of a clock that somebody changed by hand are put right', () => {
  assert.deepEqual(readClock({ kind: 'sundial', dial: 7, spans: ['year', 'age', 'day'], seconds: 'yes' }, newClock()), { ...newClock(), spans: ['day', 'year'] });
  assert.equal(readClock({ blink: true }, newClock()).colon, 'fade', 'as it was called until 0.10');
  assert.deepEqual([readClock({ colon: 'grow', blink: false }, newClock()).colon, readClock({ sweep: 'glide', part: 'pie' }, newClock())], ['grow', { ...newClock(), sweep: 'glide' }]);
  const once = ['newyear', 'lunar', 'valentine', 'women', 'patrick', 'easter', 'eid', 'earth', 'halloween', 'hanukkah', 'christmas'];
  assert.deepEqual(readSeasons({ on: once, asked: true }, { on: [], asked: false }).on, SEASON_IDS, 'who had them all gets the new ones');
  assert.deepEqual(readSeasons({ on: ['patrick', 'women'] }, { on: [], asked: true }).on, ['women']);
  assert.deepEqual(readSeasons({ on: ['easter', 'x', 'easter', 'christmas'], asked: 1 }, { on: [], asked: false }), { on: ['easter', 'christmas'], asked: false });
});
test('holidays fall on the right days', () => {
  for (const [y, m, n] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2038, 4, 25]] as const) assert.equal(dayOf(easter(y)), dayOf(d(y, m, n)));
  const first = (id: SeasonId, y: number) => SEASONS[id].days(y).map(([a]) => dayOf(a));
  assert.deepEqual([2026, 2027, 2028, 2030].map((y) => first('lunar', y)), [['2026-02-17'], ['2027-02-06'], ['2028-01-26'], ['2030-02-03']]);
  assert.deepEqual([first('eid', 2026), first('eid', 2027)], [['2026-03-20', '2026-05-27'], ['2027-03-09', '2027-05-16']]);
  assert.deepEqual([first('hanukkah', 2026), first('hanukkah', 2027)], [['2026-12-04'], ['2027-12-24']]);
  for (const [day, id] of [[d(2026, 12, 31), 'newyear'], [d(2027, 1, 1), 'newyear'], [d(2027, 1, 2), null], [d(2026, 12, 25), 'christmas'], [d(2027, 12, 26), 'hanukkah'], [d(2026, 4, 6), 'easter'], [d(2026, 7, 1), null], [d(2027, 3, 26), 'friday'], [d(2027, 3, 28), 'easter'], [d(2027, 3, 29), 'easter'], [d(2027, 3, 8), 'women'], [d(2027, 5, 1), 'workers'], [d(2027, 12, 10), 'rights'], [d(2026, 12, 10), 'rights'], [d(2027, 3, 17), null]] as const) assert.equal(seasonOf(day), id);
  assert.equal(seasonOf(d(2027, 12, 26), ['christmas']), 'christmas');
  assert.equal(seasonOf(d(2026, 12, 25), []), null, 'nothing that nobody chose');
  assert.equal(dayOf(nextDay('valentine', d(2026, 12, 31))!), '2027-02-14');
  assert.equal(dayOf(nextDay('christmas', d(2026, 12, 20))!), '2026-12-18');
  for (const id of SEASON_IDS) assert.ok(nextDay(id, d(2026, 6, 1)), id);
});
