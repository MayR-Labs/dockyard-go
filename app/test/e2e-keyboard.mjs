// Who has the keyboard: node test/e2e-keyboard.mjs <Electron itself> dist
// (it asks from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { at, begin, click, deep, finish, isUi, Line, site, start, step, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
s.profiles[0].workspaces[0].apps[1].sleep = 0; // it loads a moment after the window opens
begin(s);
await start({}, ['--inspect=0']);
use(await Line.to(isUi));
await ui.ready();
const holds = () => deep(`electron.webContents.getAllWebContents().filter((x) => x.isFocused()).map((x) => x.getURL()).join()`);
const has = (url, what) => until(async () => (await holds()) === url, `the keyboard for ${what}`).catch(async (e) => { throw new Error(`${e.message}. It has “${await holds()}”`); });
const loads = () => deep(`electron.webContents.getAllWebContents().filter((x) => x.getURL().startsWith('http') && !x.isLoading()).length`);

await step('an app that loads in the background leaves the keyboard where somebody types', async () => {
  await deep(`(electron.app.focus({ steal: true }), electron.BaseWindow.getAllWindows()[0].focus(), true)`);
  await click('Go to, find or do anything');
  await until(() => ui.run(`document.activeElement?.matches('input')`), 'the field');
  await until(async () => (await loads()) === 2, 'the app in the background');
  await wait(300); // it would take it a moment later
  assert.ok((await holds()).endsWith('/index.html'), await holds());
  await ui.key('Escape', 'Escape', 27);
});
await step('an app that somebody opens has it, and so has what they go to', async () => {
  await has(one.url, 'the first app');
  await click('App 3, other');
  await has(two.url, 'the other app');
  await click('App 2, second');
  await has(one.url, 'one that was loaded already');
  await click('Open a page');
  await until(() => ui.run(`document.activeElement?.matches('input')`), 'the field for an address');
  await ui.type(`${two.url}?typed`);
  await until(() => ui.run(`document.activeElement.value.endsWith('?typed')`), 'the address');
  await ui.key('Enter', 'Enter', 13);
  await has(`${two.url}?typed`, 'the address');
  const page = await Line.to(at(`${two.url}?typed`));
  await page.run(`void (location.href = '/?next')`);
  await has(`${two.url}?next`, 'the next page');
});
one.close();
two.close();
await finish();
