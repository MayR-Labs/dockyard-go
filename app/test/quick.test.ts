import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alarmSays, exchanged, quickFrom, shortNumber } from '../src/shared/quick.ts';

const now = new Date(2027, 0, 6, 10, 15); // a Wednesday
const q = (t: string) => quickFrom(t, now);
const value = (t: string) => { const x = q(t); return x && 'value' in x ? shortNumber(x.value) : x?.is ?? null; };

test('⌘K works sums out', () => {
  assert.deepEqual(['15% of 240', '20% off 50', '12 x 12', '(3 + 4) * 2 =', '2^10', '1299*1.075', '100 - 30', 'sqrt(81)'].map(value), ['36', '40', '144', '14', '1,024', '1,396.425', '70', '9']);
  for (const t of ['2026-12-31', '12/31/2026', '0803-555-0199', '+234 803 555 0199', '1024', 'route 66', 'slack', 'v0.20.1', 'https://a.example/b-1', 'web-3 team', '3 +', 'call ada 2-3 times']) assert.equal(q(t), null, t);
});
test('it turns units and money into others', () => {
  assert.deepEqual(['5 km in miles', '70 kg to lb', '98.6 f in c', '10 inches to cm', '5 in in cm', '2 cups in ml', '100 sq ft in m2', '90 min in hours', '1,500 meters in km', '100 pounds in kg', '60 mph to km/h'].map(value), ['3.106856', '154.3236', '37', '25.4', '12.7', '473.1765', '9.290304', '1.5', '1.5', '45.35924', '96.56064']);
  assert.deepEqual(q('$20 in ngn'), { is: 'money', n: 20, from: 'USD', to: 'NGN' });
  assert.deepEqual(q('100 pounds in euros'), { is: 'money', n: 100, from: 'GBP', to: 'EUR' });
  assert.equal(exchanged({ n: 20, from: 'USD', to: 'NGN' }, { at: 0, next: 0, of: { USD: 1, NGN: 1500 } }), 30_000);
  assert.equal(exchanged({ n: 20, from: 'USD', to: 'XXX' }, { at: 0, next: 0, of: { USD: 1 } }), null);
  for (const t of ['5 km in kg', 'log in to slack', '3 days to go']) assert.equal(q(t)?.is === 'unit', false, t);
});
test('it knows the time elsewhere', () => {
  assert.deepEqual([q('time in tokyo'), q('what time is it in Lagos?'), q('new york time')], [{ is: 'time', zone: 'Asia/Tokyo' }, { is: 'time', zone: 'Africa/Lagos' }, { is: 'time', zone: 'America/New_York' }]);
  assert.equal(q('time in nowhere at all'), null);
});
test('it reads alarms', () => {
  const a = (t: string) => { const x = q(t); return x?.is === 'alarm' ? `${alarmSays(x, true)}${x.name ? ` “${x.name}”` : ''}` : null; };
  assert.deepEqual(['alarm 7:30 on weekdays', 'wake me at 6', 'set an alarm for 9pm', 'alarm 6.45 am every day gym', 'alarm mon and fri at 8', 'alarm 22:00 at weekends', 'wake me up in 20 minutes', 'alarm tomorrow at 7'].map(a),
    ['07:30, on weekdays', '06:00', '21:00', '06:45, every day “gym”', '08:00, Mon, Fri', '22:00, at weekends', '10:35', '07:00']);
  for (const t of ['alarm', 'alarms', 'alarm 25:00', 'alarm tomorrow at 11']) assert.equal(a(t), null, t);
  assert.equal(alarmSays({ hour: 0, minute: 5, days: [] }, false), '12:05 AM');
});
test('it reads events, notes and questions', () => {
  assert.deepEqual(q('event lunch with Ada friday at 1pm'), { is: 'event', text: 'Lunch with Ada', day: '2027-01-08', time: '13:00' });
  assert.deepEqual(q('meeting with Ben tomorrow 9am'), { is: 'event', text: 'Meeting with Ben', day: '2027-01-07', time: '09:00' });
  assert.equal(q('event without a day'), null);
  assert.deepEqual(q('note buy rope and paint'), { is: 'note', text: 'buy rope and paint' });
  assert.deepEqual([q('ask why is the sky blue'), q('why is the sky blue?')], [{ is: 'ask', text: 'why is the sky blue' }, { is: 'ask', text: 'why is the sky blue?' }]);
  assert.equal(q('notes'), null);
});
