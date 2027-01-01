// Two profiles whose windows were both open when Dockyard ended, such as for an update: node test/e2e-windows.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
// On a Mac, giving the keyboard to a page brings its window to the front. Two windows that each do so whenever they come to
// the front could take it from each other for ever: they flashed, and nobody could click anything.
import assert from 'node:assert/strict';
import { begin, deep, finish, site, start, step, until, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const one = await site('One');
const first = usual(one, one);
const again = (p) => ({ ...p, id: 'profile02', name: 'Work', open: 'spacewrk1', workspaces: [{ id: 'spacewrk1', name: 'Main', open: 'appwrk01', apps: [{ ...p.workspaces[0].apps[0], id: 'appwrk01', login: 'loginwrk' }] }] });
begin({ ...first, profiles: [first.profiles[0], again(first.profiles[0])], windows: ['profile01', 'profile02'] });
await start({}, ['--inspect=0']);

/** How often a window came to the front in this time */
const turns = (ms) => deep(`new Promise((done) => {
  let n = 0;
  const more = () => { n++; };
  const all = electron.BaseWindow.getAllWindows();
  for (const w of all) w.on('focus', more);
  setTimeout(() => { for (const w of all) w.off('focus', more); done(n); }, ${ms});
})`);

await step('two windows that open together leave each other the front', async () => {
  await until(() => deep('electron.BaseWindow.getAllWindows().length === 2'), 'both windows');
  await wait(2000);
  const n = await turns(3000);
  console.log(`      ${n} turns in 3 s`);
  assert.ok(n <= 2, `they took the front from each other ${n} times`);
});
await step('also when somebody goes from one to the other and back at once', async () => {
  const counted = turns(3000);
  await deep(`(() => { const [a, b] = electron.BaseWindow.getAllWindows(); for (let i = 0; i < 5; i++) { a.focus(); b.focus(); } return true; })()`);
  const n = await counted;
  console.log(`      ${n} turns in 3 s`);
  assert.ok(n <= 12, `they took the front from each other ${n} times`);
});
await finish();
