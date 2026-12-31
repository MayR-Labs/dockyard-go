import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lockSign, openSign, relockSign } from '../src/main/signs.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { type Ink, readSigns, viewOf } from '../src/shared/signs.ts';
import { changes, Clock, compose, flatten, record, type Records } from '../src/shared/sync/records.ts';

const ink: Ink = { kind: 'ink', strokes: [[[1, 2], [3, 4]], [[5, 6]]] };
const how = { device: 'desk', ownLayout: false, others: {} };

test('a signature opens with its password only, and says nothing without it', async () => {
  const s = await lockSign(' Ada  L. ', ink, 'a long word', ' the usual  one ', 5);
  assert.deepEqual(viewOf(s), { id: s.id, name: 'Ada L.', at: 5, hint: 'the usual one' });
  assert.ok(!JSON.stringify(s).includes('strokes'));
  assert.deepEqual(await openSign(s, 'a long word'), ink);
  await assert.rejects(openSign(s, 'another word'), /isn’t its password/);
  await assert.rejects(openSign({ ...s, id: 'aaaaaaaaaaaa' }, 'a long word'), 'one can’t be put in the place of another');
});
test('its password can be changed, by whoever has the one from before', async () => {
  const s = await lockSign('Mine', ink, 'a long word', '');
  await assert.rejects(relockSign(s, 'not that one', 'the new word', ''));
  const next = await relockSign(s, 'a long word', 'the new word', 'new');
  assert.deepEqual(await openSign(next, 'the new word'), ink);
  await assert.rejects(openSign(next, 'a long word'));
  assert.equal(next.safe.hint, 'new');
});
test('what isn’t a signature isn’t kept, nor a hint that gives it away', async () => {
  await assert.rejects(lockSign('x', { kind: 'image', src: 'https://example.com/a.png', w: 1, h: 1 }, 'a long word', ''));
  await assert.rejects(lockSign('x', { kind: 'ink', strokes: [] }, 'a long word', ''));
  await assert.rejects(lockSign('x', ink, 'short', ''), /at least 8/);
  await assert.rejects(lockSign('x', ink, 'a long word', 'It is a long word!'), /gives the password away/);
  assert.deepEqual(readSigns([{ id: 'x' }, null, { id: 'abcdefabcdef', safe: {} }]), []);
});
test('it goes to other computers as it is locked, and is deleted there too', async () => {
  const s = await lockSign('Mine', ink, 'a long word', 'hint');
  const state = { ...firstState(), signs: [s] };
  assert.deepEqual(readState(JSON.parse(JSON.stringify(state))).signs, [s]);
  const all: Records = {};
  const clock = new Clock('desk');
  const flat = flatten(state, {}, how);
  record(all, changes({}, flat), clock);
  const there = compose(JSON.parse(JSON.stringify(all)) as Records, firstState(), { ...how, device: 'laptop' });
  assert.deepEqual(await openSign(there.signs[0]!, 'a long word'), ink);
  record(all, changes(flat, flatten({ ...state, signs: [] }, flat, how)), clock);
  assert.deepEqual(compose(all, there, { ...how, device: 'laptop' }).signs, []);
});
