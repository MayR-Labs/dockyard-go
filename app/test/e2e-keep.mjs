// Sharing, backups and what is there after a restart: node test/e2e-keep.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { apps, at, begin, click, finish, give, home, isUi, Line, prefs, saved, site, start, state, step, stop, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
use(await Line.to(isUi));
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
await step('two apps of one site are signed in, and a second profile has a window', async () => {
  for (const [id, who] of [['appapp01', 'first'], ['appapp02', 'second']]) {
    const before = new Set((await targets()).filter(at(one.url)).map((t) => t.id));
    await ui.run(`dockyard.act('openApp', '${id}')`);
    const l = id === 'appapp01' ? await Line.to(at(one.url)) : await Line.to((t) => at(one.url)(t) && !before.has(t.id));
    await l.ready();
    await l.run(`(document.cookie = 'login=${who};max-age=9999', 1)`);
  }
  await ui.run(`dockyard.act('addProfile', 'Studio')`);
  await saved((s) => s.windows.length === 2, 'its window');
});
await step('a workspace goes into a file for somebody else, and comes back without the logins', async () => {
  const from = state().profiles[0].workspaces[0];
  await prefs('Backup and sharing', 'Share this workspace');
  await click('Save the file');
  const file = path.join(home, 'Downloads', `${from.name}.dockyard.json`);
  await until(async () => fs.existsSync(file), 'the file');
  const text = fs.readFileSync(file, 'utf8');
  for (const a of from.apps) assert.ok(!text.includes(a.login), 'no login is in it');
  await prefs('Backup and sharing', 'Open a shared workspace');
  await give('#shared-file', path.basename(file), file);
  await ui.shot('shared');
  await click('Add the workspace');
  await saved((s) => s.profiles[0].workspaces.filter((w) => w.name === from.name).length === 2, 'the workspace');
  const made = state().profiles[0].workspaces.at(-1);
  assert.deepEqual(made.apps.map((a) => a.url), from.apps.map((a) => a.url));
  assert.ok(!made.apps.some((a) => from.apps.some((b) => a.login === b.login || a.id === b.id)));
});
await step('a locked backup brings everything back, also the logins', async () => {
  const s = state();
  const signed = s.profiles[0].workspaces[0].apps[0];
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(signed.id)})`);
  await until(() => ui.run(`document.querySelector('[data-page]')?.dataset.page === ${JSON.stringify(signed.id)}`), 'the app');
  let page;
  for (const t of (await targets()).filter(at(signed.url))) { const l = await Line.to((x) => x.id === t.id); await l.ready(); if ((await l.run('document.cookie')).includes('login=first')) page = l; }
  await page.run(`(document.cookie = 'kept=yes; max-age=9999; path=/', 1)`);
  await ui.run(`dockyard.act('saveJots', ${JSON.stringify(s.profiles[0].workspaces[0].id)}, [{ id: 'jotjot001', text: 'before the backup', at: 1 }])`);
  await prefs('Backup and sharing', 'Backup');
  await until(() => ui.run(`document.activeElement?.id === 'b-one'`), 'the password');
  const password = 'only for this test';
  await ui.type(password);
  await ui.run(`document.querySelector('#b-two').focus()`);
  await ui.type(password);
  await ui.run(`document.querySelector('.item input').click()`);
  await click('Save the backup');
  const dir = path.join(home, 'Downloads');
  const name = await until(async () => fs.readdirSync(dir).find((f) => f.endsWith('.dockyard-backup')), 'the backup', 20_000);
  assert.ok(!fs.readFileSync(path.join(dir, name)).includes('before the backup'));

  await page.run(`(document.cookie = 'kept=; max-age=0; path=/', 1)`);
  await ui.run(`dockyard.act('saveJots', ${JSON.stringify(s.profiles[0].workspaces[0].id)}, [])`);
  await ui.run(`dockyard.act('addWorkspace', 'After the backup')`);
  await saved((x) => x.profiles[0].workspaces.some((w) => w.name === 'After the backup'), 'the change');
  await prefs('Backup and sharing', 'Backup');
  await click('Bring one back');
  await give('#backup-file', name, path.join(dir, name));
  const tell = async (word) => { await ui.run(`(document.querySelector('#b-open').focus(), document.querySelector('#b-open').select(), 1)`); await ui.type(word); await click('Look inside'); };
  await tell('not the password');
  await until(async () => (await text()).includes('That is not its password'), 'the no');
  await tell(password);
  await until(async () => (await text()).includes('This replaces what is in Dockyard now'), 'what is in it');
  await ui.shot('restore');
  const old = new Set((await targets()).filter(isUi).map((t) => t.id));
  await click('Replace everything');
  await saved((x) => !x.profiles[0].workspaces.some((w) => w.name === 'After the backup'), 'the state from before');
  ui.ws.close();
  // Those from before are still there for a moment
  await until(async () => { const now = (await targets()).filter(isUi); return now.length === state().windows.length && !now.some((t) => old.has(t.id)); }, 'the new windows');
  for (const t of (await targets()).filter(isUi)) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (await l.run(`document.body.innerText.includes('second')`)) use(l);
  }
  assert.equal(state().profiles[0].workspaces[0].jots[0]?.text, 'before the backup');
  assert.ok(fs.readdirSync(home).some((f) => f.includes('.before-restore-')));
  page = await Line.to(at(signed.url));
  await page.ready();
  assert.match(await page.run('document.cookie'), /kept=yes/);
});
await step('logins and windows are there after a restart', async () => {
  await ui.run(`dockyard.act('openWorkspace', ${JSON.stringify(state().profiles[0].workspaces[0].id)})`);
  await wait(600);
  await stop();
  await start();
  await until(async () => (await targets()).filter(isUi).length === 2, 'both windows');
  const s = state();
  assert.equal(apps(s).length, 6);
  for (const t of (await targets()).filter(isUi)) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (await l.run(`document.body.innerText.includes('second')`)) use(l);
  }
  for (const [label, cookie] of [['first', 'login=first'], ['second', 'login=second']]) {
    const x = apps(s).find((y) => y.label === label);
    await ui.run(`dockyard.act('openApp', ${JSON.stringify(x.id)})`);
    await until(async () => {
      for (const t of (await targets()).filter(at(one.url))) if ((await (await Line.to((y) => y.id === t.id)).run('document.cookie')).split('; ').includes(cookie)) return true;
      return false;
    }, `${label} signed in`);
  }
});
one.close();
two.close();
await finish();
