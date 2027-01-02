// Files that a page shows by itself: in a new tab, and from there into the tool for them. node test/e2e-files.mjs <the program>
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { at, begin, click, finish, home, isUi, Line, site, start, state, step, targets, ui, until, use, usual } from './drive.mjs';

const doc = await PDFDocument.create();
doc.addPage([300, 400]); doc.addPage([300, 400]);
const pdf = Buffer.from(await doc.save());
const icon = fs.readFileSync(path.join(import.meta.dirname, '../dist/icon.png'));
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60" width="90" height="60"><rect width="90" height="60" fill="green"/></svg>';
const files = {
  '/a.json': ['application/json', '{"lamp": 20}'], '/a.csv': ['text/plain', 'item,price\nLamp,20\n'], '/a.md': ['text/markdown', '# Harbour\n\nIt is *calm*.\n'],
  '/lamp.png': ['image/png', icon], '/boat.svg': ['image/svg+xml', SVG], '/plain': ['text/html', '<h1>Plain</h1>'],
};
const web = await new Promise((done) => { const s = http.createServer((q, r) => {
  // Only for somebody who is signed in
  if (q.url === '/bill?id=7') return /who=ada/.test(q.headers.cookie ?? '') ? r.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': 'inline; filename="Bill 7.pdf"', 'cache-control': 'no-store' }).end(pdf) : r.writeHead(403, { 'content-type': 'text/html' }).end('<h1>Who?</h1>');
  const f = files[q.url];
  if (!f) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': f[0] }).end(f[1]);
}).listen(0, '127.0.0.1', () => done(s)); });
const url = `http://127.0.0.1:${web.address().port}`;
const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 860, deviceScaleFactor: 1, mobile: false });
const page = await Line.to(at(one.url));
await page.ready();
/** As a click on a link that opens a new tab does */
const tab = async (where) => { await page.run(`(() => { const a = document.createElement('a'); a.href = ${JSON.stringify(url + where)}; a.target = '_blank'; a.textContent = 'x'; document.body.append(a); a.click(); a.remove(); })()`); return Line.to((t) => t.url === url + where); };
const has = (name) => ui.run(`[...document.querySelectorAll('.pane .bar button')].some((x) => x.textContent === ${JSON.stringify(name)})`);

/** Presses a button of the viewer, which is out of the reach of the page's scripts */
const inViewer = async (f, name) => {
  const l = await Line.to((t) => t.url === `${url}${f}`);
  const find = (n) => (n.nodeName.toLowerCase() === 'button' && n.children?.[0]?.nodeValue === name ? n : [...(n.children ?? []), ...(n.shadowRoots ?? [])].map(find).find(Boolean));
  const box = (await l.send('DOM.getBoxModel', { nodeId: find((await l.send('DOM.getDocument', { depth: -1, pierce: true })).result.root).nodeId })).result.model.content;
  const [x, y] = [(box[0] + box[4]) / 2, (box[1] + box[5]) / 2];
  await l.mouse('mousePressed', x, y); await l.mouse('mouseReleased', x, y);
};
for (const f of ['/a.json', '/a.csv', '/a.md']) await step(`${f} is shown for reading in a new tab of the same site too`, async () => {
  const l = await tab(f);
  await until(() => l.run(`document.title.startsWith(${JSON.stringify(f.slice(1))}) && !document.querySelector('pre')`), 'the viewer');
  await l.shot(`files${f.replace('/', '-')}`);
  if (f === '/a.md') return;
  // And from there to the Data editor, as a copy
  await inViewer(f, 'Data editor');
  await until(() => ui.run(`[...document.querySelectorAll('.pane .bar *')].some((x) => x.textContent === ${JSON.stringify(f.slice(1))})`), 'its tab in the editor');
  const word = /[A-Za-z]{3,}/.exec(files[f][1])[0];
  await until(async () => {
    const all = (n) => (n.nodeValue ?? '') + [...(n.children ?? []), ...(n.shadowRoots ?? [])].map(all).join(' ');
    for (const t of (await targets()).filter(at('dockyard-pdf://app/data.html'))) {
      const room = await Line.to((x) => x.id === t.id);
      if (!all((await room.send('DOM.getDocument', { depth: -1, pierce: true })).result.root).includes(word)) continue;
      await room.shot(`files-room${f.replace('/', '-')}`);
      return true;
    }
    return false;
  }, `“${word}” in the editor`);
});
await step('Markdown goes to the editor, as a copy', async () => {
  await inViewer('/a.md', 'Edit');
  await until(async () => state().docs.some((d) => d.title === 'a' && d.text === files['/a.md'][1]), 'the copy');
  await until(async () => (await targets()).some(at('dockyard-pdf://app/docs.html')), 'the editor');
});
await step('a PDF goes to its editor, with the login of the page', async () => {
  await page.run(`document.cookie = 'who=ada'`);
  await tab('/bill?id=7');
  await until(() => has('Edit PDF'), 'the button');
  await ui.shot('files-pdf-bar');
  await click('Edit PDF');
  const room = await Line.to(at('dockyard-pdf://app/pdf.html'));
  await until(() => room.run(`document.querySelectorAll('[data-sheet]').length === 2`), 'its two pages');
  await room.shot('files-pdf-room');
  use(room);
  await click('Save a copy');
  await until(async () => fs.existsSync(path.join(home, 'Downloads', 'Bill 7 (edited).pdf')), 'a copy with its name');
  use(main);
});
await step('pictures go to the image tools, one after the other', async () => {
  await tab('/lamp.png');
  await until(() => has('Image tools'), 'the button');
  await ui.shot('files-image-bar');
  await click('Image tools');
  const room = await Line.to(at('dockyard-pdf://app/image.html'));
  await until(() => room.run(`document.querySelector('nav li.on b')?.textContent === 'lamp.png'`), 'the picture');
  await tab('/boat.svg');
  await until(() => has('Image tools'), 'the button');
  await ui.run(`[...document.querySelectorAll('.pane .bar button')].find((x) => x.textContent === 'Image tools').click()`); // the tool that is open has that name too, in the bar at the top
  await until(() => room.run(`document.querySelectorAll('nav li').length === 2 && document.querySelector('nav li.on b').textContent === 'boat.svg'`), 'the drawing, in the same window');
  await until(() => room.run(`document.querySelector('[data-made=yes]')?.textContent === '90 × 60'`), 'its size');
  await room.shot('files-image-room');
});
await step('the button is there only while it is of use', async () => {
  const l = await Line.to((t) => t.url === `${url}/boat.svg`);
  await l.send('Page.navigate', { url: `${url}/plain` });
  await until(async () => !(await has('Image tools')), 'no button on a page');
  await ui.run(`document.querySelector('.list [aria-label^="Tab"]:is([aria-label*="boat"], [aria-label*="plain"])').click()`); // a tool is in front
  await l.run('(setTimeout(() => history.back()), true)'); // it answers first, and is another page afterwards
  await until(() => has('Image tools'), 'the button again');
  await main.run(`dockyard.act('tool', 'image', false)`);
  await until(async () => !(await has('Image tools')), 'no button without the tool');
});
web.close(); one.close(); two.close();
await finish();
