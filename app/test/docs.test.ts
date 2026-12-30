import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspect, splitFront, tidy, toHtml } from '../src/docs/md.ts';
import { TEMPLATES } from '../src/docs/templates.ts';
import { type Doc, docName, fileBase, picturesIn, readDocs, readPics, readStyle, slim, USUAL_STYLE, used, written } from '../src/shared/docs.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { newKept, Replica } from '../src/shared/sync/replica.ts';

const doc = (id: string, text: string, more: Partial<Doc> = {}): Doc => ({ id, title: '', text, at: 1, style: {}, ...more });
const pic = { id: 'picture01', src: 'data:image/png;base64,AAAA', at: 5 };

test('a look is read with care, and only what is unusual is kept', () => {
  const s = readStyle({ font: 'toString', size: 99, margin: 'x', text: 'red', accent: '#ff0000', logo: 'https://a.b/c.png', watermark: 'x'.repeat(90), page: 'a3' });
  assert.deepEqual([s.font, s.size, s.margin, s.text, s.accent, s.logo, s.watermark.length, s.page], ['source-serif', 20, 22, '#14181f', '#ff0000', '', 40, 'a3']);
  assert.deepEqual(slim(USUAL_STYLE), {});
  assert.deepEqual(slim(readStyle({ size: 12, nonsense: 1 })), { size: 12 });
  for (const t of TEMPLATES) assert.deepEqual(slim(readStyle(t.style)), slim({ ...USUAL_STYLE, ...t.style }), `${t.name} has only looks that there are`);
});
test('documents and pictures from a file', () => {
  assert.equal(readDocs([doc('docdoc01', 'a'), doc('docdoc01', 'b'), null, { id: '../x', text: 5 }]).length, 3);
  assert.equal(readPics([pic, { ...pic, id: 'picture02', src: 'data:image/svg+xml;base64,AAAA' }, { ...pic, id: 'x' }, pic]).length, 1);
  assert.equal(readPics(Array.from({ length: 40 }, (_, i) => ({ ...pic, id: `picture${i + 10}`, src: `data:image/png;base64,${'A'.repeat(500_000)}` }))).length, 40, 'none is left out, also when two computers together have more than one may add');
  const s = readState(JSON.parse(JSON.stringify({ ...firstState(), docs: [doc('docdoc01', '![](image:picture01)')], pics: [pic] })));
  assert.deepEqual([s.docs[0]!.text, s.pics], ['![](image:picture01)', [pic]]);
});
test('names', () => {
  assert.equal(docName(doc('a', '---\ntitle: x\n---\nintro\n\n## The **big** [plan](https://a.b) ##\n')), 'The big plan');
  assert.equal(docName(doc('a', '\n\n> A `line`\nmore')), 'A line');
  assert.equal(docName(doc('a', ' \n')), 'Untitled');
  assert.equal(docName(doc('a', '# x', { title: 'Mine' })), 'Mine');
  assert.equal(fileBase('Q3 report: draft/final.md'), 'Q3 report draft final');
});
test('pictures that no document has are let go after a month', () => {
  const [d, day] = [doc('docdoc01', 'x', { style: { logo: 'image:picture01' } }), 86_400_000];
  assert.deepEqual(picturesIn(d), ['picture01']);
  assert.deepEqual(used([d], [pic], { picture01: 1 }, day * 99), { pics: [pic], loose: {} }, 'in a document it stays, however old');
  const cut = used([], [pic], {}, day * 99);
  assert.deepEqual(cut, { pics: [pic], loose: { picture01: day * 99 } }, 'the month begins when it is cut, not when it was made');
  assert.equal(used([], cut.pics, cut.loose, day * 128).pics.length, 1);
  assert.equal(used([], cut.pics, cut.loose, day * 130).pics.length, 0);
});
test('when two wrote on the same document, both texts stay', () => {
  const was = doc('docdoc01', 'one');
  assert.deepEqual(written([was], doc('docdoc01', 'two'), was).map((d) => d.text), ['two']);
  assert.deepEqual(written([doc('docdoc01', 'there')], doc('docdoc01', 'here'), was).map((d) => [d.text, d.title]), [['here', ''], ['there', 'there (other version)']]);
  assert.deepEqual(written([doc('docdoc01', 'there')], doc('docdoc01', 'one', { title: 'New' }), was).map((d) => [d.text, d.title]), [['there', 'New']]);
  assert.deepEqual(written([], doc('docdoc01', 'two'), was).map((d) => d.text), ['two'], 'deleted there, written on here');
});
test('two change other things of one document, and nothing is dropped', () => {
  const was = doc('docdoc01', 'one', { style: { size: 12, justify: true } });
  const there = { ...was, title: 'Theirs', style: { size: 14, justify: true } };
  const [d] = written([there], { ...was, text: 'two', style: { size: 12 } }, was);
  assert.deepEqual([d!.title, d!.text, d!.style], ['Theirs', 'two', { size: 14 }]);
  let all: ReturnType<typeof doc>[] = [];
  for (let i = 0; i < 600; i++) all = written(all, doc(`docdoc${i}`, 'x'), null);
  assert.equal(all.length, 600, 'the oldest ones don’t make room by themselves');
  assert.equal(readDocs(all).length, 600);
});
test('a document that comes back brings its picture back', () => {
  let t = 1_800_000_000_000;
  const now = () => ++t;
  const [a, b] = [new Replica(newKept('Desk'), now), new Replica(newKept('Laptop'), now)];
  const give = (from: Replica, to: Replica) => { const all = structuredClone(from.outgoing()); for (const x of all) to.receive(x.key, x.rec, Math.max(x.rev, to.kept.revs[x.key] ?? 0) + 1); from.sent(from.outgoing()); };
  let sa = { ...firstState(), docs: [doc('docdoc01', 'one ![](image:picture01)')], pics: [pic] };
  a.collect(sa);
  give(a, b);
  let sb = b.apply(firstState());
  sa = { ...sa, docs: [], pics: [] };
  a.collect(sa);
  sb = { ...sb, docs: [{ ...sb.docs[0]!, text: 'one ![](image:picture01) and more' }] };
  b.collect(sb);
  give(a, b);
  sb = b.apply(sb);
  assert.deepEqual([sb.docs.length, sb.pics], [1, [pic]]);
  give(b, a);
  sa = a.apply(sa);
  assert.deepEqual([sa.docs, sa.pics], [sb.docs, [pic]], 'also where it was deleted');
});
test('documents go along to another computer, and an older Dockyard loses none', () => {
  let t = 1_800_000_000_000;
  const now = () => ++t;
  const [a, b] = [new Replica(newKept('Desk'), now), new Replica(newKept('Laptop'), now)];
  let [sa, sb] = [{ ...firstState(), docs: [doc('docdoc01', 'one ![](image:picture01)')], pics: [pic] }, firstState()];
  const give = (from: Replica, to: Replica) => { const all = structuredClone(from.outgoing()); for (const x of all) to.receive(x.key, x.rec, x.rev + 1); from.sent(from.outgoing()); };
  a.collect(sa);
  give(a, b);
  assert.equal(b.unknown, true);
  sb = b.apply(sb);
  assert.deepEqual([sb.docs, sb.pics, b.unknown], [sa.docs, sa.pics, false]);
  // Both write on it before they hear of each other
  sa = { ...sa, docs: [{ ...sa.docs[0]!, text: 'one, desk' }] };
  sb = { ...sb, docs: [{ ...sb.docs[0]!, text: 'one, laptop' }] };
  a.collect(sa);
  b.collect(sb);
  give(a, b);
  sb = b.apply(sb);
  assert.deepEqual(sb.docs.map((d) => d.text).sort(), ['one, desk', 'one, laptop']);
});
test('Markdown, with everything that MD2PDF knows', () => {
  const html = toHtml('---\na: 1\n---\n# Hi there\n\n$E = mc^2$ and $\\ce{H2O}$\n\n- [x] done\n\n| a | b |\n|---|--:|\n| 1 | 2 |\n\n> [!WARNING]\n> Hot\n\n```js\nconst a = 1;\n```\n\n\\newpage\n\n![x](image:picture01) note[^1] <script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">z</a>\n\n[^1]: Foot\n');
  for (const x of ['id="hi-there"', 'class="katex"', 'type="checkbox"', '<table>', 'callout-warning', 'hljs-keyword', 'class="page-break"', 'src="image:picture01"', 'footnotes']) assert.ok(html.includes(x), x);
  for (const x of ['<script', 'onerror', 'javascript:', 'a: 1']) assert.ok(!html.includes(x), x);
  assert.deepEqual(inspect('---\na: 1\n---\n# One\n\nun**believ**able words here\n\n## Two'), { headings: [{ depth: 1, text: 'One', line: 4 }, { depth: 2, text: 'Two', line: 8 }], words: 5 });
  assert.deepEqual(splitFront('---\r\na: 1\r\n---\r\nx'), { front: '---\r\na: 1\r\n---\r\n', body: 'x' });
  assert.equal(tidy('![1.00](a.png)\n> \\[!NOTE]\n> x'), '![](a.png)\n> [!NOTE]\n> x');
});
