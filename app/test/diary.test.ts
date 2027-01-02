import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { Diary } from '../src/main/people.ts';
import { Store } from '../src/main/store.ts';
import { firstState } from '../src/shared/model.ts';
import { changes, Clock, compose, flatten, record, type Records } from '../src/shared/sync/records.ts';
import { type Ev, newEv } from '../src/shared/events.ts';
import { fromIcs } from '../src/shared/ical.ts';
// @ts-expect-error: it is plain JavaScript, which the tests of the app use too
import { davServer } from './dav.mjs';

const dirs: string[] = [];
const servers: { close(): void }[] = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); for (const s of servers) s.close(); });
const ics = (uid: string, title: string, more = '') => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART;TZID=Africa/Lagos:20270301T090000\r\nDTEND;TZID=Africa/Lagos:20270301T100000\r\nSUMMARY:${title}\r\n${more}END:VEVENT\r\nEND:VCALENDAR\r\n`;
function computer(all: Ev[] = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-diary-'));
  dirs.push(dir);
  const x = { all, dir, diary: null as unknown as Diary, at: (t: string) => x.all.find((e) => e.title === t)!, titles: () => x.all.map((e) => e.title).sort(), set: (t: string, y: Partial<Ev>) => { x.all = x.all.map((e) => (e.title === t ? { ...e, ...y } : e)); } };
  x.diary = new Diary(dir, { all: () => x.all, set: (n) => { x.all = n; }, told: () => {} });
  return x;
}
async function pair(start: Ev[] = [], way = 'both') {
  const s = await davServer({ events: true, drops: null });
  servers.push(s);
  s.put('a.ics', ics('u-a', 'Stand-up', 'RRULE:FREQ=WEEKLY;BYDAY=MO\r\nATTENDEE;CN=Ben:mailto:ben@example.com\r\nX-MEET:abc\r\n'));
  s.put('b.ics', ics('u-b', 'Dentist'));
  s.put('t.ics', 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VTODO\r\nUID:t\r\nSUMMARY:A task\r\nEND:VTODO\r\nEND:VCALENDAR\r\n');
  const c = computer(start);
  const login = { kind: 'other', url: s.url, user: 'ada', secret: 'pass' };
  const books = await c.diary.look(login);
  const id = c.diary.add({ ...login, book: books[0]!.url, name: books[0]!.name, color: books[0]!.color, way });
  await c.diary.sync(id);
  return { s, c, id, books, login, view: () => c.diary.view()[0]!, text: (t: string) => [...s.cards.values()].map((x: { text: string }) => x.text).find((x: string) => x.includes(`SUMMARY:${t}`)) as string, titles: () => [...s.cards.values()].flatMap((x: { text: string }) => fromIcs(x.text, () => 'event0000').map((e) => e.title)).sort() };
}
const mine = (id: string, title: string, home = '') => newEv({ id, title, from: '2027-04-01T12:00', to: '2027-04-01T13:00', zone: 'Africa/Lagos', home });

test('the calendars are found, without those for tasks, and which can only be looked at', async () => {
  const { books, c, view } = await pair();
  assert.deepEqual(books.map((b) => [b.name, b.color, b.still]), [['Work', '#CC3D5A', undefined], ['Holidays', undefined, true]]);
  assert.deepEqual(c.titles(), ['Dentist', 'Stand-up']);
  assert.deepEqual([c.at('Stand-up').guests, c.at('Stand-up').rule, view().name, view().count, view().error], [1, 'FREQ=WEEKLY;BYDAY=MO', 'Work', 2, '']);
});
test('changes go both ways, and who is invited stays', async () => {
  const { s, c, id, text, titles } = await pair();
  c.all = [...c.all, mine('eventnew', 'Lunch', id)];
  c.set('Stand-up', { title: 'Morning', not: ['2027-03-08T09:00'] });
  await c.diary.sync(id);
  assert.deepEqual(titles(), ['Dentist', 'Lunch', 'Morning']);
  assert.match(text('Morning'), /ATTENDEE;CN=Ben:mailto:ben@example\.com/);
  assert.match(text('Morning'), /X-MEET:abc/);
  assert.match(text('Morning'), /EXDATE;TZID=Africa\/Lagos:20270308T090000/);
  s.put('b.ics', ics('u-b', 'Dentist', 'LOCATION:Ikeja\r\n'));
  s.cards.delete([...s.cards].find(([, x]: [string, { text: string }]) => x.text.includes('Lunch'))![0]);
  await c.diary.sync(id);
  assert.deepEqual([c.titles(), c.at('Dentist').where], [['Dentist', 'Morning'], 'Ikeja']);
  // A new time there, and a new name here
  s.put('b.ics', ics('u-b', 'Dentist').replaceAll('20270301T', '20270302T'));
  c.set('Dentist', { title: 'Teeth' });
  await c.diary.sync(id);
  assert.deepEqual([c.at('Teeth').from, titles()], ['2027-03-02T09:00', ['Morning', 'Teeth']]);
  const before = s.asked.length;
  await c.diary.sync(id);
  assert.deepEqual(s.asked.slice(before).map((x: string) => x.split(' ')[0]), ['PROPFIND'], 'then there is nothing left to do');
});
test('what is only in Dockyard stays here, and moves when somebody says so', async () => {
  const { c, id, titles } = await pair([mine('eventown', 'Mine')]);
  assert.deepEqual([c.titles(), titles()], [['Dentist', 'Mine', 'Stand-up'], ['Dentist', 'Stand-up']]);
  c.set('Mine', { home: id });
  c.set('Dentist', { home: '' });
  await c.diary.sync(id);
  assert.deepEqual([c.titles(), titles()], [['Dentist', 'Mine', 'Stand-up'], ['Mine', 'Stand-up']]);
});
test('one that is only looked at is never written', async () => {
  const { s, c, id, titles } = await pair([], 'in');
  c.set('Dentist', { title: 'Teeth' });
  c.all = c.all.filter((e) => e.title !== 'Stand-up');
  await c.diary.sync(id);
  assert.deepEqual(titles(), ['Dentist', 'Stand-up']);
  assert.ok(!s.asked.some((x: string) => /^(PUT|DELETE)/.test(x)));
});
test('many that are gone at once are asked about', async () => {
  const { s, c, id, view, titles } = await pair();
  for (let i = 0; i < 8; i++) s.put(`m${i}.ics`, ics(`m${i}`, `Meeting ${i}`));
  await c.diary.sync(id);
  assert.equal(c.all.length, 10);
  for (let i = 0; i < 8; i++) s.cards.delete(`m${i}.ics`);
  await c.diary.sync(id);
  assert.deepEqual([c.all.length, view().doubt], [10, { where: 'here', n: 8 }]);
  await c.diary.sync(id, 'no');
  assert.equal(titles().length, 10, 'they are back there');
  c.all = [];
  await c.diary.sync(id);
  assert.deepEqual([titles().length, view().doubt], [10, { where: 'there', n: 10 }]);
  await c.diary.sync(id, 'no');
  assert.equal(c.all.length, 10);
});
test('the password is in a file that only its user can read', { skip: process.platform === 'win32' }, async () => {
  const { c } = await pair();
  assert.equal(fs.statSync(path.join(c.dir, 'calendars.json')).mode & 0o77, 0);
});
test('the calendar is in a file of its own, and an older Dockyard leaves it alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-diary-'));
  dirs.push(dir);
  const a = new Store(dir);
  a.flush();
  const main = () => JSON.parse(fs.readFileSync(path.join(dir, 'dockyard.json'), 'utf8'));
  assert.ok(main().version === 1 && !fs.existsSync(path.join(dir, 'calendar.json')));
  a.state.events = [mine('eventown', 'Mine')];
  a.flush();
  assert.ok(main().version === 5 && !('events' in main()));
  assert.deepEqual(new Store(dir).state.events, a.state.events);
});
test('the events go along with the sync, and back', () => {
  const s = { ...firstState(), events: [mine('eventown', 'Mine'), { ...mine('eventtwo', 'Weekly'), rule: 'FREQ=WEEKLY', not: ['2027-04-08T12:00'], swaps: [{ of: '2027-04-15T12:00', off: true as const }] }] };
  const how = { device: 'devone', ownLayout: false, others: {} };
  const all: Records = {};
  record(all, changes({}, flatten(s, {}, how)), new Clock('devone'));
  const back = compose(all, firstState(), { ...how, device: 'devtwo' });
  assert.deepEqual(back.events.sort((a, b) => (a.id < b.id ? -1 : 1)), s.events);
});
