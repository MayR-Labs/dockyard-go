// The number keys, and the numbers that show while ⌘ is held down: node test/e2e-held.mjs <Electron itself> dist
// (Dockyard only hears keys that are sent from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { begin, deep, finish, isUi, Line, saved, site, start, step, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const mac = process.platform === 'darwin';
const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start({}, ['--inspect=0']);
use(await Line.to(isUi));
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
const key = (where, type, keyCode, ...modifiers) => deep(`(electron.webContents.getAllWebContents().find((w) => w.getURL().${where}).sendInputEvent(${JSON.stringify({ type, keyCode, modifiers })}), true)`);
const numbers = (where) => ui.run(`[...document.querySelectorAll('${where} .nth')].map((x) => x.textContent).join()`);
const shows = (where, what) => until(async () => (await numbers(where)) === what, `${what || 'nothing'} on ${where}`);
const [first, held] = mac ? ['Meta', ['meta']] : ['Control', ['control']];

for (const [name, where] of [['the window', `endsWith('/index.html')`], ['the page of an app', `startsWith(${JSON.stringify(one.url)})`]]) {
  await step(`held down in ${name}, the keys show their numbers`, async () => {
    await key(where, 'rawKeyDown', first, ...held);
    await wait(100);
    assert.equal(await numbers('.window'), '', 'not at once');
    await shows('.list', '1,2,3');
    assert.equal(await numbers('.tabs'), '');
    await wait(200);
    await ui.shot('held-apps');
    if (!mac) { await key(where, 'keyUp', first); await shows('.window', ''); }
    await key(where, 'rawKeyDown', 'Alt', 'alt', ...(mac ? held : []));
    await shows('.tabs', '1,2');
    assert.equal(await numbers('.list'), '0', 'home has one too');
    await wait(200);
    await ui.shot('held-workspaces');
    await key(where, 'keyUp', 'Alt', ...(mac ? held : []));
    if (mac) { await shows('.list', '1,2,3'); await key(where, 'keyUp', first); }
    await shows('.window', '');
  });
}
await step('a shortcut that is used at once shows no numbers', async () => {
  const where = `endsWith('/index.html')`;
  await key(where, 'rawKeyDown', first, ...held);
  await key(where, 'rawKeyDown', 'x', ...held);
  await wait(900);
  assert.equal(await numbers('.window'), '');
  await key(where, 'keyUp', first);
});
await step('⌘ and a number opens an app, and with ⌥ a workspace', async () => {
  const press = (keys) => deep(`(() => { const all = (m) => m.items.flatMap((i) => [i, ...(i.submenu ? all(i.submenu) : [])]); const i = all(electron.Menu.getApplicationMenu()).filter((i) => i.accelerator === ${JSON.stringify(keys)}); i[0].click(); return i.length; })()`);
  assert.equal(await press('CmdOrCtrl+2'), 1);
  await saved((s) => s.profiles[0].workspaces[0].open === 'appapp02', 'the second app');
  assert.equal(await ui.run(`document.querySelector('[data-workspace="spacetwo2"]').title`), mac ? '⌥⌘2' : 'Alt+2');
  assert.equal(await press(mac ? 'Cmd+Alt+2' : 'Alt+2'), 1);
  await saved((s) => s.profiles[0].open === 'spacetwo2', 'the second workspace');
});
one.close(); two.close();
await finish();
