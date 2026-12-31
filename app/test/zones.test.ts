import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apartText, clockAt, daysApart, findZones, isZone, momentOf, offsetAt, offsetText, placeOf, readConvert } from '../src/shared/zones.ts';

const summer = Date.UTC(2027, 6, 1, 12, 0);
const winter = Date.UTC(2027, 0, 1, 12, 0);
test('it knows how far zones are apart, also when clocks change and when it isn’t whole hours', () => {
  assert.equal(offsetAt('Africa/Lagos', summer), 60);
  assert.equal(offsetAt('Europe/London', summer), 60);
  assert.equal(offsetAt('Europe/London', winter), 0);
  assert.equal(offsetAt('Asia/Kolkata', winter), 330);
  assert.equal(offsetAt('America/New_York', winter), -300);
  assert.deepEqual([offsetText(330), offsetText(-300), offsetText(0), offsetText(345)], ['UTC+5:30', 'UTC−5', 'UTC', 'UTC+5:45']);
  assert.deepEqual([apartText(-300), apartText(60), apartText(0), apartText(270), apartText(30)], ['5 hours behind', '1 hour ahead', 'the same time', '4½ hours ahead', 'half an hour ahead']);
});
test('a clock and its moment are the same thing', () => {
  for (const zone of ['Africa/Lagos', 'America/New_York', 'Asia/Kathmandu', 'Pacific/Auckland']) for (const ms of [summer, winter, Date.UTC(2027, 2, 14, 5, 15)]) assert.equal(momentOf(clockAt(zone, ms), zone), ms, zone);
  // In New York the clocks went from 2 to 3: half past two is half past three
  assert.deepEqual(clockAt('America/New_York', momentOf({ year: 2027, month: 3, day: 14, hour: 2, minute: 30 }, 'America/New_York')), { year: 2027, month: 3, day: 14, hour: 3, minute: 30 });
  // And in November half past one comes twice: it is the first
  assert.equal(momentOf({ year: 2027, month: 11, day: 7, hour: 1, minute: 30 }, 'America/New_York'), Date.UTC(2027, 10, 7, 5, 30));
  const late = Date.UTC(2027, 0, 31, 23, 30);
  assert.equal(daysApart(clockAt('America/New_York', late), clockAt('Africa/Lagos', late)), 1);
  assert.equal(daysApart(clockAt('Asia/Tokyo', late), clockAt('Europe/London', late)), -1);
});
test('places are found by city, country and old names', () => {
  const first = (q: string) => placeOf(findZones(q)[0] ?? 'nothing');
  assert.deepEqual(['abuja', 'Nigeria', 'mumbai', 'san franc', 'sao paulo', 'kyiv', 'tok'].map(first), ['Lagos', 'Lagos', 'Kolkata', 'Los Angeles', 'Sao Paulo', 'Kyiv', 'Tokyo']);
  assert.deepEqual(findZones('zzz'), []);
  assert.ok(isZone('Africa/Lagos') && !isZone('Nowhere/Here') && !isZone(3));
});
test('what was kept is read again, and nonsense isn’t', () => {
  assert.deepEqual(readConvert(null, 'Africa/Lagos').zones, ['Africa/Lagos', 'Europe/London', 'America/New_York', 'Asia/Dubai']);
  assert.deepEqual(readConvert({ zones: ['Asia/Tokyo', 'x', 'Asia/Tokyo'], pane: 'zones' }, 'UTC').zones, ['Asia/Tokyo']);
});
