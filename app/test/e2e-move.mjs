// Two Dockyards go from one database to the next: DOCKYARD_TEST_DB="postgresql://… mysql://… mongodb://…" node test/e2e-move.mjs <Electron itself> dist
// It empties all of them
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';

const urls = (process.env.DOCKYARD_TEST_DB ?? '').split(/\s+/).filter(Boolean);
if (urls.length < 3) {
  console.log('No three databases to try it with, so this was skipped\nAll good');
  process.exit(0);
}
const desk = await import('./drive.mjs?desk');
const lap = await import('./drive.mjs?lap');
const { until, wait, site, usual } = desk;
const step = async (name, f) => { if (!(await desk.step(name, f))) { await lap.ui?.shot('fail-e2e-move-lap'); await lap.stop().catch(() => {}); await desk.finish(); } };
const { readAddress } = await import('../src/main/sync/address.ts');
/** With the drivers that the app itself has */
const need = createRequire(path.resolve(process.argv[3], 'main.mjs'));
const shelf = async (url) => { const a = readAddress(url); return need(`./db/${a.kind}.cjs`).open(a, null); };
const inside = async (url, f) => { const s = await shelf(url); try { return await f(s); } finally { await s.close(); } };
for (const url of urls) await inside(url, (s) => s.destroy());

const [one, two] = await Promise.all([site('One'), site('Two')]);
desk.begin(usual(one, two));
await Promise.all([desk.start({}, ['--inspect=0']), lap.start({}, ['--inspect=0'])]);
for (const who of [desk, lap]) { await who.yes(); who.use(await who.Line.to(who.isUi)); await who.ui.ready(); }
const act = (who, name, ...args) => who.ui.run(`dockyard.act(${[name, ...args].map((x) => JSON.stringify(x)).join(', ')})`);
const good = async (x) => { const r = await x; assert.ok(!r?.error, r?.error); return r; };
const says = (who, what) => until(async () => (await who.text()).includes(what), `“${what}”`, 30_000);
const fill = async (who, id, what) => { await until(() => who.ui.run(`Boolean(document.querySelector('${id}'))`), id); await who.ui.run(`(document.querySelector('${id}').focus(), document.querySelector('${id}').select(), true)`); await who.ui.type(what); };
const state = async (who) => act(who, 'syncState');
const name = (who) => who.state().profiles[0].workspaces[0].name;
/** What is done at one comes to the other */
const along = async (from, to, text) => {
  await act(from, 'renameWorkspace', from.state().profiles[0].workspaces[0].id, text);
  await wait(200);
  await until(async () => (await act(from, 'syncNow'), await act(to, 'syncNow'), name(to) === text), text, 20_000);
};
/** Opens Sync in its window */
const sync = async (who) => { await who.ui.key('Escape', 'Escape', 27); await until(() => who.ui.run(`Boolean(document.querySelector('header .search'))`), 'the bar without a message', 20_000); await who.click('Go to, find or do anything'); await until(() => who.ui.run(`document.activeElement?.matches('.palette input')`), 'the field'); await who.ui.type('sync with my'); await until(() => who.ui.run(`document.querySelector('.hit.on')?.innerText.startsWith('Sync with my')`), 'the line'); await who.ui.key('Enter', 'Enter', 13); await until(() => who.ui.run(`Boolean(document.querySelector('.sync'))`), 'the panel'); };
const [word, next] = ['correct horse battery', 'quite another good one'];

