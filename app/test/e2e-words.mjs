// Text from pictures: node test/e2e-words.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, finish, give, home, isUi, Line, site, start, state, step, targets, ui, until, use, usual } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const isRoom = at('dockyard-pdf:');
const open = async (name) => {
  const had = new Set((await targets()).filter(isRoom).map((t) => t.id));
  use(main);
  await click('More');
  await click(name);
  use(await Line.to((t) => isRoom(t) && !had.has(t.id)));
  await until(() => ui.run(`Boolean(document.querySelector('.editor'))`), name);
};
/** A picture of some words, drawn in the page itself */
const draw = (field, name, lines, { ink = '#111', paper = '#fff', size = 30 } = {}) => ui.run(`(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 1000, height: 420 }), g = c.getContext('2d');
  g.fillStyle = '${paper}'; g.fillRect(0, 0, 1000, 420); g.fillStyle = '${ink}'; g.font = '${size}px Arial';
  ${JSON.stringify(lines)}.forEach((t, i) => g.fillText(t, 50, 80 + i * ${Math.round(size * 1.5)}));
  const b = await new Promise((r) => c.toBlob(r)), d = new DataTransfer(), x = document.querySelector('${field}');
  d.items.add(new File([b], '${name}', { type: 'image/png' })); x.files = d.files; x.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
const told = () => ui.run(`document.querySelector('.text__ textarea')?.value ?? ''`);

await step('the words of a picture are read, and nothing is asked of the internet', async () => {
  await open('Text from pictures');
  await ui.shot('words-0');
  await draw('#words-file', 'Receipt.png', ['The market opens before the sun is up, and the', 'women who sell tomatoes count their baskets.', 'Total: 45,001.50']);
  const t = await until(async () => (await told()) || null, 'the text', 30_000);
  assert.match(t, /^The market opens before the sun is up, and the women who sell tomatoes count their baskets\./, 'two lines are one sentence');
  assert.match(t, /Total: 45,001\.50/);
  await ui.shot('words-1');
  await click('Line by line');
  await until(async () => /and the\nwomen/.test(await told()), 'the lines as they stand');
  await click('Save');
  const file = await until(async () => fs.readdirSync(path.join(home, 'Downloads')).find((f) => f === 'Receipt.txt'), 'the file');
  assert.match(fs.readFileSync(path.join(home, 'Downloads', file), 'utf8'), /baskets/);
  assert.equal(await ui.run(`fetch('https://example.com').then(() => 'there', () => 'no')`), 'no');
});
await step('small light words on a dark window are read too', async () => {
  await draw('#words-file', 'Dark.png', ['Your branch is ahead of origin/main by 3 commits.'], { ink: '#d5dde3', paper: '#14181c', size: 15 });
  await until(async () => /Your branch is ahead of origin\/main by 3 commits\./.test(await told()), 'its text', 30_000);
  await until(() => ui.run(`[...document.querySelectorAll('button')].some((b) => b.textContent === 'Copy all 2')`), 'both are read');
  await click('Open as a document');
  await until(async () => state().docs?.some((d) => d.title === 'Dark' && /3 commits/.test(d.text)), 'the document');
});
await step('the image tools read one as well', async () => {
  await open('Image tools');
  await draw('#image-file', 'Sign.png', ['Mind the step']);
  // What is said of the new one moves the buttons down in a small window
  await until(() => ui.run(`document.querySelector('[data-made]')?.dataset.made === 'yes'`), 'the picture as it becomes');
  await click('Text');
  await until(async () => /Mind the step/.test(await told()), 'its text', 30_000);
  await ui.shot('words-2');
  assert.ok(await ui.run(`document.documentElement.scrollWidth <= innerWidth`), 'nothing is cut off');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.words__')`), 'the pictures again');
});
if (process.env.PICS) await step('pictures of this computer', async () => {
  await open('Text from pictures').catch(() => {});
  use(await Line.to((t) => t.url.endsWith('/words.html')));
  for (const f of fs.readdirSync(process.env.PICS).filter((x) => /\.(png|jpg)$/.test(x))) {
    await give('#words-file', f, path.join(process.env.PICS, f));
    const t = Date.now();
    await until(async () => (await ui.run(`document.querySelector('.strip_ .on b')?.textContent`)) === f && (await told()), f, 40_000);
    console.log(`--- ${f}, ${Date.now() - t} ms\n${await told()}`);
    await ui.shot(`pic-${f}`);
  }
});
await finish();
