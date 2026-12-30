// Menus at the pointer, and dragging: node test/e2e-move.mjs <the program>
import assert from 'node:assert/strict';
import http from 'node:http';
import { begin, click, finish, isUi, Line, saved, start, state, step, ui, until, use } from './drive.mjs';

const site = http.createServer((_, r) => r.writeHead(200, { 'content-type': 'text/html' }).end('<h1>A page</h1>'));
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const app = (n) => ({ id: `appapp0${n}`, name: `App ${n}`, label: '', url: `http://127.0.0.1:${site.address().port}/`, color: '#335577', login: `login00${n}`, sleep: 15 });
begin({ version: 1, profiles: [{ id: 'profile01', name: 'Personal', open: 'spaceone1', workspaces: [{ id: 'spaceone1', name: 'Main', open: null, apps: [1, 2, 3, 4].map(app) }, { id: 'spacetwo2', name: 'Talk', apps: [] }] }] });
await start();
use(await Line.to(isUi));
// On a small screen a long menu has to move up, and isn't where the pointer is
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 4`), 'the apps');
await step('a right-click on an app or a workspace opens its menu right there', async () => {
  const right = (what) => ui.run(`(() => { const el = document.querySelector(${JSON.stringify(what)}); const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 24, clientY: r.y + 12 })); return [r.x, r.y, r.right, r.bottom]; })()`);
  const item = (name) => ui.run(`[...document.querySelectorAll('.here [role=menuitem]')].find((b) => b.textContent.startsWith(${JSON.stringify(name)})).click()`);
  const menu = () => ui.run(`(() => { const r = document.querySelector('.panel.here')?.getBoundingClientRect(); return r && [r.x, r.y]; })()`);
  const near = async (r) => { const m = await until(menu, 'the menu'); assert.ok(m[0] >= r[0] - 1 && m[0] <= r[2] + 12 && m[1] >= r[1] - 1 && m[1] <= r[3] + 12, `the menu at ${m} and the thing at ${r}`); };
  await near(await right('.app[data-sort]'));
  await ui.shot('menu-app');
  await item('Settings');
  await until(() => ui.run(`document.querySelector('.panel[aria-label="App settings"]')?.getBoundingClientRect().left < 420`), 'the settings beside it');
  await ui.key('Escape', 'Escape', 27);
  const { workspaces, open } = state().profiles[0];
  const other = workspaces.find((w) => w.id !== open);
  await near(await right(`[data-workspace="${other.id}"]`));
  await ui.shot('menu-workspace');
  await item('Rename');
  await until(() => ui.run(`document.querySelector('#ws-name')?.value === ${JSON.stringify(other.name)}`), 'the name of the one that isn’t open');
  await ui.key('Escape', 'Escape', 27);
  assert.equal(state().profiles[0].open, open);
});
const drags = async () => {
  await until(() => ui.run(`!document.querySelector('.scrim') && document.elementFromPoint(60, 140)?.closest('.apps') !== null`), 'nothing over the list');
  const p = () => state().profiles[0];
  const here = () => p().workspaces.find((w) => w.id === p().open);
  const middle = (what) => ui.run(`(() => { const r = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const ids = here().apps.map((a) => a.id);
  const last = await middle(`[data-sort="${ids[3]}"]`);
  await ui.drag(`[data-sort="${ids[0]}"]`, [last[0], last[1] + 10], async () => {
    await until(() => ui.run(`Boolean(document.querySelector('.lifted'))`), 'what follows the pointer');
    await until(() => ui.run(`document.querySelector('[data-sort="${ids[1]}"]').style.transform.startsWith('translateY(-')`), 'the others move aside');
    await ui.shot('dragging');
  });
  await saved(() => here().apps.map((a) => a.id).join() === [...ids.slice(1), ids[0]].join(), 'the other order');
  await until(() => ui.run(`!document.querySelector('.lifted, .left-behind') && ![...document.querySelectorAll('[data-sort]')].some((x) => x.style.transform)`), 'nothing left of it');
  await until(() => ui.run(`[...document.querySelectorAll('.list [data-sort]')].map((x) => x.dataset.sort).join() === ${JSON.stringify([...ids.slice(1), ids[0]].join())}`), 'the order on screen');
  const first = await middle(`[data-sort="${ids[1]}"]`);
  await ui.drag(`[data-sort="${ids[0]}"]`, [first[0], first[1] - 10]);
  await saved(() => here().apps.map((a) => a.id).join() === ids.join(), 'the order from before');
  assert.ok(await ui.run(`!document.querySelector('.panel')`), 'a drag is not a click');

  const other = p().workspaces.find((w) => w.id !== p().open);
  const order = p().workspaces.map((w) => w.id);
  await ui.drag(`[data-sort="${ids[3]}"]`, await middle(`[data-workspace="${other.id}"]`), async () => { await until(() => ui.run(`Boolean(document.querySelector('[data-workspace="${other.id}"].takes-it'))`), 'the workspace that takes it'); });
  await saved(() => p().workspaces.find((w) => w.id === other.id).apps.some((a) => a.id === ids[3]), 'the app over there');
  await ui.run(`dockyard.act('moveApp', ${JSON.stringify(ids[3])}, ${JSON.stringify(here().id)})`);
  await saved(() => here().apps.length === 4, 'back again');

  const [x, y] = await middle(`[data-workspace="${order[1]}"]`);
  await ui.drag(`[data-workspace="${order[0]}"]`, [x + 20, y]);
  await saved(() => p().workspaces.map((w) => w.id).join() === [order[1], order[0]].join(), 'the workspaces the other way round');
  const [x0] = await middle(`[data-workspace="${order[1]}"]`);
  await ui.drag(`[data-workspace="${order[0]}"]`, [x0 - 20, y]);
  await saved(() => p().workspaces.map((w) => w.id).join() === order.join(), 'and back');
};
await step('apps and workspaces are dragged to another place, and an app to another workspace', drags);
await step('the same with only large icons, beside a split', async () => {
  await ui.run(`dockyard.act('look', { names: false, icon: 60 }).then(() => dockyard.act('openApp', 'appapp03')).then(() => dockyard.act('split', 'appapp04'))`);
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 2 && Boolean(document.querySelector('nav.apps.bare'))`), 'the split');
  await drags();
});
site.close();
await finish();
