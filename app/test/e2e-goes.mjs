// What is synced, and what isn't: node test/e2e-goes.mjs <the program>
// The database isn't there, which changes nothing about what is chosen. Two computers and a real one are in e2e-sync
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { begin, finish, isUi, leave, Line, prefs, site, start, step, stop, text, ui, until, use, usual, home } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
s.profiles[0].workspaces[0].jots = [{ id: 'notenote1', title: 'Plan', text: 'one', at: 1 }];
begin(s);
await start({}, ['--inspect=0']);
use(await Line.to(isUi));
await ui.ready();
const on = (name) => ui.run(`document.querySelector('.p-flip[aria-label=${JSON.stringify(name)}]')?.ariaChecked`);
const flip = (name) => ui.run(`document.querySelector('.p-flip[aria-label=${JSON.stringify(name)}]').click()`);
const kept = () => JSON.parse(fs.readFileSync(path.join(home, 'sync.json'), 'utf8'));

await step('without sync, the settings say what would go along', async () => {
  await prefs('What is synced');
  await until(async () => /Sync is off/.test(await text()), 'that it is off');
  assert.match(await text(), /Always goes along[^]*Never leaves this computer[^]*Being signed in to sites/);
  assert.equal(await ui.run(`[...document.querySelectorAll('.p-flip')].every((b) => b.disabled)`), true);
  await ui.shot('goes-off');
  await leave();
});
await step('each group can be turned off and on again, and it is so after a start', async () => {
  await stop();
  const at = (f, x) => fs.writeFileSync(path.join(home, f), JSON.stringify(x), { mode: 0o600 });
  at('sync-key.json', { url: 'postgresql://nobody:x@127.0.0.1:9/none', trust: null, vault: 'vaultvault01', epoch: 1, key: Buffer.alloc(32, 7).toString('base64'), ask: false, hint: '', recovery: true, listed: true, last: Date.now() });
  at('sync.json', { version: 1, device: 'devicedevice1', computer: 'Desk' });
  await start({}, ['--inspect=0']);
  use(await Line.to(isUi));
  await ui.ready();
  await prefs('What is synced');
  await until(async () => (await on('Notes')) === 'true', 'the notes go along');
  await until(async () => /1 note here/.test(await text()), 'how many there are');
  await ui.shot('goes-on');
  await flip('Notes');
  await until(async () => (await on('Notes')) === 'false' && kept().skip.includes('notes'), 'the notes stay here');
  await until(() => ui.run(`[...document.querySelectorAll('.p-flip')].every((b) => !b.disabled)`), 'the next one');
  await flip('Passwords');
  await until(async () => (await on('Passwords')) === 'false', 'the passwords too');
  await flip('How the window is laid out');
  await until(async () => kept().ownLayout === true, 'the layout');
  assert.match(await text(), /2 things stay on this computer/);
  await ui.shot('goes-some');
  await ui.run(`(document.querySelector('.goes-row').scrollIntoView(), true)`);
  await ui.shot('goes-rest');
  await leave();
  await stop();
  await start({}, ['--inspect=0']);
  use(await Line.to(isUi));
  await ui.ready();
  await prefs('What is synced');
  await until(async () => (await on('Notes')) === 'false' && (await on('Tasks and reminders')) === 'true', 'it is still so');
  await flip('Notes');
  await until(async () => (await on('Notes')) === 'true' && !kept().skip.includes('notes'), 'they go along again');
  assert.equal((await ui.run(`dockyard.act('syncState')`)).skips.join(), 'pass');
  await leave();
});
one.close();
two.close();
await finish();
