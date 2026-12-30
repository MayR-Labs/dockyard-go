import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InkItem, Item, ShapeItem } from '../src/pdf/model.ts';
import { outline, rules, shapePath } from '../src/pdf/model.ts';
import { around, boxOf, readScene, rubbed, thinner } from '../src/pdf/scene.ts';

const size = () => ({ w: 50, h: 20 });
const ink: InkItem = { id: 'a', kind: 'ink', strokes: [[[0, 0], [100, 0]], [[0, 50], [100, 50]]], width: 2, color: '#000000', marker: false };
const box: ShapeItem = { id: 'b', kind: 'shape', shape: 'box', x: 100, y: 100, w: -80, h: -60, color: '#000000', width: 2, fill: null, dash: false };
test('a drawing is read as it was kept, and nothing else', () => {
  const s = { items: [ink, box, { ...box, id: 'c', shape: 'star' }, { id: 'd', kind: 'image', x: 0, y: 0, w: 5, h: 5, src: 'https://a.b/c.png' }, { id: 'e', kind: 'text', x: 1, y: 2, size: 9, color: 'red"', text: 'Hi', face: 'constructor' }, { ...ink }], paper: null };
  const r = readScene(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(r.items.map((i) => i.id), ['a', 'b', 'e']);
  assert.deepEqual(r.items[0], ink);
  assert.deepEqual(r.items[1], box);
  assert.equal((r.items[2] as { color: string }).color, '#1a1d1f');
  assert.ok(!('face' in r.items[2]!));
  assert.equal(r.paper, null);
  for (const bad of [null, 1, [], { items: 'x' }]) assert.deepEqual(readScene(bad), { items: [], paper: '#ffffff' });
});
test('where things are, also those that were drawn up and to the left', () => {
  assert.deepEqual(boxOf(box, size), { x: 19, y: 39, w: 82, h: 62 });
  assert.deepEqual(around([boxOf(box, size), boxOf(ink, size)]), { x: -1, y: -1, w: 102, h: 102 });
  assert.equal(around([]), null);
});
test('the rubber takes a line out of a drawing, and leaves what it doesn’t touch', () => {
  assert.equal(rubbed(ink, [50, 25], 8, size), ink);
  assert.deepEqual((rubbed(ink, [50, 3], 8, size) as InkItem).strokes, [ink.strokes[1]]);
  assert.equal(rubbed({ ...ink, strokes: [ink.strokes[0]!] }, [50, 3], 8, size), null);
  assert.equal(rubbed(box, [60, 70], 8, size), box, 'in the middle of an empty one');
  assert.equal(rubbed({ ...box, fill: '#ffffff' }, [60, 70], 8, size), null);
  assert.equal(rubbed(box, [20, 70], 8, size), null);
});
test('a line keeps its form with fewer points', () => {
  const wave = Array.from({ length: 400 }, (_, i): [number, number] => [i, Math.sin(i / 20) * 30]);
  const t = thinner(wave, 0.35);
  assert.ok(t.length < 120 && t.length > 20, String(t.length));
  assert.deepEqual([t[0], t.at(-1)], [wave[0], wave.at(-1)]);
  assert.equal(thinner(Array.from({ length: 50 }, (_, i): [number, number] => [i, 0]), 0.35).length, 2);
});
test('shapes and the lines of a text', () => {
  assert.equal(shapePath({ shape: 'box', x: 0, y: 0, w: 10, h: 5, width: 1 }), 'M0 0L10 0L10 5L0 5Z');
  assert.equal(outline({ shape: 'arrow', x: 0, y: 0, w: 0, h: 0, width: 1 }).flat(2).filter((n) => typeof n === 'number' && Number.isNaN(n)).length, 0);
  assert.equal(rules({}).length, 0);
  assert.equal(rules({ under: true, strike: true, bold: true }).length, 2);
  assert.ok((rules({ under: true })[0] as { y: number }).y > (rules({ strike: true })[0] as { y: number }).y);
  void (null as Item | null);
});
