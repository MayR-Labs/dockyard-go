// The lock of a profile, and the backup that makes itself: node test/e2e-lock.mjs <Electron itself> dist
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { begin, click, deep, finish, home, isUi, Line, saved, site, small, start, state, step, stop, sunk, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
s.profiles[0].workspaces[0].jots = [{ id: 'jotone01', title: 'A secret plan', text: 'x', at: Date.now() }];
begin(s);
const folder = path.join(home, 'My backups');
fs.mkdirSync(folder);
const SIX = 6 * 86_400_000;
fs.writeFileSync(path.join(home, 'weekly.json'), JSON.stringify({ version: 1, since: Date.now() - SIX, asked: 0, never: false, is: null }));
const begin_ = async () => {
  await start({ DOCKYARD_TEST_WEEKLY: '700' }, ['--inspect=0']);
  await deep(`(electron.dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [${JSON.stringify(folder)}] }), electron.dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false }), true)`);
  use(await Line.to(isUi));
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
};
const has = (what) => until(async () => (await text()).includes(what), what);
const fill = async (field, what) => { await until(() => ui.run(`(() => { const x = document.querySelector(${JSON.stringify(field)}); x?.focus(); x?.select(); return x && document.activeElement === x; })()`), field); await ui.type(what); };
const act = (name, ...args) => ui.run(`dockyard.act(${JSON.stringify(name)}, ...${JSON.stringify(args)}).then((x) => ({ ok: x }), (e) => ({ no: String(e) }))`);
/** Which pages can be seen in the window, by what the system says */
const visible = () => deep(`electron.BaseWindow.getAllWindows()[0].contentView.children.filter((x) => x.getVisible() && !x.webContents.getURL().includes('index.html')).length`);
const weekly = () => JSON.parse(fs.readFileSync(path.join(home, 'weekly.json'), 'utf8'));
const files = () => fs.readdirSync(folder);
await begin_();

await step('after five days the weekly backup is offered, and it makes one at once', async () => {
  await has('Back it up every week, by itself?');
  await until(async () => (await visible()) === 1, 'the page');
  await ui.shot('weekly-offer');
  await click('Set it up');
  await click('Choose the folder');
  await has(folder);
  await ui.shot('weekly-setup');
  const fields = await ui.run(`[...document.querySelectorAll('.panel input[type=password]')].map((x) => '#' + x.id)`);
  for (const f of fields) await fill(f, 'correct horse battery');
  await click('Back up every week');
  await has('The first backup is made');
  assert.equal(files().length, 1);
  assert.match(files()[0], /^Dockyard weekly, .+, \d{4}-\d\d-\d\d\.dockyard-backup$/);
  assert.ok(!fs.readFileSync(path.join(folder, files()[0])).includes('secret plan'), 'nobody can read it');
  assert.ok(!(await text()).includes('by itself?'), 'it isn’t offered any more');
});
await step('its password opens it, the next one comes after a week, and what goes wrong is told', async () => {
  const { unseal } = await import('../src/main/backup.ts');
  const { gunzipSync } = await import('node:zlib');
  const inside = await unseal(fs.readFileSync(path.join(folder, files()[0])), 'correct horse battery');
  assert.ok(inside && gunzipSync, 'it opens');
  const text_ = JSON.stringify(inside);
  assert.ok(text_.includes('A secret plan') && !text_.includes('"locks"') && !text_.includes('"tabs"'), 'what is in it');
  await assert.rejects(unseal(fs.readFileSync(path.join(folder, files()[0])), 'correct horse'));
  assert.ok(weekly().is.last > Date.now() - 60_000 && !JSON.stringify(weekly()).includes('horse'), 'the password isn’t kept');
  await stop();
  // As if a week went by, with the disk away
  fs.writeFileSync(path.join(home, 'weekly.json'), JSON.stringify({ ...weekly(), is: { ...weekly().is, last: Date.now() - 10 * 86_400_000, from: 0 } }));
  fs.renameSync(folder, `${folder} away`);
  await begin_();
  await has('The weekly backup doesn’t work');
  await ui.shot('weekly-late');
  assert.ok(!fs.existsSync(folder), 'it makes no folder in its place');
  fs.renameSync(`${folder} away`, folder);
  await until(async () => weekly().is.last > Date.now() - 60_000, 'it is made as soon as it can');
  await until(async () => !(await text()).includes('doesn’t work'), 'the bar goes');
});
let key;
await step('a PIN goes on, and its key is shown once', async () => {
  await click('More');
  await click('Put a lock on this profile');
  await fill('#l-one', '4821');
  await fill('#l-two', '4821');
  await ui.shot('lock-make');
  await click('Put the lock on');
  await has('recovery key');
  key = await until(() => ui.run(`[...document.querySelectorAll('.code_ span')].map((x) => x.textContent).join('-')`), 'the key');
  await ui.shot('lock-key');
  await saved((x) => x.locks.profile01, 'the lock');
  assert.ok(!JSON.stringify(state()).includes('4821'), 'the PIN isn’t kept');
  await ui.run(`document.querySelector('.panel input[type=checkbox]')?.click()`);
  await click('Done').catch(() => click('Go on'));
});
await step('while it is locked nothing of it is there, whatever is asked', async () => {
  await ui.run(`dockyard.act('float', 'jots')`);
  await small('jots');
  await deep(`(() => { const find = (m) => { for (const i of m.items) { if (i.label === 'Lock this profile') return i; const x = i.submenu && find(i.submenu); if (x) return x; } }; find(electron.Menu.getApplicationMenu()).click(); return true; })()`);
  await has('It is locked');
  await wait(300);
  await sunk('jots');
  await ui.shot('lock-locked');
  assert.equal(await visible(), 0, 'no page');
  assert.ok(!(await text()).includes('Main') && !(await text()).includes('App 1'), 'no names');
  for (const [name, ...args] of [['openApp', 'appapp01'], ['search', 'secret'], ['jotsOf', 'spaceone1'], ['endLock', '4821'], ['addProfile', 'x'], ['copyAddress', 'appapp01'], ['showTab', 'x']]) assert.match((await act(name, ...args)).no ?? '', /locked/, name);
  await act('layout', { over: false, panes: [{ id: 'appapp01', rect: { x: 0, y: 0, width: 900, height: 700 } }] });
  assert.equal(await visible(), 0, 'a page can’t be put in front');
});
await step('a backup can’t be brought back over a profile that is locked', async () => {
  await stop();
  const x = state();
  x.profiles.push({ ...structuredClone(x.profiles[0]), id: 'profile02', name: 'Studio' });
  for (const w of x.profiles[1].workspaces) { w.id = w.id.replace('space', 'other'); for (const a of w.apps) { a.id = a.id.replace('app', 'bpp'); a.login = a.login.replace('login', 'mogin'); } }
  x.profiles[1].open = x.profiles[1].workspaces[0].id;
  x.windows = ['profile02'];
  fs.writeFileSync(path.join(home, 'dockyard.json'), JSON.stringify(x));
  await begin_();
  await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the other profile');
  const file = fs.readFileSync(path.join(folder, files()[0])).toString('base64');
  const opened = await ui.run(`dockyard.act('openBackup', Uint8Array.from(atob('${file}'), (c) => c.charCodeAt(0)), 'correct horse battery')`);
  assert.ok(!opened.error, 'it opens');
  assert.match((await act('restore')).ok.error, /Personal is locked/);
  assert.match((await act('backup', 'correct horse battery', false, false)).no, /Personal is locked/);
  await stop();
  const y = state();
  y.profiles.pop();
  y.windows = ['profile01'];
  fs.writeFileSync(path.join(home, 'dockyard.json'), JSON.stringify(y));
  await begin_();
  await has('It is locked');
});
await step('wrong guesses have to wait, and the PIN opens it', async () => {
  for (let i = 0; i < 5; i++) { await fill('.pin_ input', '0000'); await ui.key('Enter', 'Enter', 13, 0, '\r'); await until(async () => state().locks.profile01.wrong > i, `guess ${i + 1} counts, not ${JSON.stringify(state().locks.profile01)} ${await text()}`); await until(() => ui.run(`!document.querySelector('.pin_ input').disabled || document.body.innerText.includes('Too many')`), 'it is ready'); }
  await has('Too many wrong guesses');
  await ui.shot('lock-wait');
  assert.ok((await act('unlock', '4821')).ok.error, 'not even the right one is taken now');
  await stop();
  const x = state();
  assert.ok(x.locks.profile01.until > Date.now(), 'a restart doesn’t help');
  x.locks.profile01.until = 0;
  fs.writeFileSync(path.join(home, 'dockyard.json'), JSON.stringify(x));
  await begin_();
  await has('It is locked');
  assert.equal(await visible(), 0);
  await fill('.pin_ input', '4821');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await until(async () => (await visible()) === 1, 'the page is there again');
  await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
  await saved((x) => x.locks.profile01.wrong === 0, 'the count starts anew');
});
await step('the recovery key opens it too, and takes the lock off', async () => {
  await act('lock');
  await has('It is locked');
  await fill('.pin_ input', key.toLowerCase().replaceAll('-', ' '));
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await until(async () => (await visible()) === 1, 'the page');
  await has('The lock is off');
  await saved((x) => !Object.keys(x.locks).length, 'no lock');
});
await finish();
one.close(); two.close();
