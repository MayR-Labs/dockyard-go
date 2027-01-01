import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changed, type Ev, happens, lanes, mindSays, momentIn, movedRule, readEv, readEvents, repeatOf, repeatSays, ruleOf, wallAt, without } from '../src/shared/events.ts';
import { fromIcs, patchIcs, toIcs, zonePart } from '../src/shared/ical.ts';

const ev = (x: Partial<Ev>): Ev => readEv({ id: 'eventaaa', title: 'Call', from: '2027-03-01T09:00', to: '2027-03-01T10:00', ...x })!;
const on = (e: Ev, a: string, b: string, zone = e.zone) => happens(e, momentIn(a, zone), momentIn(b, zone)).map((x) => wallAt(x.from, zone));
let n = 0;
const id = () => `newevent${n++}`;
const words = (e: Ev) => ({ title: e.title, where: e.where, note: e.note, color: e.color, from: e.from, to: e.to, all: e.all, zone: e.zone, rule: e.rule, mind: e.mind });

test('a time stays the same on the wall when the clocks change', () => {
  const e = ev({ from: '2027-03-22T09:00', to: '2027-03-22T10:00', zone: 'Europe/London', rule: 'FREQ=WEEKLY;BYDAY=MO' });
  assert.deepEqual(on(e, '2027-03-20T00:00', '2027-04-10T00:00'), ['2027-03-22T09:00', '2027-03-29T09:00', '2027-04-05T09:00']);
  const all = happens(e, momentIn('2027-03-20T00:00', 'Europe/London'), momentIn('2027-04-10T00:00', 'Europe/London'));
  assert.ok(all.every((x) => x.to - x.from === 3_600_000));
  assert.equal(new Date(all[0]!.from).toISOString(), '2027-03-22T09:00:00.000Z');
  assert.equal(new Date(all[1]!.from).toISOString(), '2027-03-29T08:00:00.000Z');
});
test('whole days last until the midnight after the last one', () => {
  const e = ev({ all: true, from: '2027-05-03T00:00', to: '2027-05-05T00:00' });
  const [x] = happens(e, momentIn('2027-05-05T12:00', ''), momentIn('2027-05-06T00:00', ''));
  assert.equal(wallAt(x!.to, ''), '2027-05-06T00:00');
  assert.equal(happens(e, momentIn('2027-05-06T00:00', ''), momentIn('2027-05-07T00:00', '')).length, 0);
  assert.deepEqual(on(ev({ all: true, from: '2027-05-03T00:00', to: '2027-05-03T00:00', rule: 'FREQ=YEARLY' }), '2028-01-01T00:00', '2029-12-31T00:00'), ['2028-05-03T00:00', '2029-05-03T00:00']);
});
test('what isn’t right is put right or left out', () => {
  assert.equal(readEv({ id: 'eventaaa', title: 'x' }), null);
  assert.equal(readEv({ id: 'eventaaa', from: '2027-02-30T09:00' }), null);
  const e = ev({ to: '2026-01-01T00:00', zone: 'Mars/Base', rule: 'nonsense', color: 'red', mind: -5000 } as never);
  assert.deepEqual([e.to, e.zone, e.rule, e.color, e.mind], [e.from, '', '', '', null]);
  assert.equal(readEvents([ev({}), ev({}), 7]).length, 1);
});

