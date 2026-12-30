// Two Dockyards and one database: DOCKYARD_TEST_DB="postgresql://…" node test/e2e-sync.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const url = (process.env.DOCKYARD_TEST_DB ?? '').split(/\s+/)[0];
if (!url) {
  console.log('No database to try it with, so this was skipped\nAll good');
  process.exit(0);
}
// Each has its own folder and its own window
const desk = await import('./drive.mjs?desk');
const lap = await import('./drive.mjs?lap');
const { until, wait, site, usual } = desk;
// Each step stands on the one before
const step = async (name, f) => { if (!(await desk.step(name, f))) { await lap.ui?.shot('fail-e2e-sync-lap'); await lap.stop().catch(() => {}); await desk.finish(); } };
let kept = '';

const [one, two] = await Promise.all([site('One'), site('Two')]);
desk.begin(usual(one, two));
await Promise.all([desk.start(), lap.start()]);
desk.use(await desk.Line.to(desk.isUi));
lap.use(await lap.Line.to(lap.isUi));
await Promise.all([desk.ui.ready(), lap.ui.ready()]);
const act = (who, name, ...args) => who.ui.run(`dockyard.act(${[name, ...args].map((x) => JSON.stringify(x)).join(', ')})`);
const good = async (x) => { const r = await x; assert.ok(!r?.error, r?.error); return r; };
const word = 'correct horse battery';
const first = (who) => who.state().profiles[0].workspaces[0];
/** Both have it, and nothing waits */
const both = (f, what) => until(async () => f(first(desk)) && f(first(lap)), what);

