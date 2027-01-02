// The small windows that stay over the apps: node test/e2e-float.mjs <Electron itself> dist
// (it looks at how the views lie from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { at, begin, click, deep, finish, isUi, Line, saved, site, small, start, state, step, sunk, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
s.profiles[0].look.pins = ['jots', 'calc', 'games', 'typing'];
for (const a of s.profiles[0].workspaces[0].apps) a.sleep = 0;
begin(s);
await start({}, ['--inspect=0']);
use(await Line.to(isUi));
await ui.ready();
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 1`), 'the page');

/** What lies in the window, from below: `ui`, `page`, or the name of a small one. Only what is in sight */
const layers = () => deep(`electron.BaseWindow.getAllWindows()[0].contentView.children.filter((v) => v.webContents && v.getVisible()).map((v) => { const u = v.webContents.getURL(); return u.includes('/float.html#') ? u.split('#')[1] : u.endsWith('/index.html') ? 'ui' : 'page'; }).join(' ')`);
const lie = (want) => until(async () => (await layers()) === want, want).catch(async () => { throw new Error(`Not “${want}” but “${await layers()}”`); });
const boundsOf = (id) => deep(`electron.BaseWindow.getAllWindows()[0].contentView.children.find((v) => v.webContents?.getURL().endsWith('float.html#${id}')).getBounds()`);

await step('notes and the calculator are open at once, and the app under them can be used', async () => {
  await click('Notes');
  const notes = await small('jots');
  await click('Calculator');
  const calc = await small('calc');
  // The page is over the window itself, so the mouse reaches it, and the two are over the page
  await lie('ui page jots calc');
  const [a, b] = [await boundsOf('jots'), await boundsOf('calc')];
  assert.ok(a.x !== b.x || a.y !== b.y, 'they don’t lie in the same place');
  await notes.run(`[...document.querySelectorAll('button')].find((x) => x.textContent === 'Write the first one').click()`);
  await until(() => notes.run(`document.activeElement?.getAttribute('aria-label') === 'Note'`), 'the note');
  await notes.type('beside the app');
  await saved((x) => x.profiles[0].workspaces[0].jots[0]?.text === 'beside the app', 'the note');
  await notes.shot('float-notes');
  await calc.shot('float-calc');
});
await step('they stay when somebody goes elsewhere: another app, Home, another workspace', async () => {
  await click('App 3, other');
  await Line.to(at(two.url));
  await lie('ui page jots calc');
  await click('Home');
  await until(() => ui.run(`Boolean(document.querySelector('.home'))`), 'Home');
  await lie('ui jots calc');
  await click('Talk');
  await until(async () => (await text()).includes('Add to Talk'), 'the other workspace');
  await lie('ui jots calc');
  const notes = await small('jots');
  assert.equal(await notes.run(`document.querySelector('.notes small').textContent`), 'Main', 'the notes are still those of where they were opened');
  await click('Notes'); // now those of this workspace
  await until(() => notes.run(`document.querySelector('.notes small').textContent === 'Talk'`), 'the notes of this one');
  await click('Main');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 1`), 'the page');
});
await step('what is opened for a moment is over them', async () => {
  await click('Go to, find or do anything');
  await lie('page calc jots ui');
  await ui.key('Escape', 'Escape', 27);
  await lie('ui page calc jots');
});
await step('one is moved by its top, and stays in the window', async () => {
  const calc = await small('calc');
  const was = await boundsOf('calc');
  const pull = (x, y) => calc.run(`(async () => { const t = document.querySelector('.calc > .top'); const e = (type, x, y) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, screenX: x, screenY: y }); const b = document.querySelector('.afloat_'); b.setPointerCapture = () => {}; t.dispatchEvent(e('pointerdown', 500, 500)); b.dispatchEvent(e('pointermove', 500 + ${x}, 500 + ${y})); await new Promise((r) => setTimeout(r, 120)); b.dispatchEvent(e('pointerup', 500 + ${x}, 500 + ${y})); })()`);
  const room = await deep(`electron.BaseWindow.getAllWindows()[0].getContentBounds()`);
  await pull(-60, 20);
  // In a small window there may be less room than that below it
  await until(async () => { const b = await boundsOf('calc'); return b.x === Math.max(8, was.x - 60) && b.y === Math.min(was.y + 20, room.height - was.height - 8) && b.width === was.width; }, 'its new place');
  await lie('ui page jots calc'); // whoever is taken hold of comes to the top
  await pull(-9000, -9000);
  await until(async () => { const b = await boundsOf('calc'); return b.x === 8 && b.y === 60; }, 'the corner');
});
await step('one that shouldn’t stay goes when somebody goes on elsewhere, and that is remembered', async () => {
  const calc = await small('calc');
  assert.equal(await calc.run(`document.querySelector('.pin_').getAttribute('aria-pressed')`), 'true');
  await calc.run(`document.querySelector('.pin_').click()`);
  await saved((x) => x.passing.join() === 'calc', 'the choice');
  await until(() => calc.run(`document.querySelector('.pin_').getAttribute('aria-pressed') === 'false'`), 'the other look');
  // Apps that never sleep load one after the other, and none of them takes the keyboard, which would put it away
  await until(() => deep(`electron.webContents.getAllWebContents().filter((w) => w.getURL().startsWith('http') && !w.isLoading()).length === 3`), 'all three apps');
  await lie('ui page jots calc');
  // As when somebody clicks on the page
  await deep(`(() => { const all = electron.BaseWindow.getAllWindows()[0].contentView.children; all.find((v) => v.webContents?.getURL().startsWith('http')).webContents.emit('focus'); return true; })()`);
  await sunk('calc');
  await lie('ui page jots');
});
await step('a game goes on over an app, and its button closes it', async () => {
  await click('Typing Test');
  const games = await small('games');
  await until(() => games.run(`Boolean(document.querySelector('.typing'))`), 'the typing test');
  await games.shot('float-typing');
  await click('Games'); // the same window, with the others in it
  await until(() => games.run(`Boolean(document.querySelector('.games'))`), 'all of them');
  await click('Games');
  await sunk('games');
});
await step('what one costs, and nothing when it is closed', async () => {
  const count = () => deep(`electron.app.getAppMetrics().filter((x) => x.type === 'Tab').map((x) => Math.round(x.memory.privateBytes ? x.memory.privateBytes / 1024 : x.memory.workingSetSize / 1024))`);
  const before = await count();
  await click('Calculator');
  await small('calc');
  await wait(800);
  const during = await count();
  console.log(`      pages ${before.length} → ${during.length}, MB each: ${during.join(', ')}`);
  await click('Calculator');
  await sunk('calc');
  await until(async () => (await count()).length === before.length, 'as few as before');
});
await step('the button of one that doesn’t stay closes it, also when it is held for a moment', async () => {
  const shown = (on) => until(() => ui.run(`document.querySelector('header [aria-label^="Calculator"]').matches('.on') === ${on}`), on ? 'the calculator in the bar' : 'it put away');
  assert.deepEqual(state().passing, ['calc']);
  await click('Calculator');
  await small('calc');
  await shown(true);
  const [x, y] = await ui.run(`(() => { const r = document.querySelector('header [aria-label^="Calculator"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await ui.mouse('mousePressed', x, y);
  // The window has the keyboard from now on, also where the system gives it to another program
  await deep(`(electron.webContents.getAllWebContents().find((w) => w.getURL().endsWith('/index.html')).emit('focus'), true)`);
  await shown(false);
  await ui.mouse('mouseReleased', x, y);
  await sunk('calc');
});
await step('a tool that is turned off is gone', async () => {
  await ui.run(`dockyard.act('tool', 'jots', false)`);
  await sunk('jots');
});
one.close();
two.close();
await step('Escape closes one from the first moment on', async () => {
  // Pressed as soon as it is drawn, before a person could
  await deep(`(electron.app.once('web-contents-created', (_, wc) => wc.once('dom-ready', () => void wc.executeJavaScript("new MutationObserver((_, o) => { if (!document.querySelector('.afloat_')) return; o.disconnect(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }).observe(document, { childList: true, subtree: true })"))), true)`);
  await click('Calculator');
  await until(() => deep(`electron.webContents.getAllWebContents().some((x) => x.getURL().endsWith('float.html#calc'))`), 'the calculator');
  await sunk('calc');
});
await finish();
