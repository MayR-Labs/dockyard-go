// Profiles, the person they belong to, and the passwords as a screen: node test/e2e-people.mjs <Electron itself> dist
import assert from 'node:assert/strict';
import { SETTINGS } from '../src/shared/prefs.ts';
import { back, begin, click, finish, isUi, Line, prefs, small, site, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const isNew = (t) => t.url.endsWith('/index.html#new');
const uis = async () => (await targets()).filter(isUi);
const write = async (id, what) => { await until(() => ui.run(`Boolean(document.querySelector('#${id}'))`), id); await ui.run(`(document.querySelector('#${id}').focus(), document.querySelector('#${id}').select(), true)`); await ui.type(what); };
const says = (what) => until(async () => (await text()).includes(what), what);
const fits = () => ui.run(`document.documentElement.scrollWidth <= innerWidth`);

await step('a second click on the profile puts its menu away', async () => {
  const there = () => ui.run(`Boolean(document.querySelector('[role=dialog][aria-label=Profiles]'))`);
  for (const _ of [1, 2]) {
    await click('Profile Personal');
    await until(there, 'the menu');
    await click('Profile Personal');
    await until(async () => !(await there()), 'the menu to go');
  }
});
await step('a new profile that is given up leaves nothing', async () => {
  await click('Profile Personal');
  await click('New profile');
  use(await Line.to(isNew));
  await says('A place for another part of your life');
  await wait(900);
  await ui.shot('people-new-1');
  await assert.rejects(ui.run(`dockyard.act('ready')`), 'its page may ask for no more than it needs');
  await click('Let’s make one');
  await write('fresh-name', 'Studio');
  await click('Cancel');
  await until(async () => !(await targets()).some(isNew), 'it to close');
  assert.equal(state().profiles.length, 1);
});
await step('one is made, with a face, a colour, apps and a lock', async () => {
  use(main);
  await ui.run(`dockyard.act('newProfile')`);
  use(await Line.to(isNew));
  await click('Let’s make one');
  await write('fresh-name', 'Studio');
  await click('Draw a face');
  await click('Face 2');
  await until(() => ui.run(`Boolean(document.querySelector('.facefield .row img'))`), 'the face');
  await ui.shot('people-new-2');
  await click('Next');
  await click('Plum');
  await click('Dark');
  await click('Bottom', '[aria-label="Where your apps are"]');
  await wait(700);
  await ui.shot('people-new-3');
  await click('I like it');
  await write('fresh-place', 'Clients');
  await click('Gmail');
  await write('fresh-find', one.url);
  await until(() => ui.run(`document.querySelectorAll('.picks button').length === 1`), 'the address');
  await ui.run(`document.querySelector('.picks button').click()`);
  await write('fresh-find', ' ');
  await wait(500);
  await ui.shot('people-new-4');
  await click('Add these 2');
  await write('fresh-one', '4821');
  await write('fresh-two', '4821');
  await wait(900);
  await ui.shot('people-new-5');
  await click('Use this lock');
  await says('Studio is ready');
  assert.equal(state().profiles.length, 1, 'nothing yet');
  await wait(900);
  await ui.shot('people-new-6');
  assert.ok(await fits());
  await click('Open Studio');
  await until(async () => state().profiles.length === 2, 'the profile');
  const p = state().profiles[1];
  assert.equal(p.name, 'Studio');
  assert.ok(p.art.startsWith('data:image/'));
  assert.equal(p.look.mode, 'dark');
  assert.equal(p.look.color, 'plum');
  assert.deepEqual([p.look.list, p.look.tabsAt], ['left', 'bottom'], 'the apps on the left, and the tabs at the bottom');
  assert.equal(p.workspaces[0].name, 'Clients');
  assert.deepEqual(p.workspaces[0].apps.map((a) => a.url)[1], one.url);
  await until(async () => state().locks[p.id], 'its lock');
  await says('recovery key');
  await ui.shot('people-new-7');
  await until(async () => (await uis()).length === 2, 'its window');
});
await step('the profiles are looked after on a screen', async () => {
  use(main);
  await click('Profile Personal');
  await click('Manage profiles');
  use(await small('prefs'));
  await until(() => ui.run(`document.querySelectorAll('.prof_').length === 2`), 'both');
  await wait(400);
  await ui.shot('people-profiles');
  assert.ok(await fits());
  await click('Lock');
  use(main);
  await says('Lock Personal');
  await click('Cancel');
  use(await small('prefs'));
  await click('Manage Studio');
  await write(`m-${state().profiles[1].id}`, 'Atelier');
  await ui.key('Enter', 'Enter', 13);
  await until(async () => state().profiles[1].name === 'Atelier', 'the new name');
  use(main);
});
await step('what belongs to the person is on one of its own', async () => {
  await click('More');
  await wait(300);
  await ui.shot('people-menu');
  await ui.key('Escape', 'Escape', 27);
  for (const page of ['Look', 'Apps', 'Browser', 'Your cloud', 'Backup and sharing', 'Help and updates']) { await prefs(page); await wait(150); assert.ok(await fits(), page); await ui.shot(`people-prefs-${page.split(' ')[0].toLowerCase()}`); }
  await prefs('You');
  await says('Hello, Ada');
  await wait(400);
  await ui.shot('people-you');
  await write('my-name', 'Grace');
  await ui.key('Enter', 'Enter', 13);
  await until(async () => state().me.name === 'Grace', 'the name');
  back();
  await prefs('Your cloud', 'Connect: Sync');
  await until(() => ui.run(`Boolean(document.querySelector('.panel.sync'))`), 'the sync');
  await ui.run(`document.querySelector('.panel.sync').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
});
await step('a search finds every setting, and goes to it', async () => {
  await prefs('You');
  const lost = await ui.run(`(async () => {
    const lost = [], box = () => document.querySelector('.prefs_ input[type=search]');
    // A busy computer may take its time
    const comes = async (so) => { for (let i = 0; i < 100; i++) { if (so()) return true; await new Promise((r) => setTimeout(r, 20)); } return false; };
    for (const [id, name] of ${JSON.stringify(Object.entries(SETTINGS).map(([id, x]) => [id, x.name]))}) {
      box().value = name; box().dispatchEvent(new Event('input', { bubbles: true }));
      await comes(() => document.querySelector('[aria-label="Found in the settings"] .p-says b')?.textContent === name);
      box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      const there = () => { const row = document.querySelector('[data-set="' + id + '"]'), at = row?.getBoundingClientRect(); return row?.classList.contains('p-found') && at.bottom > 0 && at.top < innerHeight && !box().value; };
      if (!(await comes(there))) lost.push(name);
    }
    return lost;
  })()`);
  assert.deepEqual(lost, []);
  await ui.run(`document.querySelector('.prefs_ input[type=search]').focus()`);
  await ui.type('sleep');
  await until(() => ui.run(`document.querySelector('.p-says b')?.textContent === 'Sleep apps not in view'`), 'what was found');
  await ui.shot('people-prefs-found');
});
await step('the settings float: they can be moved and made larger, and are over the app that they change', async () => {
  const size = () => ui.run('[innerWidth, innerHeight, screenX]');
  const [w, h] = await size();
  const pull = async (sel, x, y) => { const [a, b] = await ui.run(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await ui.mouse('mousePressed', a, b); await ui.mouse('mouseMoved', a + x, b + y); await ui.mouse('mouseReleased', a + x, b + y); };
  await pull('.grow_', -180, -120);
  await until(async () => { const [x, y] = await size(); return x < w - 100 && y < h - 60; }, 'a smaller one');
  await ui.shot('people-prefs-small');
  assert.ok(await ui.run('document.documentElement.scrollWidth <= innerWidth'));
  await pull('.grow_', 180, 120);
  await until(async () => (await size())[0] > w - 60, 'a larger one');
  back();
  // The same button puts them away, and they come back on the first page
  await click('More');
  await click('Settings of Dockyard');
  await until(async () => !(await targets()).some((t) => t.url.endsWith('#prefs')), 'their end');
});
await step('most settings are changed on the page itself', async () => {
  await prefs('Look');
  await click('Dark');
  await until(async () => state().profiles[0].look.mode === 'dark', 'dark');
  await click('Deep water');
  await until(async () => state().profiles[0].look.blend, 'the gradient');
  await click('Coloured frame');
  await until(async () => state().profiles[0].look.tint === false, 'a plain frame');
  await click('Right');
  await until(async () => state().profiles[0].look.list === 'right', 'the list');
  await click('Put the list and the bars back');
  await until(async () => state().profiles[0].look.list === 'left', 'the list as it was');
  await prefs('Apps');
  await click('Do not disturb');
  await until(async () => state().dnd, 'do not disturb');
  await ui.run(`(() => { const x = document.querySelector('.p-app select'); x.value = '60'; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(async () => state().profiles[0].workspaces.some((w) => w.apps.some((a) => a.sleep === 60)), 'how long it stays awake');
  await prefs('Browser');
  await click('After a week');
  await until(async () => state().browse.days === 7, 'a week');
  await click('Never');
  await until(async () => state().browse.days === 0, 'never');
});
await step('the passwords are a screen, which stays in the bar until it is closed', async () => {
  await prefs('You', 'Set up: Passwords');
  await until(async () => !(await targets()).some((t) => t.url.endsWith('#prefs')), 'the settings to make room');
  await says('Keep your passwords here');
  await wait(300);
  await ui.shot('people-pass');
  assert.ok(await ui.run(`Boolean(document.querySelector('.screen.whole_ .pass_')) && !document.querySelector('[role=dialog]')`));
  await click('Home');
  assert.ok(await ui.run(`Boolean(document.querySelector('.pins .live_[aria-label^="Passwords"]'))`), 'its dot');
  await click('Passwords, open');
  await says('Keep your passwords here');
  await click('Close Passwords');
  await until(() => ui.run(`!document.querySelector('.pins .live_')`), 'the dot to go');
});
one.close(); two.close();
await finish();
