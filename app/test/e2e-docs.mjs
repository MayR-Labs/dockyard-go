// The Markdown editor: node test/e2e-docs.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, finish, give, home, isUi, Line, site, start, state, step, stop, targets, text, ui, until, use, usual, wait } from './drive.mjs';
import { unzip } from './unzip.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const TEXT = `# Yield of the borehole

We filled a **drum** three times. Ọ̀rọ̀ ẹ̀kọ́ works too.

$$
Q = \\frac{V}{t}
$$

## Results

| Run | Seconds |
| --- | ------: |
| 1   |      84 |

> [!TIP]
> Test again after the rains.

\`\`\`mermaid
graph LR
  Start --> Finish
\`\`\`

\`\`\`js
const volume = 200;
\`\`\`
`;
const md = path.join(home, 'Yield.md');
fs.writeFileSync(md, TEXT);
const doc = (f) => until(async () => { const d = state().docs.toSorted((a, b) => b.at - a.at); return f(d) && d; }, 'the document in its file');
const pdfText = (file) => { const b = fs.readFileSync(file); return { size: b.length, pages: (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length, outline: b.includes('/Outlines'), links: (b.toString('latin1').match(/\/Subtype\s*\/Link/g) ?? []).length }; };
const errors = () => ui.run(`window.bad?.join(' | ') ?? ''`);

await step('a new document is written as it looks', async () => {
  await click('More');
  await click('Markdown editor');
  use(await Line.to(at('dockyard-pdf:')));
  await until(async () => (await text()).includes('Write in Markdown'), 'the empty window');
  await ui.run(`(window.bad = [], addEventListener('error', (e) => bad.push(e.message)), addEventListener('unhandledrejection', (e) => bad.push(String(e.reason))), addEventListener('securitypolicyviolation', (e) => bad.push(e.violatedDirective + ' ' + e.blockedURI)), true)`);
  await ui.shot('docs-0');
  await click('New document');
  await until(() => ui.run(`Boolean(document.querySelector('.ProseMirror'))`), 'the editor');
  await ui.run(`(document.querySelector('.ProseMirror').focus(), true)`);
  await click('Heading 1');
  await ui.type('Plan for the week');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await ui.type('Buy rope');
  await doc(([d]) => /^# Plan for the week\n+Buy rope\s*$/.test(d?.text ?? ''));
  await until(async () => (await text()).includes('6 words'), 'the number of words');
});
await step('a file is opened, and shown in every way', async () => {
  await give('#text-file', 'Yield.md', md);
  await until(() => ui.run(`Boolean(document.querySelector('.ProseMirror .katex') && document.querySelector('.ProseMirror table'))`), 'the document');
  // It is drawn once somebody scrolls to it
  await until(() => ui.run(`(() => { const it = document.querySelector('.rich_ svg[id^="diagram"]'); if (!it) [...document.querySelectorAll('.ProseMirror > *')].find((x) => x.textContent.includes('graph LR'))?.scrollIntoView(); return Boolean(it); })()`), 'the diagram');
  await ui.shot('docs-1');
  assert.equal((await doc((d) => d.length === 2))[0].text, TEXT, 'opening it changes nothing');
  await click('Split');
  await until(() => ui.run(`Boolean(document.querySelector('.cm-content') && document.querySelector('.md-page .katex') && document.querySelector('.md-page .diagram svg') && document.querySelector('.md-page .callout-tip'))`), 'the pages');
  await ui.run(`(document.querySelector('.cm-content').focus(), true)`);
  await ui.type('Written in the source. ');
  await until(() => ui.run(`document.querySelector('.md-page').textContent.includes('Written in the source.')`), 'it on the page');
  await click('Look');
  await click('AaReport');
  await until(() => ui.run(`document.querySelector('.md-page h2')?.textContent.startsWith('1 Results')`), 'the numbers of the headings');
  await ui.run(`([...document.querySelectorAll('.look summary')].find((x) => x.textContent === 'Cover and contents').click(), [...document.querySelectorAll('.look label')].find((x) => x.textContent === 'A cover page').click(), [...document.querySelectorAll('.look label')].find((x) => x.textContent === 'A table of contents').click(), true)`);
  await until(() => ui.run(`Boolean(document.querySelector('.md-page-cover'))`), 'a cover');
  await wait(300);
  await ui.shot('docs-2');
  const [d] = await doc((x) => x[0].style.cover);
  assert.deepEqual([d.style.numbered, d.style.headingFont, d.title], [true, 'hanken', 'Yield']);
  await click('Close the look');
});
await step('a picture is kept with it', async () => {
  const png = path.join(import.meta.dirname, '../dist/icon.png');
  await give('#picture-file', 'dot.png', png);
  await until(async () => state().pics.length === 1, 'the picture');
  await until(() => ui.run(`Boolean(document.querySelector('.md-page img[src^="data:image/webp"]'))`), 'it on the page');
});
await step('it is saved as a PDF, a page for the web and Markdown', async () => {
  const from = (n) => path.join(home, 'Downloads', n);
  const save = async (what, name) => { await click('Save as'); await wait(80); await ui.run(`([...document.querySelectorAll('.menu_ button')].find((x) => x.querySelector('b').textContent.startsWith(${JSON.stringify(what)})).click(), true)`); await until(async () => (await text()).includes(`Downloads as ${name}`), `word of ${name}`); };
  await save('PDF', 'Yield.pdf');
  const is = pdfText(from('Yield.pdf'));
  assert.ok(is.size > 15_000 && is.pages === 3 && is.outline && is.links >= 1, JSON.stringify(is));
  if (process.env.SHOTS) fs.copyFileSync(from('Yield.pdf'), path.join(process.env.SHOTS, 'docs.pdf'));
  await save('Web page', 'Yield.html');
  const html = fs.readFileSync(from('Yield.html'), 'utf8');
  assert.ok(html.includes('@font-face') && html.includes('data:image/webp') && html.includes('class="katex"') && !html.includes('dockyard-pdf:') && html.length < 3_000_000, `${html.length}`);
  // What is lost is said before
  const word = async (what, name, says) => { await click('Save as'); await wait(80); await ui.run(`([...document.querySelectorAll('.menu_ button')].find((x) => x.querySelector('b').textContent === ${JSON.stringify(what)}).click(), true)`); for (const t of says) await until(async () => (await text()).includes(t), t); await ui.shot(`docs-${name}`); await click('Save in Downloads'); await until(async () => (await text()).includes(`Downloads as ${name}`), `word of ${name}`); };
  await word('Word', 'Yield.docx', ['This can’t be kept:', 'Georgia in place of Source Serif']);
  const part = (n) => unzip(from('Yield.docx'), n).toString('utf8');
  const doc_ = part('word/document.xml');
  for (const is of ['"Title"', 'Heading2', '<m:oMathPara>', '<m:f>', '<w:tbl>', 'descr="Diagram"', 'ẹ̀kọ́']) assert.ok(doc_.includes(is), is);
  assert.ok(part('word/_rels/document.xml.rels').includes('media/image2.'), 'the diagram and the picture');
  await word('RTF', 'Yield.rtf', ['Equations. They stay as you wrote them', 'Diagrams that can be changed']);
  const rich = fs.readFileSync(from('Yield.rtf'), 'latin1');
  assert.ok(rich.startsWith('{\\rtf1') && (rich.match(/\\pict/g) ?? []).length === 2 && rich.includes('outlinelevel1'));
  if (process.env.SHOTS) for (const n of ['Yield.docx', 'Yield.rtf']) fs.copyFileSync(from(n), path.join(process.env.SHOTS, n));
  await save('Markdown', 'Yield.md');
  assert.ok(fs.readFileSync(from('Yield.md'), 'utf8').includes('data:image/webp'));
});
await step('one that is deleted comes back, and all are there the next time', async () => {
  await click('Delete Yield');
  await doc((d) => d.length === 1);
  assert.equal(state().pics.length, 1, 'its picture waits for it');
  await click('Bring it back');
  await doc((d) => d.length === 2 && d.some((x) => x.text.includes('Written in the source')));
  await click('Pages');
  void ui.run('pdf.close()').catch(() => {});
  await until(async () => !(await targets()).some(at('dockyard-pdf:')), 'an end of the window');
  await main.run(`dockyard.act('docs')`);
  use(await Line.to(at('dockyard-pdf:')));
  await until(() => ui.run(`document.querySelectorAll('.md-page').length === 3 && document.querySelectorAll('.side_ .icon').length === 2`), 'the pages again');
  await ui.shot('docs-3');
});
await step('what was typed right before the window closes is there', async () => {
  for (const [mode, field] of [['Write', '.ProseMirror'], ['Source', '.cm-content']]) {
    await click(mode);
    await until(() => ui.run(`Boolean(document.querySelector('${field}'))`), 'the editor');
    await wait(400);
    await ui.run(`(document.querySelector('${field}').focus(), true)`);
    await ui.type(`Last in ${mode}. `);
    void ui.run('pdf.close()').catch(() => {});
    await until(async () => !(await targets()).some(at('dockyard-pdf:')), 'an end of the window');
    await doc((d) => d.some((x) => x.text.includes(`Last in ${mode}. `)));
    await main.run(`dockyard.act('docs')`);
    use(await Line.to(at('dockyard-pdf:')));
    await until(() => ui.run(`Boolean(document.querySelector('.modes_'))`), 'the window');
  }
});
await step('another computer writes on it too, also while somebody types', async () => {
  await click('Write');
  await until(() => ui.run(`Boolean(document.querySelector('.ProseMirror'))`), 'the editor');
  await wait(400);
  const [d] = await doc((x) => x.length === 2);
  await main.run(`dockyard.act('seo')`);
  const other = await Line.to(at('dockyard-pdf://app/seo.html'));
  // What the sync does: the document is another one, and the window hears of it
  const comes = async (x) => { await ui.run(`docs.save(${JSON.stringify({ ...d, at: Date.now(), ...x })}, null).then(() => true)`); };
  await comes({ title: 'From the laptop' });
  await ui.run(`(document.querySelector('.ProseMirror').focus(), true)`);
  await ui.type('From the desk. ');
  await doc((all) => all.length === 2 && all.some((x) => x.title === 'From the laptop' && x.text.includes('From the desk.')));
  await until(() => ui.run(`document.querySelector('input[aria-label="Name of the document"], .title_ input, input.title_')?.value === 'From the laptop' || document.body.textContent.includes('From the laptop')`), 'the other name');
  // Somebody is in the middle of it, however slow the computer is: the last words come after the other document
  let more = true, n = 0;
  const typed = (async () => { while (more) { await ui.type(`w${n++} `); await wait(60); } })();
  const word = (x) => until(() => ui.run(`document.querySelector('.ProseMirror')?.textContent.includes('${x} ')`), `the word ${x}`);
  await word('w0');
  await comes({ title: 'From the laptop', text: 'All of it is new' });
  await word('w3');
  await other.run(`seo.keep('Note', 'A note').then(() => true)`);
  more = false;
  await typed;
  const all = await doc((x) => x.some((y) => y.text === 'All of it is new') && x.some((y) => y.text.includes('w3 ')));
  assert.ok(all.length >= 4, `${all.length}`);
});
assert.equal(await errors().catch(() => ''), '');
await step('and when Dockyard quits', async () => {
  await click('Source');
  await until(() => ui.run(`Boolean(document.querySelector('.cm-content'))`), 'the editor');
  await wait(300);
  await ui.run(`(document.querySelector('.cm-content').focus(), true)`);
  await ui.type('Last of all. ');
  await stop();
  assert.ok(state().docs.some((x) => x.text.includes('Last of all. ')));
  await start();
});
one.close(); two.close();
await finish();
