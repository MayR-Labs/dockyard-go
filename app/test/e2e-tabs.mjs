// Browser tabs, and what ⌘K finds: node test/e2e-tabs.mjs <Electron itself> dist
// (it looks at the pages from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, deep, finish, home, isUi, Line, saved, small, start, state, step, stop, sunk, targets, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const seen = [];
const page = (title, more) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font:20px system-ui;padding:30px"><h1>${title}</h1>${more}</body></html>`;
const serve = (name, more) => new Promise((done) => {
  const s = http.createServer((q, r) => { if (q.url !== '/favicon.ico') seen.push({ name, url: q.url, cookie: q.headers.cookie ?? '' }); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'set-cookie': `who=${name}${q.url.length}; Max-Age=9999` }).end(page(q.url === '/' ? name : `${name} ${q.url.slice(1)}`, more())); }).listen(0, '127.0.0.1', () => done(s));
});
let one, two, news;
const links = () => `<a id="same" href="${one}two" target="_blank">same</a> <a id="out" href="${news}story" target="_blank">out</a> <a id="mine" href="${two}deep" target="_blank">mine</a> <button id="talk" onclick="window.w = window.open('${one}child'); setTimeout(() => { document.title = w && !w.closed ? 'Opened' : 'None'; }, 400)">talk</button>`;
const [a, b, c] = await Promise.all([serve('One', links), serve('Two', links), serve('News', links)]);
one = `http://one.dockyardtest.com:${a.address().port}/`;
two = `http://two.dockyardother.com:${b.address().port}/`;
news = `http://news.dockyardthird.com:${c.address().port}/`;

