import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spotOf } from '../src/shared/float.ts';
import { firstState, readState } from '../src/shared/model.ts';

test('a small window is in the middle at first, each further one beside it, and never out of sight', () => {
  const win = { width: 1400, height: 900 };
  const size = { w: 700, h: 620 };
  const a = spotOf(win, size, undefined, 0);
  assert.deepEqual([a.x, a.width, a.height], [350, 700, 620]);
  const b = spotOf(win, size, undefined, 1);
  assert.ok(b.x > a.x && b.y > a.y);
  assert.deepEqual(spotOf(win, size, { x: -500, y: -500 }, 0), { x: 8, y: 60, width: 700, height: 620 });
  const far = spotOf(win, size, { x: 9999, y: 9999 }, 0);
  assert.ok(far.x + far.width <= 1392 && far.y + far.height <= 892);
  const tight = spotOf({ width: 560, height: 480 }, size, undefined, 3);
  assert.ok(tight.x >= 8 && tight.x + tight.width <= 552 && tight.y >= 60 && tight.y + tight.height <= 480);
});
test('what belongs to this computer is read carefully', () => {
  const s = firstState();
  assert.deepEqual([s.wakes, s.places, s.passing], [false, {}, []]);
  const app = { id: 'appapp01', name: 'Git', url: 'https://github.com/', login: 'login001' };
  const r = readState({ ...s, profiles: [{ id: 'profile01', name: 'A', workspaces: [{ id: 'spaceone1', name: 'Main', apps: [app] }] }], passing: ['calc', 'calc', 'nonsense', 4], places: { appapp01: 'https://github.com/a/b', gone0001: 'https://github.com/x' }, wakes: 'yes' });
  assert.deepEqual([r.wakes, r.places, r.passing], [false, { appapp01: 'https://github.com/a/b' }, ['calc']]);
});
