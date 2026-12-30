import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile, newWorkspace, placeWorkspace } from '../src/shared/model.ts';
import { aside, placeAt, put } from '../src/ui/sort.ts';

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
