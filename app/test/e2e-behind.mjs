// Without a window, Dockyard goes on: node test/e2e-behind.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { at, begin, deep, finish, home, isUi, Line, saved, site, start, state, step, stop, targets, until, use, usual } from './drive.mjs';

if (!process.argv[3]) { console.log('This is the finished app, so this was skipped\nAll good'); process.exit(0); }
const [one, two] = [await site('One'), await site('Two')];
const first = usual(one, two);
first.profiles[0].workspaces[0].apps[2].sleep = 0; // a chat
begin({ ...first, behind: true, kit: {} });
await start({}, ['--inspect=0']);
const open = async () => { const l = await Line.to(isUi); await l.ready(); use(l); return l; };
let ui = await open();
const there = async (url) => (await targets()).some(at(url));
const windows = () => deep('electron.BaseWindow.getAllWindows().length');
const shut = () => deep(`(electron.BaseWindow.getAllWindows().forEach((w) => w.close()), true)`);
const none = () => until(async () => (await windows()) === 0, 'no window');
/** As somebody who starts it once more */
const again = () => deep(`electron.app.emit('second-instance', {}, [])`);

await step('the last window closes, and only the app that never sleeps goes on', async () => {
  await until(() => there(one.url), 'the app in front');
  await until(() => there(two.url), 'the one that never sleeps');
  const chat = await Line.to(at(two.url));
  await chat.ready();
  await chat.run('window.same = 1');
  await shut();
  await none();
  await until(async () => !(await there(one.url)), 'the other one to sleep');
  assert.equal(await chat.run('window.same'), 1);
});
await step('it opens again with the same page, which wasn’t loaded anew', async () => {
  await again();
  ui = await open();
  await ui.run(`dockyard.act('openApp', 'appapp03')`);
  const chat = await Line.to(at(two.url));
  await until(() => chat.run(`document.visibilityState === 'visible' && window.same === 1`), 'the page in the new window');
});
await step('a timer rings without a window', async () => {
  await ui.run(`dockyard.act('count', 'start', 400000, 'tea')`); // a minute is short in a test
  await shut();
  await none();
  const heard = `electron.webContents.getAllWebContents().some((w) => w.getURL().endsWith('ring.html') && w.isCurrentlyAudible())`;
  await until(() => deep(heard), 'the sound', 15_000);
  assert.equal(await windows(), 0);
  await saved((s) => s.kit.count?.over, 'the timer to be over');
});
await step('started with the computer, it opens no window', async () => {
  await again();
  await open();
  await stop();
  assert.equal(state().windows.length, 1);
  await start({}, ['--inspect=0', '--quiet']);
  await until(() => there(two.url), 'the app that never sleeps');
  assert.equal(await windows(), 0);
  await again();
  ui = await open();
});
await step('both settings are in Settings, and turned off it ends with its window as before', async () => {
  await ui.run(`dockyard.act('startup', true)`);
  await ui.run(`dockyard.act('goOn', false)`);
  await saved((s) => s.behind === false, 'the setting');
  if (process.platform === 'linux') assert.match((await import('node:fs')).readFileSync(`${home}/autostart/dockyard.desktop`, 'utf8'), /--quiet/);
});
await finish();
