// The screens of sync, as somebody new sees them, and on a second computer: node test/e2e-join.mjs <the program>
// With DOCKYARD_TEST_DB it goes all the way. Without, it stops where a database is needed
import assert from 'node:assert/strict';

const urls = (process.env.DOCKYARD_TEST_DB ?? '').split(/\s+/).filter(Boolean);
const url = urls[1] ?? urls[0]; // e2e-sync.mjs has the first
const desk = await import('./drive.mjs?desk');
const lap = await import('./drive.mjs?lap');
const { until, wait, site, usual } = desk;
const step = async (name, f) => { if (!(await desk.step(name, f))) { await lap.ui?.shot('fail-e2e-join-lap'); await lap.stop().catch(() => {}); await desk.finish(); } };

const one = await site('One');
desk.begin(usual(one, one));
await Promise.all([desk.start(), lap.start()]);
desk.use(await desk.Line.to(desk.isUi));
lap.use(await lap.Line.to(lap.isUi));
await Promise.all([desk.ui.ready(), lap.ui.ready()]);
const says = (who, what) => until(async () => (await who.text()).includes(what), what, 20_000);
const fill = async (who, field, what) => {
  await until(() => who.ui.run(`(() => { const f = document.querySelector('${field}'); f?.focus(); f?.select(); return document.activeElement === f && Boolean(f); })()`), field);
  await who.ui.type(what);
};
const seen = async (who, name) => { await wait(700); await who.ui.shot(name); };
const word = 'correct horse battery';
let key = '';

