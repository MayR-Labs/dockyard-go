// The window for PDFs: node test/e2e-pdf.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { at, begin, click, finish, give, home, isUi, Line, saved, site, start, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const make = async (words) => {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (const w of words) d.addPage([420, 594]).drawText(w, { x: 40, y: 520, size: 24, font: f });
  return d.save();
};
/** The words on each page of a file, and how far the page is turned */
const read = async (file) => {
  const d = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const all = [];
  for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); all.push({ turn: p.rotate, text: (await p.getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' ').trim(), ops: (await p.getOperatorList()).fnArray }); }
  return all;
};
const downloads = path.join(home, 'Downloads');
const paper = path.join(home, 'Contract.pdf');
const other = path.join(home, 'Terms.pdf');
fs.writeFileSync(paper, await make(['alpha page', 'secret page', 'gamma page']));
fs.writeFileSync(other, await make(['terms page']));
const locked = async (name, options) => { const d = await PDFDocument.load(await make([`${name} page`])); d.encrypt(options); fs.writeFileSync(path.join(home, `${name}.pdf`), await d.save()); };
await locked('Bank', { userPassword: 'abc', ownerPassword: 'xyz' });
await locked('Forbids', { userPassword: '', ownerPassword: 'xyz', permissions: {} });
const before = fs.readFileSync(paper);

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
const isPdf = at('dockyard-pdf:');
const pages = () => ui.run(`document.querySelectorAll('[data-sheet]').length`);
/** A place on a page, in parts of its width and height */
const on = (n, x, y) => ui.run(`(() => { const s = document.querySelectorAll('[data-sheet]')[${n}]; const r = s.getBoundingClientRect(); return [r.x + r.width * ${x}, r.y + r.height * ${y}]; })()`);
const stroke = async (from, to) => {
  await ui.mouse('mousePressed', ...from);
  for (const k of [0.25, 0.5, 0.75, 1]) await ui.mouse('mouseMoved', from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k);
  await ui.mouse('mouseReleased', ...to);
};

