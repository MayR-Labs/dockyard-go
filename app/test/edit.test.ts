import assert from 'node:assert/strict';
import { test } from 'node:test';
import { each, guess, type Node, pathOf, readCsv, readJson, type Sheet } from '../src/shared/data.ts';
import { add, move, neat, nodeAt, patch, type Patch, put, remove, rename, reread, turn } from '../src/shared/edit.ts';
import { addRow, dropRow, eachRow, moveRow, orderRows, setCell, setCells } from '../src/shared/sheet.ts';

const BIG = '{\n  "id": 12345678901234567890,\n  "price": 1.10,\n  "10": "a",\n  "2": [1, 2, 3],\n  "deep": {\n    "x": "\\u00e9",\n    "y": null\n  }\n}';
const at = (root: Node, path: string): Node => { let got: Node | null = null; each([root], (n) => { if (pathOf(n) === path) got = n; }); assert.ok(got, path); return got; };
const places = (n: Node): unknown[] => { const out: unknown[] = []; each([n], (x) => out.push([pathOf(x), x.kind, x.text, x.from, x.to, x.name, x.nameTo])); return out; };
/** A change in a part gives the same as reading all of it again */
function does(text: string, path: string, f: (n: Node, root: Node) => Patch, c: 'up' | 'own' = 'up'): string {
  const root = readJson(text);
  const n = at(root, path);
  const p = f(n, root);
  const after = patch(text, p);
  const inside = c === 'up' && n.up ? n.up : n;
  const now = reread(inside, after, p.insert.length - (p.to - p.from));
  assert.deepEqual(places(inside.up ? root : now), places(readJson(after)), after);
  return after;
}

