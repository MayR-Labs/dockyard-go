// Menus at the pointer, and dragging: node test/e2e-move.mjs <the program>
import assert from 'node:assert/strict';
import http from 'node:http';
import { at, begin, click, finish, isUi, Line, saved, start, state, step, text, ui, until, use } from './drive.mjs';

let slow; // a file that never quite arrives
const site = http.createServer((q, r) => (q.url === '/slow' ? (slow = r).writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename=slow.bin', 'content-length': 9000 }).write(Buffer.alloc(1000)) : r.writeHead(200, { 'content-type': 'text/html' }).end('<h1>A page</h1>')));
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
  const item = (name) => until(() => ui.run(`(() => { const b = [...document.querySelectorAll('.here [role=menuitem]')].find((b) => b.textContent.startsWith(${JSON.stringify(name)})); b?.click(); return Boolean(b); })()`), name);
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
/** With a hand, and with either button */
const press = async (what, button = 'left') => {
  const [x, y] = await until(() => ui.run(`(() => { const r = document.querySelector(${JSON.stringify(what)})?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; })()`), what);
  const how = button === 'right' ? { button, buttons: 2 } : {};
  await ui.mouse('mouseMoved', x, y);
  await ui.mouse('mousePressed', x, y, how);
  await ui.mouse('mouseReleased', x, y, { ...how, buttons: 0 });
};
const panels = async (names) => until(async () => JSON.stringify(await ui.run(`[...document.querySelectorAll('.panel')].map((p) => p.getAttribute('aria-label'))`)) === JSON.stringify(names), `only ${names.join() || 'nothing'} to be open`);
await step('a second click on a workspace closes what the first one opened', async () => {
  const [one, two] = ['[data-workspace="spaceone1"]', '[data-workspace="spacetwo2"]'];
  await ui.run(`dockyard.act('openApp', 'appapp01')`);
  await until(() => ui.run(`document.querySelector('${one}').title === 'Change this workspace' && document.querySelector('[data-id="appapp01"], [data-page]') !== null`), 'the app');
  for (const [first, second] of [['left', 'left'], ['right', 'right'], ['right', 'left'], ['left', 'right']]) {
    await press(one, first);
    await panels([first === 'left' ? 'Workspace' : 'Menu of Main']);
    await press(one, second);
    await panels([]);
  }
  // On one that isn't open, closing its menu doesn't open it. Another one has its own menu at once
  await press(two, 'right');
  await panels(['Menu of Talk']);
  await press(two);
  await panels([]);
  assert.equal(await ui.run(`document.querySelector('${one}').getAttribute('aria-current')`), 'true');
  await press(one, 'right');
  await panels(['Menu of Main']);
  await press(two, 'right');
  await panels(['Menu of Talk']);
  await press(two, 'right');
  await panels([]);
});
await step('a workspace gets an icon in a colour, which is found by a word', async () => {
  const tab = '[data-workspace="spacetwo2"]';
  const emblem = () => state().profiles[0].workspaces.find((w) => w.id === 'spacetwo2').emblem;
  const has = (e) => saved((s) => JSON.stringify(s.profiles[0].workspaces.find((w) => w.id === 'spacetwo2').emblem) === JSON.stringify(e), `the icon ${JSON.stringify(e)}`);
  const cells = () => ui.run(`[...document.querySelectorAll('.cells button')].map((b) => b.getAttribute('aria-label'))`);
  await press(tab, 'right');
  await ui.shot('icon-menu');
  await click('Icon and colour');
  await panels(['Icon of the workspace']);
  assert.ok((await cells()).length > 150);
  await ui.shot('icon-all');
  await ui.send('Input.insertText', { text: 'law' });
  await until(async () => (await cells()).join() === 'Scales,Gavel', 'what has to do with the law');
  await ui.key('Enter', 'Enter', 13);
  await has({ name: 'scale', color: '#2563eb' });
  await click('Yellow');
  await has({ name: 'scale', color: '#f5b301' });
  await ui.run(`{ const i = document.querySelector('.emblems .field'); i.focus(); i.select(); }`);
  await ui.send('Input.insertText', { text: 'nothing like it' });
  await until(async () => (await text()).includes('No icon for that'), 'that there is none');
  await ui.run(`document.querySelector('.emblems .field').select()`);
  await ui.send('Input.insertText', { text: 'talk' });
  await until(async () => (await cells()).includes('Conversation'), 'those for talking');
  await ui.shot('icon-search');
  // Down from the field, and along the grid
  await ui.key('ArrowDown', 'ArrowDown', 40);
  await ui.key('ArrowRight', 'ArrowRight', 39);
  const second = (await cells())[1];
  assert.equal(await ui.run(`document.activeElement.getAttribute('aria-label')`), second);
  await click(second);
  await until(async () => emblem()?.name !== 'scale', 'the other icon');
  assert.equal(emblem().color, '#f5b301', 'the colour stays');
  await click('Done');
  await panels([]);
  assert.ok(await ui.run(`Boolean(document.querySelector('${tab} .emblem path'))`));
  await ui.shot('icon-tab');

  // From its settings, and away again
  await press(tab, 'right');
  await click('Rename');
  await click('Change the icon');
  await click('No icon');
  await has(null);
  await ui.key('Escape', 'Escape', 27);
  await panels([]);

  // A new one can have it from the start
  await click('New workspace');
  await click('Choose an icon');
  await ui.shot('icon-new');
  await click('Rocket');
  await click('Rocket');
  await until(() => ui.run(`!document.querySelector('.cells .on')`), 'a second click to take it off');
  await click('Rocket');
  await ui.run(`document.querySelector('#new-ws').focus()`);
  await ui.send('Input.insertText', { text: 'Launch' });
  await click('Create');
  await saved((s) => s.profiles[0].workspaces.some((w) => w.name === 'Launch' && w.emblem?.name === 'rocket'), 'the new one with its icon');
  await ui.shot('icon-two');
  const made = state().profiles[0].workspaces.find((w) => w.name === 'Launch').id;
  await ui.run(`dockyard.act('removeWorkspace', '${made}')`);
  await ui.run(`dockyard.act('openWorkspace', 'spaceone1')`);
  await saved((s) => s.profiles[0].open === 'spaceone1' && s.profiles[0].workspaces.length === 2, 'the first one again');
});
await step('all apps of a workspace go to sleep from its menu, but for one that is in the middle of something', async () => {
  const rest = () => ui.run(`[...document.querySelectorAll('.here [role=menuitem]')].find((b) => b.textContent.startsWith('Sleep all apps'))?.disabled ?? null`);
  const menu = async (id) => { await ui.run(`document.querySelector('[data-workspace="${id}"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 20 }))`); return until(async () => { const off = await rest(); return off === null ? null : { off }; }, 'the menu'); };
  const sleep = async (id) => { assert.equal((await menu(id)).off, false); await ui.run(`[...document.querySelectorAll('.here [role=menuitem]')].find((b) => b.textContent.startsWith('Sleep all apps')).click()`); };
  const awake = async (n) => until(async () => (await text()).includes(`${n} awake, ${4 - n} asleep`), `${n} awake`);
  const wake = async (n) => { for (const id of ['appapp01', 'appapp02', 'appapp03'].slice(0, n)) await ui.run(`dockyard.act('wake', '${id}')`); await awake(n); };

  // The one that is open, with an app in sight
  await ui.run(`dockyard.act('openApp', 'appapp01')`);
  await wake(3);
  await sleep('spaceone1');
  await awake(0);
  await ui.shot('workspace-asleep');
  assert.equal((await menu('spaceone1')).off, true, 'there is nothing left to do');
  await ui.key('Escape', 'Escape', 27);

  // One that isn't open, and a file on its way
  await ui.run(`dockyard.act('openApp', 'appapp01')`);
  await wake(1);
  const p = await Line.to(at(`http://127.0.0.1:${site.address().port}/`));
  await until(() => p.run(`document.readyState === 'complete' && Boolean(document.body)`), 'the page');
  await p.run(`{ const a = document.createElement('a'); a.href = '/slow'; document.body.append(a); a.click(); }`);
  await until(async () => Boolean(slow), 'the file to begin');
  await wake(2);
  await ui.run(`dockyard.act('openWorkspace', 'spacetwo2')`);
  await until(async () => !(await text()).includes('App 1'), 'the other workspace');
  await saved((s) => s.profiles[0].open === 'spacetwo2', 'the other workspace, kept');
  await sleep('spaceone1');
  await until(async () => (await text()).includes('One app stays awake'), 'why one stays');
  await ui.shot('workspace-busy');
  assert.equal(state().profiles[0].open, 'spacetwo2', 'it is not opened by that');
  await ui.run(`dockyard.act('openWorkspace', 'spaceone1')`);
  await awake(1);
  slow.end(Buffer.alloc(8000));
  await saved((s) => s.profiles[0].open === 'spaceone1', 'the first workspace, kept');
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
