import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse as readToml } from 'smol-toml';
import { parse as readYaml } from 'yaml';
import { convert, longNumbers, numberOf, type Out } from '../src/shared/convert.ts';
import { type Bare, type Format, fromBare, fromCsv, type Node, pathOf, readCsv, readJson, write } from '../src/shared/data.ts';
import { read } from '../src/view/read.ts';
import { check } from '../src/view/schema.ts';

const treeOf = (from: Format, text: string): Node[] => { if (from === 'json') return [readJson(text)]; if (from === 'csv') { const s = readCsv(text); return [fromCsv(s.rows, true)]; } const r = read(from, text); assert.ok('tree' in r, JSON.stringify(r)); return [fromBare((r as { tree: Bare }).tree)]; };
const go = (from: Format, text: string, to: Out) => convert(treeOf(from, text), from, text, to);
const made = (from: Format, text: string, to: Out) => { const x = go(from, text, to); assert.ok('text' in x, JSON.stringify(x)); return x; };
const HARD = { a: 'yes', b: 'no: really', c: '- x', d: '', e: ' pad ', f: '12', g: 'null', h: '#x', i: 'a #b', j: 'two\nlines\n', k: 'tab\there', l: 'ünï 💧', m: '~', n: '1e3', o: '\n\nx', p: 'a\n\n\n', q: 'end ', r: '2027-01-01', s: 'x:', t: '"q"', u: "it's", v: '\u0085\u2028', w: '0x1f', x: '.5', y: '<<', z: 'a\r\nb', 'odd key: #': [1, [2, [3, []]], { deep: [{ a: 1, b: [{}] }] }], 'true': true, '': 'empty', list: [['a', 'b'], 'two\nlines'] };

test('YAML and TOML that were written say the same when they are read', () => {
  const text = JSON.stringify(HARD, null, 2);
  assert.deepEqual(readYaml(made('json', text, 'yaml').text), HARD);
  assert.deepEqual(made('json', text, 'yaml').lost, []);
  assert.deepEqual(JSON.parse(JSON.stringify(readToml(made('json', text, 'toml').text))), HARD);
  for (const x of ['[]', '{}', '"a"', '12', 'null', '[[1],[2]]', '[null]', '["a\\nb"]']) assert.deepEqual(readYaml(made('json', x, 'yaml').text), JSON.parse(x), x);
});
test('long numbers and the order of names stay', () => {
  const text = '{"z": 12345678901234567890, "10": 1.10, "2": 3.14159265358979323846}';
  assert.equal(made('json', text, 'yaml').text, 'z: 12345678901234567890\n"10": 1.10\n"2": 3.14159265358979323846\n');
  const t = made('json', text, 'toml');
  assert.equal(t.text, 'z = "12345678901234567890"\n10 = 1.10\n2 = 3.14159265358979323846\n');
  assert.equal(t.lost.length, 2, t.lost.join());
  assert.equal(made('json', `[${text}]`, 'csv').text, 'z,10,2\n12345678901234567890,1.10,3.14159265358979323846\n');
  assert.equal(longNumbers([readJson(text)]), 1);
  assert.deepEqual(['0x1F', '+.5', '012', '5.', '-0o17', '.inf', '1_000'].map(numberOf), ['31', '0.5', '12', '5', '-15', null, null]);
});
test('it says what would be lost', () => {
  const of = (from: Format, text: string, to: Out) => made(from, text, to).lost.join(' | ');
  assert.match(of('yaml', '# why\na: &x 1\nb: *x\nc: .inf\n', 'json'), /comments.*several places.*infinity/);
  assert.match(of('json', '{"a":1,"a":2,"n":null,"g":{"x":1},"last":1}', 'toml'), /“a”.*\(null\).*order/);
  assert.match(of('toml', 'd = 2027-01-01\n', 'json'), /date/);
  assert.match(of('json', '[{"a":{"b":1}},{"a":null,"c":"1"}]', 'csv'), /shape.*“a”.*nothing.*text/);
  assert.match(of('json', '{"a b":1,"c":[]}', 'xml'), /number.*“a b”.*“a_b”.*empty list/);
  assert.equal(of('csv', 'a,b\n1,x\n', 'json'), '');
});
test('what has no such shape isn’t forced into it', () => {
  assert.ok('no' in go('json', '[1]', 'toml') && 'no' in go('json', '{"a":1,"b":2}', 'csv') && 'no' in go('json', '[]', 'csv') && 'no' in go('json', '[1,{"a":1}]', 'csv'));
  assert.equal(made('json', '{"people":[{"n":"Ada, A"},{"n":""}]}', 'csv').text, 'n\n"Ada, A"\n""\n');
  assert.equal(made('json', '[[1,2],[3]]', 'tsv').text, '1\t2\n3\n');
  assert.equal(made('csv', 'id;zip\n1;007\n', 'json').text, '[\n  {\n    "id": 1,\n    "zip": "007"\n  }\n]\n');
});
test('XML is written with names that it allows', () => {
  assert.equal(made('json', '{"shop":{"@id":"a\\"1","item":[{"#text":"x<y","@n":1},"z"],"none":null}}', 'xml').text, '<?xml version="1.0" encoding="UTF-8"?>\n<shop id="a&quot;1">\n  <item n="1">x&lt;y</item>\n  <item>z</item>\n  <none/>\n</shop>\n');
  assert.equal(made('json', '[1,[2,3]]', 'xml').text, '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item>1</item>\n  <item>\n    <item>2</item>\n    <item>3</item>\n  </item>\n</root>\n');
});
test('a schema says what is wrong and where, in plain words', () => {
  const schema = JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', type: 'object', required: ['name', 'age'], additionalProperties: false, properties: { name: { type: 'string', minLength: 2 }, age: { $ref: '#/definitions/age' }, tags: { type: 'array', items: { enum: ['a', 'b'] } }, mail: { type: 'string', format: 'email' } }, definitions: { age: { type: 'integer', minimum: 0 } } });
  const of = (text: string, s = schema) => { const x = check(s, readJson(text)); return 'wrong' in x ? [x.wrong] : x.faults.map((f) => `${pathOf(f.n)}: ${f.says}`).sort(); };
  assert.deepEqual(of('{"name":"Ada","age":36}'), []);
  assert.deepEqual(of('{"name":"A","age":-1,"tags":["a","c"],"x":1,"mail":"no"}'), ['age: It has to be 0 or more', 'mail: It isn’t a valid email', 'name: It is too short. It needs at least 2 letters', 'tags[1]: It has to be one of "a" or "b"', 'x: This name isn’t in the schema']);
  assert.deepEqual(of('{"name":5}'), [': “age” is missing', 'name: It has to be a text']);
  assert.match(of('{}', '{"$ref":"https://example.com/x.json"}')[0]!, /doesn’t fetch/);
  assert.match(of('{}', '{"a":')[0]!, /isn’t valid JSON/);
  assert.match(of('{}', '[1]')[0]!, /isn’t a schema/);
});
test('all of it can be read again as it was', () => {
  const text = JSON.stringify(HARD);
  assert.equal(write(treeOf('yaml', made('json', text, 'yaml').text)[0]!, false), write(readJson(text), false));
});