test('a change in the tree is a small one in the text, and the rest stays as it was', () => {
  assert.equal(does(BIG, 'deep.y', (n) => put(n, '12')), BIG.replace('null', '12'));
  assert.equal(does(BIG, '["2"][1]', (n) => put(n, '"two"')), BIG.replace('1, 2, 3', '1, "two", 3'));
  assert.equal(does(BIG, 'deep.x', (n) => rename(n, 'a "b"')), BIG.replace('"x"', '"a \\"b\\""'));
  assert.equal(does(BIG, 'price', remove), BIG.replace('  "price": 1.10,\n', ''));
  assert.equal(does(BIG, 'deep.y', remove), BIG.replace(',\n    "y": null', ''));
  assert.equal(does('{"a":{"b":1}}', 'a.b', remove), '{"a":{}}');
  assert.equal(does(BIG, '["2"][0]', (n) => move(n, BIG, 1)!), BIG.replace('1, 2', '2, 1'));
  assert.equal(does(BIG, 'deep.y', (n) => move(n, BIG, -1)!), BIG.replace('"x": "\\u00e9",\n    "y": null', '"y": null,\n    "x": "\\u00e9"'));
  assert.equal(move(at(readJson(BIG), 'id'), BIG, -1), null);
});
test('what is added looks like what is there', () => {
  assert.equal(does(BIG, 'deep', (n) => add(n, BIG, 1, 'true', 'new'), 'own'), BIG.replace('",\n    "y"', '",\n    "new": true,\n    "y"'));
  assert.equal(does(BIG, '["2"]', (n) => add(n, BIG, 9, '4'), 'own'), BIG.replace('2, 3', '2, 3, 4'));
  assert.equal(does('{"a":[1]}', 'a', (n) => add(n, '{"a":[1]}', 0, '0'), 'own'), '{"a":[0,1]}');
  assert.equal(does('{}', '', (n) => add(n, '{}', 0, '""')), '{\n  "name": ""\n}');
  const deep = '{\n\t"a": {\n\t\t"b": []\n\t}\n}';
  assert.equal(does(deep, 'a.b', (n) => add(n, deep, 0, '1'), 'own'), '{\n\t"a": {\n\t\t"b": [\n\t\t\t1\n\t\t]\n\t}\n}');
  assert.equal(does('{"name":1,"name2":2}', '', (n) => add(n, '{"name":1,"name2":2}', 2, '3')), '{"name":1,"name2":2,"name3":3}');
  const log = '{"a":1}\n{"a":2}\n';
  assert.equal(does(log, '', (n) => add(n, log, 2, '{}')), '{"a":1}\n{"a":2}\n{}\n');
  assert.equal(does(log, '[1].a', (n) => put(n, '3')), '{"a":1}\n{"a":3}\n');
});
test('neat, small and sorted keep each value letter for letter', () => {
  const root = readJson(BIG);
  assert.equal(neat(root, BIG, { small: true }), '{"id":12345678901234567890,"price":1.10,"10":"a","2":[1,2,3],"deep":{"x":"\\u00e9","y":null}}');
  assert.equal(neat(root, BIG, { small: true, sort: true }), '{"2":[1,2,3],"10":"a","deep":{"x":"\\u00e9","y":null},"id":12345678901234567890,"price":1.10}');
  const twice = '{"b":1,"a":1,"b":2}';
  assert.equal(neat(readJson(twice), twice, { small: true, sort: true }), '{"a":1,"b":1,"b":2}');
  const log = '{"b": 1, "a": 2}\n[ 1 ]';
  assert.equal(neat(readJson(log), log, { sort: true }), '{"a":2,"b":1}\n[1]');
});
test('a value becomes another kind, or it says why not', () => {
  const t = '{"n":"12","s":"abc","l":[1,"b"],"o":{"x":1},"t":true,"z":null}';
  const r = readJson(t);
  const to = (path: string, kind: Parameters<typeof turn>[2]) => turn(at(r, path), t, kind);
  assert.equal(to('n', 'number'), '12');
  assert.match((to('s', 'number') as { why: string }).why, /abc/);
  assert.equal(to('l', 'object'), '{"0":1,"1":"b"}');
  assert.equal(to('o', 'array'), '[1]');
  assert.equal(to('o', 'string'), JSON.stringify('{"x":1}'));
  assert.deepEqual([to('t', 'number'), to('z', 'string'), to('z', 'bool'), to('s', 'array'), to('s', 'object')], ['1', '""', 'false', '["abc"]', '{"value":"abc"}']);
  assert.equal(pathOf(nodeAt(r, t.indexOf('"b"'))), 'l[1]');
});
test('a table is changed in its text, and keeps how the rest is written', () => {
  const text = 'name;note\r\n"Ada";"says ""hi"""\n\nBen;x\nCy'.replace('\r', '');
  let [s, now] = [readCsv(text), text] as [Sheet, string];
  const go = (f: (s: Sheet, text: string) => Patch, want: string) => { now = patch(now, f(s, now)); assert.equal(now, want); assert.deepEqual(s, readCsv(now)); };
  go((x, t) => setCell(x, t, 2, 1, 'a;b'), 'name;note\n"Ada";"says ""hi"""\n\nBen;"a;b"\nCy');
  go((x, t) => setCell(x, t, 3, 1, ' y'), 'name;note\n"Ada";"says ""hi"""\n\nBen;"a;b"\nCy;" y"');
  go((x) => addRow(x, 4, ['Di', '']), 'name;note\n"Ada";"says ""hi"""\n\nBen;"a;b"\nCy;" y"\nDi;');
  go((x) => addRow(x, 1, ['Eve', '1']), 'name;note\nEve;1\n"Ada";"says ""hi"""\n\nBen;"a;b"\nCy;" y"\nDi;');
  go((x, t) => moveRow(x, t, 3, -1), 'name;note\nEve;1\nBen;"a;b"\n\n"Ada";"says ""hi"""\nCy;" y"\nDi;');
  go((x) => dropRow(x, 5), 'name;note\nEve;1\nBen;"a;b"\n\n"Ada";"says ""hi"""\nCy;" y"');
  go((x, t) => eachRow(x, t, (c, r) => [c[1]!, r ? '' : 'new', c[0]!]), 'note;new;name\n1;;Eve\n"a;b";;Ben\n\n"says ""hi""";;"Ada"\n" y";;Cy');
  go((x, t) => orderRows(x, t, 1, [4, 2, 3, 1]), 'note;new;name\n" y";;Cy\n"a;b";;Ben\n"says ""hi""";;"Ada"\n1;;Eve');
  go((x) => dropRow(x, 0), '" y";;Cy\n"a;b";;Ben\n"says ""hi""";;"Ada"\n1;;Eve');
  go((x, t) => setCells(x, t, 2, 1, [['p', 'q'], ['r'], ['s;', 't']]), '" y";;Cy\n"a;b";;Ben\n"says ""hi""";p;q\n1;r;Eve\n;"s;";t');
  go((x, t) => setCells(x, t, 0, 0, [['z', '', '', 'four']]), 'z;;;four\n"a;b";;Ben\n"says ""hi""";p;q\n1;r;Eve\n;"s;";t');
  const one = readCsv('a\n""\nb');
  assert.equal(one.rows.length, 3, 'an empty cell in a table of one column is a row');
});
test('what was pasted is told apart', () => {
  const kinds: [string, ReturnType<typeof guess>][] = [['{"a": 1}', 'json'], ['[1, 2]', 'json'], ['<a/>', 'xml'], ['a\tb\n1\t2', 'tsv'], ['a,b\n1,2', 'csv'], ['a: 1\nb:\n  - 2', 'yaml'], ['- a\n- b', 'yaml'], ['[tool]\nname = "x"', 'toml'], ['a = 1\n# b', 'toml'], ['12', 'json'], ['# Title\n\nWords, and more', 'md'], ['only words', null]];
  for (const [t, want] of kinds) assert.equal(guess(t), want, t);
});
