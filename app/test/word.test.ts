import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from '../src/docs/html.ts';
import { omml } from '../src/docs/omml.ts';
import { find, marksOf, type N, type Paper, type Para, picturesOf, read, type Table } from '../src/docs/parts.ts';
import { rtf } from '../src/docs/rtf.ts';
import { docx } from '../src/docs/word.ts';
import { readStyle } from '../src/shared/docs.ts';
import { crc32, zip } from '../src/shared/zip.ts';

type H = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: H[] };
const NAMES: Record<string, string> = { className: 'class', colSpan: 'colspan', rowSpan: 'rowspan', dataFootnotes: 'data-footnotes', dataFootnoteRef: 'data-footnote-ref', dataFootnoteBackref: 'data-footnote-backref' };
const tree = (h: H): N | string => (h.type === 'text' ? h.value! : { tag: h.tagName ?? '', at: Object.fromEntries(Object.entries(h.properties ?? {}).filter(([, v]) => v !== false).map(([k, v]) => [NAMES[k] ?? k, Array.isArray(v) ? v.join(' ') : v === true ? '' : String(v)])), kids: (h.children ?? []).filter((c) => c.type === 'text' || c.type === 'element').map(tree) });
const nodes = (md: string) => (tree(fromHtml(toHtml(md), { fragment: true }) as unknown as H) as N).kids;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const paper = (md: string, more: Partial<Paper> = {}): Paper => {
  const body = read(nodes(md), '#0c6485');
  return { ...body, title: 'Yield', cover: null, toc: null, style: readStyle(more.style ?? {}), pictures: new Map(picturesOf(body).filter((p) => p.startsWith('data:')).map((p) => [p, { bytes: PNG, kind: 'png', width: 800, height: 400 }])), date: '1 January 2027', marks: marksOf(body), ...more, ...(more.style ? { style: readStyle(more.style) } : {}) };
};
const TEXT = `# Yield & more

Some **bold**, *slanted*, ~~gone~~ and \`code\` in Ọ̀rọ̀ ẹ̀kọ́ 😀.[^a] See [the results](#results) or <https://example.com/?a=1&b=2>.[^a]

## Results

3. Three
4. Four
   - inside
   - more

     and a second paragraph

- [x] done
- [ ] not done

| Run | Seconds |
| --- | ------: |
| 1   |      84 |
| \`a|b\` | **2** |

> A quote
> with two lines
>
> - and a list

> [!WARNING]
> Take care.

\`\`\`js
const a = '<b>'; // note
	tab();
\`\`\`

![A well](data:image/png;base64,AAAA) and ![far](https://example.com/a.png)

---

<!-- pagebreak -->

Euler: $e^{i\\pi} + 1 = 0$ and

$$
\\sum_{i=1}^{n} \\frac{x_i}{\\sqrt{2}} = \\left( \\begin{matrix} a & b \\\\ c & d \\end{matrix} \\right)
$$

مرحبا بالعالم

[^a]: A note with *weight* and [a link](https://example.com).
`;
const where = fs.mkdtempSync(path.join(os.tmpdir(), 'word-'));
/** The parts of a ZIP file, by the unzip that computers have */
async function open(d: Paper): Promise<(name: string) => string> {
  const file = path.join(where, 'a.docx');
  fs.writeFileSync(file, await docx(d, 'en-GB'));
  return (name) => execFileSync('tar', ['-xOf', file, name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

test('a ZIP file is one that others can open', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const file = path.join(where, 'a.zip');
  fs.writeFileSync(file, await zip([['one.txt', 'Ọ̀rọ̀ '.repeat(500)], ['deep/two.png', PNG]]));
  assert.equal(execFileSync('tar', ['-xOf', file, 'one.txt'], { encoding: 'utf8' }), 'Ọ̀rọ̀ '.repeat(500));
  assert.deepEqual(execFileSync('tar', ['-xOf', file, 'deep/two.png']), PNG);
});
test('a document becomes paragraphs, lists, tables and notes', () => {
  const b = read(nodes(TEXT), '#0c6485');
  const p = b.parts;
  assert.deepEqual(p.filter((x): x is Para => x.t === 'p' && Boolean(x.level)).map((x) => [x.level, x.ids]), [[1, ['yield--more']], [2, ['results']]]);
  const items = p.filter((x): x is Para => x.t === 'p' && Boolean(x.item));
  assert.deepEqual(items.map((x) => [x.item!.list, x.item!.depth]), [[0, 0], [0, 0], [1, 1], [1, 1], [3, 0]]);
  assert.deepEqual(b.lists.map((l) => [l.ordered, l.start, l.depth]), [[true, 3, 0], [false, 1, 1], [false, 1, 0], [false, 1, 0]]);
  const t = p.find((x): x is Table => x.t === 'table')!;
  assert.deepEqual(t.rows.map((r) => r.map((c) => [c.head, c.align])), [[[true, undefined], [true, 'right']], [[false, undefined], [false, 'right']], [[false, undefined], [false, 'right']]]);
  assert.ok(Math.abs(t.share.reduce((a, x) => a + x, 0) - 1) < 1e-9);
  assert.equal(b.notes.size, 1);
  assert.ok(p.some((x) => x.fresh), 'the page begins anew');
  assert.ok(p.some((x) => x.t === 'p' && x.rtl), 'from right to left');
});
test('cells over more than one row or column keep their place', async () => {
  const d = paper('<table><tr><th>a</th><th colspan="2">b</th></tr><tr><td rowspan="2">c</td><td>d</td><td>e</td></tr><tr><td>f</td><td>g</td></tr></table>');
  const xml = (await open(d))('word/document.xml');
  assert.equal(xml.match(/<w:gridCol /g)?.length, 3);
  assert.ok(xml.includes('<w:gridSpan w:val="2"/>') && xml.includes('<w:vMerge w:val="restart"/>') && xml.includes('<w:vMerge/>'));
  assert.ok(rtf(d).includes('\\cell'));
});
test('maths becomes equations of Word', () => {
  const of = (tex: string) => { const all = nodes(`$$\n${tex}\n$$`); return omml(find({ tag: '', at: {}, kids: all }, (n) => n.tag === 'math')!).replace(/<w:rPr>.*?<\/w:rPr>/g, ''); };
  assert.match(of('\\frac{a}{b}'), /<m:f><m:num>.*a.*<\/m:num><m:den>.*b.*<\/m:den><\/m:f>/);
  assert.match(of('\\sum_{i=1}^n x_i = 3'), /^<m:nary>.*<m:chr m:val="∑"\/><m:limLoc m:val="undOvr"\/>.*<m:sSub>.*<\/m:nary><m:r>.*=/);
  assert.match(of('\\left(\\frac12\\right)'), /^<m:d><m:dPr><m:begChr m:val="\("\/><m:endChr m:val="\)"\/>/);
  assert.match(of('\\begin{aligned}a&=b\\\\c&=d\\end{aligned}'), /^<m:eqArr><m:e>.*&#38;.*<\/m:eqArr>$/);
  assert.match(of('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}'), /<m:m>.*(<m:mr>.*){2}/);
  assert.match(of('\\hat x + \\bar y + \\vec v'), /<m:acc>.*\u0302.*(<m:bar>|\u0304|¯).*\u20d7/);
  assert.match(of('\\mathbb{R} \\sin x'), /double-struck.*<m:sty m:val="p"\/>.*sin/);
  assert.match(of('x_2^3 + x_i'), /<m:sSubSup>.*<m:sSub>/);
});
test('the Word file has what a Word file needs', async () => {
  const read_ = await open(paper(TEXT, { style: readStyle({ header: '{title}', footer: 'Page {page} of {pages}', pageNumbers: 'right', watermark: 'DRAFT & more', landscape: true }) }));
  const xml = read_('word/document.xml');
  for (const is of ['w:val="Heading1"', 'w:val="Heading2"', '<w:numId w:val="2"/>', '<w:footnoteReference w:id="1"/>', 'NOTEREF note_1', '<w:tblHeader/>', '<m:oMathPara>', 'w:orient="landscape"', '<w:pageBreakBefore/>', '<w:bidi/>', 'w:anchor="place_2"', '😀', 'r:embed=']) assert.ok(xml.includes(is), is);
  assert.ok(read_('word/numbering.xml').includes('<w:start w:val="3"/>'));
  assert.ok(read_('word/footnotes.xml').includes('weight'));
  assert.ok(read_('word/_rels/document.xml.rels').includes('https://example.com/?a=1&#38;b=2'));
  assert.ok(!/javascript:/.test((await open(paper('[x](javascript:alert(1))')))('word/_rels/document.xml.rels')));
});
test('RTF has only plain letters, and its brackets match', () => {
  const out = rtf(paper(`${TEXT}\n\nBraces { } and \\\\ too\n`, { style: readStyle({ cover: true, toc: true }), cover: { title: 'T {x}', subtitle: 's', author: 'a', date: 'd' }, toc: [{ depth: 1, text: 'Results', id: 'results', page: '2' }] }));
  assert.match(out, /^[\x20-\x7e\n]+$/);
  let deep = 0;
  for (const x of out.replace(/\\[\\{}]/g, '')) { if (x === '{') deep++; if (x === '}') deep--; assert.ok(deep >= 0); }
  assert.equal(deep, 0);
  for (const is of ['\\outlinelevel0', '\\footnote', '\\pngblip', '\\trhdr', 'HYPERLINK "https://example.com/?a=1&b=2"', '\\u-10179?\\u-8704?', 'e^{i\\\\pi}'.replace(/[{}]/g, '\\$&')]) assert.ok(out.includes(is), is);
  if (process.env.KEEP) fs.writeFileSync(path.join(process.env.KEEP, 'a.rtf'), out);
});
test('what is kept for a look by hand', { skip: !process.env.KEEP }, async () => {
  fs.writeFileSync(path.join(process.env.KEEP!, 'a.docx'), await docx(paper(TEXT, { style: readStyle({ cover: true, toc: true, numbered: true, header: '{title}', footer: 'x {pages}', watermark: 'DRAFT' }), cover: { title: 'Yield', subtitle: 'Of the borehole', author: 'Ada', date: '1 January 2027' }, toc: [{ depth: 1, text: 'Results', id: 'results', page: '2' }] }), 'en-GB'));
});
