// What pages ask for, what they are allowed, the whole address of an app, and two fingers to the side. node test/e2e-asks.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import http from 'node:http';
import { at, begin, click, deep, finish, isUi, Line, saved, site, start, step, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}

const web = await new Promise((done) => { const s = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>${q.url}</title><h1>${q.url}</h1><div style="height:3000px"></div><div id="wide" style="position:fixed;top:200px;left:0;width:300px;height:200px;overflow-x:auto"><div style="width:2000px;height:100px;background:tan"></div></div>`)).listen(0, '127.0.0.1', () => done(s)); });
const url = `http://127.0.0.1:${web.address().port}`;
const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start({ DOCKYARD_TEST_WHERE: '6.5244,3.3792,42', DOCKYARD_TEST_FINGERS: '1' }, ['--inspect=0']);
const main = await Line.to(isUi);
use(main);
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 860, deviceScaleFactor: 1, mobile: false });
/** What the system would ask is written down, and answered */
await deep(`(globalThis.asked = [], globalThis.answer = 0, electron.dialog.showMessageBox = async (...x) => { globalThis.asked.push(x.at(-1).message + ' / ' + x.at(-1).detail); return { response: globalThis.answer, checkboxChecked: false }; }, true)`);
// A computer without a desktop, as at GitHub, has nothing that shows them
await deep(`(globalThis.told = [], electron.Notification.isSupported = () => true, electron.Notification.prototype.show = function () { globalThis.told.push(this.title); }, true)`);
const says = (what) => until(async () => (await text()).includes(what), what);
const calm = () => wait(500);
const shut = () => until(() => ui.run(`!document.querySelector('.panel')`), 'nothing open');
await main.run(`dockyard.act('go', ${JSON.stringify(`${url}/first`)})`);
const page = await Line.to(at(`${url}/first`));
await page.ready();
/** Two fingers touch the trackpad, or leave it */
const touch = (down, lost = false) => deep(`process.emit('dockyard-fingers', ${down}, ${lost})`);
/** They move by so much, in steps, over that point */
const move = async (x, [px, py] = [600, 400], line = page) => { for (let i = 0; i < 12; i++) { void line.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: px, y: py, deltaX: x / 12, deltaY: 0 }); await wait(16); } await wait(150); };
const swipe = async (x, at) => { await touch(true); await move(x, at); await touch(false); await wait(500); };
/** The arrow at the edge: none, small, or full. Full means that letting go turns the page */
const bubble = () => page.run(`(() => { const all = [...document.documentElement.children].filter((x) => x.getAttribute('aria-hidden') === 'true' && x.style.zIndex === '2147483647'); return !all.length ? 'none' : all[0].firstChild.style.transform === 'scale(1.16)' ? 'full' : 'small'; })()`);
const path = () => page.run('location.pathname');

