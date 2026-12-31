// The drawing board: node test/e2e-draw.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, finish, home, isUi, Line, site, start, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
const file = path.join(home, 'board.json');
const kept = () => JSON.parse(fs.readFileSync(file, 'utf8')).items;
const on = (x, y) => ui.run(`(() => { const r = document.querySelector('.plate').getBoundingClientRect(); return [r.x + ${x}, r.y + ${y}]; })()`);
const stroke = async (a, b, more = []) => { const all = [await on(...a), ...(await Promise.all(more.map((p) => on(...p)))), await on(...b)]; await ui.mouse('mousePressed', ...all[0]); for (let i = 1; i < all.length; i++) for (const k of [0.34, 0.67, 1]) await ui.mouse('mouseMoved', all[i - 1][0] + (all[i][0] - all[i - 1][0]) * k, all[i - 1][1] + (all[i][1] - all[i - 1][1]) * k); await ui.mouse('mouseReleased', ...all.at(-1)); };
const things = () => ui.run(`document.querySelectorAll('.plate [data-item]').length`);
const count = (n) => until(async () => (await things()) === n, `${n} things on the board`);

await step('one draws, writes and puts shapes on it', async () => {
  await click('More');
  await click('Drawing board');
  use(await Line.to(at('dockyard-pdf:')));
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false }); // room for all that is drawn here
  await until(() => ui.run(`Boolean(document.querySelector('.plate'))`), 'the board');
  await stroke([120, 160], [320, 150], [[160, 90], [220, 210], [270, 90]]);
  await count(1);
  await click('Shapes');
  await stroke([400, 80], [560, 200]);
  await click('Ellipse');
  await click('Filled');
  await stroke([620, 80], [780, 200]);
  await click('Arrow');
  await stroke([570, 140], [612, 140]);
  await count(4);
  await click('Highlighter');
  await stroke([110, 250], [330, 252]);
  await click('Text');
  const p = await on(420, 280);
  await ui.mouse('mousePressed', ...p);
  await ui.mouse('mouseReleased', ...p);
  await until(() => ui.run(`document.activeElement?.tagName === 'TEXTAREA'`), 'the field');
  await ui.type('An idea ṣẹ');
  await click('Bold');
  await click('Underline');
  await ui.key('Escape', 'Escape', 27);
  await count(6);
  await ui.shot('draw-1');
});
await step('things are chosen, moved together, doubled, rubbed out and brought back', async () => {
  await click('Select');
  await stroke([390, 60], [800, 220]);
  await until(() => ui.run(`document.querySelectorAll('.chosen').length === 4`), 'three in the frame');
  const before = await until(async () => kept().find((i) => i.shape === 'oval'), 'the drawing in its file');
  await stroke([700, 140], [740, 180]);
  await until(async () => Math.abs(kept().find((i) => i.shape === 'oval').x - before.x - 40) < 3, 'it moved');
  await ui.shot('draw-2');
  await click('Another one of it');
  await count(9);
  await click('Undo');
  await count(6);
  await click('Rubber');
  await stroke([200, 60], [200, 230]);
  await count(5);
  await click('Undo');
  await count(6);
});
await step('it is saved as a picture and as a drawing', async () => {
  await click('Save as PNG');
  await until(async () => (await text()).includes('Drawing.png'), 'word of it');
  const png = path.join(home, 'Downloads', 'Drawing.png');
  // The letters are there, and not only the line under them
  const dark = await ui.run(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${fs.readFileSync(png).toString('base64')}'; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(i.width * 0.4, i.height * 0.75, i.width * 0.25, i.height * 0.25).data; const rows = new Set(); for (let n = 0; n < d.length; n += 4) if (d[n] < 90) rows.add(Math.floor(n / 4 / Math.floor(i.width * 0.25))); return rows.size; })()`);
  assert.ok(dark > 25, `the text is ${dark} high`);
  await click('SVG');
  await until(async () => (await text()).includes('Drawing.svg'), 'word of the drawing');
  const svg = fs.readFileSync(path.join(home, 'Downloads', 'Drawing.svg'), 'utf8');
  assert.ok(svg.startsWith('<svg') && svg.includes('An idea ṣẹ') && svg.includes('font-family:Caveat') && !svg.includes('hold') && !svg.includes('chosen'));
  if (process.env.SHOTS) for (const x of ['png', 'svg']) fs.copyFileSync(path.join(home, 'Downloads', `Drawing.${x}`), path.join(process.env.SHOTS, `drawing.${x}`));
});
await step('there is one board, and it is as it was left', async () => {
  await wait(700);
  await main.run(`dockyard.act('board')`);
  await wait(200);
  assert.equal((await targets()).filter(at('dockyard-pdf:')).length, 1);
  void ui.run('pdf.close()').catch(() => {});
  await until(async () => !(await targets()).some(at('dockyard-pdf:')), 'an end of it');
  await main.run(`dockyard.act('board')`);
  use(await Line.to(at('dockyard-pdf:')));
  await until(async () => (await things()) === 6, 'everything again');
  await wait(900);
  // It is closed right away, before the screen has shown it
  assert.equal(await ui.run(`(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'New').click(); for (let i = 0; i < 20; i++) await null; return window.leave(); })()`), true);
  void ui.run('pdf.close()').catch(() => {});
  await until(async () => kept().length === 0, 'an empty board');
});
one.close(); two.close();
await finish();
