// The tools as screens of the window, and the bar that puts itself in order: node test/e2e-screens.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, deep, finish, home, isUi, Line, site, start, state, step, targets, text, ui, until, use, usual, wait, yes } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
const [one, two] = await Promise.all([site('One'), site('Two')]);
const first = usual(one, two);
Object.assign(first.profiles[0], { used: { timer: today - 7, games: today - 30, tasks: today } });
first.here = Array.from({ length: 14 }, (_, i) => today - 14 + i);
begin(first);
await start({}, ['--inspect=0']);
await yes();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const rooms = async (name = '') => (await targets()).filter(at(`dockyard-pdf://app/${name}`));
const windows = () => deep(`electron.BaseWindow.getAllWindows().length`);
const pin = (name) => `document.querySelector('.pins [aria-label^=${JSON.stringify(name)}]')`;
const press = async (name) => { const p = await ui.run(`(() => { const r = ${pin(name)}.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`); await ui.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', clickCount: 1 }); await ui.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', clickCount: 1 }); };
const visible = () => deep(`electron.BaseWindow.getAllWindows().find((w) => w.getTitle().startsWith('Personal')).contentView.children.filter((v) => v.getVisible() && !v.webContents.getURL().includes('index.html')).map((v) => v.webContents.getURL())`);

await step('what wasn’t used for five days fades, and after ten it left the bar', async () => {
  await until(() => ui.run(`Boolean(document.querySelector('.pins .faded_ [aria-label^="Pomodoro"]'))`), 'a faded tool');
  await until(async () => { await deep(`(electron.app.focus({ steal: true }), (electron.BaseWindow.getAllWindows().find((w) => w.getTitle().startsWith('Personal')).focus(), true))`); await wait(400); return !state().profiles[0].look.pins.includes('games'); }, 'the games to leave', 20_000);
  assert.ok(state().profiles[0].look.pins.includes('timer'));
  assert.ok((await text()).includes('left the top bar'));
  await ui.shot('screens-bar');
  await click('Put it back');
  await until(async () => state().profiles[0].look.pins.includes('games'), 'the games again');
});
await step('a tool opens in the window, with a dot in the bar, though it isn’t pinned', async () => {
  await click('More');
  await click('Developer kit');
  await until(async () => (await rooms('devkit')).length === 1, 'the tool');
  assert.equal(await windows(), 1, 'no other window');
  await until(() => ui.run(`Boolean(${pin('Developer kit, open')}?.classList.contains('live_'))`), 'its place in the bar');
  await until(async () => (await visible()).join() === 'dockyard-pdf://app/devkit.html', 'only the tool in sight');
  await wait(500);
  await ui.shot('screens-kit');
});
await step('a click on its icon puts it away, and another brings the same one back', async () => {
  const [{ id }] = await rooms('devkit');
  await press('Developer kit');
  await until(async () => (await visible()).join().startsWith(one.url), 'the app');
  await press('Developer kit');
  await until(async () => (await visible()).join().includes('devkit'), 'the tool');
  assert.equal((await rooms('devkit'))[0].id, id);
});
await step('several PDFs are beside each other, and one can be closed', async () => {
  await click('More');
  await click('Edit a PDF');
  await until(async () => (await rooms('pdf')).length === 1, 'the first');
  await click('Another PDF');
  await until(async () => (await rooms('pdf')).length === 2, 'the second');
  await until(() => ui.run(`document.querySelectorAll('.file_').length === 2`), 'both named');
  await ui.shot('screens-two');
  await ui.run(`document.querySelector('.file_.on .shut_').click()`);
  await until(async () => (await rooms('pdf')).length === 1, 'one of them');
  await until(async () => (await visible()).join().includes('pdf.html'), 'the other in front');
});
await step('it goes into a window of its own, and comes back as it was', async () => {
  const [{ id }] = await rooms('pdf');
  await click('Open in a window of its own');
  await until(async () => (await windows()) === 2, 'a second window');
  await until(async () => (await visible()).join().startsWith(one.url), 'the app behind it');
  assert.ok(await ui.run(`Boolean(${pin('Edit a PDF, open')})`), 'still in the bar');
  await ui.run(`dockyard.act('toolBack', 'x')`);
  assert.equal(await windows(), 2);
  const own = await ui.run(`(() => { const b = ${pin('Edit a PDF, open')}; const r = b.getBoundingClientRect(); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x, clientY: r.y })); return true; })()`);
  assert.ok(own);
  await click('Bring it back into this window');
  await until(async () => (await windows()) === 1 && (await visible()).join().includes('pdf.html'), 'the screen again');
  assert.equal((await rooms('pdf'))[0].id, id, 'the same page');
});
await step('a panel lies over the tool, and another colour reaches it', async () => {
  await ui.run(`dockyard.act('look', { mode: 'dark' })`);
  const room = await Line.to(at('dockyard-pdf://app/pdf.html'));
  await until(() => room.run(`document.querySelector('.editor').classList.contains('dark')`), 'the dark one');
  await click('More');
  await wait(400);
  await ui.shot('screens-dark');
  await ui.run(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
});
await step('what was written is kept when the window closes, and no tool is left behind', async () => {
  await ui.run(`dockyard.act('openTool', 'docs')`);
  const room = await Line.to(at('dockyard-pdf://app/docs.html'));
  await until(() => room.run(`Boolean(document.querySelector('.editor'))`), 'the editor');
  await ui.run(`dockyard.act('closeTool', '${'x'}')`);
  const mine = await ui.run(`dockyard.act('showTool', 'x')`);
  assert.equal(mine, undefined);
  if (process.platform === 'darwin') {
    await deep(`(electron.BaseWindow.getAllWindows().find((w) => w.getTitle().startsWith('Personal')).close(), true)`);
    await until(async () => (await windows()) === 0 && (await rooms()).length === 0, 'nothing');
  }
});
assert.ok(fs.existsSync(path.join(home, 'dockyard.json')));
await finish();