await step('sync says what it is, where a database comes from, and what is wrong with an address', async () => {
  await desk.prefs('Your cloud', 'Connect: Sync');
  await says(desk, 'Your data. Your database. Your key.');
  await seen(desk, 'sync-1');
  await desk.click('Choose my database');
  await says(desk, 'Neon');
  await seen(desk, 'sync-2');
  await desk.click('Supabase');
  await says(desk, 'Session pooler');
  await seen(desk, 'sync-3');
  await fill(desk, '#s-url', 'hello');
  await desk.click('Connect');
  await until(() => desk.ui.run(`Boolean(document.querySelector('.panel [role=alert]')?.textContent)`), 'what is wrong');
  await fill(desk, '#s-url', 'postgresql://a:b@127.0.0.1:1/x');
  await desk.click('Connect');
  await until(() => desk.ui.run(`!document.querySelector('.panel form button.main').disabled && Boolean(document.querySelector('.panel [role=alert]')?.textContent)`), 'that nobody is there');
  await seen(desk, 'sync-4');
});
await step('somebody who has a Dockyard already says so on the first screen, and can go back', async () => {
  await lap.click('I already use Dockyard');
  await says(lap, 'Welcome back');
  await until(() => lap.ui.run(`document.activeElement?.id === 's-url' || document.activeElement?.tagName === 'H2'`), 'something to begin with');
  await seen(lap, 'join-1');
  await lap.click('Back');
  await says(lap, 'Hello, and welcome to Dockyard');
});
if (url) {
  await step('the first computer locks it, and keeps the recovery key', async () => {
    await fill(desk, '#s-url', url);
    await desk.click('Connect');
    await says(desk, 'Now lock it');
    await fill(desk, '#s-one', word);
    await fill(desk, '#s-two', word);
    await fill(desk, '#s-hint', 'Four words');
    await fill(desk, '#s-computer', 'Desk');
    await seen(desk, 'sync-5');
    await desk.click('Lock it and connect');
    await says(desk, 'Your recovery key for');
    key = await desk.ui.run(`[...document.querySelectorAll('.code_ span')].map((x) => x.textContent).join('-')`);
    assert.match(key, /^(\w{4}-){7}\w{4}$/);
    await desk.ui.key('Escape', 'Escape', 27);
    await says(desk, 'Your recovery key for');
    await seen(desk, 'sync-6');
    await desk.click('Copy');
    await desk.click('I’ve kept it safe');
    await says(desk, 'All your computers are up to date');
    await until(async () => (await desk.text()).includes('This one'), 'this computer');
    await seen(desk, 'sync-7');
  });
  await step('the second one gets it all from its first screen, with the recovery key', async () => {
    await lap.click('I already use Dockyard');
    await fill(lap, '#s-url', url);
    await lap.click('Connect');
    await says(lap, 'Your hint: Four words');
    await fill(lap, '#s-word', 'not this one');
    await lap.click('Open it');
    await says(lap, 'That isn’t the password');
    await seen(lap, 'join-2');
    await fill(lap, '#s-word', key.toLowerCase());
    await lap.click('Open it');
    await says(lap, 'It’s all there');
    assert.ok((await lap.text()).includes('Personal, with 3 apps'));
    assert.equal(await lap.ui.run(`document.querySelectorAll('.either_').length`), 0, 'nothing here to keep');
    await fill(lap, '#s-computer', 'Laptop');
    await seen(lap, 'join-3');
    await lap.click('Bring it here');
    lap.use(await until(async () => { const l = await lap.Line.to(lap.isUi); return (await l.run(`document.querySelectorAll('.list [data-sort]').length === 3`)) && l; }, 'its apps', 20_000));
    await seen(lap, 'join-4');
  });
  await step('every screen of a connected computer opens and closes', async () => {
    await desk.click('Sync now');
    await says(desk, 'Laptop');
    await seen(desk, 'sync-8');
    for (const [what, text] of [['Add a computer', 'Copy the address'], ['Change the password', 'The same password again'], ['New recovery key', 'stops working'], ['Move to a new database', 'Look at it'], ['Another address', 'Use this address'], ['I lost a computer', 'Lock everything again'], ['Stop syncing', 'Delete it from the database']]) {
      await desk.click(what);
      await says(desk, text);
      await seen(desk, `sync-${what.toLowerCase().replaceAll(' ', '-')}`);
      await desk.click('Sync');
      await says(desk, 'Your computers');
    }
    await desk.click('Change the password');
    await fill(desk, '#s-one', 'another good one');
    await fill(desk, '#s-two', 'another good one');
    await desk.click('Change the password');
    await says(desk, 'The password is changed');
    await desk.click('Ask for my password at every start');
    await until(() => desk.ui.run(`dockyard.act('syncState').then((s) => s.ask)`), 'that it asks');
  });
  await step('after a start it asks for the password, and the window says so by itself', async () => {
    await desk.stop();
    await desk.start();
    desk.use(await desk.Line.to(desk.isUi));
    await desk.ui.ready();
    await until(() => desk.ui.run(`Boolean(document.querySelector('[aria-label=More] .dot'))`), 'the dot');
    await desk.click('More');
    await desk.click('Sync needs you');
    await says(desk, 'Type your password to go on');
    await seen(desk, 'sync-9');
    await fill(desk, '#s-word', 'another good one');
    await desk.click('Go on');
    await says(desk, 'All your computers are up to date');
  });
  const { readAddress } = await import('../src/main/sync/address.ts');
  const a = readAddress(url);
  const load = { postgres: () => import('../src/main/sync/db/postgres.ts'), mysql: () => import('../src/main/sync/db/mysql.ts'), mongo: () => import('../src/main/sync/db/mongo.ts') };
  const s = await (await load[a.kind]()).open(a, null);
  await s.destroy();
  await s.close();
}
await step('somebody new is offered it after the tools, and it can wait', async () => {
  if (url) return;
  await lap.click('Let’s go');
  await lap.click('I’d rather not say');
  await lap.click('I like it');
  await lap.click('Sounds good');
  await lap.click('That’s my kit');
  await lap.click('No, leave them');
  await lap.click('Yes, let me swipe');
  await says(lap, 'Take it with you');
  await seen(lap, 'join-5');
  await lap.click('Set up sync');
  await says(lap, 'Your data. Your database. Your key.');
  await seen(lap, 'join-6');
  await lap.click('Not now');
  await lap.click('Maybe later');
  await says(lap, 'Shall Dockyard keep your passwords?');
  await lap.click('Maybe later');
  await says(lap, 'It’s all yours');
  await lap.click('Choose my apps');
  await lap.saved((s) => s.welcomed, 'that they were welcomed');
});
one.close();
await lap.stop();
await desk.finish();
