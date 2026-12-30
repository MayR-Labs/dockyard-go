import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bad, each, found, moment, type Node, onlyText, openNear, pathOf, readJson, readXml, rows, table, write } from '../src/shared/data.ts';

const all = (n: Node) => { const out: Node[] = []; each([n], (x) => out.push(x)); return out; };

test('JSON is shown as it was sent', () => {
  const n = readJson('{"id": 12345678901234567890, "a": 1.10, "a": 2, "x-y": ["\\u00e1\\n", null, true, {}], "e": 1e3}');
  assert.deepEqual(n.kids!.map((k) => k.text), ['12345678901234567890', '1.10', '2', '', '1e3']);
  assert.equal(n.kids![3]!.kids![0]!.text, 'á\n');
  assert.deepEqual(all(n).map(pathOf), ['', 'id', 'a', 'a', '["x-y"]', '["x-y"][0]', '["x-y"][1]', '["x-y"][2]', '["x-y"][3]', 'e']);
  assert.equal(write(n, false), '{"id":12345678901234567890,"a":1.10,"a":2,"x-y":["á\\n",null,true,{}],"e":1e3}');
});
test('what the browser reads is read the same', () => {
  const odd = { '': [[], {}, [[]]], 'a"b': '😀\\/\u2028', n: [-0.5, 1e21, 0], deep: { a: { b: [1, { c: null }] } } };
  for (const space of [0, 2]) { const text = JSON.stringify(odd, null, space); assert.deepEqual(JSON.parse(write(readJson(text))), odd); assert.equal(write(readJson(text), false), JSON.stringify(odd)); }
  assert.equal(write(readJson(JSON.stringify(odd))), JSON.stringify(odd, null, 2));
  assert.equal(readJson(`\uFEFF)]}'\n[1]`).kids!.length, 1);
  for (const wrong of ['', '{', '[1,]', '{"a":1,}', "{'a':1}", '{a:1}', '[1 2]', '01', '"a', '"\t"', '"\\x"', 'nul', '[1]x', '{"a" 1}', '+1', '.5']) {
    assert.throws(() => JSON.parse(wrong), wrong);
    assert.throws(() => readJson(wrong), Bad, wrong);
  }
});
test('it says where a mistake is', () => {
  try { readJson('{\n  "a": 1,\n  "b": [1, 2,]\n}'); assert.fail(); } catch (e) { assert.ok(e instanceof Bad); assert.deepEqual([e.line, e.column, e.message], [3, 14, 'There is a comma too many before this']); }
  try { readJson('{"a": [1, 2'); assert.fail(); } catch (e) { assert.ok(e instanceof Bad); assert.equal(e.at, 6); assert.match(e.message, /never closed/); }
});
test('a line for each value', () => {
  const n = readJson('{"a":1}\n{"a":2}\n\n{"a":3}\n');
  assert.deepEqual([n.kind, n.kids!.length, pathOf(n.kids![2]!.kids![0]!)], ['array', 3, '[2].a']);
});

const el = (nodeName: string, attrs: Record<string, string>, ...kids: unknown[]) => ({ nodeType: 1, nodeName, nodeValue: null, attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })), childNodes: kids.map((k) => (typeof k === 'string' ? { nodeType: 3, nodeName: '#text', nodeValue: k, childNodes: [] } : k)) }) as never;
test('XML', () => {
  const doc = { childNodes: [el('rss', { version: '2.0' }, '\n  ', el('item', { id: '1' }, el('title', {}, 'A & B')), el('item', { id: '2' }, el('title', {}, 'C'), el('link', {})), '\n')] } as never;
  const [rss] = readXml(doc) as [Node];
  assert.equal(write(rss, false), '<rss version="2.0"><item id="1"><title>A &amp; B</title></item><item id="2"><title>C</title><link/></item></rss>');
  assert.equal(pathOf(rss.kids![1]!.kids![0]!), '/rss/item[2]/title');
  assert.equal(onlyText(rss.kids![0]!.kids![0]!), 'A & B');
  assert.equal(rows([rss]).length, 9);
  assert.deepEqual(table(rss)!.columns, ['@id', 'title', 'link']);
});
test('a table, a search, and what is open at first', () => {
  const n = readJson(JSON.stringify({ users: Array.from({ length: 300 }, (_, i) => ({ name: `U${i}`, at: 1_700_000_000 + i, tags: ['x'] })), total: 300 }));
  const t = table(n.kids![0]!)!;
  assert.deepEqual([t.columns, t.rows.length], [['name', 'at', 'tags'], 300]);
  assert.equal(table(n), null);
  openNear([n]);
  assert.ok(rows([n]).length < 500, String(rows([n]).length));
  assert.equal(all(n).filter((x) => found(x, 'u29')).length, 11);
  assert.equal(moment(n.kids![0]!.kids![0]!.kids![1]!)!.toISOString(), '2023-11-14T22:13:20.000Z');
  assert.equal(moment(readJson('5')), null);
});
