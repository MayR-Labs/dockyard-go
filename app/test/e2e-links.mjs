// Dockyard as the browser of the computer: links of other apps, and dangerous sites: node test/e2e-links.mjs <Electron itself> dist
// (it looks at the pages from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { at, begin, click, deep, finish, home, isUi, Line, saved, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';
import { pack } from '../src/main/dangerlist.ts';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const seen = [];
const serve = (answer) => new Promise((done) => { const s = http.createServer((q, r) => { seen.push(q.headers.host + q.url); answer(q, r); }).listen(0, '127.0.0.1', () => done(s.address().port)); });
const port = await serve((q, r) => {
  const { host } = q.headers;
  if (q.url === '/jump') return r.writeHead(302, { location: `http://login.dockyardbad.com:${port}/after` }).end();
  r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>${host.split('.')[0]} ${q.url}</title><h1>${host}${q.url}</h1><a id="bad" href="http://login.dockyardbad.com:${port}/steal">bad</a> <button id="pop" onclick="window.open('http://login.dockyardbad.com:${port}/pop', 'x', 'width=500,height=400')">pop</button>`);
});
const list = await serve((_, r) => r.end(pack(['dockyardbad.com', 'one.dockyardtest.com/trap'], Date.now())));
const url = (host, way = '') => `http://${host}:${port}/${way}`;
const [one, two, three] = [url('one.dockyardtest.com'), url('two.dockyardother.com'), url('news.dockyardthird.com')];

const s = usual({ url: one }, { url: two });
s.profiles[0].identities = [{ id: 'identity01', name: 'Client', color: '#a03060', art: null }];
s.profiles[0].workspaces[0].apps[2].login = 'identity01';
s.profiles.push({ id: 'profile02', name: 'Studio', open: 'spacefour', look: { color: 'plum', mode: 'light' }, workspaces: [{ id: 'spacefour', name: 'Work', apps: [] }, { id: 'spacefive', name: 'Shop', apps: [] }] });
begin(s);
const env = { DOCKYARD_TEST_DANGER: `http://127.0.0.1:${list}/`, DOCKYARD_TEST_BROWSERS: JSON.stringify({ is: true, others: [{ id: '/Fox.app', name: 'Fox' }, { id: '/Lion.app', name: 'Lion' }] }) };
await start(env, ['--inspect=0', '--host-resolver-rules=MAP *.dockyardtest.com 127.0.0.1, MAP *.dockyardother.com 127.0.0.1, MAP *.dockyardthird.com 127.0.0.1, MAP *.dockyardbad.com 127.0.0.1']);
await deep(`(electron.shell.openExternal = async (u) => { globalThis.outside = [...(globalThis.outside ?? []), u]; }, true)`);
use(await Line.to(isUi));
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length >= 3`), 'the apps');
/** As the system does it on Windows and Linux: it starts Dockyard once more, with the link */
const send = (...links) => new Promise((done) => { const [program, ...rest] = process.argv.slice(2); spawn(program, [...rest, ...links], { env: { ...process.env, DOCKYARD_HOME: home, ...env }, stdio: 'ignore' }).once('exit', done); });
const outside = () => deep('globalThis.outside ?? []');
const asks = () => ui.run(`document.querySelector('.arrives_ .link_')?.textContent ?? null`);
/** The window in front asks. Which one that is, is up to whoever sits at this computer too */
const asking = (end) => until(async () => {
  for (const t of (await targets()).filter(isUi)) { const l = await Line.to((x) => x.id === t.id); if (await l.run(`document.querySelector('.arrives_ .link_')?.textContent.endsWith(${JSON.stringify(end)}) === true`)) { use(l); return true; } }
  return false;
}, `a window that asks about ${end}`);
/** The window of a profile */
const windowOf = (name) => until(async () => {
  for (const t of (await targets()).filter(isUi)) { const l = await Line.to((x) => x.id === t.id); if ((await l.run(`document.querySelector('.who')?.textContent ?? ''`)).includes(name)) return l; }
  return null;
}, `the window of ${name}`);
const enter = () => ui.key('Enter', 'Enter', 13, 0, '\r');
const loginOf = (u) => deep(`(() => { const w = electron.webContents.getAllWebContents().find((x) => x.getURL() === ${JSON.stringify(u)}); return w ? ['readprofile01', 'readprofile02', 'identity01', 'login001'].find((l) => w.session === electron.session.fromPartition('persist:' + l)) ?? 'another' : null; })()`);
const tabs = () => Object.values(state().tabs ?? {}).flat();

await step('a link of another app asks where. The profile that is chosen gets it, and it is remembered', async () => {
  await send(`${three}story?a=1`);
  await until(async () => (await asks()) === `news.dockyardthird.com:${port}/story?a=1`, 'the question');
  await until(() => ui.run(`document.activeElement?.textContent === 'Open it'`), 'Enter is enough');
  await ui.shot('links-ask');
  assert.equal(seen.some((x) => x.includes('/story')), false, 'nothing is opened before that');
  await click('Studio');
  await until(() => ui.run(`[...document.querySelectorAll('.arrives_ option')].some((o) => o.textContent === 'Shop')`), 'its workspaces');
  await ui.run(`(() => { const x = document.querySelector('.arrives_ select'); x.value = 'spacefive'; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await click('Always for dockyardthird.com');
  await click('Open it');
  await until(async () => (await loginOf(`${three}story?a=1`)) === 'readprofile02', 'it is open there');
  await until(async () => (await targets()).filter(isUi).length === 2, 'the window of the other profile');
  await saved((x) => x.links.sites['dockyardthird.com']?.workspace === 'spacefive' && x.tabs.spacefive?.length === 1, 'the choice');
  assert.equal(await asks(), null);
});
await step('the next link of that site opens there at once', async () => {
  await send(url('other.dockyardthird.com', 'again'));
  await until(async () => (await loginOf(url('other.dockyardthird.com', 'again'))) === 'readprofile02', 'it is open');
  assert.equal(await asks(), null);
});
await step('a site that is an app already is guessed: Enter opens it with that login', async () => {
  await deep(`(electron.BaseWindow.getAllWindows().find((w) => w.getTitle().startsWith('Personal')).focus(), true)`);
  await send(`${two}deep`);
  await asking('/deep');
  await until(() => ui.run(`document.activeElement?.textContent === 'Open it'`), 'the button');
  await enter();
  await until(async () => (await loginOf(`${two}deep`)) === 'identity01', 'it is the client');
});
await step('several links wait for one another, and one may go to another browser', async () => {
  await send(url('a.dockyardother.com', 'first'), url('b.dockyardother.com', 'second'), 'file:///etc/hosts', 'javascript:alert(1)');
  await asking('/first');
  await until(async () => (await text()).includes('One more link waits'), 'the two of them');
  await ui.run(`(() => { const x = document.querySelector('.arrives_ [aria-label="Open in another browser"]'); x.value = '/Lion.app'; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(async () => (await outside()).at(-1) === `/Lion.app|${url('a.dockyardother.com', 'first')}`, 'the other browser has it');
  await asking('/second');
  await ui.key('Escape', 'Escape', 27);
  await until(async () => (await asks()) === null, 'nothing');
  assert.equal(seen.some((x) => /first|second/.test(x)), false, 'neither was opened here');
});
await step('a dangerous site doesn’t open: not from a link, not after a jump, not by typing it', async () => {
  use(await windowOf('Personal'));
  await ui.run(`dockyard.act('openWorkspace', 'spaceone1').catch(() => {})`);
  const first = await ui.run(`dockyard.act('go', ${JSON.stringify(`${one}jump`)})`);
  await until(async () => (await text()).includes('login.dockyardbad.com'), 'the warning after a jump');
  await until(async () => (await text()).includes('may be dangerous'), 'its words');
  await ui.shot('links-danger');
  assert.equal(seen.some((x) => x.includes('/after')), false, 'nobody asked it for the page');
  await click('Go back');
  await until(async () => !tabs().some((t) => t.id === first), 'the tab had nothing before it, and is closed');
  await ui.run(`dockyard.act('go', ${JSON.stringify(`${one}good`)})`);
  const l = await Line.to(at(`${one}good`));
  await until(() => l.run(`document.readyState === 'complete' && Boolean(document.querySelector('#bad'))`), 'a good page');
  await l.run(`document.querySelector('#bad').click()`);
  await until(async () => (await text()).includes('may be dangerous'), 'the warning after a click');
  await click('Go back');
  await until(async () => !(await text()).includes('may be dangerous') && (await loginOf(`${one}good`)) !== null, 'the good page is back');
  await ui.run(`dockyard.act('go', ${JSON.stringify(`${one}trap`)})`);
  await until(async () => (await text()).includes('may be dangerous'), 'one page of a site that is fine');
  assert.equal(seen.some((x) => /steal|trap/.test(x)), false);
  await click('I know this site, open it');
  await until(async () => (await loginOf(`${one}trap`)) !== null && seen.some((x) => x.includes('/trap')), 'it opens all the same');
});
await step('a window that a page opens is stopped too', async () => {
  await deep(`(electron.dialog.showMessageBox = async (_, o) => { globalThis.said = o.message; return { response: 0 }; }, true)`);
  const l = await Line.to(at(`${one}trap`));
  await until(() => l.run(`Boolean(document.querySelector('#pop'))`), 'the page');
  await l.run(`document.querySelector('#pop').click()`);
  await until(() => deep(`globalThis.said ?? ''`).then((x) => x.startsWith('login.dockyardbad.com')), 'the question');
  await until(() => deep(`electron.BrowserWindow.getAllWindows().length === 0`), 'the window is closed');
  assert.equal(seen.some((x) => x.includes('/pop')), false);
});
await step('a locked profile opens its link once it is unlocked', async () => {
  const studio = await windowOf('Studio');
  await studio.run(`dockyard.act('setLock', '4711', 15, '').then(() => dockyard.act('lock'))`);
  await until(() => studio.run(`Boolean(document.querySelector('.locked_'))`), 'it is locked');
  await send(url('late.dockyardthird.com', 'later'));
  await until(() => studio.run(`document.body.innerText.includes('A link opens once you unlock it')`), 'the word that it waits');
  await studio.shot('links-locked');
  assert.equal(seen.some((x) => x.includes('/later')), false);
  await studio.run(`dockyard.act('unlock', '4711')`);
  await until(async () => (await loginOf(url('late.dockyardthird.com', 'later'))) === 'readprofile02', 'it is open');
});
await step('the settings: what was chosen can be forgotten, and “Open in browser” goes to the other one', async () => {
  use(await windowOf('Personal'));
  await click('More');
  await click('Default browser');
  await until(async () => (await text()).includes('Dockyard is your default browser'), 'how it is');
  assert.match(await text(), /2 sites and pages/);
  assert.match(await text(), /Studio, Shop/);
  await wait(300);
  await ui.shot('links-settings');
  await click('Forget dockyardthird.com');
  await saved((x) => !Object.keys(x.links.sites).length, 'it is gone');
  await until(() => ui.run(`document.activeElement === document.body`), 'the button is gone, and the keyboard with it');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.panel')`), 'Escape closes it all the same');
  await click('More');
  await click('Default browser');
  await until(() => ui.run(`Boolean(document.querySelector('#other-browser'))`), 'the settings again');
  await ui.run(`(() => { const x = document.querySelector('#other-browser'); x.value = '/Lion.app'; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await saved((x) => x.links.other === '/Lion.app', 'the other browser');
  await ui.run(`dockyard.act('outside', 'appapp01')`);
  await until(async () => (await outside()).at(-1) === `/Lion.app|${one}`, 'it went there');
  await click('Warn about dangerous sites');
  await saved((x) => x.links.safe === false, 'no warnings');
  await ui.run(`dockyard.act('go', ${JSON.stringify(url('login.dockyardbad.com', 'wanted'))})`);
  await until(async () => seen.some((x) => x.includes('/wanted')), 'it opens, as they wished');
});
await finish();