test('one time of many can be changed, and the others stay', () => {
  const e = ev({ zone: 'Africa/Lagos', rule: 'FREQ=DAILY' });
  const [a] = changed(e, '2027-03-03T09:00', { ...words(e), title: 'Later', from: '2027-03-03T15:00', to: '2027-03-03T15:30' }, 'one', id);
  assert.deepEqual(on(a!, '2027-03-02T00:00', '2027-03-05T00:00'), ['2027-03-02T09:00', '2027-03-03T15:00', '2027-03-04T09:00']);
  // It is moved out of the days that are looked at, or into them
  const [b] = changed(e, '2027-03-03T09:00', { ...words(e), from: '2027-06-01T09:00', to: '2027-06-01T10:00' }, 'one', id);
  assert.deepEqual(on(b!, '2027-03-03T00:00', '2027-03-04T00:00'), []);
  assert.equal(on(b!, '2027-06-01T00:00', '2027-06-02T00:00').length, 2);
  const c = without(a!, '2027-03-03T09:00', 'one')!;
  assert.deepEqual(on(c, '2027-03-02T00:00', '2027-03-05T00:00'), ['2027-03-02T09:00', '2027-03-04T09:00']);
});
test('from one time on makes two of it', () => {
  const e = ev({ zone: 'Africa/Lagos', rule: 'FREQ=DAILY;COUNT=10', not: ['2027-03-08T09:00'] });
  const [a, b] = changed(e, '2027-03-05T09:00', { ...words(e), from: '2027-03-05T11:00', to: '2027-03-05T12:00' }, 'rest', id);
  const all = [...on(a!, '2027-03-01T00:00', '2027-04-01T00:00'), ...on(b!, '2027-03-01T00:00', '2027-04-01T00:00', 'Africa/Lagos')];
  assert.deepEqual(all, ['2027-03-01T09:00', '2027-03-02T09:00', '2027-03-03T09:00', '2027-03-04T09:00', '2027-03-05T11:00', '2027-03-06T11:00', '2027-03-07T11:00', '2027-03-09T11:00', '2027-03-10T11:00']);
  assert.equal(on(without(e, '2027-03-05T09:00', 'rest')!, '2027-03-01T00:00', '2027-04-01T00:00').length, 4);
  assert.equal(without(e, '2027-03-05T09:00', 'all'), null);
});
test('all of them move together', () => {
  const e = ev({ zone: 'Africa/Lagos', rule: 'FREQ=DAILY;COUNT=4', not: ['2027-03-02T09:00'] });
  const [a] = changed(e, '2027-03-03T09:00', { ...words(e), from: '2027-03-03T10:00', to: '2027-03-03T10:30' }, 'all', id);
  assert.deepEqual(on(a!, '2027-03-01T00:00', '2027-04-01T00:00'), ['2027-03-01T10:00', '2027-03-03T10:00', '2027-03-04T10:00']);
  assert.equal(a!.to, '2027-03-01T10:30');
});

test('how it repeats, in a rule, in the form and in words', () => {
  const from = '2027-03-31T09:00'; // the fifth Wednesday, and the last
  const both = (r: Parameters<typeof ruleOf>[0]) => { const rule = ruleOf(r, from, 'Africa/Lagos', false); assert.deepEqual(repeatOf(rule, from, 'Africa/Lagos'), r, rule); return repeatSays(rule, from, 'Africa/Lagos'); };
  const base = { every: 1, days: [], by: 'date' as const, until: '', count: 0 };
  assert.equal(both({ ...base, unit: 'day' }), 'Every day');
  assert.equal(both({ ...base, unit: 'week', every: 2, days: [1, 5] }), 'Every 2 weeks on Monday and Friday');
  assert.equal(both({ ...base, unit: 'week', days: [1, 2, 3, 4, 5] }), 'On weekdays');
  assert.equal(both({ ...base, unit: 'month', until: '2027-12-31' }), 'Every month on the 31st, until 31 December 2027');
  assert.equal(both({ ...base, unit: 'month', by: 'last', count: 3 }), 'Every month on the last Wednesday, 3 times');
  assert.equal(both({ ...base, unit: 'year' }), 'Every year on 31 March');
  assert.equal(repeatOf('FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=1', from, ''), null);
  assert.equal(repeatSays('FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=1', from, ''), 'In its own way');
});

