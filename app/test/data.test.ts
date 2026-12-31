import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bad, each, fileNameOf, formatOf, formatOfPage, found, fromBare, fromCsv, moment, namesFirst, type Node, onlyText, openNear, pathOf, readCsv, readJson, readXml, rows, showsOf, table, write } from '../src/shared/data.ts';
import { read } from '../src/view/read.ts';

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

test('CSV, as programs and people write it', () => {
  const rows_ = (t: string, tabs = false) => readCsv(t, tabs).rows;
  assert.deepEqual(rows_('a,b\r\n1,"x, ""y""\nz"\r\n\r\n,\r\n'), [['a', 'b'], ['1', 'x, "y"\nz'], ['', '']]);
  assert.deepEqual(rows_('\uFEFFname;price\nLamp;1,5\nChair;2,5'), [['name', 'price'], ['Lamp', '1,5'], ['Chair', '2,5']]);
  assert.deepEqual(rows_('sep=|\r\na|b\r\n1|2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(rows_('a\tb, c\n1\t2', true), [['a', 'b, c'], ['1', '2']]);
  assert.deepEqual(rows_('"a, b"\tc\n1\t2'), [['a, b', 'c'], ['1', '2']]);
  assert.deepEqual(rows_('a,b,\n1,2,'), [['a', 'b', ''], ['1', '2', '']]);
  assert.deepEqual([rows_(''), rows_('\n\n'), rows_('one'), rows_('"never closed,1\n2')], [[], [], [['one']], [['never closed,1\n2']]]);
  const n = fromCsv([['id', 'id', ''], ['007', '7', 'x', 'more'], ['1e3']], true);
  assert.deepEqual(n.kids![0]!.kids!.map((k) => [k.key, k.kind, k.text]), [['id', 'string', '007'], ['id (2)', 'number', '7'], ['Column 3', 'string', 'x'], ['Column 4', 'string', 'more']]);
  assert.deepEqual(table(n)!.rows.map((r) => r.map((c) => c?.text)), [['007', '7', 'x', 'more'], ['1e3', undefined, undefined, undefined]]);
  assert.deepEqual([[['a', 'b'], ['1', '2']], [['1', 'b'], ['1', '2']], [['a', 'a'], ['1', '2']], [['a', 'b']]].map(namesFirst), [true, false, false, false]);
});
test('a long table is read at once', () => {
  const text = Array.from({ length: 200_000 }, (_, i) => `${i},"Person ${i}",x${i},${i / 7}`).join('\n');
  const t = performance.now();
  assert.equal(fromCsv(readCsv(text).rows, false).kids!.length, 200_000);
  assert.ok(performance.now() - t < 5000, `${performance.now() - t} ms`);
});
test('YAML and TOML', () => {
  const y = (t: string) => { const r = read('yaml', t); return 'tree' in r ? write(fromBare(r.tree), false) : r; };
  assert.equal(y('a: 1.10\nb: &x [yes, true, ~, 0x1F]\nc: *x\nbig: 12345678901234567890\nd: 2026-12-30\n"e f": |\n  two\n  lines\n'), '{"a":1.10,"b":["yes",true,null,0x1F],"c":["yes",true,null,0x1F],"big":12345678901234567890,"d":"2026-12-30","e f":"two\\nlines\\n"}');
  assert.equal(y('a: 1\n---\nb: 2\n'), '[{"a":1},{"b":2}]');
  assert.equal(y('a: &a [1, *a]'), '{"a":[1,"*a"]}', 'one that has itself in it ends');
  assert.equal(y(''), 'null');
  const bad = read('yaml', 'a: 1\nb: [1, 2\nc: 3\n');
  assert.ok('wrong' in bad && bad.wrong.line >= 2 && bad.wrong.message, JSON.stringify(bad));
  const laughs = `a0: &a0 [x,x,x,x,x,x,x,x,x,x]\n${Array.from({ length: 9 }, (_, i) => `a${i + 1}: &a${i + 1} [${Array(10).fill(`*a${i}`).join(',')}]`).join('\n')}`;
  const t = performance.now();
  assert.ok('wrong' in read('yaml', laughs) && performance.now() - t < 4000, 'a small file that means a billion things');
  const toml = read('toml', 'title = "x"\nday = 2026-12-30\nbig = 9007199254740993\n[[item]]\nname = "Lamp"\n[[item]]\nname = "Chair"\n');
  assert.ok('tree' in toml);
  assert.equal(write(fromBare(toml.tree), false), '{"title":"x","day":"2026-12-30","big":9007199254740993,"item":[{"name":"Lamp"},{"name":"Chair"}]}');
  const no = read('toml', 'a = 1\nb = \n');
  assert.ok('wrong' in no && no.wrong.line === 2, JSON.stringify(no));
});
test('Markdown is clean, and maths needs no typefaces', () => {
  const r = read('md', '# Hi <script>alert(1)</script>\n\n$x^2$ [a](javascript:alert(1)) <img src=x onerror=alert(1)>\n\n> [!NOTE]\n> Yes\n\n<iframe src="https://a.org"></iframe><style>*{display:none}</style><form action="https://a.org"><input name=a></form>');
  assert.ok('html' in r);
  assert.match(r.html, /<math[\s>]/);
  assert.match(r.html, /callout-note/);
  for (const x of ['<script', 'onerror', 'javascript:', '<iframe', '<style', '<form', 'katex-html']) assert.ok(!r.html.includes(x), x);
});
test('a PDF or a picture that is all of a page has a name', () => {
  assert.deepEqual(['application/pdf', 'image/png', 'image/svg+xml', 'text/html', 'application/json', ''].map(showsOf), ['pdf', 'image', 'image', null, null, null]);
  const at = 'https://bank.example';
  assert.equal(fileNameOf(`${at}/files/May%20bill.pdf?x=1.png#p`, 'Anything', 'application/pdf'), 'May bill.pdf');
  assert.equal(fileNameOf(`${at}/show.php?id=7`, 'Your bill', 'application/pdf'), 'Your bill.pdf');
  assert.equal(fileNameOf(`${at}/7`, '', 'application/pdf', 'inline; filename="Bill 7.pdf"'), 'Bill 7.pdf');
  assert.equal(fileNameOf(`${at}/7`, '', 'application/pdf', "inline; filename=x.pdf; filename*=UTF-8''..%2FR%C3%A9sum%C3%A9.pdf"), 'Résumé.pdf');
  assert.equal(fileNameOf(`${at}/`, '', 'application/pdf'), 'Document.pdf');
  assert.equal(fileNameOf(`${at}/photo`, 'photo (640×480)', 'image/jpeg'), 'photo (640×480).jpg');
  assert.equal(fileNameOf(`${at}/a.jpg`, 'a.jpg (1×1)', 'image/webp'), 'a.webp');
});
test('what a file or a page is', () => {
  assert.deepEqual(['a.CSV', 'b.tab', 'c.yml', 'README.md', 'x.ipynb', 'x.toml', 'x.kml', 'x.txt', 'csv'].map(formatOf), ['csv', 'tsv', 'yaml', 'md', 'json', 'toml', 'xml', null, null]);
  assert.deepEqual([['text/plain', '/a.csv'], ['text/plain', '/a'], ['text/csv', '/a'], ['application/yaml', '/a'], ['text/markdown', '/a'], ['text/x-markdown', '/a'], ['text/html', '/a.md'], ['application/xhtml+xml', '/a.xml'], ['text/plain', '/a.xml'], ['application/vnd.api+json', '/a']].map(([t, p]) => formatOfPage(t!, p!)), ['csv', null, 'csv', 'yaml', 'md', 'md', null, null, null, 'json']);
});
