import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile, newWorkspace, placeWorkspace } from '../src/shared/model.ts';
import { aside, asideIn, placeAt, placeIn, put } from '../src/ui/sort.ts';

const spans = [{ from: 0, to: 40 }, { from: 43, to: 83 }, { from: 86, to: 126 }];

test('what is dragged takes the place of those whose middle it passes', () => {
  assert.equal(placeAt(spans, 0, 20), 0);
  assert.equal(placeAt(spans, 0, 62), 0);
  assert.equal(placeAt(spans, 0, 64), 1);
  assert.equal(placeAt(spans, 0, 500), 2);
  assert.equal(placeAt(spans, 2, -90), 0);
});

test('the others move aside by its size and the gap, and only those in between', () => {
  assert.deepEqual(aside(spans, 0, 1), [0, -43, 0]);
  assert.deepEqual(aside(spans, 2, 0), [43, 43, 0]);
  assert.deepEqual(aside(spans, 1, 1), [0, 0, 0]);
  assert.deepEqual(aside([{ from: 5, to: 9 }], 0, 0), [0]);
});

test('one id goes before another, or to the end', () => {
  assert.deepEqual(put(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);
  assert.deepEqual(put(['a', 'b', 'c'], 'a', null), ['b', 'c', 'a']);
  assert.deepEqual(put(['a', 'b'], 'a', 'gone'), ['b', 'a']);
});

test('a workspace goes to any place, and nowhere that isn’t one', () => {
  const p = newProfile('P');
  p.workspaces.push(newWorkspace('Two'), newWorkspace('Three'));
  const names = () => p.workspaces.map((w) => w.name).join();
  placeWorkspace(p, p.workspaces[2]!.id, 0);
  assert.equal(names(), 'Three,Main,Two');
  placeWorkspace(p, p.workspaces[0]!.id, 3);
  placeWorkspace(p, 'nobody', 0);
  assert.equal(names(), 'Three,Main,Two');
});

test('in a grid, the closest place counts, and the others move on to the next one', () => {
  const slots = [0, 1, 2, 3, 4].map((i) => ({ left: (i % 3) * 60, top: Math.floor(i / 3) * 50, width: 58, height: 48 }));
  assert.equal(placeIn(slots, 29, 24), 0);
  assert.equal(placeIn(slots, 95, 80), 4);
  assert.equal(placeIn(slots, 150, 74), 4, 'beside the last one too');
  assert.equal(placeIn(slots, 500, 500), 4, 'below the last one it is the last');
  assert.deepEqual(asideIn(slots, 0, 3), [{ x: 0, y: 0 }, { x: -60, y: 0 }, { x: -60, y: 0 }, { x: 120, y: -50 }, { x: 0, y: 0 }]);
  assert.deepEqual(asideIn(slots, 3, 2), [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: -120, y: 50 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
});