await step('it opens from ⌘K, in a window that is shut in', async () => {
  await ui.run(`document.body.focus()`);
  await click('More');
  await click('Edit a PDF');
  use(await Line.to(isPdf));
  await ui.ready();
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 700, deviceScaleFactor: 1, mobile: false }); // as on a small laptop
  await ui.shot('pdf-1');
  assert.equal(await ui.run(`typeof window.dockyard + typeof window.require`), 'undefinedundefined');
  assert.equal(await ui.run(`fetch('https://example.com/').then(() => 'out', () => 'shut')`), 'shut');
  assert.equal(await ui.run(`fetch('dockyard-pdf://app/../main.mjs').then((r) => r.status, () => 404)`), 404, 'no other file of Dockyard');
});
await step('text, a line, a marker and a signature go on a page, and can be undone', async () => {
  await give('#pdf-file', 'Contract.pdf', paper);
  await until(async () => (await pages()) === 3, 'its pages');
  await until(() => ui.run(`Boolean(document.querySelector('[data-sheet] canvas'))`), 'the first page drawn');
  await click('Text');
  const at = await on(0, 0.2, 0.3);
  await ui.mouse('mousePressed', ...at);
  await ui.mouse('mouseReleased', ...at);
  await until(() => ui.run(`document.activeElement?.tagName === 'TEXTAREA'`), 'the field on the page');
  await ui.type('Agreed by Ada');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`document.querySelector('[data-sheet] text')?.textContent === 'Agreed by Ada'`), 'the text');
  const drawn = () => ui.run(`document.querySelectorAll('[data-sheet] [data-item] path').length`);
  await click('Draw');
  await ui.run(`document.querySelector('[data-sheet]').scrollIntoView({ block: 'start' })`);
  // The page may still find its size, and a line that is drawn then lands beside it
  let was;
  await until(async () => { const now = String(await on(0, 0.2, 0.5)), same = now === was; was = now; return same; }, 'the page at rest');
  await stroke(await on(0, 0.2, 0.5), await on(0, 0.6, 0.6));
  await until(async () => (await drawn()) === 1, 'the line');
  await click('Undo');
  await until(async () => (await drawn()) === 0, 'no line');
  await click('Redo');
  await until(async () => (await drawn()) === 1, 'the line again');
  await click('Highlight');
  await stroke(await on(0, 0.08, 0.12), await on(0, 0.45, 0.12));
  await until(async () => (await drawn()) === 2, 'the marker');
  await click('Sign');
  const pad = await until(() => ui.run(`(() => { const r = document.querySelector('.pad')?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height]; })()`), 'the field to sign');
  await stroke([pad[0] + 60, pad[1] + 120], [pad[0] + 200, pad[1] + 50]);
  await click('Put it on the page');
  await until(async () => (await drawn()) >= 3, 'the signature');
  await ui.shot('pdf-2');
});
await step('a text can be moved, and made larger', async () => {
  await click('Select');
  const box = () => ui.run(`(() => { const r = document.querySelector('[data-sheet] text').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
  const [x, y, w, h] = await box(); // the box of the signature lies over a part of it
  await stroke([x + w / 2, y + h / 2], [x + w / 2 + 60, y + h / 2 + 30]);
  await until(async () => { const b = await box(); return Math.abs(b[0] - x - 60) < 4 && Math.abs(b[1] - y - 30) < 4; }, 'it moved');
  const corner = await ui.run(`(() => { const r = document.querySelector('[data-corner]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await stroke(corner, [corner[0] + 60, corner[1] + 12]);
  await until(async () => (await box())[2] > w * 1.2, 'it is larger');
});
await step('pages are turned, taken out, moved, and joined by those of another file', async () => {
  await click('Turn page 3');
  await click('Take page 2 out');
  await until(async () => (await pages()) === 2, 'one page less');
  await give('#pdf-file', 'Terms.pdf', other);
  await until(async () => (await pages()) === 3, 'the other file');
  await ui.run(`document.querySelectorAll('.thumb')[2].focus()`);
  await ui.key('ArrowUp', 'ArrowUp', 38, 1);
  await until(() => ui.run(`document.querySelectorAll('.thumb').length === 3`), 'the order');
  await wait(400);
  await ui.shot('pdf-3');
});
await step('a copy is saved, with everything in it, and the first file is as it was', async () => {
  await click('Save a copy');
  const file = path.join(downloads, 'Contract (edited).pdf');
  await until(async () => fs.existsSync(file), 'the copy');
  await until(async () => (await text()).includes('Contract (edited).pdf'), 'word of it');
  const all = await read(file);
  assert.deepEqual(all.map((p) => [p.turn, p.text.replace('Agreed by Ada', '').trim()]), [[0, 'alpha page'], [0, 'terms page'], [90, 'gamma page']]);
  assert.match(all[0].text, /Agreed by Ada/);
  assert.ok(all[0].ops.filter((o) => o === pdfjs.OPS.constructPath).length >= 3, 'what was drawn');
  assert.deepEqual(fs.readFileSync(paper), before);
  assert.ok(!fs.readFileSync(file).includes('secret page'));
  await click('Turn page 1');
  await click('Save a copy');
  await until(async () => (await read(file))[0].turn === 90, 'saved again, in the same copy');
  assert.equal(fs.readdirSync(downloads).length, 1);
});
await step('a text has a typeface, a style and any colour, and a shape goes beside it', async () => {
  await click('Text');
  await ui.run(`document.querySelectorAll('[data-sheet]')[1].scrollIntoView({ block: 'start' })`);
  await wait(150);
  const at = await on(1, 0.15, 0.4);
  await ui.mouse('mousePressed', ...at);
  await ui.mouse('mouseReleased', ...at);
  await until(() => ui.run(`document.activeElement?.tagName === 'TEXTAREA'`), 'the field on the page');
  await ui.type('Signed');
  await ui.run(`(() => { const s = document.querySelector('.styles select'); s.value = 'serif'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  for (const x of ['Bold', 'Italic', 'Underline', 'Strikethrough']) await click(x);
  assert.equal(await ui.run(`document.activeElement?.tagName`), 'TEXTAREA', 'and one can go on writing');
  // Another window comes to the front: the field gets the event, and is still the one that is chosen
  await ui.run(`document.activeElement.dispatchEvent(new FocusEvent('blur'))`);
  await wait(150);
  assert.equal(await ui.run(`document.activeElement?.tagName`), 'TEXTAREA', 'also after a look at another window');
  await ui.type(' twice');
  await click('Another colour');
  await until(() => ui.run(`document.querySelector('.picker')?.matches(':popover-open')`), 'the colours');
  await ui.run(`document.querySelector('.hexes input').focus()`);
  await ui.run(`document.querySelector('.hexes input').select()`);
  await ui.type('#8b2fc9');
  await ui.shot('pdf-4');
  await ui.key('Enter', 'Enter', 13);
  await click('Shape');
  await click('Arrow');
  await stroke(await on(1, 0.2, 0.6), await on(1, 0.6, 0.7));
  await until(() => ui.run(`document.querySelectorAll('[data-sheet]')[1].querySelectorAll('[data-item] > path').length >= 1`), 'the arrow');
  await ui.shot('pdf-5');
  await click('Save a copy');
  const file = path.join(downloads, 'Contract (edited).pdf');
  await until(async () => (await read(file))[1].text.includes('Signed twice'), 'the text, as text');
  const raw = await PDFDocument.load(fs.readFileSync(file));
  assert.ok(raw.context.enumerateIndirectObjects().some(([, o]) => String(o).includes('Times-BoldItalic')), 'the typeface');
  // One that isn't in every program goes in as a picture
  await click('Select');
  await ui.run(`(() => { const t = document.querySelectorAll('[data-sheet]')[1].querySelector('[data-item] .hold:not(.line)').getBoundingClientRect(); window.spot = [t.x + 8, t.y + t.height / 2]; })()`);
  const spot = await ui.run('spot');
  await ui.mouse('mousePressed', ...spot);
  await ui.mouse('mouseReleased', ...spot);
  await until(() => ui.run(`document.querySelector('.styles select')?.value === 'serif'`), 'its look');
  await ui.run(`(() => { const s = document.querySelector('.styles select'); s.value = 'hand'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await wait(200);
  await ui.shot('pdf-6');
  await click('Save a copy');
  await until(async () => { const p = (await read(file))[1]; return !p.text.includes('Signed') && p.ops.includes(pdfjs.OPS.paintImageXObject); }, 'the picture of it');
});
await step('a PDF that was downloaded is opened from there, and no other file', async () => {
  const count = async () => (await targets()).filter(isPdf).length;
  await main.run(`dockyard.act('pdf', ${JSON.stringify(paper)})`);
  await wait(300);
  assert.equal(await count(), 1, 'one that is not in the Downloads');
  const first = (await targets()).find(isPdf).id;
  await main.run(`dockyard.act('pdf', ${JSON.stringify(path.join(downloads, 'Contract (edited).pdf'))})`);
  use(await Line.to((t) => isPdf(t) && t.id !== first));
  await until(async () => (await pages()) === 3, 'its pages');
  await give('#pdf-file', 'broken.pdf', path.join(home, 'dockyard.json'));
  await until(async () => (await text()).includes('couldn’t be opened'), 'word that it is no PDF');
  assert.equal(await pages(), 3);
});
await step('a signature is kept with a password, and signs again after it', async () => {
  const drawn = () => ui.run(`document.querySelectorAll('[data-sheet] [data-item] path').length`);
  const into = async (id, what) => { await until(() => ui.run(`Boolean(document.querySelector('#${id}'))`), id); await ui.run(`(document.querySelector('#${id}').focus(), document.querySelector('#${id}').select())`); await ui.type(what); };
  const had = await drawn();
  await click('Sign');
  const pad = await until(() => ui.run(`(() => { const r = document.querySelector('.pad')?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height]; })()`), 'the field to sign');
  await stroke([pad[0] + 60, pad[1] + 120], [pad[0] + 200, pad[1] + 50]);
  await click('Keep it for next time');
  await into('g-password', 'green lamp tower');
  await into('g-again', 'green lamp');
  await into('g-hint', 'What is on the hill');
  await ui.shot('pdf-sign-keep');
  await click('Keep it and sign');
  await until(async () => (await text()).includes('are not the same'), 'that they differ');
  await into('g-again', 'green lamp tower');
  await click('Keep it and sign');
  await until(async () => (await drawn()) > had, 'it on the page');
  await saved((s) => s.signs?.[0]?.safe?.hint === 'What is on the hill' || s.signs?.length === 1, 'it is kept');
  const file = fs.readFileSync(path.join(home, 'dockyard.json'), 'utf8');
  assert.ok(file.includes('What is on the hill') && !file.includes('green lamp tower') && !file.includes('strokes'), 'locked in the file');
  // Another one doesn't have it open
  const now = new Set((await targets()).filter(isPdf).map((t) => t.id));
  const here = ui;
  use(main);
  await click('Another PDF');
  use(await Line.to((t) => isPdf(t) && !now.has(t.id)));
  await give('#pdf-file', 'Terms.pdf', other);
  await until(async () => (await pages()) === 1, 'its page');
  await click('Sign');
  await until(async () => (await text()).includes('Hint: What is on the hill'), 'the list');
  await ui.shot('pdf-sign-list');
  await click('My signature');
  await into('g-word', 'green tower');
  await click('Put it on the page');
  await until(async () => /isn’t|wrong|not/.test(await ui.run(`document.querySelector('[role=alert]')?.textContent ?? ''`)), 'that it is wrong');
  await into('g-word', 'green lamp tower');
  await click('Put it on the page');
  await until(async () => (await drawn()) >= 1, 'the signature');
  await ui.shot('pdf-sign-done');
  await click('Save a copy'); // or it would ask before it quits
  await until(async () => fs.existsSync(path.join(downloads, 'Terms (edited).pdf')), 'the signed copy');
  use(main);
  await click('Contract (edited)');
  use(here);
});
await step('a locked PDF asks for its password, and one that allows no changes for that of its owner', async () => {
  const word = async (x) => { await ui.run(`document.querySelector('#word').focus()`); await ui.run(`document.querySelector('#word').select()`); await ui.type(x); await click('Open it'); };
  await give('#pdf-file', 'Bank.pdf', path.join(home, 'Bank.pdf'));
  await until(async () => (await text()).includes('Bank.pdf is locked'), 'the question');
  await word('wrong');
  await until(async () => (await text()).includes('isn’t its password'), 'that it is wrong');
  await word('abc');
  await until(async () => (await pages()) === 4, 'its page');
  await give('#pdf-file', 'Forbids.pdf', path.join(home, 'Forbids.pdf'));
  await until(async () => (await text()).includes('allows no changes'), 'that it may not be changed');
  await word('xyz');
  await until(async () => (await pages()) === 5, 'its page too');
  await click('Save a copy');
  const file = path.join(downloads, 'Contract (edited) (2).pdf');
  await until(async () => fs.existsSync(file), 'the copy');
  assert.deepEqual((await read(file)).slice(-2).map((p) => p.text), ['Bank page', 'Forbids page']);
});
one.close();
two.close();
await finish();