const GOOGLE = `BEGIN:VCALENDAR\r
PRODID:-//Google Inc//Google Calendar 70.9054//EN\r
VERSION:2.0\r
BEGIN:VEVENT\r
DTSTART;TZID=Africa/Lagos:20270301T090000\r
DTEND;TZID=Africa/Lagos:20270301T093000\r
RRULE:FREQ=WEEKLY;BYDAY=MO\r
EXDATE;TZID=Africa/Lagos:20270308T090000\r
UID:abc@google.com\r
ATTENDEE;CUTYPE=INDIVIDUAL;PARTSTAT=ACCEPTED;CN=Ada, the "first":mailto:ada@ex\r
 ample.com\r
X-GOOGLE-CONFERENCE:https://meet.example.com/abc\r
SUMMARY:Stand-up\\, with tea\r
DESCRIPTION:One\\nTwo\\; three\r
LOCATION:Room 4\r
BEGIN:VALARM\r
ACTION:DISPLAY\r
TRIGGER:-P0DT0H10M0S\r
END:VALARM\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;TZID=Africa/Lagos:20270315T140000\r
DTEND;TZID=Africa/Lagos:20270315T143000\r
RECURRENCE-ID;TZID=Africa/Lagos:20270315T090000\r
UID:abc@google.com\r
SUMMARY:Stand-up\\, after lunch\r
END:VEVENT\r
END:VCALENDAR\r
`;
test('a file from Google is read, with what is different on one day', () => {
  const [e, ...rest] = fromIcs(GOOGLE, () => 'eventgoo');
  assert.equal(rest.length, 0);
  assert.deepEqual([e!.title, e!.note, e!.where, e!.zone, e!.mind, e!.uid], ['Stand-up, with tea', 'One\nTwo; three', 'Room 4', 'Africa/Lagos', 10, 'abc@google.com']);
  const all = happens(e!, momentIn('2027-03-01T00:00', e!.zone), momentIn('2027-03-23T00:00', e!.zone));
  assert.deepEqual(all.map((x) => [wallAt(x.from, e!.zone), x.title]), [['2027-03-01T09:00', 'Stand-up, with tea'], ['2027-03-15T14:00', 'Stand-up, after lunch'], ['2027-03-22T09:00', 'Stand-up, with tea']]);
});
test('a change goes into the text that is there, and who is invited stays', () => {
  const [e] = fromIcs(GOOGLE, () => 'eventgoo');
  const text = patchIcs(GOOGLE, { ...e!, title: 'Stand-up', where: 'Room 5' });
  assert.match(text.replace(/\r\n /g, ''), /ATTENDEE;CUTYPE=INDIVIDUAL;PARTSTAT=ACCEPTED;CN=Ada, the "first":mailto:ada@example\.com/);
  assert.match(text, /X-GOOGLE-CONFERENCE:https:\/\/meet\.example\.com\/abc/);
  assert.match(text, /DESCRIPTION:One\\nTwo\\; three/);
  assert.match(text, /TRIGGER:-P0DT0H10M0S/);
  const [back, ...more] = fromIcs(text, () => 'eventgoo');
  assert.equal(more.length, 0);
  assert.deepEqual({ ...back!, at: 0 }, { ...e!, title: 'Stand-up', where: 'Room 5', at: 0 });
});
test('what is saved comes back the same', () => {
  const all = [
    ev({ id: 'eventaab', title: 'A; b, c\\d', note: `${'Ünï 🎉 '.repeat(40)}\nend`.trim(), zone: 'Europe/London', rule: 'FREQ=DAILY;COUNT=5', not: ['2027-03-02T09:00'], swaps: [{ of: '2027-03-03T09:00', title: 'X', where: '', note: '', from: '2027-03-03T12:00', to: '2027-03-03T13:00' }, { of: '2027-03-04T09:00', off: true }], mind: 0 }),
    ev({ id: 'eventaac', all: true, from: '2027-12-24T00:00', to: '2027-12-26T00:00', rule: 'FREQ=YEARLY', mind: 1440 }), ev({ id: 'eventaad' }), ev({ id: 'eventaae', zone: 'UTC' }),
  ];
  const text = toIcs(all);
  assert.ok(text.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  const back = fromIcs(text, (uid) => uid.replace('dockyard-', ''));
  const same = (e: Ev) => ({ ...e, at: 0, uid: '', not: [...e.not, ...e.swaps.filter((s) => s.off).map((s) => s.of)].sort(), swaps: e.swaps.filter((s) => !s.off) });
  assert.deepEqual(back.map(same), all.map(same));
});
test('the changes of the clocks are in the file', () => {
  const text = JSON.stringify(zonePart('Europe/London', 2027));
  assert.match(text, /"DAYLIGHT","in":\["DTSTART:20270328T010000","TZOFFSETFROM:\+0000","TZOFFSETTO:\+0100"/);
  assert.match(text, /"STANDARD","in":\["DTSTART:20271031T020000","TZOFFSETFROM:\+0100","TZOFFSETTO:\+0000"/);
  assert.equal(zonePart('Africa/Lagos', 2027).in.length, 2);
});
test('Outlook’s names of zones, a length in place of an end, and what was called off', () => {
  const one = (x: string) => fromIcs(`BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:1\n${x}\nEND:VEVENT\nEND:VCALENDAR`, () => 'eventout');
  const [a] = one('DTSTART;TZID=W. Central Africa Standard Time:20270301T090000\nDURATION:PT1H30M\nSUMMARY:A');
  assert.deepEqual([a!.zone, a!.to], ['Africa/Lagos', '2027-03-01T10:30']);
  assert.equal(one('DTSTART:20270301T090000Z\nSTATUS:CANCELLED').length, 0);
  const [d] = one('DTSTART;VALUE=DATE:20270301\nDTEND;VALUE=DATE:20270303');
  assert.deepEqual([d!.all, d!.from, d!.to, d!.title], [true, '2027-03-01T00:00', '2027-03-02T00:00', 'Busy']);
  assert.equal(fromIcs('hello', () => 'x').length, 0);
});

test('what is moved to another day repeats on that one', () => {
  assert.equal(movedRule('FREQ=WEEKLY;BYDAY=MO,WE', '2027-03-01T09:00', '2027-03-02T10:00', '', false), 'FREQ=WEEKLY;BYDAY=TU,TH');
  assert.equal(movedRule('FREQ=MONTHLY;BYDAY=1MO', '2027-03-01T09:00', '2027-03-05T09:00', '', false), 'FREQ=MONTHLY;BYDAY=1FR');
  assert.equal(movedRule('FREQ=WEEKLY;BYDAY=MO;COUNT=3', '2027-03-01T09:00', '2027-03-01T10:00', '', false), 'FREQ=WEEKLY;BYDAY=MO;COUNT=3');
  const e = ev({ zone: 'Africa/Lagos', rule: 'FREQ=WEEKLY;BYDAY=MO;COUNT=4' });
  const [a, b] = changed(e, '2027-03-15T09:00', { ...words(e), from: '2027-03-16T09:00', to: '2027-03-16T10:00', rule: movedRule(e.rule, '2027-03-15T09:00', '2027-03-16T09:00', e.zone, false) }, 'rest', id);
  assert.deepEqual([...on(a!, '2027-03-01T00:00', '2027-05-01T00:00'), ...on(b!, '2027-03-01T00:00', '2027-05-01T00:00', 'Africa/Lagos')], ['2027-03-01T09:00', '2027-03-08T09:00', '2027-03-16T09:00', '2027-03-23T09:00']);
});
test('reminders in words', () => {
  assert.deepEqual([mindSays(0), mindSays(15), mindSays(60), mindSays(2880), mindSays(10_080)], ['When it begins', '15 minutes before', '1 hour before', '2 days before', '1 week before']);
  assert.deepEqual([mindSays(-540, true), mindSays(900, true), mindSays(2340, true), mindSays(9540, true), mindSays(0, true)], ['On the day, at 09:00', 'The day before, at 09:00', '2 days before, at 09:00', 'A week before, at 09:00', 'On the day, at 00:00']);
});
test('what is at the same time stands beside each other', () => {
  const h = (a: number, b: number) => ({ from: a * 3_600_000, to: b * 3_600_000 });
  assert.deepEqual(lanes([h(9, 11), h(10, 12), h(11, 12), h(13, 14)]).map((x) => [x.lane, x.of]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
});
