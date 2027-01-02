// JSON and XML, QR codes and paper: node test/e2e-view.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { at, begin, click, finish, home, isUi, Line, saved, site, small, start, step, sunk, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const people = { users: Array.from({ length: 3000 }, (_, i) => ({ id: i + 1, name: `Person ${i + 1}`, big: '@', color: '#1254c4', site: 'https://example.org/a', seen: '2026-12-30T10:00:00Z' })), more: { deep: { word: 'needle' } }, '<img src=x onerror=document.title="bad">': '<script>document.title="bad"</script>' };
const files = {
  '/data.json': ['application/json', JSON.stringify(people).replace('"@"', '12345678901234567890')],
  '/strict.json': ['application/json; charset=utf-8', '{"strict":["yes",true,null]}', { 'content-security-policy': "default-src 'none'; style-src 'none'; sandbox", 'x-content-type-options': 'nosniff' }],
  '/broken.json': ['application/json', '{\n  "a": 1,\n  "b": 2,,\n  "c": 3\n}'],
  '/feed.xml': ['application/xml', '<?xml version="1.0"?><shop open="yes"><!-- a note --><item id="1"><name>Lamp</name><price>20</price></item><item id="2"><name>Chair</name><price>45</price></item></shop>'],
  '/styled.xml': ['application/xml', '<?xml version="1.0"?><?xml-stylesheet type="text/css" href="/a.css"?><shop>styled</shop>'],
  '/long': ['text/html', `<!doctype html><title>A long page</title><style>p{height:300px}</style><h1>Paper</h1>${Array.from({ length: 12 }, (_, i) => `<p>part ${i + 1}</p>`).join('')}`],
};
const web = await new Promise((done) => { const s = http.createServer((q, r) => { const f = files[q.url]; if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': f[0], ...f[2] }).end(f[1]); }).listen(0, '127.0.0.1', () => done(s)); });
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

/** Everything that is drawn in the page, also what the page itself can't reach */
const nodes = async () => {
  const { result } = await page.send('DOM.getDocument', { depth: -1, pierce: true });
  const all = [];
  const walk = (n) => { all.push(n); for (const k of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) walk(k); };
  walk(result.root);
  return all;
};
const words = (n) => (n.nodeType === 3 ? n.nodeValue : (n.children ?? []).map(words).join(''));
const attr = (n, name) => { const i = (n.attributes ?? []).indexOf(name); return i < 0 || i % 2 ? null : n.attributes[i + 1]; };
const lines = async () => (await nodes()).filter((n) => /^line /.test(attr(n, 'class') ?? '')).map(words);
const shows = (w) => until(async () => (await nodes()).some((n) => n.nodeType === 3 && n.nodeValue.includes(w)), w);
const push = async (test) => {
  // What is shown is drawn once more when it knows how large it is, and then the thing to press is another one.
  // So it is looked for anew until the same one is twice at the same place
  let was = '';
  const [x, y] = await until(async () => {
    await page.run('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    const n = (await nodes()).find(test);
    const q = n && (await page.send('DOM.getBoxModel', { backendNodeId: n.backendNodeId })).result?.model.content;
    const now = q ? [n.backendNodeId, ...q].join() : '';
    const same = now !== '' && now === was;
    was = now;
    return same && [(q[0] + q[4]) / 2, (q[1] + q[5]) / 2];
  }, 'something to press that stays where it is');
  await page.mouse('mousePressed', x, y);
  await page.mouse('mouseReleased', x, y);
};
const button = (name) => push((n) => n.nodeName.toLowerCase() === 'button' && words(n) === name);
const open = async (where) => { await page.send('Page.navigate', { url: url + where }); await until(() => page.run(`location.pathname === ${JSON.stringify(where)} && document.readyState === 'complete'`), where); };

await step('JSON is a tree, and a long one is as quick', async () => {
  await open('/data.json');
  await shows('21,006 values');
  await until(async () => (await lines()).some((l) => l.includes('users') && l.includes('3,000')), 'the closed list');
  await page.shot('json');
  const all = await lines();
  assert.ok(all.length < 90, `${all.length} lines are drawn`);
  assert.equal(await page.run('document.title'), 'data.json 127.0.0.1');
  await button('Open all');
  await shows('Person 1');
  assert.ok((await lines()).some((l) => l.includes('12345678901234567890')), 'a large number is as it was written');
  // What is in it can't do a thing, and the page can't reach what shows it
  assert.equal(await page.run(`document.querySelectorAll('img, script').length + String(document.body.firstElementChild.shadowRoot)`), '0null');
});
await step('it can be searched, from ⌘F too', async () => {
  use(main);
  await ui.run(`dockyard.act('findHere', 'appapp01')`);
  await wait(200);
  await page.type('needle');
  await shows('1 of 1');
  await until(async () => (await nodes()).some((n) => n.nodeName.toLowerCase() === 'code' && words(n) === 'more.deep.word'), 'the path of what was found');
  await page.shot('json-search');
});
await step('a list of things that are alike is a table', async () => {
  await page.key('Escape', 'Escape', 27);
  await button('Table');
  await until(async () => (await nodes()).filter((n) => n.nodeName.toLowerCase() === 'th').map(words).join() === ',id,name,big,color,site,seen', 'the columns');
  await page.shot('json-table');
});
await step('it is saved as it came', async () => {
  await button('Save');
  const file = path.join(home, 'Downloads', 'data.json');
  await until(async () => fs.existsSync(file) && fs.statSync(file).size > 1000, 'the file');
  assert.equal(fs.readFileSync(file, 'utf8'), files['/data.json'][1]);
});
await step('also where the site forbids everything, and where it is broken', async () => {
  await open('/strict.json');
  await shows('strict');
  await until(async () => (await lines()).length >= 4, 'the tree');
  await push((n) => /^arrow/.test(attr(n, 'class') ?? ''));
  await until(async () => (await lines()).length === 1, 'a click to close it');
  await page.shot('json-strict');
  await open('/broken.json');
  await shows('Line 3, column 10');
  await page.shot('json-broken');
});
await step('XML is one as well, but not what brings a style of its own', async () => {
  await open('/feed.xml');
  await shows('Lamp');
  assert.ok((await lines()).some((l) => l.includes('<name>Chair</name>')), (await lines()).join('\n'));
  await page.shot('xml');
  await open('/styled.xml');
  await wait(400);
  assert.equal((await lines()).length, 0);
});
await step('who doesn’t want it has the plain text', async () => {
  await ui.run(`dockyard.act('tool', 'json', false)`);
  await open('/strict.json');
  await wait(400);
  assert.equal((await lines()).length, 0);
  assert.match(await page.run('document.body.innerText'), /"strict"/);
  await ui.run(`dockyard.act('tool', 'json', true)`);
});

await step('a QR code of the page, that can be read', async () => {
  await open('/long');
  await wait(300);
  await click('More');
  await click('QR code');
  use(await small('qr'));
  await until(() => ui.run(`document.querySelector('.qr .qrcard svg') && document.querySelector('.reads').textContent.includes('It can be read')`), 'a code that can be read');
  assert.equal(await ui.run(`document.querySelector('#qr-text').value`), `${url}/long`);
  assert.equal(await ui.run(`document.querySelectorAll('.qrcard image').length`), 2, 'the logo in the middle, and Dockyard’s');
  await ui.shot('qr');
  for (const x of ['Square', 'Dots']) { await click(x); await until(() => ui.run(`document.querySelector('.reads').textContent.includes('It can be read')`), x); }
  await click('Dockyard’s logo at the bottom left');
  await until(() => ui.run(`document.querySelectorAll('.qrcard image').length === 1`), 'one logo less');
  await saved((s) => s.kit?.qr?.brand === false && s.kit.qr.dots === 'dots', 'how it was left');
});
await step('it is saved as a picture and as a drawing', async () => {
  await click('Save as PNG');
  await until(async () => fs.readdirSync(path.join(home, 'Downloads')).some((f) => /^QR .*\.png$/.test(f)), 'the picture');
  await click('Save as SVG');
  await until(async () => fs.readdirSync(path.join(home, 'Downloads')).some((f) => /^QR .*\.svg$/.test(f)), 'the drawing');
  await click('The code,');
  await until(() => ui.run(`Boolean(document.querySelector('.picker'))`), 'the colours');
  await ui.shot('qr-colour');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.picker') && Boolean(document.querySelector('.qr'))`), 'only the picker to close');
  await ui.key('Escape', 'Escape', 27);
  await sunk('qr');
  use(main);
});

const pagesOf = async (file) => (await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise);
await step('⌘P shows how the page will be on paper', async () => {
  use(main);
  await ui.run(`dockyard.act('print', 'appapp01')`);
  use(await Line.to(at('dockyard-pdf:')));
  await until(() => ui.run(`document.querySelectorAll('.sheet').length > 1 && /\\d pages/.test(document.querySelector('.sum').textContent)`), 'the pages', 20_000);
  await wait(500);
  await ui.shot('print');
});
await step('only some of the pages, saved as a PDF', async () => {
  await ui.run(`document.querySelector('input[placeholder^="All"]').focus()`);
  await ui.type('2-3');
  await until(() => ui.run(`document.querySelector('.sum').textContent === '2 pages'`), 'two pages', 20_000);
  await click('Save the PDF');
  await until(async () => (await text()).includes('Saved in your Downloads'), 'the note');
  const file = fs.readdirSync(path.join(home, 'Downloads')).find((f) => f.endsWith('.pdf'));
  assert.equal(file, 'A long page.pdf');
  assert.equal((await pagesOf(path.join(home, 'Downloads', file))).numPages, 2);
  await click('Write on it first');
  await until(async () => (await targets()).some((t) => t.url.endsWith('/pdf.html')), 'the PDF editor');
});
one.close();
two.close();
web.close();
await finish();
