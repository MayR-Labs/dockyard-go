// Three and four apps beside each other, and a peek at a link: node test/e2e-peek.mjs <Electron itself> dist
// (it looks at the pages from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import http from 'node:http';
import { at, begin, click, deep, finish, isUi, Line, saved, start, state, step, targets, ui, until, use, usual } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
let one, two;
const serve = (name) => new Promise((done) => {
  const s = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><title>${name} ${q.url.slice(1)}</title><body style="font:20px system-ui;padding:30px"><h1>${name} ${q.url}</h1><p><a id="far" href="${two}story">a story</a></p><p><a id="own" href="${two}own">its own</a></p><p><a id="more" href="${one}more">more</a></p><input id="in"><script>own.addEventListener('click', (e) => { e.preventDefault(); document.title = 'Its own use'; })</script>`)).listen(0, '127.0.0.1', () => done(s));
});
const [a, b] = await Promise.all([serve('One'), serve('Two')]);
one = `http://one.dockyardtest.com:${a.address().port}/`;
two = `http://two.dockyardother.com:${b.address().port}/`;
const s = usual({ url: one }, { url: two });
const { apps } = s.profiles[0].workspaces[0];
apps.push({ ...apps[2], id: 'appapp04', name: 'App 4', url: `${one}four` }, { ...apps[2], id: 'appapp05', name: 'App 5', url: `${one}five` });
begin(s);
await start({}, ['--inspect=0', '--host-resolver-rules=MAP *.dockyardtest.com 127.0.0.1, MAP *.dockyardother.com 127.0.0.1']);
use(await Line.to(isUi));
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 5`), 'the apps');
const boxes = () => ui.run(`[...document.querySelectorAll('[data-page]')].map((x) => { const r = x.getBoundingClientRect(); return [x.dataset.page, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })`);
const panes = (n) => until(async () => (await boxes()).length === n, `${n} panes`);
/** From the lowest to the one on top: `ui`, or the path of a page */
const order = () => deep(`electron.BaseWindow.getAllWindows()[0].contentView.children.filter((v) => v.getVisible()).map((v) => v.webContents.getURL()).map((u) => u.endsWith('/index.html') ? 'ui' : new URL(u).pathname)`);
/** Exactly that address, because three of the apps are on the same site */
const page = async (url) => { const l = await Line.to((t) => t.url === url); await l.ready(); return l; };
const shift = async (l, what) => {
  const [x, y] = await l.run(`(() => { const r = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return [r.x + 5, r.y + r.height / 2]; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await l.mouse(type, x, y, { modifiers: 8 });
};
const beside = (name) => until(() => ui.run(`(() => { const b = [...document.querySelectorAll('.panel .hit')].find((x) => x.textContent.includes(${JSON.stringify(name)})); b?.click(); return Boolean(b); })()`), `${name} in the panel`);
const peek = () => ui.run(`document.querySelector('.peek .pane')?.getAttribute('aria-label') ?? ''`);

await step('three apps, and then four. Those that were there stay in their place', async () => {
  await click('Split view');
  await beside('App 3');
  await panes(2);
  await click('Another one beside it');
  await until(() => ui.run(`document.querySelectorAll('.panel .hit').length === 4`), 'only those that aren’t in sight, and one to add');
  await beside('App 4');
  await panes(3);
  const three = await boxes();
  assert.deepEqual(three.map((x) => x[0]), ['appapp01', 'appapp03', 'appapp04']);
  assert.ok(three[0][4] > three[1][4] * 1.7 && three[1][1] === three[2][1] && three[2][2] > three[1][2], 'one that is high, and two over each other');
  await ui.shot('peek-three');
  await ui.run(`[...document.querySelectorAll('.divider')].at(-1).focus()`);
  await ui.key('ArrowDown', 'ArrowDown', 40);
  await saved((x) => x.profiles[0].workspaces[0].low === 54, 'the height');
  await click('Another one beside it');
  await beside('App 5');
  await panes(4);
  const four = await boxes();
  assert.deepEqual(four.find((x) => x[0] === 'appapp03').slice(1, 3), three[1].slice(1, 3));
  const [p1, p5] = ['appapp01', 'appapp05'].map((id) => four.find((x) => x[0] === id));
  assert.ok(p1[1] === p5[1] && p5[2] > p1[2] + p1[4], 'the fourth is under the first');
  assert.equal(await ui.run(`document.querySelectorAll('[aria-label="Another one beside it"]').length`), 0, 'no more fit');
  await until(async () => (await targets()).filter((t) => t.url.startsWith('http')).length === 4, 'four pages');
  await ui.shot('peek-four');
});
await step('one of them closes, and one stays alone', async () => {
  await click('Close this side'); // the first in the window
  await panes(3);
  await saved((x) => { const w = x.profiles[0].workspaces[0]; return [w.open, w.second, ...w.rest].join() === 'appapp03,appapp04,appapp05'; }, 'the three that are left');
  await ui.run(`dockyard.act('openApp', 'appapp04').then(() => dockyard.act('onlySide'))`);
  await panes(1);
  await saved((x) => x.profiles[0].workspaces[0].open === 'appapp04' && x.profiles[0].workspaces[0].rest.length === 0, 'only that one');
});
await step('Shift and a click peeks at a link, with the login that it belongs to', async () => {
  await click('App 1');
  const l = await page(one);
  await shift(l, '#own');
  await until(() => l.run(`document.title === 'Its own use'`), 'a page that has its own use for it');
  assert.equal(await peek(), '');
  await shift(l, '#far');
  await until(async () => (await peek()) === 'Two story', 'the peek');
  await until(async () => (await order()).join() === '/,ui,/story', 'the page, the shadow, and the link over both');
  await until(() => deep(`electron.webContents.getAllWebContents().find((x) => x.getURL() === ${JSON.stringify(`${two}story`)}).session === electron.session.fromPartition('persist:login003')`), 'the login of App 3');
  assert.equal(await ui.run(`document.querySelectorAll('.list .app.page').length`), 0, 'it is in no list');
  assert.equal(Object.values(state().tabs ?? {}).flat().length, 0, 'and isn’t kept');
  await ui.shot('peek');
});
await step('something of the window lies over it, and Escape in the page ends it', async () => {
  await click('Go to, find or do anything');
  await until(async () => (await order()).join() === '/,/story,ui', 'the window on top').catch(async (e) => { throw new Error(`${e.message}: ${await order()}`); });
  await ui.key('Escape', 'Escape', 27);
  await until(async () => (await order()).join() === '/,ui,/story', 'the link on top again');
  const l = await page(`${two}story`);
  await until(() => l.run(`document.visibilityState === 'visible'`), 'the page to be shown'); // see Line.mouse: a hidden one gets no keys either
  await l.key('Escape', 'Escape', 27);
  await until(async () => (await peek()) === '', 'it is gone');
  await until(async () => (await order()).join() === 'ui,/', 'the page is on top');
  await until(async () => !(await targets()).some((t) => t.url === `${two}story`), 'nothing of it runs');
});
await step('a peek from a peek takes its place, and one can stay as a tab', async () => {
  await shift(await page(one), '#far');
  await until(async () => (await peek()) === 'Two story', 'the first');
  await shift(await page(`${two}story`), '#more');
  await until(async () => (await peek()) === 'One more', 'the next');
  await until(async () => !(await targets()).some((t) => t.url === `${two}story`), 'the one before is gone');
  await click('Open as a tab');
  await until(() => ui.run(`document.querySelector('.pane .address_')?.getAttribute('aria-label') === ${JSON.stringify(`Address: ${one}more`)}`), 'the tab');
  assert.equal(await peek(), '');
  await saved((x) => Object.values(x.tabs).flat().length === 1, 'it is kept');
});
await step('going to another app, or home, ends it', async () => {
  await click('App 1');
  for (const away of ['App 3', 'Home']) {
    await click('App 1');
    await shift(await page(one), '#far');
    await until(async () => (await peek()) === 'Two story', 'the peek');
    await click(away);
    await until(async () => (await peek()) === '' && !(await targets()).some((t) => t.url === `${two}story`), 'it is gone');
  }
});
a.close();
b.close();
await finish();