await step('a page asks for words, and gets them', async () => {
  const said = page.run(`prompt('What is your boat called?\\nAny name will do.', 'Ada')`);
  await says('What is your boat called?');
  await calm(); await ui.shot('asks-words');
  assert.equal(await ui.run(`document.activeElement.value`), 'Ada');
  await ui.type('Calabash');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  assert.equal(await said, 'Calabash');
  await shut();
  const no = page.run(`prompt('Again?')`);
  await says('Again?');
  await click('Cancel');
  assert.equal(await no, null);
});
await step('one that doesn’t stop asking can be told to', async () => {
  const said = page.run(`[prompt('Third'), prompt('Fourth'), prompt('Fifth')]`);
  await says('Third');
  await click('Don’t let it ask again');
  assert.deepEqual(await said, [null, null, null]);
});
await step('a site in a tab asks before it notifies, and only after a click', async () => {
  assert.equal(await page.run('Notification.permission'), 'default');
  assert.equal(await page.run(`navigator.permissions.query({ name: 'notifications' }).then((x) => x.state)`), 'prompt');
  assert.equal(await page.run(`Notification.requestPermission()`), 'granted');
  assert.match((await deep('globalThis.asked')).at(-1), /127\.0\.0\.1.* wants to send you notifications/);
  assert.equal(await page.run('Notification.permission'), 'granted');
  await page.run(`void new Notification('The boat is here')`);
  await until(() => deep(`globalThis.told.includes('The boat is here')`), 'the notification');
  await main.run(`dockyard.act('dnd', false)`);
  await click('Notifications');
  await says('The boat is here');
  await ui.key('Escape', 'Escape', 27); await shut();
});
const where = () => page.run(`new Promise((r) => navigator.geolocation.getCurrentPosition((p) => r([p.coords.latitude, p.coords.longitude, p.coords.accuracy]), (e) => r(e.code)))`);
const mac = process.platform === 'darwin';
if (mac) await step('where somebody is, as macOS says it', async () => {
  assert.deepEqual(await where(), [6.5244, 3.3792, 42]);
  assert.match((await deep('globalThis.asked')).at(-1), /know where you are \/ It is told where this Mac is/);
  assert.equal(await page.run(`navigator.permissions.query({ name: 'geolocation' }).then((x) => x.state)`), 'granted');
});
await step('or only the town that they chose', async () => {
  await main.run(`dockyard.act('saveMe', { place: { name: 'Lagos, Nigeria', lat: 6.45, lon: 3.39 } })`);
  await main.run(`dockyard.act('browse', { where: 'town' })`);
  assert.deepEqual(await where(), [6.45, 3.39, 10_000], 'the one of the weather');
  await main.run(`dockyard.act('browse', { town: { name: 'Jos, Nigeria', lat: 9.92, lon: 8.89 } })`);
  assert.deepEqual(await where(), [9.92, 8.89, 10_000], 'one that is only for sites');
  await saved((s) => s.browse.town?.name === 'Jos, Nigeria' && s.me.place?.name === 'Lagos, Nigeria', 'both of them');
});
if (mac) await step('the town is there for when macOS doesn’t say it, and is asked for if there is none', async () => {
  await deep(`(process.env.DOCKYARD_TEST_WHERE = 'no', true)`);
  await main.run(`dockyard.act('browse', { where: 'here' })`);
  assert.deepEqual(await where(), [9.92, 8.89, 10_000]);
  await main.run(`dockyard.act('browse', { town: null })`);
  await main.run(`dockyard.act('saveMe', { place: null })`);
  let got = where();
  await says('macOS doesn’t let Dockyard know where this Mac is');
  await calm(); await ui.shot('asks-place');
  await click('Not now');
  assert.equal(await got, 2);
  got = where();
  await says('Which town should sites be told?');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Town or city'`), 'the field');
  await ui.type('6.45, 3.39');
  await until(() => ui.run(`document.querySelector('.spot_')?.textContent === '6.45, 3.39'`), 'the place');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  assert.deepEqual(await got, [6.45, 3.39, 10_000]);
  await saved((s) => s.browse.town?.lat === 6.45, 'the town');
  await shut();
});
await step('what a site may do is behind a button, and can be changed', async () => {
  await click('Permissions of this site');
  await says('What this site may do');
  await calm(); await ui.shot('asks-site');
  const set = (name, x) => ui.run(`(() => { const s = [...document.querySelectorAll('.may_ select')].find((x) => x.getAttribute('aria-label').startsWith(${JSON.stringify(name)})); s.value = ${JSON.stringify(x)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await set('Location', 'no');
  await saved((s) => Object.entries(s.allowed).some(([k, v]) => k.endsWith(' geolocation') && v === false), 'that it is blocked');
  await set('Notifications', '');
  await saved((s) => !Object.keys(s.allowed).some((k) => k.endsWith(' notifications')), 'that it is asked again');
  assert.equal(await page.run('Notification.permission'), 'default');
  assert.equal(await page.run(`new Promise((r) => navigator.geolocation.getCurrentPosition(() => r(0), (e) => r(e.code)))`), 1);
  await click('All sites');
  await says('What you allowed and blocked');
  await calm(); await ui.shot('asks-all');
  await click('Forget 127.0.0.1');
  await saved((s) => !Object.keys(s.allowed).length, 'that nothing is left');
  await says('Nothing yet');
  await ui.key('Escape', 'Escape', 27); await shut();
});
await step('two fingers to the side go back and forward', async () => {
  await page.run(`location.href = '/second'`);
  await until(async () => (await path()) === '/second', 'the second page');
  await page.ready(); await wait(1100);
  await swipe(-100);
  assert.equal(await path(), '/second', 'a little isn’t enough');
  await touch(true); await move(-60);
  assert.equal(await bubble(), 'small');
  await move(-300);
  assert.equal(await bubble(), 'full');
  await page.shot('swipe-full');
  await wait(900);
  assert.equal(await bubble(), 'full', 'it stays while the fingers rest');
  assert.equal(await path(), '/second', 'nothing happens before they let go');
  await touch(false);
  await until(async () => (await path()) === '/first', 'back');
  await page.ready();
  // What rolls on in the new page isn't another swipe
  await move(-400);
  assert.equal(await bubble(), 'none');
  await swipe(400);
  await until(async () => (await path()) === '/second', 'forward');
  await page.ready();
});
await step('who moves back before letting go stays, and so does who is interrupted', async () => {
  await touch(true); await move(-300);
  assert.equal(await bubble(), 'full');
  await move(160);
  assert.equal(await bubble(), 'small');
  await touch(false); await wait(700);
  assert.equal(await bubble(), 'none');
  assert.equal(await path(), '/second');
  await touch(true); await move(-300);
  await touch(false, true); await wait(700);
  assert.equal(await bubble(), 'none');
  assert.equal(await path(), '/second');
  await swipe(300);
  assert.equal(await path(), '/second', 'there is nothing in front');
});
await step('something that scrolls to the side does that', async () => {
  await page.run(`document.querySelector('#wide').scrollLeft = 1000`);
  await swipe(-400, [100, 250]);
  assert.equal(await path(), '/second');
  assert.ok(await page.run(`document.querySelector('#wide').scrollLeft < 1000`), 'it moved');
});
await step('and it can be turned off', async () => {
  await main.run(`dockyard.act('browse', { swipe: false })`);
  await swipe(-400);
  await wait(300);
  assert.equal(await path(), '/second');
});
await step('the whole address of an app can be read and copied, and not changed', async () => {
  await click('App 1, first');
  await click('Address of App 1');
  await until(() => ui.run(`document.querySelector('.whole_ textarea')?.value.startsWith(${JSON.stringify(one.url)})`), 'the address');
  assert.equal(await ui.run(`document.querySelector('.whole_ textarea').readOnly`), true);
  await calm(); await ui.shot('asks-address');
  await ui.key('Escape', 'Escape', 27); await shut();
  const app = await Line.to(at(one.url));
  assert.equal(await app.run('Notification.permission'), 'granted', 'an app may notify from the start');
});
web.close(); one.close(); two.close();
await finish();