await step('two computers have the same in the first one', async () => {
  await good(act(desk, 'syncLook', urls[0]));
  await good(act(desk, 'syncMake', word, 'Four words', 'Desk'));
  await good(act(desk, 'passMake', word));
  await good(act(desk, 'passAdd', { site: 'https://github.com/login', login: '', user: 'ada', password: 'desk-secret-1', note: '' }));
  await until(async () => (await act(desk, 'syncNow'), (await state(desk)).waiting === 0 && (await act(desk, 'syncDevices')).length === 1), 'all of it is there');
  await good(act(lap, 'syncLook', urls[0]));
  await good(act(lap, 'syncEnter', word));
  await act(lap, 'syncJoin', 'replace', 'Laptop', false).catch(() => {});
  lap.use(await until(async () => { const l = await lap.Line.to(lap.isUi); return (await l.run(`document.querySelectorAll('.list [data-sort]').length === 3`)) && l; }, 'its apps in a new window'));
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncDevices')).length === 2), 'both on the list');
  await along(lap, desk, 'Before');
});
let rows = 0;
await step('one of them takes everything to another kind of database, and nothing is lost', async () => {
  await sync(desk);
  await desk.click('Move to a new database');
  await fill(desk, '#s-url', urls[0]);
  await desk.click('Look at it');
  await says(desk, 'There is a Dockyard in that database already');
  await fill(desk, '#s-url', urls[1]);
  await desk.click('Look at it');
  await says(desk, 'is empty, so it can go there');
  await fill(desk, '#s-now', 'not this one at all');
  await desk.click('Move everything');
  await says(desk, 'That isn’t the password');
  assert.equal(await inside(urls[1], (s) => s.look()), null, 'nothing was begun');
  await fill(desk, '#s-now', word);
  await desk.ui.shot('move-1');
  const was = await inside(urls[0], async (s) => ({ v: await s.look(), rows: await s.since(0) }));
  await desk.click('Move everything');
  await says(desk, 'Laptop hasn’t moved yet');
  await desk.ui.shot('move-2');
  const now = await inside(urls[1], async (s) => ({ v: await s.look(), rows: await s.since(0) }));
  assert.deepEqual([now.v.vault, now.v.epoch], [was.v.vault, was.v.epoch]);
  for (const r of was.rows) assert.ok(now.rows.some((x) => x.id === r.id && x.rev >= r.rev), 'each record is there');
  rows = now.rows.length;
  const left = await inside(urls[0], async (s) => ({ v: await s.look(), rows: await s.since(0) }));
  assert.equal(left.v.format, 2);
  assert.ok(left.rows.length > was.rows.length - 1);
  assert.ok(!Buffer.concat(left.rows.map((r) => r.body)).toString('latin1').includes(readAddress(urls[1]).host), 'where it went can’t be read without the key');
});
await step('the other one is told, and follows with one click, also with what it did in the meantime', async () => {
  await act(lap, 'renameWorkspace', lap.state().profiles[0].workspaces[0].id, 'Meanwhile');
  await until(async () => (await act(lap, 'syncNow'), (await state(lap)).state === 'moved'), 'word that it moved');
  assert.match((await act(lap, 'syncLook', urls[0])).is, /^moved$/, 'nobody connects to the old one');
  await sync(lap);
  await says(lap, 'Your Dockyard moved to another database');
  await lap.ui.shot('move-3');
  await lap.click('Go on there');
  await says(lap, 'All your computers are up to date');
  await until(async () => (await act(desk, 'syncNow'), name(desk) === 'Meanwhile'), 'what it did');
  await along(desk, lap, 'After');
  await until(async () => (await act(desk, 'syncNow'), (await state(desk)).old?.waits.length === 0), 'that all are there');
  assert.equal((await act(desk, 'syncDevices')).length, 2);
});
await step('only then the old one is cleared, and the new one goes on', async () => {
  await says(desk, 'All your computers have moved');
  await desk.ui.shot('move-4');
  await desk.click('Clear it…');
  await until(async () => (await state(desk)).old === null, 'it is done');
  assert.equal(await inside(urls[0], (s) => s.look()), null);
  assert.ok((await inside(urls[1], (s) => s.since(0))).length >= rows);
  await along(lap, desk, 'Still here');
});
await step('with a new password the old one doesn’t say where it went, and the address and the password are typed', async () => {
  await sync(desk);
  await desk.click('Move to a new database');
  await fill(desk, '#s-url', urls[2]);
  await desk.click('Look at it');
  await fill(desk, '#s-now', word);
  await desk.click('A new password too');
  await fill(desk, '#s-one', next);
  await fill(desk, '#s-two', next);
  await desk.ui.shot('move-5');
  await desk.click('Move everything');
  await says(desk, 'Your recovery key for');
  const key = await desk.ui.run(`[...document.querySelectorAll('.code_ span')].map((x) => x.textContent).join('-')`);
  await desk.click('Copy');
  await desk.click('I’ve kept it safe');
  await says(desk, 'Laptop hasn’t moved yet');
  await until(async () => (await act(lap, 'syncNow'), (await state(lap)).state === 'moved'), 'word that it moved');
  assert.equal((await state(lap)).there, '');
  await sync(lap);
  await lap.click('Give the address');
  await fill(lap, '#s-url', urls[2]);
  await lap.click('Use this address');
  await until(async () => (await state(lap)).state === 'password', 'it asks for the password');
  assert.match((await act(lap, 'syncUnlock', word)).error, /isn’t the password/);
  await good(act(lap, 'syncUnlock', next));
  await along(lap, desk, 'With a new one');
  await until(async () => (await act(desk, 'syncNow'), (await state(desk)).old?.waits.length === 0), 'that all are there');
  const v = await inside(urls[2], (s) => s.look());
  assert.equal(v.epoch, 2);
  assert.match(key, /^(\w{4}-){7}\w{4}$/);
  await until(async () => { await act(lap, 'syncNow'); await act(lap, 'passLock'); return (await act(lap, 'passUnlock', next)) === true; }, 'the passwords have it too', 20_000);
  const list = await good(act(lap, 'passList'));
  assert.equal((await good(act(lap, 'passOne', list[0].id))).password, 'desk-secret-1');
});
await step('after a start it still knows the old one, and it can be left as it is', async () => {
  await desk.stop();
  await desk.start({}, ['--inspect=0']);
  desk.use(await desk.Line.to(desk.isUi));
  await desk.ui.ready();
  assert.deepEqual((await state(desk)).old?.waits, []);
  await act(desk, 'syncKeepOld');
  assert.equal((await state(desk)).old, null);
  assert.equal((await inside(urls[1], (s) => s.look())).format, 2);
  await along(desk, lap, 'The end');
});
for (const url of urls) await inside(url, (s) => s.destroy());
one.close();
two.close();
await lap.stop();
await desk.finish();
