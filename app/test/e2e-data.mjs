// The data viewer: node test/e2e-data.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, finish, give, home, isUi, Line, site, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const people = `id,name,city,score,since,site\n${Array.from({ length: 5000 }, (_, i) => `${i + 1},"Person ${i + 1}, the ${i % 3 ? 'young' : 'old'}",${['Lagos', 'Accra', 'Nairobi', ''][i % 4]},${((i * 37) % 1000) / 10},2026-01-${String((i % 28) + 1).padStart(2, '0')},https://example.org/${i + 1}`).join('\n')}\n`;
const MD = '# Borehole notes\n\nWater came at **42 m**. See [the plan](plan.md) and [below](#results).\n\n> [!TIP]\n> Test again after the rains.\n\n$$\nQ = \\frac{V}{t}\n$$\n\n## Results\n\n| Run | Seconds |\n| --- | ------: |\n| 1 | 84 |\n| 2 | 91 |\n\n- [x] Pump\n- [ ] Tank\n\n```js\nconst volume = 200; // litres\n```\n\n<script>window.bad = 1</script><img src="x" onerror="window.bad = 2">\n';
const YAML = 'service: api\nports: [80, 443]\nenv: &env\n  LEVEL: info\n  DEBUG: false\nstaging:\n  env: *env\nsteps:\n  - name: build\n    run: make\n  - name: test\n    run: make test\n';
const box = { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' };
const files = {
  '/people.csv': ['text/plain; charset=utf-8', people, box],
  '/README.md': ['text/plain; charset=utf-8', MD, box],
  '/plan.md': ['text/markdown', '# The plan\n\nDrill.'],
  '/ci.yaml': ['text/plain', YAML],
  '/bad.yaml': ['text/plain', 'a: 1\nb: [1, 2\nc: 3\n'],
  '/app.toml': ['text/plain', 'name = "lamp"\n[[bin]]\nname = "a"\nsize = 3\n[[bin]]\nname = "b"\nsize = 5\n'],
  '/export': ['text/csv', 'item,price\nLamp,20\nChair,45\nTable,120\n', { 'content-disposition': 'attachment; filename="prices.csv"' }],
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

const nodes = async (l) => {
  const { result } = await l.send('DOM.getDocument', { depth: -1, pierce: true });
  const all = [];
  const walk = (n) => { all.push(n); for (const k of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) walk(k); };
  walk(result.root);
  return all;
};
const words = (n) => (n.nodeType === 3 ? n.nodeValue : (n.children ?? []).map(words).join(''));
const attr = (n, name) => { const i = (n.attributes ?? []).indexOf(name); return i < 0 || i % 2 ? null : n.attributes[i + 1]; };
const tag = (n) => n.nodeName.toLowerCase();
const shows = (l, w) => until(async () => (await nodes(l)).some((n) => n.nodeType === 3 && n.nodeValue.includes(w)), w);
const push = async (l, test) => {
  const n = await until(async () => (await nodes(l)).find(test), 'something to press');
  const { result } = await l.send('DOM.getBoxModel', { nodeId: n.nodeId });
  const q = result.model.content;
  await l.mouse('mousePressed', (q[0] + q[4]) / 2, (q[1] + q[5]) / 2);
  await l.mouse('mouseReleased', (q[0] + q[4]) / 2, (q[1] + q[5]) / 2);
};
const button = (l, name) => push(l, (n) => tag(n) === 'button' && words(n) === name);
/** The lines of the table that are drawn, without their numbers */
const cells = async (l) => (await nodes(l)).filter((n) => tag(n) === 'tr' && n.children.length > 1).map((r) => r.children.slice(1).map(words));
const open = async (where) => { await page.send('Page.navigate', { url: url + where }); await until(() => page.run(`location.pathname === ${JSON.stringify(where)} && document.readyState === 'complete'`), where); };

await step('CSV is a table, however long, with what a column comes to', async () => {
  await open('/people.csv');
  await shows(page, '5,000 rows, 6 columns');
  const all = await until(async () => { const x = await cells(page); return x.length > 5 && x; }, 'the table');
  assert.deepEqual(all[0], ['id', 'name', 'city', 'score', 'since', 'site']);
  assert.equal(all[1][1], 'Person 1, the old');
  assert.ok(all.length < 80, `${all.length} rows are drawn`);
  await page.shot('data-csv');
  await button(page, 'score');
  await shows(page, '0 to 99.9');
  await button(page, 'score ↑');
  await until(async () => (await cells(page))[1]?.[3] === '99.9', 'the highest first');
  await page.mouse('mouseWheel', 500, 400, { deltaX: 0, deltaY: 60_000 }).catch(() => {});
  await page.shot('data-csv-sorted');
});
await step('it is searched, and a cell shows all of itself', async () => {
  use(main);
  await ui.run(`dockyard.act('findHere', 'appapp01')`);
  await wait(200);
  await page.type('person 4321,');
  await until(async () => (await cells(page)).length === 2, 'one row');
  await push(page, (n) => tag(n) === 'td' && words(n).startsWith('Person 4321'));
  await until(async () => (await nodes(page)).some((n) => tag(n) === 'code' && words(n) === '[4320].name'), 'where it is');
});
await step('Markdown is a page, and can’t do a thing', async () => {
  await open('/README.md');
  const all = await until(async () => { const x = await nodes(page); return x.some((n) => tag(n) === 'math') && x; }, 'the page');
  assert.ok(all.some((n) => tag(n) === 'math') && all.some((n) => attr(n, 'class') === 'callout callout-tip') && all.some((n) => /hljs-keyword/.test(attr(n, 'class') ?? '')));
  assert.equal(await page.run('String(window.bad)'), 'undefined');
  await wait(300);
  await page.shot('data-md');
  await button(page, 'Source');
  await shows(page, '> [!TIP]');
  await button(page, 'Both');
  await until(async () => { const x = await nodes(page); return x.some((n) => attr(n, 'class') === 'both' && words(n).includes('> [!TIP]')) && x.some((n) => tag(n) === 'math'); }, 'the source beside the page');
  await page.shot('data-md-both');
  await button(page, 'Preview');
  await push(page, (n) => tag(n) === 'a' && words(n) === 'the plan');
  await shows(page, 'Drill.');
});
await step('YAML and TOML are trees', async () => {
  await open('/ci.yaml');
  await until(async () => (await nodes(page)).some((n) => /^line /.test(attr(n, 'class') ?? '') && words(n).startsWith('staging')), 'the tree');
  await page.shot('data-yaml');
  await button(page, 'Table');
  await until(async () => (await cells(page))[0]?.join() === 'name,run', 'its list as a table');
  await open('/bad.yaml');
  await shows(page, 'This isn’t valid YAML');
  await page.shot('data-bad');
  await open('/app.toml');
  await until(async () => (await nodes(page)).some((n) => attr(n, 'class') === 'string' && words(n) === '"lamp"'), 'the tree');
});
await step('one that was downloaded is looked at in a window', async () => {
  await open('/long').catch(() => {});
  await page.send('Page.navigate', { url: `${url}/export` });
  await click('Look at it');
  use(await Line.to(at('dockyard-pdf://app/data.html')));
  await shows(ui, '3 rows, 2 columns');
  await button(ui, 'price');
  await shows(ui, 'sum 185');
  await wait(300);
  await ui.shot('data-window');
  assert.equal(await main.run(`dockyard.act('data', '/etc/passwd').then(() => 1)`), 1);
  assert.equal((await targets()).filter(at('dockyard-pdf:')).length, 1, 'no other file is opened from outside');
});
await step('and any file of one’s own', async () => {
  const mine = (name, what) => { const f = path.join(home, name); fs.writeFileSync(f, what); return f; };
  await give('#data-file', 'old.csv', mine('old.csv', Buffer.from('nom;ville\nRen\xe9;Orl\xe9ans\n', 'latin1')));
  await shows(ui, 'Orléans');
  await give('#data-file', 'shop.xml', mine('shop.xml', '<?xml version="1.0"?><shop><item>Lamp</item></shop>'));
  await shows(ui, 'Lamp');
  await give('#data-file', 'broken.xml', mine('broken.xml', '<shop>\n<item>Lamp</shop>'));
  await shows(ui, 'This isn’t valid XML. Line 2');
  await give('#data-file', 'photo.png', mine('photo.png', 'x'));
  await until(async () => (await text()).includes('is another kind of file'), 'word of it');
  await give('#data-file', 'Notes.md', mine('Notes.md', MD));
  await shows(ui, 'Borehole notes');
  await button(ui, 'Edit');
  await until(async () => state().docs.some((d) => d.title === 'Notes' && d.text === MD), 'a copy in the editor');
});
web.close(); one.close(); two.close();
await finish();
