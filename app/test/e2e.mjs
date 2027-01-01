// Apps, their pages and logins, and how the window looks: node test/e2e.mjs <the program>
import assert from 'node:assert/strict';
import { add, apps, at, begin, click, finish, isUi, Line, prefs, saved, site, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);

begin({ version: 1, wakes: false, me: { asked: true }, profiles: [{ id: 'profile01', name: 'Personal', open: 'spaceone1', workspaces: [{ id: 'spaceone1', name: 'Main', apps: [] }] }] });
await start();
use(await Line.to(isUi));
/** On a small screen the bar has no room for it, and it is under the three dots */
const theme = async () => { if (!(await ui.run(`Boolean(document.querySelector('header [aria-label^="Theme"]'))`))) await click('More'); await click('Theme'); };
await step('it starts with a welcome and the catalogue', async () => {
  await until(async () => (await text()).includes('What do you open every day'), 'the welcome');
  await ui.shot('welcome');
});
await step('the catalogue has icons, and they come with the app', async () => {
  const icons = await ui.run(`(async () => {
    const all = [...document.querySelectorAll('.stacks img, .found img')];
    const bad = [];
    for (const i of all) { i.loading = 'eager'; await i.decode().catch(() => {}); if (i.naturalWidth !== 96) bad.push(i.src); }
    return { stacks: document.querySelectorAll('.stacks img').length, found: document.querySelectorAll('.found img').length, away: all.filter((i) => !i.src.startsWith('file:')).length, bad };
  })()`);
  if (icons.stacks < 10 || icons.found < 20 || icons.away || icons.bad.length) throw new Error(JSON.stringify(icons));
});
await step('an address becomes an app', async () => {
  await add(one.url, 'first');
  await Line.to(at(one.url));
  await saved((s) => apps(s).length === 1, 'one app');
});
await step('its icon and its count show', async () => {
  await until(() => ui.run(`document.querySelector('.app .tile img')?.src.startsWith('data:image/svg')`), 'the icon');
  await until(() => ui.run(`document.querySelector('.app .badge')?.textContent === '3'`), 'the badge');
});
let a, b;
await step('a second one of the same page gets another identity', async () => {
  a = await Line.to(at(one.url));
  await a.ready();
  await a.run(`document.cookie='login=first;max-age=9999'; localStorage.setItem('who','first')`);
  await add(one.url, 'second');
  await until(async () => (await targets()).filter(at(one.url)).length === 2, 'two pages');
  for (const t of (await targets()).filter(at(one.url))) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (!(await l.run('document.cookie'))) b = l;
  }
  assert.ok(b, 'both have the cookie');
  assert.equal(await b.run(`localStorage.getItem('who')`), null);
  await b.run(`document.cookie='login=second;max-age=9999'`);
  assert.equal(await a.run('document.cookie'), 'login=first');
});
await step('a third one is signed in as the first, if that is chosen', async () => {
  await add(one.url, 'shared', 'Personal');
  const s = await saved((x) => apps(x).length === 3 && x, 'three apps');
  const [x, , z] = apps(s);
  assert.equal(x.login, z.login);
  assert.notEqual(x.login, apps(s)[1].login);
  assert.deepEqual([x.login, s.profiles[0].identities.map((y) => [y.id, y.name])], [`read${s.profiles[0].id}`, [[apps(s)[1].login, 'second']]]);
  await ui.shot('three');
});
await step('split view shows two, and the divider answers the keyboard', async () => {
  await add(two.url, 'other');
  await click('Split view');
  await until(() => ui.run(`document.querySelectorAll('.panel .hit').length > 1`), 'the choice');
  await ui.run(`document.querySelector('.panel .hit').click()`);
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 2`), 'two panes');
  await ui.run(`document.querySelector('.divider').focus()`);
  await ui.key('ArrowRight', 'ArrowRight', 39);
  await saved((s) => s.profiles[0].workspaces[0].ratio === 54, 'the ratio');
  await ui.shot('split');
});
await step('⌘K finds an app, and Escape closes it', async () => {
  await click('Go to, find or do anything');
  await until(() => ui.run(`document.activeElement?.getAttribute('role') === 'combobox'`), 'the field');
  await ui.type('sec');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('second')`), 'the app');
  await ui.shot('palette');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.palette')`), 'closed');
});
await step('a page that notifies is written down, and do not disturb is kept', async () => {
  const other = await Line.to(at(two.url));
  await until(() => other.run(`Boolean(document.querySelector('#n'))`), 'its button');
  await other.run(`document.querySelector('#n').click()`);
  await click('Notifications');
  await until(async () => (await text()).includes('Hello from Two'), 'the notification');
  await ui.run(`document.querySelector('.switch').click()`);
  await saved((s) => s.dnd, 'do not disturb');
  await ui.shot('notifications');
  await ui.run(`document.querySelector('.note').click()`);
});
await step('an app out of view falls asleep, and one that must stay awake does not', async () => {
  const s = state();
  const w = s.profiles[0].workspaces[0];
  const hidden = w.apps.filter((x) => x.id !== w.open && x.id !== w.second);
  assert.equal(hidden.length, 2);
  // It has been out of view for a while, so without this it could sleep again before it is counted
  await ui.run(`dockyard.act('sleep', ${JSON.stringify(hidden[1].id)})`);
  await until(async () => (await targets()).length < 5, 'one asleep');
  await ui.run(`dockyard.act('changeApp', ${JSON.stringify(hidden[0].id)}, { sleep: 0 }).then(() => dockyard.act('changeApp', ${JSON.stringify(hidden[1].id)}, { sleep: 5 }))`);
  await ui.run(`dockyard.act('wake', ${JSON.stringify(hidden[0].id)}).then(() => dockyard.act('wake', ${JSON.stringify(hidden[1].id)}))`);
  await until(async () => (await targets()).length === 5, 'four pages and the window');
  await until(async () => (await targets()).length === 4, 'one asleep');
  await wait(1200);
  assert.equal((await targets()).length, 4);
  await click(`${hidden[1].name}, ${hidden[1].label}`);
  await until(async () => (await text()).includes('is asleep'), 'word that it sleeps');
  await wait(600);
  assert.equal((await targets()).length, 4, 'it stays asleep until somebody wakes it');
  await ui.shot('asleep');
  await click(`Wake ${hidden[1].name}`);
  await until(async () => (await targets()).length === 5, 'awake again');
  // For those who want it as it was before
  await ui.run(`dockyard.act('wakes', true)`);
  await saved((x) => x.wakes === true, 'the choice');
  await ui.run(`dockyard.act('sleep', ${JSON.stringify(hidden[1].id)})`);
  await until(async () => (await targets()).length === 4, 'asleep once more');
  await click(`${hidden[0].name}, ${hidden[0].label}`);
  await click(`${hidden[1].name}, ${hidden[1].label}`);
  await until(async () => (await targets()).length === 5, 'awake by itself');
  await ui.run(`dockyard.act('wakes', false)`);
});
await step('an app that slept is where it was, and at its start if that page is gone', async () => {
  const { id } = apps(state()).find((x) => x.label === 'other');
  const act = (...all) => ui.run(`dockyard.act(${all.map((x) => JSON.stringify(x)).join(', ')})`);
  await act('changeApp', id, { sleep: 0 });
  await act('wake', id);
  const pageAt = async (way) => { const l = await Line.to((t) => t.url === two.url + way); await until(() => l.run(`document.readyState === 'complete'`), 'the page'); return l; };
  const b = await pageAt('');
  await b.run(`history.pushState({}, '', '/ada/dock/actions?page=2#now')`);
  await saved((x) => x.places[id] === `${two.url}ada/dock/actions?page=2#now`, 'the place');
  await b.run(`history.pushState({}, '', '/login')`); // nobody wants to come back to that
  await act('sleep', id);
  await until(async () => !(await targets()).some((t) => t.url.startsWith(two.url)), 'it to sleep');
  await act('wake', id);
  const c = await pageAt('ada/dock/actions?page=2#now');
  void c.run(`location.href = '/gone'`);
  await pageAt('gone');
  await saved((x) => x.places[id] === `${two.url}gone`, 'the other place');
  await act('sleep', id);
  await until(async () => !(await targets()).some((t) => t.url.startsWith(two.url)), 'it to sleep again');
  await act('wake', id);
  await pageAt('');
  await act('changeApp', id, { sleep: 5 });
});
await step('a page can be searched', async () => {
  const s = state().profiles[0].workspaces[0];
  await ui.run(`window.hits = null; dockyard.onFind((r) => { window.hits = r; })`);
  await ui.run(`dockyard.act('find', ${JSON.stringify(s.open)}, 'needle')`);
  await until(() => ui.run('window.hits?.of === 2'), 'two matches');
  await ui.run(`dockyard.act('endFind', ${JSON.stringify(s.open)})`);
});
await step('theme, workspaces and a second profile', async () => {
  await theme();
  await until(async () => (await text()).includes('Theme for Personal'), 'the panel');
  await click('Dark');
  await click('Kelp');
  await saved((s) => s.profiles[0].look.mode === 'dark' && s.profiles[0].look.color === 'kelp', 'the look');
  await ui.shot('theme');
  await ui.key('Escape', 'Escape', 27);
  await ui.run(`dockyard.act('addWorkspace', 'Talk')`);
  await saved((s) => s.profiles[0].workspaces.length === 2, 'the workspace');
  await until(async () => (await text()).includes('Add to Talk'), 'its catalogue');
  await ui.run(`dockyard.act('addProfile', 'Studio')`);
  await until(async () => (await targets()).filter(isUi).length === 2, 'its window');
  await saved((s) => s.windows.length === 2 && s.profiles[1].look.color !== 'kelp', 'the profile');
});
await step('the list moves by its dots, and its edge makes it wider or only icons', async () => {
  const main = JSON.stringify(state().profiles[0].workspaces[0].id);
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  // A window that is covered isn't drawn, and the mouse waits for that
  await ui.run(`dockyard.act('openProfile', ${JSON.stringify(state().profiles[0].id)})`);
  await ui.run(`dockyard.act('openWorkspace', ${main})`);
  await until(() => ui.run(`document.visibilityState === 'visible' && new Promise((r) => { requestAnimationFrame(() => r(true)); setTimeout(() => r(false), 300); })`), 'a window that is drawn');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 2`), 'the panes');
  const [w, h] = await ui.run('[innerWidth, innerHeight]');
  const box = (what) => ui.run(`(() => { const r = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
  const free = async () => { // no page lies under the list
    const [l, t, r, b] = await box('nav.apps');
    for (const i of [0, 1]) {
      const p = await ui.run(`(() => { const r = document.querySelectorAll('[data-page]')[${i}].getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
      assert.ok(p[2] - p[0] > 100 && p[3] - p[1] > 100 && (p[0] >= r || p[2] <= l || p[1] >= b || p[3] <= t), `a page at ${p} and the list at ${[l, t, r, b]}`);
    }
  };
  await ui.drag('.resize', [330, 300]);
  await look((l) => l.width === 330 && l.names, 'a wider list');
  await free();
  await ui.drag('.resize', [60, 300]);
  await look((l) => !l.names, 'only icons');
  await ui.drag('.resize', [90, 300]);
  await look((l) => !l.names && l.icon === 50, 'larger icons');
  await free();
  for (const [side, to] of [['right', [w - 30, h / 2]], ['bottom', [w / 2, h - 20]], ['top', [w / 2, 80]], ['left', [20, h / 2]]]) {
    await ui.drag('.grip', to, async () => {
      await until(() => ui.run(`Boolean(document.querySelector('.zone.on.${side}'))`), `the place ${side}`);
      if (side === 'bottom') await ui.shot('moving');
    });
    await look((l) => l.list === side, side);
    await until(() => ui.run(`Boolean(document.querySelector('nav.apps.${side}')) && !document.querySelector('.zones')`), 'the list there');
    await free();
    if (side === 'bottom') {
      await ui.drag('.resize', [w / 2, h - 100]);
      await look((l) => l.icon === 64, 'a higher list has larger icons');
      await free();
    }
  }
  const [x, y] = await box('.app');
  await ui.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + 5, y: y + 5, deltaX: 0, deltaY: 100, modifiers: 4 });
  await look((l) => l.icon === 60, '⌘ and the wheel');
  assert.equal(await ui.run(`Boolean(document.querySelector('.panel'))`), false, 'moving it does not open the panel');
});
await step('the layout is a click away, and goes back to how it was', async () => {
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  await ui.run(`document.querySelector('nav.apps .list').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 40, clientY: innerHeight - 40 }))`);
  await until(() => ui.run(`(() => { const r = document.querySelector('.panel')?.getBoundingClientRect(); return r && r.bottom <= innerHeight && r.left === 40; })()`), 'the panel at the pointer');
  await click('Bottom');
  await click('Icons and names');
  await ui.run(`(() => { const i = document.querySelector('#icon-size'); i.value = 44; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('Only in a split');
  await look((l) => l.list === 'bottom' && l.names && l.icon === 44 && !l.bar, 'the choices');
  await ui.shot('layout');
  await click('Hidden');
  await until(() => ui.run(`!document.querySelector('nav.apps')`), 'no list');
  await click('Back to how it was at first');
  await look((l) => l.list === 'left' && !l.hidden && l.bar && l.icon === 32 && l.width === 244, 'the usual');
  await ui.key('Escape', 'Escape', 27);
});
await step('a gradient, own colours, the shortcuts and About', async () => {
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  await theme();
  await click('Deep water');
  await look((l) => l.blend?.from === '#0b3c5d', 'the gradient');
  await until(() => ui.run(`getComputedStyle(document.querySelector('header')).backgroundImage.startsWith('linear-gradient')`), 'the gradient on the frame');
  await click('My own colours');
  await ui.run(`(() => { const i = document.querySelector('.own input[type=color]'); i.value = '#ffee00'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await look((l) => l.blend?.from === '#ffee00', 'own colours');
  await ui.shot('gradient');
  await click('Kelp');
  await look((l) => l.blend === null && l.color === 'kelp', 'one colour');
  await ui.key('Escape', 'Escape', 27);
  await prefs('Help and updates', 'Keyboard shortcuts');
  await until(() => ui.run(`document.querySelectorAll('.keyline').length > 25`), 'the shortcuts');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Search the shortcuts'`), 'the search field');
  await ui.type('split');
  await until(() => ui.run(`document.querySelectorAll('.keyline').length === 2`), 'the ones for a split');
  await ui.key('Escape', 'Escape', 27);
  await prefs('Help and updates', 'About Dockyard');
  await until(async () => (await text()).includes('MLabs Technologies Ltd') && (await text()).includes('with Chromium'), 'About');
  await click('Done');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length > 0`), 'the pages again');
});
await step('a page of an app can’t use what is for the window', async () => {
  const { id } = apps(state()).find((x) => x.label === 'other');
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(id)}).then(() => dockyard.act('wake', ${JSON.stringify(id)}))`); // it may have slept
  const b = await Line.to(at(two.url));
  await until(() => b.run(`document.readyState === 'complete' && location.protocol !== 'about:'`), 'the page');
  assert.equal(await b.run('typeof window.dockyard'), 'undefined');
  assert.equal(await b.run('typeof require'), 'undefined');
});
one.close();
two.close();
await finish();
