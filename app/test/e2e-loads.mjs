// Downloads: the list, pausing, stopping, trying again, the folder, and private tabs: node test/e2e-loads.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, finish, home, isUi, Line, saved, site, start, state, step, stop, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = [await site('One'), await site('Two')];
const dir = path.join(home, 'Kept here');
fs.mkdirSync(dir, { recursive: true });
begin({ ...usual(one, two), folder: dir });
const MB = 1_000_000;
const waiting = [];
let good = false;
const shop = http.createServer((q, r) => {
  const name = q.url.slice(1);
  const send = (size) => r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="${name}"`, 'content-length': String(size) });
  if (name === 'slow.bin') { send(2 * MB); r.write(Buffer.alloc(MB)); waiting.push(() => r.end(Buffer.alloc(MB))); }
  else if (name === 'breaks.bin') { if (good) { send(5); r.end('whole'); } else { send(MB); r.write(Buffer.alloc(1000)); setTimeout(() => r.destroy(), 300); } }
  else { send(5); r.end('hello'); }
});
await new Promise((r) => shop.listen(0, '127.0.0.1', r));
const from = (name) => `http://127.0.0.1:${shop.address().port}/${name}`;
await start();
const open = async () => { use(await Line.to(isUi)); await ui.ready(); await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false }); };
await open();
const page = await Line.to(at(one.url));
await page.ready();
const get = (name) => page.run(`void (location.href = ${JSON.stringify(from(name))})`);
const list = () => JSON.parse(fs.readFileSync(path.join(home, 'downloads.json'), 'utf8')).all;
const row = (name) => ui.run(`[...document.querySelectorAll('.dl-list li')].find((x) => x.textContent.includes(${JSON.stringify(name)}))?.innerText ?? ''`);

await step('a file goes to the folder that was chosen, and is on the list', async () => {
  await get('report.pdf');
  await until(async () => (await text()).includes('report.pdf is in Kept here'), 'the word');
  assert.equal(fs.readFileSync(path.join(dir, 'report.pdf'), 'utf8'), 'hello');
  await click('More');
  await click('Downloads');
  await until(async () => /5 bytes[\s\S]*127\.0\.0\.1[\s\S]*Open[\s\S]*Edit[\s\S]*Show/.test(await row('report.pdf')), 'its line');
  const [x] = list();
  assert.deepEqual([x.state, x.file, x.size], ['done', path.join(dir, 'report.pdf'), 5]);
  // It can stay in the bar at the top
  await click('Keep it in the top bar');
  await until(() => ui.run(`Boolean(document.querySelector('.pins [aria-label^="Downloads"]'))`), 'its button');
  await ui.shot('loads-pinned');
  await click('Take it out of the top bar');
  await until(() => ui.run(`!document.querySelector('.pins [aria-label^="Downloads"]')`), 'the end of its button');
});
await step('one that runs shows how far it is, pauses, goes on, and arrives', async () => {
  await get('slow.bin');
  await until(async () => /1\.0 MB of 2\.0 MB/.test(await row('slow.bin')), 'half of it');
  await until(() => ui.run(`document.querySelector('.pill')?.textContent === '50%'`), 'half in the bar');
  await ui.shot('loads-going');
  // The site sends nothing now
  await until(async () => !/a second|left/.test(await row('slow.bin')), 'no speed');
  await click('Pause: slow.bin');
  await until(async () => /Paused/.test(await row('slow.bin')), 'a pause');
  await click('Go on: slow.bin');
  await until(async () => /Pause\b/.test(await row('slow.bin')), 'it runs again');
  for (const f of waiting.splice(0)) f();
  await until(async () => /2\.0 MB[\s\S]*Show/.test(await row('slow.bin')), 'all of it');
  await until(() => ui.run(`!document.querySelector('.pill')`), 'an empty bar');
});
await step('one that breaks off can be tried again, and one can be stopped', async () => {
  await get('breaks.bin');
  await until(async () => /Try again|Go on/.test(await row('breaks.bin')), 'that it broke off', 20_000);
  if (/Go on/.test(await row('breaks.bin'))) await click('Stop: breaks.bin');
  good = true;
  await click('Try again: breaks.bin');
  await until(async () => /5 bytes[\s\S]*Show/.test(await row('breaks.bin')), 'the whole file');
  await get('slow.bin');
  await until(async () => /1\.0 MB of/.test(await row('slow (2).bin')), 'another one');
  await click('Stop: slow (2).bin');
  await until(async () => /You stopped it/.test(await row('slow (2).bin')), 'an end');
});
await step('a search, a file that is gone, and a line that is taken off', async () => {
  fs.rmSync(path.join(dir, 'report.pdf'));
  await ui.run(`document.querySelector('[aria-label="Search the downloads"]').focus()`);
  await ui.type('report');
  await until(() => ui.run(`document.querySelectorAll('.dl-list li').length === 1`), 'one line');
  await ui.key('Escape', 'Escape', 27);
  await click('More');
  await click('Downloads');
  await until(async () => /The file isn’t there any more/.test(await row('report.pdf')), 'that it is gone');
  await ui.shot('loads-list');
  await click('Take slow.bin off');
  await until(async () => !(await row('slow.bin')), 'no line');
  assert.ok(fs.existsSync(path.join(dir, 'slow.bin')), 'the file stays');
});
await step('nothing from a private tab is kept', async () => {
  await ui.key('Escape', 'Escape', 27);
  await ui.run(`dockyard.act('go', ${JSON.stringify(two.url)}, { secret: true })`);
  const tab = await Line.to(at(two.url));
  await tab.ready();
  await tab.run(`void (location.href = ${JSON.stringify(from('secret.txt'))})`);
  await until(async () => fs.existsSync(path.join(dir, 'secret.txt')) && (await text()).includes('secret.txt is in Kept here'), 'the file');
  await click('More');
  await click('Downloads');
  await until(async () => Boolean(await row('breaks.bin')), 'the list');
  assert.equal(await row('secret.txt'), '');
  assert.ok(!fs.readFileSync(path.join(home, 'downloads.json'), 'utf8').includes('secret'));
});
await step('the list is there after a restart, and can be cleared. Without the folder they go to the usual one', async () => {
  const files = fs.readdirSync(dir).length;
  await stop();
  fs.renameSync(dir, `${dir} moved`);
  await start();
  await open();
  await click('More');
  await click('Downloads');
  await until(async () => Boolean(await row('breaks.bin')), 'the list');
  await click('Clear the list');
  await until(async () => (await text()).includes('What your apps download shows here'), 'an empty list');
  assert.equal(fs.existsSync(path.join(home, 'downloads.json')), false);
  assert.equal(fs.readdirSync(`${dir} moved`).length, files);
  const again = await Line.to(at(one.url));
  await again.ready();
  await again.run(`void (location.href = ${JSON.stringify(from('usual.txt'))})`);
  await until(async () => fs.existsSync(path.join(home, 'Downloads', 'usual.txt')), 'the usual folder');
  await saved((s) => s.folder === dir, 'the choice, for when it is back');
});
one.close();
two.close();
shop.close();
shop.closeAllConnections();
await finish();