const s = usual({ url: one }, { url: two });
s.profiles[0].workspaces[0].jots = [{ id: 'jotone01', title: 'Trip to Lagos', text: 'The best jollof is at the harbour', at: Date.now() }];
s.profiles[0].workspaces[1].home = { tasks: [{ id: 'taskone1', text: 'Buy jollof rice', done: false }] };
begin(s);
const first = ['--inspect=0', '--host-resolver-rules=MAP *.dockyardtest.com 127.0.0.1, MAP *.dockyardother.com 127.0.0.1, MAP *.dockyardthird.com 127.0.0.1'];
const begin_ = async () => {
  await start({}, first);
  await deep(`(electron.shell.openExternal = async (u) => { globalThis.outside = [...(globalThis.outside ?? []), u]; }, true)`);
  use(await Line.to(isUi));
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
  await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length >= 3`), 'the apps');
};
await begin_();
const panes = () => ui.run(`[...document.querySelectorAll('[data-page]')].map((x) => x.dataset.page).join()`);
const names = () => ui.run(`[...document.querySelectorAll('.list .app.page .name')].map((x) => x.textContent)`);
const tabs = (n) => until(async () => (await names()).length === n, `${n} tabs`);
const front = () => ui.run(`document.querySelector('.pane .address_')?.getAttribute('aria-label') ?? ''`);
const inFront = (url) => until(async () => (await front()) === `Address: ${url}`, `${url} in front`);
const all = () => Object.values(state().tabs ?? {}).flat();
const on = async (url, what) => { const l = await Line.to(at(url)); await l.run(`document.readyState === 'complete' || new Promise((r) => addEventListener('load', r))`); return l.run(what); };
const menu = (label) => deep(`(() => { const find = (m) => { for (const i of m.items) { if (i.label === ${JSON.stringify(label)}) return i; const x = i.submenu && find(i.submenu); if (x) return x; } }; const i = find(electron.Menu.getApplicationMenu()); if (!i) throw new Error('No ' + ${JSON.stringify(label)}); i.click(i, electron.BrowserWindow.getFocusedWindow() ?? undefined, {}); return true; })()`);
const write = async (what) => { await until(() => ui.run(`document.activeElement?.matches('.palette input')`), 'the field'); await ui.run(`document.activeElement.select()`); await ui.type(what); };
const enter = () => ui.key('Enter', 'Enter', 13);

await step('a link to another site opens in a tab, and has the login of an app if there is one', async () => {
  await on(one, `document.querySelector('#out').click()`);
  await inFront(`${news}story`);
  await tabs(1);
  await until(async () => (await names())[0] === 'News story', 'its title');
  await ui.shot('tabs-one');
  await on(`${news}story`, `document.querySelector('#mine').click()`);
  await inFront(`${two}deep`);
  await until(() => deep(`electron.webContents.getAllWebContents().find((x) => x.getURL() === ${JSON.stringify(`${two}deep`)}).session === electron.session.fromPartition('persist:login003')`), 'it has the login of App 3');
  await saved((x) => Object.values(x.tabs).flat().length === 2, 'both are kept');
  assert.equal(await deep('(globalThis.outside ?? []).length'), 0, 'nothing went to the browser');
});
await step('the last one closes, and the one it came from is in front again. It can be brought back', async () => {
  await menu('Close the tab');
  await inFront(`${news}story`);
  await menu('Bring back the last closed tab');
  await inFront(`${two}deep`);
  await click('Close the tab Two deep');
  await tabs(1);
});
await step('a page of the same site that is opened keeps the line to who opened it', async () => {
  await click('App 1');
  await until(async () => (await panes()) === 'appapp01', 'the app');
  await on(one, `document.querySelector('#talk').click()`);
  await inFront(`${one}child`);
  await until(async () => (await targets()).some((t) => t.title === 'Opened'), 'who opened it still has it');
  assert.equal(await on(`${one}child`, `Boolean(window.opener)`), true, 'the opener');
  assert.equal(await deep(`electron.BaseWindow.getAllWindows().length`), 1, 'it is no window');
  await on(`${one}child`, `(setTimeout(() => window.close(), 50), 1)`);
  await tabs(1);
  await until(async () => (await panes()) === 'appapp01', 'the app is there again');
});
await step('⌘L goes to an address, in a tab of its own from an app, and in the same tab from a tab', async () => {
  await menu('Go to an address, or search the web…');
  await write(`${news}typed`);
  await until(() => ui.run(`document.querySelector('.address .hit.on .where')?.textContent === 'Go there'`), 'it is an address');
  await enter();
  await inFront(`${news}typed`);
  await tabs(2);
  await click('Address:');
  await until(async () => (await ui.run(`document.activeElement?.value`)) === `${news}typed`, 'its address');
  await write(`${news}again`);
  await enter();
  await inFront(`${news}again`);
  assert.equal((await names()).length, 2);
  await click('Open a page');
  await write('news sto');
  await until(async () => (await text()).includes('News story'), 'it is suggested');
  await ui.shot('tabs-address');
  await write('how tall is a crane');
  await until(() => ui.run(`document.querySelector('.address .hit.on .where')?.textContent === 'Search Google'`), 'words are searched for');
  await ui.key('Escape', 'Escape', 27);
});
await step('a private tab has no login, and leaves nothing', async () => {
  await menu('New private tab…');
  await ui.shot('tabs-private-empty');
  await write(`${two}whisper`);
  await enter();
  await inFront(`${two}whisper`);
  await wait(300);
  await ui.shot('tabs-private');
  assert.equal(seen.find((x) => x.url === '/whisper').cookie, '', 'it isn’t signed in');
  const store = JSON.stringify(state()) + (fs.existsSync(path.join(home, 'history.json')) ? fs.readFileSync(path.join(home, 'history.json'), 'utf8') : '');
  assert.ok(!store.includes('whisper'), 'it isn’t written anywhere');
  await menu('Close the tab');
  await tabs(2);
  await click('Open a page');
  await write('whisper');
  await wait(300);
  assert.ok(!(await text()).includes('Two whisper'), 'it isn’t suggested');
  await ui.key('Escape', 'Escape', 27);
});
await step('a tab becomes an app, or something to read later', async () => {
  await click('Tab News again');
  await inFront(`${news}again`);
  await click('Keep as app');
  await until(async () => (await text()).includes('The tab becomes an app'), 'the question');
  await ui.shot('tabs-keep');
  await click('Keep it');
  await saved((x) => x.profiles[0].workspaces[0].apps.length === 4 && Object.values(x.tabs).flat().length === 1, 'an app more, and a tab less');
  const app = state().profiles[0].workspaces[0].apps[3];
  assert.equal(app.url, `${news}again`);
  assert.ok((await deep(`electron.session.fromPartition('persist:${app.login}').cookies.get({}).then((x) => x.length)`)) > 0, 'its cookies came along');
  await click('Tab News story');
  await inFront(`${news}story`);
  await click('Read this page later');
  await saved((x) => x.profiles[0].workspaces[0].home.tasks.some((t) => t.url === `${news}story`) && !Object.values(x.tabs).flat().length, 'it is on the list');
  await tabs(0);
});
await step('⌘K finds notes and tasks of all workspaces', async () => {
  await ui.run(`dockyard.act('openApp', 'appapp01')`);
  await menu('Go to, find or do anything…');
  await write('JOLLOF');
  await until(async () => { const t = await text(); return t.includes('Trip to Lagos') && t.includes('Buy jollof rice'); }, 'both');
  await ui.shot('search-found');
  await ui.run(`[...document.querySelectorAll('.palette .hit')].find((x) => x.textContent.includes('Trip to Lagos')).click()`);
  const notes = await small('jots');
  await until(() => notes.run(`[...document.querySelectorAll('.notes input, .notes textarea, .notes [contenteditable]')].some((x) => (x.value ?? x.textContent).includes('Trip to Lagos'))`), 'the note is open');
  await notes.key('Escape', 'Escape', 27);
  await sunk('jots');
  await menu('Go to, find or do anything…');
  await write('zebra crossing');
  await wait(150);
  await ui.shot('search-web');
  await until(async () => (await text()).includes('Search for “zebra crossing”'), 'the web is there for the rest');
  await ui.key('Escape', 'Escape', 27);
});
await step('tabs are there after a restart, those nobody looks at close, and links can go to the browser', async () => {
  await on(one, `document.querySelector('#out').click()`);
  await inFront(`${news}story`);
  await on(`${news}story`, `document.querySelector('#same').click()`);
  await tabs(2);
  await saved((x) => Object.values(x.tabs).flat().length === 2, 'both');
  await stop();
  const x = state();
  Object.values(x.tabs).flat()[0].at = Date.now() - 3 * 86_400_000;
  fs.writeFileSync(path.join(home, 'dockyard.json'), JSON.stringify(x));
  await begin_();
  await tabs(1);
  await ui.run(`dockyard.act('browse', { links: 'browser' })`);
  await on(one, `document.querySelector('#out').click()`);
  await until(async () => (await deep('(globalThis.outside ?? []).join()')) === `${news}story`, 'the browser got it');
  await until(async () => all().length === 1, 'no tab for it');
  await ui.run(`dockyard.act('tool', 'tabs', false)`);
  await saved((y) => !Object.values(y.tabs).flat().length, 'no tabs');
  assert.ok(!(await text()).includes('Open a page'), 'and no button');
});
await finish();
for (const x of [a, b, c]) x.close();