await step('one computer makes it, and what is in the database can’t be read', async () => {
  assert.equal((await good(act(desk, 'syncLook', url))).is, 'empty');
  assert.match((await act(desk, 'syncMake', 'short', '', 'Desk')).error, /at least 10/);
  assert.match((await act(desk, 'syncMake', word, 'it is correct horse battery', 'Desk')).error, /gives the password away/);
  const { recovery } = await good(act(desk, 'syncMake', word, 'Four words', 'Desk'));
  assert.match(recovery, /^(\w{4}-){7}\w{4}$/);
  kept = recovery;
  await until(async () => (await act(desk, 'syncDevices')).length === 1, 'the list of computers');
  const files = ['sync.json', 'sync-key.json'].map((f) => fs.statSync(path.join(desk.home, f)));
  if (process.platform !== 'win32') for (const f of files) assert.equal(f.mode & 0o77, 0, 'nobody else on this computer reads it');
});
await step('another one gets everything with the password, and its window goes on with that', async () => {
  const there = await good(act(lap, 'syncLook', url));
  assert.deepEqual([there.is, there.hint], ['dockyard', 'Four words']);
  assert.match((await act(lap, 'syncEnter', 'wrong password')).error, /isn’t the password/);
  const what = await good(act(lap, 'syncEnter', word));
  assert.deepEqual([what.profiles, what.apps, what.here], [['Personal'], 3, false]);
  await act(lap, 'syncJoin', 'replace', 'Laptop', false).catch(() => {}); // the window makes way for another
  lap.use(await until(async () => { const l = await lap.Line.to(lap.isUi); return (await l.run(`document.querySelectorAll('.list [data-sort]').length === 3`)) && l; }, 'its apps in a new window'));
  assert.equal(lap.state().welcomed, true);
  assert.deepEqual(first(lap).apps.map((a) => a.id), first(desk).apps.map((a) => a.id));
  assert.ok(fs.readdirSync(lap.home).some((f) => f.includes('before-sync')), 'a copy of what was here');
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncDevices')).length === 2), 'both computers on the list');
});
await step('what is done at one is soon at the other, while its pages stay open', async () => {
  const w = first(desk).id;
  await lap.ui.run(`document.querySelector('.list [data-sort]:nth-child(2) button')?.click()`);
  const page = await until(async () => (await lap.targets()).find((t) => t.url.startsWith(one.url)), 'an open page');
  await act(desk, 'renameWorkspace', w, 'Morning');
  await act(desk, 'saveHome', w, { tasks: [{ id: 'tasktask1', text: 'Buy rope', done: false }] });
  await act(desk, 'jotsOf', w);
  await act(desk, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one', at: 1 }]);
  await wait(300);
  await act(lap, 'syncNow');
  await both((x) => x.name === 'Morning' && x.home.tasks.length === 1 && x.jots.length === 1, 'the name, the task and the note');
  await until(async () => (await lap.text()).includes('Morning'), 'the name in the window');
  assert.ok((await lap.targets()).some((t) => t.id === page.id), 'the same page');
});
await step('notes that are written on at both ends stay, also with an old list in the window', async () => {
  const w = first(desk).id;
  await act(lap, 'jotsOf', w);
  await act(desk, 'jotsOf', w);
  await act(desk, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one, desk', at: 2 }, { id: 'notenote2', title: 'New', text: 'from the desk', at: 2 }]);
  await wait(200);
  await act(lap, 'syncNow');
  // The window of the laptop hasn't asked again, and saves the list that it had
  await act(lap, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one, laptop', at: 3 }]);
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), first(desk).jots.length >= 2 && JSON.stringify(first(desk).jots) === JSON.stringify(first(lap).jots)), 'the same notes at both');
  assert.ok(first(desk).jots.some((j) => j.text === 'from the desk'));
  assert.ok(first(desk).jots.some((j) => j.text === 'one, laptop'));
});
await step('an app that is deleted at one goes at the other, but its login stays there for a while', async () => {
  const gone = first(desk).apps[1];
  const s = desk.state();
  // The question is a window of the system, so here the app is taken out of the file while Dockyard is closed
  await desk.stop();
  s.profiles[0].workspaces[0].apps.splice(1, 1);
  desk.begin(s);
  await desk.start();
  desk.use(await desk.Line.to(desk.isUi));
  await desk.ui.ready();
  await until(async () => (await act(lap, 'syncNow'), first(lap).apps.length === 2), 'it is gone');
  assert.ok(lap.state().resting[gone.login] > 0);
});
await step('a new password doesn’t disturb the others, and a new key asks them for it', async () => {
  await good(act(lap, 'syncPassword', 'another good one', 'Three words'));
  await good(act(desk, 'syncNow'));
  await act(desk, 'renameWorkspace', first(desk).id, 'Noon');
  await wait(200);
  await act(lap, 'syncNow');
  await both((x) => x.name === 'Noon', 'the new name');
  const { recovery } = await good(act(lap, 'syncRenew', 'a third good one', ''));
  assert.notEqual(recovery, kept);
  await act(desk, 'renameWorkspace', first(desk).id, 'Night');
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncState')).state === 'password'), 'it asks for the password');
  assert.match((await act(desk, 'syncUnlock', word)).error, /isn’t the password/);
  await good(act(desk, 'syncUnlock', recovery.toLowerCase()));
  await until(async () => (await act(lap, 'syncNow'), first(lap).name === 'Night'), 'what was done in the meantime');
});
await step('what was done in the last second goes too when Dockyard ends', async () => {
  await act(desk, 'renameWorkspace', first(desk).id, 'Last words');
  await desk.stop();
  await until(async () => (await act(lap, 'syncNow'), first(lap).name === 'Last words'), 'the last words');
  await desk.start();
  desk.use(await desk.Line.to(desk.isUi));
  await desk.ui.ready();
  await until(async () => (await act(desk, 'syncDevices')).length === 2, 'it goes on after a start');
});
// So that the next run finds it empty
await step('it is taken out of the database again', async () => {
  const { readAddress } = await import('../src/main/sync/address.ts');
  const a = readAddress(url);
  const load = { postgres: () => import('../src/main/sync/db/postgres.ts'), mysql: () => import('../src/main/sync/db/mysql.ts'), mongo: () => import('../src/main/sync/db/mongo.ts') };
  const s = await (await load[a.kind]()).open(a, null);
  const all = Buffer.concat((await s.since(0)).map((r) => r.body)).toString('latin1');
  assert.ok(all.length > 1000 && !/Last words|Buy rope|Plan|example/.test(all));
  await s.destroy();
  await s.close();
  await until(async () => (await act(lap, 'syncNow'), (await act(lap, 'syncState')).state === 'gone'), 'word that it is gone');
  assert.equal(first(lap).name, 'Last words', 'and everything is still here');
});
one.close();
two.close();
await lap.stop();
await desk.finish();
