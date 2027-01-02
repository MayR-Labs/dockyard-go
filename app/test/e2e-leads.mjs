// Where a link leads, in the corner of the page: node test/e2e-leads.mjs <the program>
import assert from 'node:assert/strict';
import http from 'node:http';
import { at, begin, deep, finish, isUi, leave, Line, prefs, saved, start, step, ui, until, use, usual, wait } from './drive.mjs';

const web = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>Links</title><body style="font:20px system-ui;margin:0;height:100vh"><p style="padding:30px"><a id="a" href="https://example.com/caf%C3%A9?one=1">One</a> <a id="b" href="http://example.org/">Two</a></p><a id="c" href="https://example.net/under" style="position:fixed;left:12px;bottom:8px">Under it</a><style>div{display:none!important}</style>`));
await new Promise((d) => web.listen(0, '127.0.0.1', d));
const site = { url: `http://127.0.0.1:${web.address().port}/` };
const s = usual(site, site);
s.profiles[0].workspaces[0].apps[0].url = `${site.url}first`;
begin(s);
await start({}, process.argv[3] ? ['--inspect=0'] : []);
use(await Line.to(isUi));
await ui.ready();
const page = await Line.to(at(`${site.url}first`));
await until(() => page.run(`document.title === 'Links'`), 'the page');
/** What the corner says, looked at from outside: the page itself can't */
const says = async () => {
  const { root } = (await page.send('DOM.getDocument', { depth: -1, pierce: true })).result;
  const all = (n) => [n, ...(n.children ?? []).flatMap(all), ...(n.shadowRoots ?? []).flatMap(all)];
  const host = all(root).find((n) => n.localName === 'dockyard-leads');
  const box = host && all(host).find((n) => n.localName === 'div');
  if (!box) return null;
  const words = (n) => (n.nodeValue && n.nodeType === 3 ? n.nodeValue : '') + (n.children ?? []).map(words).join('');
  const m = (await page.send('DOM.getBoxModel', { backendNodeId: box.backendNodeId })).result?.model;
  return m ? { text: words(box), left: m.border[0], bottom: m.border[5] } : null;
};
const over = async (id) => { const [x, y] = await page.run(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); };
const away = () => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 500, y: 300 });

await step('the address is in the corner while the pointer is on a link', async () => {
  await over('a');
  const x = await until(says, 'the address');
  assert.equal(x.text, 'example.com/café?one=1');
  assert.equal(x.left, 0);
  assert.ok(Math.abs(x.bottom - await page.run('innerHeight')) <= 1);
  await page.shot('leads');
  await over('b');
  await until(async () => (await says())?.text === 'http://example.org', 'the next one');
  assert.equal(await page.run(`document.querySelector('dockyard-leads').shadowRoot`), null, 'the page can’t look into it');
  await away();
  await until(async () => !(await says()), 'its end');
});
await step('it makes room for what is under it', async () => {
  await over('c');
  const x = await until(async () => { const y = await says(); return y?.left > 0 ? y : null; }, 'it on the other side');
  assert.equal(x.text, 'example.net/under');
  await away();
});
await step('it can be turned off', async () => {
  await prefs('Browser');
  await ui.run(`document.querySelector('[data-set=hover]').click()`);
  await saved((x) => x.browse.hover === false, 'the choice');
  await leave();
  await over('a');
  await wait(400);
  assert.equal(await says(), null);
});
// The finished app lets nobody look inside
if (process.argv[3]) await step('a page that closes meanwhile does no harm', async () => {
  const said = await deep(`(() => {
    const wc = electron.webContents.getAllWebContents().find((w) => w.getURL().endsWith('/first'));
    const tell = wc.listeners('update-target-url');
    return new Promise((done) => {
      wc.on('destroyed', () => { try { for (const f of tell) { f.call(wc, {}, ''); f.call(wc, {}, 'https://example.com/'); } done(tell.length + ' fine'); } catch (e) { done(e.message); } });
      wc.close();
    });
  })()`);
  assert.equal(said, '1 fine');
});
web.close();
await finish();
