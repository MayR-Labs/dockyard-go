// Who somebody is in a profile: node test/e2e-identity.mjs <Electron itself> dist
// (it looks at the logins from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import http from 'node:http';
import { add, apps, at, begin, click, deep, finish, isUi, Line, saved, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const seen = [];
const serve = (name) => new Promise((done) => {
  const s = http.createServer((q, r) => { if (q.url !== '/favicon.ico') seen.push({ name, url: q.url, cookie: q.headers.cookie ?? '' }); r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>${name}</title><h1>${name} ${q.url}</h1><a id="out" href="${three}story" target="_blank">out</a>`); }).listen(0, '127.0.0.1', () => done(s));
});
let three = '';
const [a, b, c] = await Promise.all(['One', 'Two', 'Three'].map(serve));
const [one, two] = [`http://one.dockyardtest.com:${a.address().port}/`, `http://two.dockyardother.com:${b.address().port}/`];
three = `http://three.dockyardthird.com:${c.address().port}/`;
// As a Dockyard before 0.10 left it: every app has a login of its own, and the first two are two accounts
begin(usual({ url: one }, { url: two }), false);
await start({}, ['--inspect=0', '--host-resolver-rules=MAP *.dockyardtest.com 127.0.0.1, MAP *.dockyardother.com 127.0.0.1, MAP *.dockyardthird.com 127.0.0.1, MAP *.google.com 127.0.0.1']);
use(await Line.to(isUi));
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length >= 3`), 'the apps');
await deep(`(electron.dialog.showMessageBox = async (...x) => { globalThis.asked = x.at(-1); return { response: globalThis.say ?? 0 }; }, true)`);

const act = (name, ...args) => ui.run(`dockyard.act(${[name, ...args].map((x) => JSON.stringify(x)).join()})`);
const jar = (login) => deep(`electron.session.fromPartition('persist:${login}').cookies.get({}).then((x) => x.map((c) => c.name + '=' + c.value + '@' + c.domain.split('.').at(-2)).sort())`);
const put = (login, url, value) => deep(`electron.session.fromPartition('persist:${login}').cookies.set({ url: ${JSON.stringify(url)}, name: 'who', value: '${value}', expirationDate: Date.now() / 1000 + 9999 }).then(() => true)`);
const MAIN = 'readprofile01';
const app = (n) => apps(state()).find((x) => x.id === `appapp0${n}`);
const badge = (n) => ui.run(`document.querySelector('.list [data-sort="appapp0${n}"] .worn .face')?.textContent ?? null`);
const partitionOf = (url) => deep(`(() => { const s = electron.webContents.getAllWebContents().find((x) => x.getURL() === ${JSON.stringify(url)})?.session; return s ? s.storagePath.split(/[\\\\/]/).at(-1) : null; })()`);

await step('apps from before are sorted out: one login for all, and the second account is an identity', async () => {
  await put('login001', one, 'ada');
  await put('login002', one, 'ada-work');
  await put('login003', two, 'ada-two');
  await until(async () => (await text()).includes('can share one login'), 'the offer');
  await ui.shot('identity-offer');
  await click('Sort out my apps');
  await saved(() => app(1).login === MAIN && app(3).login === MAIN, 'both are the main one');
  const s = state();
  assert.equal(app(2).login, 'login002', 'the second account keeps what it had');
  assert.deepEqual(s.profiles[0].identities.map((x) => [x.id, x.name]), [['login002', 'second']]);
  assert.deepEqual(await jar(MAIN), ['who=ada-two@dockyardother', 'who=ada@dockyardtest'], 'they are still signed in');
  assert.deepEqual(await jar('login002'), ['who=ada-work@dockyardtest']);
  assert.ok(!(await text()).includes('can share one login'), 'it is offered once');
  assert.deepEqual(s.kit.who, { profile01: true });
  const { detail } = await deep('asked');
  assert.match(detail, /App 1, first; App 3, other: go to Personal/);
});
await step('only what isn’t the main one has a face on its icon', async () => {
  await until(async () => (await badge(2)) === 'S', 'the face');
  assert.deepEqual([await badge(1), await badge(3)], [null, null]);
  assert.match(await ui.run(`document.querySelector('.list [data-sort="appapp02"]').getAttribute('aria-label')`), /App 2, second, as second/);
  await ui.shot('identity-badge');
});
await step('a new app is signed in already, and the same page twice asks for another identity', async () => {
  await add(`${two}mail`, 'inbox');
  await until(async () => seen.some((x) => x.url === '/mail'), 'the page');
  assert.equal(seen.find((x) => x.url === '/mail').cookie, 'who=ada-two', 'as the other app of the site is');
  await click('Add an app');
  await until(() => ui.run(`Boolean(document.querySelector('#cat-q'))`), 'the catalogue');
  await ui.run(`document.querySelector('#cat-q').focus()`);
  await ui.type(two);
  await until(async () => (await text()).includes('Add another account'), 'the address');
  await ui.key('Enter', 'Enter', 13);
  await until(() => ui.run(`Boolean(document.querySelector('#fresh-who'))`), 'the name of a new identity');
  await wait(300);
  await ui.shot('identity-add');
  await ui.run(`document.querySelector('#fresh-who').focus()`);
  await ui.type('Client');
  await click('Add to');
  const s = await saved((x) => x.profiles[0].identities.length === 2 && x, 'the identity');
  assert.equal(apps(s).at(-1).login, s.profiles[0].identities[1].id);
  assert.equal(s.profiles[0].identities[1].name, 'Client');
});
await step('an identity gets a picture, and a workspace an identity', async () => {
  await act('openApp', 'appapp01');
  await click('Profile Personal. Switch profile');
  await click('The 3 identities of Personal');
  await until(() => ui.run(`Boolean(document.querySelector('#new-identity'))`), 'the identities');
  await click('Change Client');
  await click('Draw a face');
  await until(() => ui.run(`document.querySelectorAll('.faces img').length === 12 && [...document.querySelectorAll('.faces img')].every((x) => x.naturalWidth > 0)`), 'the faces');
  await wait(300);
  await ui.shot('identity-panel');
  await click('Face 3');
  await saved((x) => x.profiles[0].identities[1].art?.startsWith('data:image/webp'), 'the picture');
  await ui.run(`(() => { const f = document.querySelector('#new-identity'); f.focus(); })()`);
  await ui.type('Studio');
  await click('Create');
  const s = await saved((x) => x.profiles[0].identities.length === 3 && x, 'another one');
  await ui.key('Escape', 'Escape', 27);
  const studio = s.profiles[0].identities[2].id;
  await act('workspaceAs', 'spacetwo2', studio);
  await act('openWorkspace', 'spacetwo2');
  await add(`${one}studio`, '');
  await until(async () => seen.some((x) => x.url === '/studio'), 'the page');
  assert.equal(seen.find((x) => x.url === '/studio').cookie, '', 'it isn’t signed in as anybody else');
  await saved((x) => apps(x).at(-1).login === studio, 'its app is Studio');
  await wait(300);
  await ui.shot('identity-workspace');
});
await step('a link opens as whoever the page was, and a search as nobody', async () => {
  const s = state();
  const page = await Line.to(at(`${one}studio`));
  await page.ready();
  await page.run(`document.querySelector('#out').click()`);
  await until(async () => (await partitionOf(`${three}story`)) === s.profiles[0].identities[2].id, 'the tab is Studio too');
  await act('go', 'how tall is a crane');
  await saved((x) => Object.values(x.tabs).flat().some((t) => t.url.includes('crane') && t.login === 'seekprofile01'), 'the search');
  await act('openWorkspace', 'spaceone1');
  const main = await Line.to((t) => t.url === one);
  await main.ready();
});
await step('signing out of one site leaves the others, and the other accounts', async () => {
  await put(MAIN, three, 'ada-three');
  await act('signOut', 'appapp01');
  assert.match((await deep('asked')).detail, /for Personal is deleted/);
  assert.deepEqual(await jar(MAIN), ['who=ada-three@dockyardthird', 'who=ada-two@dockyardother']);
  assert.deepEqual(await jar('login002'), ['who=ada-work@dockyardtest']);
  await until(async () => (await targets()).some((t) => t.url === one), 'it is there again');
});
await step('an app switches, and stays signed in as whom it was before', async () => {
  await act('appAs', 'appapp01', 'login002');
  await saved(() => app(1).login === 'login002', 'it is the second one');
  await until(async () => (await badge(1)) === 'S', 'its face');
  await until(() => partitionOf(one).then((x) => x === 'login002'), 'its page');
  await act('appAs', 'appapp01', MAIN);
  await saved(() => app(1).login === MAIN, 'it is the main one');
  await ui.run(`document.querySelector('.list [data-sort="appapp02"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 90, clientY: 160 }))`);
  await click('Switch identity');
  await wait(250);
  await ui.shot('identity-menu');
  await ui.key('Escape', 'Escape', 27);
  await act('removeApp', 'appapp03');
  await saved((x) => !apps(x).some((y) => y.id === 'appapp03'), 'an app less');
  assert.ok((await jar(MAIN)).includes('who=ada-two@dockyardother'), 'an app goes, and its site stays signed in');
});
await step('an identity that is deleted leaves its apps to the main one, and nothing else', async () => {
  await act('removeIdentity', 'login002');
  await saved((x) => x.profiles[0].identities.length === 2 && app(2).login === MAIN && x.trash.includes('login002'), 'it is gone');
  await until(async () => (await jar('login002')).length === 0, 'so is what it kept');
  await act('leaveIdentity', MAIN);
  await until(async () => (await jar(MAIN)).length === 0, 'the main one is signed out');
  assert.equal(apps(state()).filter((x) => x.login === MAIN).length, 3, 'and still there');
});
await finish();
