import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAL_COLORS, freshColor, lookOfLink, withLook } from '../src/shared/accounts.ts';
import { firstState, readState } from '../src/shared/model.ts';

const [a, b] = ['https://calendar.google.com/a/basic.ics', 'https://outlook.office365.com/b/calendar.ics'];
test('every new calendar gets a colour that no other has', () => {
  const used: string[] = [];
  for (const _ of CAL_COLORS) used.push(freshColor(used));
  assert.equal(new Set(used).size, CAL_COLORS.length);
  assert.ok((CAL_COLORS as readonly string[]).includes(freshColor(used)), 'and there are always more');
});
test('a linked calendar has the name of its site until somebody gives it one', () => {
  assert.deepEqual([lookOfLink({}, a).name, lookOfLink({}, a).color], ['google.com', lookOfLink({}, a).color]);
  const looks = withLook(withLook({}, [a, b], a, { name: ' Work ', color: '#d9534f' }), [a, b], b, { name: 'Club', color: '#2f9e6e' });
  assert.deepEqual([lookOfLink(looks, a), lookOfLink(looks, b).name], [{ name: 'Work', color: '#d9534f' }, 'Club']);
  assert.ok(!JSON.stringify(looks).includes('google'), 'the private link isn’t written twice');
  assert.deepEqual(Object.keys(withLook(looks, [b], b, { name: 'Club', color: '#2f9e6e' })).length, 1, 'of one that is gone nothing is kept');
  const s = firstState();
  Object.assign(s.me, { calendars: [a, b], looks });
  assert.deepEqual(readState(JSON.parse(JSON.stringify(s))).me.looks, looks);
});
