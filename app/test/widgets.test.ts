import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarFrom, happenings, moment } from '../src/shared/calendar.ts';
import { degrees, readPlace, readPlaces, readWeather, skyOf } from '../src/shared/weather.ts';
import { worked } from './worked.ts';

const cal = (...events: string[]) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.map((e) => `BEGIN:VEVENT\r\n${e.replaceAll('\n', '\r\n')}\r\nEND:VEVENT`).join('\r\n')}\r\nEND:VCALENDAR\r\n`;
const utc = (s: string) => Date.parse(`${s}Z`);
const days = (text: string, from: string, to: string) => happenings(text, utc(`${from}T00:00:00`), utc(`${to}T00:00:00`)).map((h) => new Date(h.from).toISOString().slice(0, 16));

test('an event keeps its title, time and place, however the lines are folded', () => {
  const [h] = happenings(cal('UID:1\nSUMMARY:Lunch\\, with\n  Ada\nLOCATION:Yaba\nDTSTART:20261230T120000Z\nDTEND:20261230T130000Z\nBEGIN:VALARM\nSUMMARY:not this\nEND:VALARM'), utc('2026-12-30T00:00:00'), utc('2026-12-31T00:00:00'));
  assert.deepEqual(h, { title: 'Lunch, with Ada', where: 'Yaba', from: utc('2026-12-30T12:00:00'), to: utc('2026-12-30T13:00:00'), all: false });
});

test('a time belongs to its zone, also across summer time and in the names of Outlook', () => {
  assert.equal(moment({ y: 2026, mo: 6, d: 1, h: 9, mi: 0, s: 0 }, 'America/New_York'), utc('2026-07-01T13:00:00'));
  assert.equal(moment({ y: 2026, mo: 0, d: 5, h: 9, mi: 0, s: 0 }, 'America/New_York'), utc('2026-01-05T14:00:00'));
  assert.equal(moment({ y: 2026, mo: 0, d: 5, h: 9, mi: 0, s: 0 }, 'W. Central Africa Standard Time'), utc('2026-01-05T08:00:00'));
  // nine in the morning stays nine in the morning when the clocks change on 8 March
  assert.deepEqual(days(cal('UID:1\nDTSTART;TZID=America/New_York:20260302T090000\nDTEND;TZID=America/New_York:20260302T093000\nRRULE:FREQ=WEEKLY'), '2026-03-01', '2026-03-17'), ['2026-03-02T14:00', '2026-03-09T13:00', '2026-03-16T13:00']);
});

test('what repeats is there on each of its days, and only those', () => {
  const at = 'DTSTART:20260105T090000Z\nDTEND:20260105T100000Z\n';
  assert.deepEqual(days(cal(`UID:1\n${at}RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=4`), '2026-01-01', '2026-03-01'), ['2026-01-05T09:00', '2026-01-07T09:00', '2026-01-19T09:00', '2026-01-21T09:00']);
  assert.deepEqual(days(cal(`UID:1\n${at}RRULE:FREQ=MONTHLY;BYDAY=-1FR`), '2026-01-01', '2026-04-01'), ['2026-01-30T09:00', '2026-02-27T09:00', '2026-03-27T09:00']);
  assert.deepEqual(days(cal(`UID:1\n${at}RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1`), '2026-01-01', '2026-03-01'), ['2026-01-30T09:00', '2026-02-27T09:00']);
  assert.deepEqual(days(cal(`UID:1\n${at}RRULE:FREQ=DAILY;UNTIL=20260107T235959Z`), '2026-01-01', '2026-02-01').length, 3);
  assert.deepEqual(days(cal('UID:1\nDTSTART:20240131T090000Z\nRRULE:FREQ=MONTHLY'), '2026-01-01', '2026-04-01'), ['2026-01-31T09:00', '2026-03-31T09:00']);
  // one that began long ago is still found
  assert.deepEqual(days(cal('UID:1\nDTSTART:19990704T090000Z\nRRULE:FREQ=YEARLY'), '2026-07-01', '2026-08-01'), ['2026-07-04T09:00']);
  assert.deepEqual(days(cal('UID:1\nDTSTART:20060102T090000Z\nRRULE:FREQ=DAILY'), '2026-07-01', '2026-07-03'), ['2026-07-01T09:00', '2026-07-02T09:00']);
});

test('one time of it can be moved, left out or called off', () => {
  const series = 'UID:1\nSUMMARY:Standup\nDTSTART:20260105T090000Z\nRRULE:FREQ=DAILY;COUNT=4\nEXDATE:20260106T090000Z';
  const moved = 'UID:1\nSUMMARY:Standup, later\nRECURRENCE-ID:20260107T090000Z\nDTSTART:20260107T150000Z';
  const off = 'UID:1\nRECURRENCE-ID:20260108T090000Z\nDTSTART:20260108T090000Z\nSTATUS:CANCELLED';
  assert.deepEqual(days(cal(series, moved, off), '2026-01-01', '2026-02-01'), ['2026-01-05T09:00', '2026-01-07T15:00']);
});

test('a rule that never fits ends, and what isn’t a calendar is refused', () => {
  const t = worked();
  assert.deepEqual(days(cal('UID:1\nDTSTART:20260105T090000Z\nRRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30'), '2026-01-01', '2027-01-01'), []);
  assert.ok(worked() - t < 500);
  assert.throws(() => happenings('<html>Sign in</html>', 0, 1));
});

test('only a safe address of a calendar is taken', () => {
  assert.equal(calendarFrom(' webcal://p01.example.com/a.ics '), 'https://p01.example.com/a.ics');
  assert.equal(calendarFrom('http://example.com/a.ics'), null);
  assert.equal(calendarFrom('file:///etc/passwd'), null);
  assert.equal(calendarFrom('nothing'), null);
});

test('a place has a name and is only about where it is', () => {
  assert.deepEqual(readPlace({ name: 'Lagos, Nigeria', lat: 6.45407, lon: 3.39467 }), { name: 'Lagos, Nigeria', lat: 6.45, lon: 3.39 });
  assert.equal(readPlace({ name: 'Nowhere', lat: 200, lon: 0 }), null);
  const two = readPlaces({ results: [{ name: 'Springfield', admin1: 'Illinois', country: 'United States', latitude: 39.8, longitude: -89.6 }, { name: 'Springfield', admin1: 'Missouri', country: 'United States', latitude: 37.2, longitude: -93.3 }] });
  assert.deepEqual(two.map((p) => p.name), ['Springfield, Illinois, United States', 'Springfield, Missouri, United States']);
});

test('the weather is read, and an answer that isn’t one is nothing', () => {
  const w = readWeather({ current: { temperature_2m: 27.6, apparent_temperature: 31, weather_code: 61, is_day: 1 }, daily: { time: ['2026-12-30'], weather_code: [95], temperature_2m_max: [31.2], temperature_2m_min: [24.1] } }, 5)!;
  assert.deepEqual(skyOf(w.now.code), ['rain', 'Rain']);
  assert.equal(w.days[0]!.high, 31.2);
  assert.equal(readWeather({ error: true }, 5), null);
  assert.equal(degrees(-0.2, false), '0°');
  assert.equal(degrees(20, true), '68°');
});
