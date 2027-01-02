// Two Dockyards and one database: DOCKYARD_TEST_DB="postgresql://…" node test/e2e-sync.mjs <Electron itself> dist
// (not the Dockyard that was made with it: that one lets no debugger in, and a question of the system has to be answered here)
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
await Promise.all([desk.start(), lap.start({}, ['--inspect=0'])]);
await lap.yes();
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
const pass = async (who) => { const l = await good(act(who, 'passList')); return Object.fromEntries(await Promise.all(l.map(async (x) => [`${x.user}${x.other ? ' (other)' : ''}`, (await good(act(who, 'passOne', x.id))).password]))); };
const entry = (user, password) => ({ site: 'https://github.com/login', login: '', user, password, note: '' });
await step('passwords get the password of the sync, and the other computer had some of its own', async () => {
  assert.match((await act(desk, 'passMake', 'quite another one')).error, /isn’t the password of your sync/);
  assert.equal((await act(desk, 'syncState')).state, 'idle');
  const { recovery } = await good(act(desk, 'passMake', word));
  assert.notEqual(recovery, kept);
  kept = recovery;
  await good(act(desk, 'passAdd', entry('ada', 'desk-secret-1')));
  await good(act(lap, 'passMake', 'only of the laptop'));
  await good(act(lap, 'passAdd', entry('eve', 'lap-secret-1')));
  await wait(200);
  await act(desk, 'syncNow');
});
await step('another one gets everything with the password, and its window goes on with that', async () => {
  const there = await good(act(lap, 'syncLook', url));
  assert.deepEqual([there.is, there.hint], ['dockyard', 'Four words']);
  assert.match((await act(lap, 'syncEnter', 'wrong password')).error, /isn’t the password/);
  const what = await good(act(lap, 'syncEnter', word));
  assert.deepEqual([what.profiles, what.apps, what.passwords, what.here], [['Personal'], 3, 1, false]);
  await act(lap, 'syncJoin', 'replace', 'Laptop', false).catch(() => {}); // the window makes way for another
  lap.use(await until(async () => { const l = await lap.Line.to(lap.isUi); return (await l.run(`document.querySelectorAll('.list [data-sort]').length === 3`)) && l; }, 'its apps in a new window'));
  assert.equal(lap.state().welcomed, true);
  assert.deepEqual(first(lap).apps.map((a) => a.id), first(desk).apps.map((a) => a.id));
  assert.ok(fs.readdirSync(lap.home).some((f) => f.includes('before-sync')), 'a copy of what was here');
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncDevices')).length === 2), 'both computers on the list');
});
await step('the passwords of both are at both, and open with the one of the sync', async () => {
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), Object.keys(await pass(desk)).length === 2), 'two at the desk');
  await act(lap, 'passLock');
  assert.equal((await act(lap, 'passUnlock', 'only of the laptop')).code, 'wrong');
  await good(act(lap, 'passUnlock', word));
  for (const who of [desk, lap]) assert.deepEqual(await pass(who), { ada: 'desk-secret-1', eve: 'lap-secret-1' });
  await act(desk, 'passLock');
  await good(act(desk, 'passUnlock', kept.toLowerCase()));
});
await step('changed at both ends at once, none is lost, and one that is deleted is gone at both', async () => {
  const [a, e] = ['ada', 'eve'].map((u) => act(desk, 'passList').then((l) => l.find((x) => x.user === u).id));
  await Promise.all([act(desk, 'passChange', await a, { password: 'desk-secret-2' }), act(lap, 'passChange', await a, { password: 'lap-secret-2' })].map(good));
  await until(async () => { await act(desk, 'syncNow'); await act(lap, 'syncNow'); const [x, y] = [await pass(desk), await pass(lap)]; return JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort()) && ['desk-secret-2', 'lap-secret-2'].every((p) => Object.values(x).includes(p)); }, 'both of them at both');
  // Locked, it still carries what the other did
  await act(desk, 'passLock');
  await good(act(lap, 'passChange', await e, { password: 'lap-secret-3' }));
  await wait(200);
  await act(lap, 'syncNow');
  await act(desk, 'syncNow');
  await good(act(desk, 'passUnlock', word));
  assert.equal((await pass(desk)).eve, 'lap-secret-3');
});
await step('what is done at one is soon at the other, while its pages stay open', async () => {
  const w = first(desk).id;
  await lap.ui.run(`document.querySelector('.list [data-sort]:nth-child(2) button')?.click()`);
  const page = await until(async () => (await lap.targets()).find((t) => t.url.startsWith(one.url)), 'an open page');
  await act(desk, 'renameWorkspace', w, 'Morning');
  await act(desk, 'saveHome', w, { tasks: [{ id: 'tasktask1', text: 'Buy rope', done: false }] });
  await act(desk, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one', at: 1 }], []);
  await wait(300);
  await act(desk, 'syncNow');
  await act(lap, 'syncNow');
  await both((x) => x.name === 'Morning' && x.home.tasks.length === 1 && x.jots.length === 1, 'the name, the task and the note');
  await until(async () => (await lap.text()).includes('Morning'), 'the name in the window');
  assert.ok((await lap.targets()).some((t) => t.id === page.id), 'the same page');
});
await step('notes that are written on at both ends stay, also with an old list in the window', async () => {
  const w = first(desk).id;
  const had = first(lap).jots;
  await act(desk, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one, desk', at: 2 }, { id: 'notenote2', title: 'New', text: 'from the desk', at: 2 }], had);
  await wait(200);
  await act(desk, 'syncNow');
  await act(lap, 'syncNow');
  // The window of the laptop hasn't asked again, and saves the list that it had
  await act(lap, 'saveJots', w, [{ id: 'notenote1', title: 'Plan', text: 'one, laptop', at: 3 }], had);
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), first(desk).jots.length >= 2 && JSON.stringify(first(desk).jots) === JSON.stringify(first(lap).jots)), 'the same notes at both');
  assert.ok(first(desk).jots.some((j) => j.text === 'from the desk'));
  for (const text of ['one, laptop', 'one, desk']) assert.ok(first(desk).jots.some((j) => j.text === text), text);
  // And when somebody types while the database is still being asked
  const now = first(lap).jots;
  const typed = (more) => now.map((j) => (j.id === 'notenote2' ? { ...j, text: `from the desk${more}` } : j));
  await act(desk, 'saveJots', w, typed(', more'), now);
  await wait(200);
  await act(desk, 'syncNow');
  await lap.ui.run(`void dockyard.act('syncNow'); dockyard.act('saveJots', ${JSON.stringify(w)}, ${JSON.stringify(typed(', and typed'))}, ${JSON.stringify(now)})`);
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), JSON.stringify(first(desk).jots) === JSON.stringify(first(lap).jots) && ['from the desk, more', 'from the desk, and typed'].every((x) => first(desk).jots.some((j) => j.text === x))), 'both texts at both');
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
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), await act(desk, 'passLock'), /changed (it )?on another computer/.test((await act(desk, 'passUnlock', word)).error)), 'the new password here too');
  await good(act(desk, 'passUnlock', 'another good one'));
  await act(lap, 'passLock');
  assert.match((await act(lap, 'syncPassword', 'a third good one', '')).error, /Unlock your passwords first/);
  await good(act(lap, 'passUnlock', 'another good one'));
  await act(desk, 'renameWorkspace', first(desk).id, 'Noon');
  await wait(200);
  await act(desk, 'syncNow');
  await act(lap, 'syncNow');
  await both((x) => x.name === 'Noon', 'the new name');
  const { recovery } = await good(act(lap, 'syncRenew', 'a third good one', ''));
  assert.notEqual(recovery, kept);
  await act(desk, 'renameWorkspace', first(desk).id, 'Night');
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncState')).state === 'password'), 'it asks for the password');
  assert.match((await act(desk, 'syncUnlock', word)).error, /isn’t the password/);
  await good(act(desk, 'syncUnlock', recovery.toLowerCase()));
  await until(async () => (await act(lap, 'syncNow'), first(lap).name === 'Night'), 'what was done in the meantime');
  await until(async () => (await act(desk, 'syncNow'), await act(desk, 'passLock'), (await act(desk, 'passUnlock', 'a third good one')) === true), 'the passwords with the new one');
  assert.equal((await pass(desk)).eve, 'lap-secret-3');
  assert.equal((await act(desk, 'passState')).stale, false);
});
await step('a lost computer can’t wait for a password: with locked passwords there is a new key too, and they follow', async () => {
  await act(lap, 'passLock');
  await good(act(lap, 'syncRenew', 'a fourth good one', ''));
  assert.equal((await act(lap, 'passState')).stale, true);
  await good(act(lap, 'passUnlock', 'a third good one'));
  assert.match((await act(lap, 'passRenew', 'a third good one')).error, /isn’t the password of your sync/);
  const { recovery } = await good(act(lap, 'passRenew', 'a fourth good one'));
  assert.equal((await act(lap, 'passState')).stale, false);
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncState')).state === 'password'), 'it asks again');
  await good(act(desk, 'syncUnlock', recovery));
  await until(async () => (await act(desk, 'syncNow'), await act(desk, 'passLock'), (await act(desk, 'passUnlock', recovery)) === true), 'one recovery key for both');
  assert.equal((await pass(desk)).eve, 'lap-secret-3');
});
await step('a password that was changed on the side: it says so, and typing that of the sync makes them the same', async () => {
  const apart = async () => Promise.all([desk, lap].map(async (c) => (await act(c, 'passState')).apart));
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), (await apart()).every((x) => x === false)), 'nothing to say after all that was done until here');
  await good(act(desk, 'passPassword', 'only on the side'));
  await until(async () => (await act(desk, 'syncNow'), await act(lap, 'syncNow'), (await apart()).every(Boolean)), 'both to say so');
  await good(act(desk, 'passRenew', 'a fourth good one'));
  await until(async () => (await act(lap, 'syncNow'), await act(lap, 'passLock'), (await act(lap, 'passUnlock', 'a fourth good one')) === true), 'one password again');
  await until(async () => (await act(desk, 'syncNow'), (await apart()).every((x) => x === false)), 'nothing to say any more');
  assert.equal((await pass(lap)).eve, 'lap-secret-3');
});
const { readAddress } = await import('../src/main/sync/address.ts');
const shelf = async () => {
  const a = readAddress(url);
  const load = { postgres: () => import('../src/main/sync/db/postgres.ts'), mysql: () => import('../src/main/sync/db/mysql.ts'), mongo: () => import('../src/main/sync/db/mongo.ts') };
  return (await load[a.kind]()).open(a, null);
};
await step('one that is disconnected and comes back brings what was done on it, and deletes nothing', async () => {
  const w = first(lap).id;
  const [had, tasks] = [first(lap).jots, first(lap).home.tasks];
  await good(act(lap, 'syncLeave', false));
  assert.equal((await act(lap, 'syncState')).state, 'off');
  await act(lap, 'saveJots', w, had.map((j) => (j.id === 'notenote1' ? { ...j, text: 'while away' } : j)), had);
  await act(lap, 'saveHome', w, { tasks: [] }, tasks);
  await act(desk, 'saveJots', w, had.map((j) => (j.id === 'notenote1' ? { ...j, text: 'meanwhile here' } : j)), had);
  await wait(200);
  await act(desk, 'syncNow');
  await good(act(lap, 'syncLook', url));
  await good(act(lap, 'syncEnter', 'a fourth good one'));
  await act(lap, 'syncJoin', 'join', 'Laptop', false);
  await until(async () => (await act(lap, 'syncNow'), await act(desk, 'syncNow'), JSON.stringify(first(desk).jots) === JSON.stringify(first(lap).jots) && ['while away', 'meanwhile here'].every((x) => first(desk).jots.some((j) => j.text === x))), 'both texts at both');
  assert.equal(first(lap).home.tasks.length, 1);
  assert.equal((await act(desk, 'syncDevices')).length, 2);
});
await step('a database that was put back is noticed, and what it lost goes back to it', async () => {
  const s = await shelf();
  const [v, rows, all] = [await s.look(), await s.since(0), await s.devices()];
  await act(desk, 'renameWorkspace', first(desk).id, 'After the copy');
  await wait(200);
  await act(desk, 'syncNow');
  await until(async () => (await act(lap, 'syncNow'), first(lap).name === 'After the copy'), 'the name at both');
  const later = await s.look();
  assert.equal(await s.renew(v, later, rows, all), true);
  // Somebody wrote on, so that its number alone says nothing
  for (let i = v.seq; i <= later.seq; i++) assert.equal(await s.put(v.epoch, [{ id: `odd${i}`, rev: 1, body: Buffer.from('odd') }]), true);
  await s.close();
  for (const who of [desk, lap]) {
    await until(async () => (await act(who, 'syncNow'), (await act(who, 'syncState')).state === 'older'), 'that it is an older one');
    await good(act(who, 'syncAgain'));
    assert.equal((await act(who, 'syncState')).state, 'idle');
  }
  const t = await shelf();
  assert.ok((await t.look()).seq > later.seq + 1, 'what was lost is there again');
  await t.close();
  await both((x) => x.name === 'After the copy', 'the name');
});
await step('also when only the last thing that this computer did is missing', async () => {
  const s = await shelf();
  const [v, rows, all] = [await s.look(), await s.since(0), await s.devices()];
  await act(desk, 'renameWorkspace', first(desk).id, 'The very last');
  await wait(200);
  await act(desk, 'syncNow');
  const later = await s.look();
  assert.ok(later.seq > v.seq);
  assert.equal(await s.renew(v, later, rows, all), true);
  await s.close();
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncState')).state === 'older'), 'that it is an older one');
  await good(act(desk, 'syncAgain'));
  await until(async () => { await act(lap, 'syncNow'); if ((await act(lap, 'syncState')).state === 'older') await act(lap, 'syncAgain'); return first(lap).name === 'The very last'; }, 'the name at the other');
});
await step('a new key can’t be taken back for an old one', async () => {
  const s = await shelf();
  const [v, rows, all] = [await s.look(), await s.since(0), await s.devices()];
  await good(act(lap, 'syncRenew', 'the fourth good one', ''));
  await good(act(desk, 'syncUnlock', 'the fourth good one'));
  await until(async () => (await act(desk, 'syncState')).state === 'idle', 'both have the new one');
  const now = await s.look();
  assert.equal(await s.renew({ ...v, seq: now.seq + 5 }, now, rows, all), true);
  await until(async () => (await act(desk, 'syncNow'), (await act(desk, 'syncState')).state === 'older'), 'that it is an older one');
  assert.match((await act(desk, 'syncAgain')).error, /before its key was a new one/);
  assert.match((await act(desk, 'syncUnlock', 'a fourth good one')).error, /before its key was a new one/);
  // As it was, for the steps after this
  await s.destroy();
  await s.create({ ...now, seq: 0, trail: '' });
  await s.close();
  for (const who of [desk, lap]) {
    await until(async () => (await act(who, 'syncNow'), ['older', 'idle'].includes((await act(who, 'syncState')).state)), 'an answer');
    await good(act(who, 'syncAgain'));
  }
  await until(async () => (await act(desk, 'syncNow'), (await act(lap, 'syncNow')), (await act(desk, 'syncDevices')).length === 2), 'both go on');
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
await step('the keys of a storage are at both, also after a new key, and a file of one opens at the other', async () => {
  const { KEY, storage } = await import('./storage.mjs');
  const bucket = await storage();
  // What the window is told, each time that something changes
  for (const who of [desk, lap]) await who.ui.run('(dockyard.onView((v) => { window.cloudy = v.cloud; }), true)');
  const cloud = (who) => until(() => who.ui.run('window.cloudy'), 'word of the storage');
  await good(act(desk, 'storageConnect', { provider: 'other', files: { at: bucket.at, region: 'auto', bucket: 'files', ...KEY } }));
  await act(desk, 'syncNow');
  await until(async () => (await act(lap, 'syncNow'), (await cloud(lap)).state === 'on'), 'the storage at the other');
  const room = async (who) => { await act(who, 'storedFile'); return until(async () => { const t = (await who.targets()).find((x) => x.url.startsWith('dockyard-pdf:') && x.url.endsWith('/files.html')); return t && who.Line.to((x) => x.id === t.id); }, 'its files'); };
  const [a, b] = [await room(desk), await room(lap)];
  await until(() => a.run(`document.body.innerText.includes('Nothing is here yet')`), 'an empty page');
  const file = path.join(desk.home, 'From the desk.txt');
  fs.writeFileSync(file, 'read on the laptop');
  for (const kind of ['dragEnter', 'dragOver', 'drop']) await a.send('Input.dispatchDragEvent', { type: kind, x: 500, y: 300, data: { items: [], files: [file], dragOperationsMask: 1 } });
  await until(async () => desk.state().files.length === 1, 'the file in the list');
  const opens = async () => {
    await until(async () => (await act(desk, 'syncNow'), await act(lap, 'syncNow'), b.run(`(() => { const x = [...document.querySelectorAll('.list-f button')].find((y) => y.textContent.includes('From the desk')); x?.click(); return Boolean(x); })()`)), 'it at the laptop');
    await until(() => b.run(`document.querySelector('.look-f pre')?.textContent === 'read on the laptop'`), 'its text');
  };
  await opens();
  // With a new key of the sync, the keys of the storage are locked again with that
  await good(act(desk, 'syncRenew', 'a fifth good one', ''));
  assert.equal((await cloud(desk)).state, 'on');
  await until(async () => (await act(lap, 'syncNow'), (await act(lap, 'syncState')).state === 'password'), 'it asks for the password');
  assert.equal((await cloud(lap)).state, 'shut');
  await good(act(lap, 'syncUnlock', 'a fifth good one'));
  await until(async () => (await act(lap, 'syncNow'), (await cloud(lap)).state === 'on'), 'the storage again');
  await opens();
  const all = Buffer.concat((await (async () => { const s = await shelf(); const r = await s.since(0); await s.close(); return r; })()).map((r) => r.body)).toString('latin1');
  assert.ok(!all.includes(KEY.secret) && !all.includes('From the desk'));
  for (const who of [desk, lap]) assert.ok(!fs.readFileSync(path.join(who.home, 'sync.json'), 'utf8').includes(KEY.secret));
  await bucket.close();
});
// So that the next run finds it empty
await step('the keys of the AI and the addresses for email go along, and each computer chooses what it shares', async () => {
  const file = (who, f) => { try { return JSON.parse(fs.readFileSync(path.join(who.home, f), 'utf8')); } catch { return {}; } };
  const model = { id: 'some-model', name: 'Some model' };
  await good(act(desk, 'aiKeep', { maker: 'claude', key: 'not-a-real-key-1', model }));
  await good(act(desk, 'mailKeep', { kind: 'smtp', name: 'Ada', from: 'ada@example.com', host: 'mail.example.com', port: 465, user: 'ada', secret: 'mail-secret-1', brand: '' }));
  await until(async () => (await act(lap, 'syncNow'), file(lap, 'ai.json').lines?.[0]?.key === 'not-a-real-key-1' && file(lap, 'mail.json').senders?.[0]?.secret === 'mail-secret-1'), 'both at the other');
  for (const who of [desk, lap]) assert.ok(!/not-a-real-key|mail-secret/.test(fs.readFileSync(path.join(who.home, 'sync.json'), 'utf8')), 'the file of the sync has them only locked');
  // A new key for the sync locks them again
  await good(act(desk, 'syncRenew', 'the fifth good one', ''));
  await good(act(lap, 'syncUnlock', 'the fifth good one'));
  await good(act(desk, 'aiKeep', { maker: 'claude', key: 'not-a-real-key-2', model }));
  await until(async () => (await act(lap, 'syncNow'), file(lap, 'ai.json').lines?.[0]?.key === 'not-a-real-key-2'), 'the new one at the other');
  await act(lap, 'aiForget', 'claude');
  await until(async () => (await act(desk, 'syncNow'), file(desk, 'ai.json').lines?.length === 0), 'it is gone at both');
  await good(act(lap, 'syncGoes', 'tasks', false));
  const name = (who) => first(who).home.tasks.map((t) => t.text);
  const was = name(lap);
  await act(desk, 'saveHome', first(desk).id, { tasks: [...first(desk).home.tasks, { id: 'taskofdesk1', text: 'Only for the desk', done: false }] });
  await wait(300);
  await act(desk, 'syncNow');
  await act(lap, 'syncNow');
  await wait(300);
  assert.deepEqual(name(lap), was);
  await good(act(lap, 'syncGoes', 'tasks', true));
  await until(async () => (await act(lap, 'syncNow'), name(lap).includes('Only for the desk')), 'the task at the other after all');
});
await step('it is taken out of the database again', async () => {
  const s = await shelf();
  const all = Buffer.concat((await s.since(0)).map((r) => r.body)).toString('latin1');
  assert.ok(all.length > 1000 && !/Last words|Buy rope|Plan|example|secret-|github/.test(all));
  await s.destroy();
  await s.close();
  await until(async () => (await act(lap, 'syncNow'), (await act(lap, 'syncState')).state === 'gone'), 'word that it is gone');
  assert.equal(first(lap).name, 'Last words', 'and everything is still here');
  assert.equal((await pass(lap)).eve, 'lap-secret-3', 'the passwords too');
});
one.close();
two.close();
await lap.stop();
await desk.finish();
