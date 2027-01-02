// The question before Dockyard ends, and who never meets it: node test/e2e-quit.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import http from 'node:http';
import { begin, deep, finish, isUi, Line, saved, site, start, step, stop, until, use, usual } from './drive.mjs';

if (!process.argv[3]) { console.log('This is the finished app, so this was skipped\nAll good'); process.exit(0); }
const one = await site('One');
begin(usual(one, one));
let ui;
/** Whoever is asked says what `says` is, and it is written down */
const open = async () => {
  await start({ DOCKYARD_TEST_ENDS: '1' }, ['--inspect=0']);
  ui = await Line.to(isUi); await ui.ready(); use(ui);
  await deep(`(globalThis.asked = [], globalThis.says = { response: 1, checkboxChecked: false }, electron.dialog.showMessageBox = async (...a) => { asked.push(a.at(-1)); return says; }, true)`);
};
const asked = () => deep('asked.map(({ signal, ...x }) => x)');
const answer = (response, checkboxChecked = false) => deep(`(globalThis.says = ${JSON.stringify({ response, checkboxChecked })}, true)`);
const many = (n) => until(async () => (await asked()).length === n, `question ${n}`);
/** It may be gone before it can answer */
const quit = () => ui.run(`void dockyard.act('quit')`).catch(() => {});
/** It has gone, and not because the test ended it */
const gone = () => until(async () => { try { await deep('1'); return false; } catch { return true; } }, 'its end');
/** A file that never ends */
const slow = http.createServer((_, r) => { r.writeHead(200, { 'content-disposition': 'attachment; filename="long.bin"', 'content-length': '9000000' }); r.write(Buffer.alloc(1000)); });
await new Promise((r) => slow.listen(0, '127.0.0.1', r));

await open();
await step('it asks in one line, and stays if they say no', async () => {
  await quit();
  await many(1);
  const [q] = await asked();
  assert.equal(q.message, 'Quit Dockyard?');
  assert.equal(q.detail, undefined);
  assert.ok(q.checkboxLabel);
});
await step('the last window asks too, and then is still there', async () => {
  await deep(`(electron.BaseWindow.getAllWindows()[0].close(), true)`);
  await many(2);
  assert.equal(await deep('electron.BaseWindow.getAllWindows().length'), 1);
});
await step('it says what would not ring', async () => {
  await ui.run(`dockyard.act('count', 'start', 3000000, 'tea')`); // 50 minutes as it counts them, and far less for the test
  await quit();
  await many(3);
  assert.match((await asked())[2].detail, /^tea wouldn’t ring/);
  await ui.run(`dockyard.act('count', 'stop')`);
});
await step('with the question turned off, it still asks about a download', async () => {
  await ui.run(`dockyard.act('askQuit', false)`);
  await saved((s) => s.askQuit === false, 'the setting');
  const page = `electron.webContents.getAllWebContents().find((w) => w.getURL().startsWith('${one.url}'))`;
  // The steps before take no time at all, so it may still be on its way
  await until(() => deep(`Boolean(${page})`), 'the page');
  await deep(`(${page}.session.once('will-download', () => { globalThis.got = true; }), ${page}.downloadURL('http://127.0.0.1:${slow.address().port}/'), true)`);
  await until(() => deep('globalThis.got === true'), 'the download');
  await quit();
  await many(4);
  const q = (await asked())[3];
  assert.match(q.detail, /A download isn’t finished/);
  assert.equal(q.checkboxLabel, undefined);
});
await step('what ends it from outside never meets the question', async () => {
  if (process.platform === 'win32') return; // it has no such signal
  await ui.run(`dockyard.act('askQuit', true)`);
  await deep(`(electron.dialog.showMessageBox = (...a) => new Promise((done) => a.at(-1).signal.addEventListener('abort', () => done({ response: 1, checkboxChecked: false }))), true)`);
  await quit(); // and not even one that is open
  await stop();
});
await step('“Don’t ask again” is kept, and then it just ends', async () => {
  await open();
  await answer(0, true);
  await quit();
  await gone();
  await saved((s) => s.askQuit === false, 'the answer');
  await open();
  await quit();
  await gone();
});
await step('a tool with something unsaved asks no second question', async () => {
  await open();
  await ui.run(`dockyard.act('pdf')`);
  const pdf = await Line.to((t) => t.url.endsWith('/pdf.html'));
  // Once it is drawn it has said that nothing is unsaved yet, which would otherwise come after what is said here
  await until(() => pdf.run(`typeof window.pdf === 'object' && document.body.innerText.trim() !== ''`), 'the tool');
  await ui.run(`dockyard.act('askQuit', false)`); // what would be lost is asked about all the same
  await pdf.run(`window.pdf.dirty(true)`);
  await until(() => ui.run(`Boolean(document.querySelector('.dirty_'))`), 'its mark in the bar');
  await deep(`(electron.dialog.showMessageBoxSync = () => { asked.push({ second: true }); return 0; }, true)`);
  await answer(0);
  // It waits with the answer until the question was read
  await deep(`(electron.dialog.showMessageBox = (...a) => new Promise((done) => { asked.push(a.at(-1)); globalThis.go = () => done(says); }), true)`);
  await quit();
  await many(1);
  assert.match((await asked())[0].detail, /^What you changed in .* isn’t saved\.$/);
  await deep('(setTimeout(go, 50), true)');
  await gone();
});
await open();
await finish();
