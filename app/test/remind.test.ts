import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newHome, readHome, type Task } from '../src/shared/home.ts';
import { type Every, finished, isWall, laterOf, momentOfWall, nextDue, putOff, readWhen, remindFrom, sayAt, wallOf, whenSays, withWhen } from '../src/shared/remind.ts';

// Monday, 3 May 2027, 10:20
const now = new Date(2027, 4, 3, 10, 20);
const wall = wallOf(now);
const says = (text: string, at = now) => { const r = remindFrom(text, at); return r && [r.text, r.when.due, ...(r.when.rep ? [r.when.rep] : [])].join(' | '); };

test('what somebody types becomes a time', () => {
  const all: [string, string][] = [
    ['send report by 2pm', 'send report | 2027-05-03T14:00'], ['call Ada tomorrow 9', 'call Ada | 2027-05-04T09:00'], ['pay rent every 1st', 'pay rent | 2027-06-01T09:00 | month 1'],
    ['call Ada tomorrow at 9:30', 'call Ada | 2027-05-04T09:30'], ['tomorrow call Ada', 'call Ada | 2027-05-04T09:00'], ['dentist at 3', 'dentist | 2027-05-03T15:00'], ['stand-up at 9', 'stand-up | 2027-05-04T09:00'],
    ['water the plants every day at 7am', 'water the plants | 2027-05-04T07:00 | day'], ['stand-up every weekday at 9:15', 'stand-up | 2027-05-04T09:15 | weekdays'], ['bins every Thursday evening', 'bins | 2027-05-06T18:00 | week'],
    ['team lunch on friday at noon', 'team lunch | 2027-05-07T12:00'], ['team lunch friday 1pm', 'team lunch | 2027-05-07T13:00'], ['review on Monday', 'review | 2027-05-10T09:00'], ['visa 14 June', 'visa | 2027-06-14T09:00'], ['taxes on 2 March at 10am', 'taxes | 2028-03-02T10:00'],
    ['flight June 5th 2028 at 6:40', 'flight | 2028-06-05T06:40'], ['tea in 20 minutes', 'tea | 2027-05-03T10:40'], ['check the oven in half an hour', 'check the oven | 2027-05-03T10:50'], ['renew the domain in 2 weeks', 'renew the domain | 2027-05-17T09:00'],
    ['film tonight', 'film | 2027-05-03T20:00'], ['finish the deck today', 'finish the deck | 2027-05-03T11:00'], ['remind me to stretch at 15:45', 'stretch | 2027-05-03T15:45'], ['invoice on the 31st', 'invoice | 2027-05-31T09:00'], ['backup monthly', 'backup | 2027-05-04T09:00 | month 4'],
    ['gym tomorrow morning', 'gym | 2027-05-04T09:00'], ['salaries every month on the 28th at 4pm', 'salaries | 2027-05-28T16:00 | month 28'],
  ];
  for (const [text, is] of all) assert.equal(says(text), is, text);
});
test('a task that only has numbers and names in it stays a task', () => {
  for (const text of ['Buy 2 apples', 'Write the weekly report', 'Meet at 10 Downing Street', 'Sun cream', 'Read chapter 5', 'March with the band', 'Ask May about the trip', 'Fix bug 2027', 'Turn on the 3rd lamp', 'Version 1.2', 'second draft', 'Move to 5th Avenue', 'Order 12 chairs by Ikea', '']) assert.equal(says(text), null, text);
});
test('a time that isn’t one is not guessed', () => {
  for (const text of ['call at 25:00', 'call at 13pm', 'party on 31 June', 'x 2027-13-40']) assert.equal(says(text), null, text);
});
test('the 31st of short months, and back again', () => {
  const walk = (due: string, rep: Every, n: number) => Array.from({ length: n }, () => (due = nextDue(due, rep, due)).slice(0, 10));
  assert.deepEqual(walk('2027-01-31T09:00', 'month 31', 4), ['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  assert.deepEqual(walk('2028-01-30T09:00', 'month 30', 2), ['2028-02-29', '2028-03-30']);
  assert.deepEqual(walk('2027-12-31T23:30', 'month 31', 1), ['2028-01-31']);
  assert.deepEqual(walk('2027-04-30T09:00', 'weekdays', 3), ['2027-05-03', '2027-05-04', '2027-05-05'], 'over a weekend');
  assert.deepEqual(walk('2027-02-26T09:00', 'day', 3), ['2027-02-27', '2027-02-28', '2027-03-01']);
});
test('what was missed for long goes on to the next one, and not through all of them', () => {
  assert.equal(nextDue('2020-01-06T09:00', 'week', wall), '2027-05-10T09:00');
  assert.equal(nextDue('2020-01-06T11:00', 'day', wall), '2027-05-03T11:00');
  assert.equal(nextDue('2020-01-31T09:00', 'month 31', wall), '2027-05-31T09:00');
  assert.equal(nextDue('2027-05-20T09:00', 'day', wall), '2027-05-21T09:00', 'done before it was due');
});
test('a time stays the same on the wall when the clocks change, and in another country', () => {
  const was = process.env.TZ;
  try {
    for (const [zone, due, utc] of [
      ['Europe/Berlin', '2027-03-27T09:00', '2027-03-27T08:00:00.000Z'], ['Europe/Berlin', '2027-03-28T09:00', '2027-03-28T07:00:00.000Z'], ['Europe/Berlin', '2027-10-31T09:00', '2027-10-31T08:00:00.000Z'],
      ['Europe/Berlin', '2027-03-28T02:30', '2027-03-28T01:30:00.000Z'], ['Africa/Lagos', '2027-03-28T09:00', '2027-03-28T08:00:00.000Z'], ['America/New_York', '2027-03-14T09:00', '2027-03-14T13:00:00.000Z'],
    ] as const) { process.env.TZ = zone; assert.equal(new Date(momentOfWall(due)).toISOString(), utc, `${zone} ${due}`); }
    process.env.TZ = 'Europe/Berlin';
    assert.equal(nextDue('2027-03-27T09:00', 'day', '2027-03-27T09:00'), '2027-03-28T09:00');
    assert.equal(says('tea in 2 hours', new Date(2027, 2, 28, 1, 30)), 'tea | 2027-03-28T04:30', 'one of them was skipped');
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});

const task = (x: Partial<Task> = {}): Task => ({ id: 'aaaaaaaa', text: 'Rent', done: false, due: '2027-05-01T09:00', ...x });
test('done, put off, and done again', () => {
  assert.deepEqual(finished(task(), wall), task({ done: true }));
  const rent = task({ rep: 'month 1' });
  const off = putOff(rent, '2027-05-03T10:30');
  assert.deepEqual([off.due, off.again, sayAt(off)], ['2027-05-01T09:00', '2027-05-03T10:30', '2027-05-03T10:30']);
  assert.deepEqual(finished(off, wall), task({ rep: 'month 1', due: '2027-06-01T09:00' }));
  assert.deepEqual(putOff(task(), '2027-05-04T09:00'), task({ due: '2027-05-04T09:00' }));
  assert.equal(laterOf(task(), 'tomorrow', now), '2027-05-04T09:00');
  assert.equal(laterOf(task(), 'ten', now), '2027-05-03T10:30');
  assert.equal(sayAt(task({ done: true })), null);
  assert.deepEqual(finished(task({ rep: 'day', done: true }), wall).due, '2027-05-04T09:00', 'an older Dockyard ticked it off');
});
test('what comes from a file or another computer', () => {
  assert.ok(!isWall('2027-02-29T09:00') && !isWall('2027-02-28T24:00') && isWall('2028-02-29T23:59'));
  assert.deepEqual(readWhen({ due: 'soon', rep: 'day' }), {});
  assert.deepEqual(readWhen({ due: '2027-05-01T09:00', rep: 'hour', again: null, through: 1 }), { due: '2027-05-01T09:00' });
  const all = [task({ rep: 'week', again: '2027-05-03T10:30', through: true })];
  assert.deepEqual(readHome({ tasks: JSON.parse(JSON.stringify(all)) }, newHome()).tasks, all);
  assert.deepEqual(withWhen(all[0]!, null), { id: 'aaaaaaaa', text: 'Rent', done: false });
});
test('a time in words', () => {
  assert.deepEqual([['2027-05-03T14:00'], ['2027-05-04T09:00', 'day'], ['2027-05-07T09:00', 'week'], ['2028-02-29T09:00', 'month 31'], ['2027-05-02T08:00']].map(([due, rep]) => whenSays({ due: due!, ...(rep ? { rep: rep as Every } : {}) }, wall)),
    ['Today 14:00', 'Tomorrow 09:00, every day', 'Friday 09:00, every Friday', '29 February 2028 09:00, every month on the 31st', 'Yesterday 08:00']);
});
