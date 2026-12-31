// No internet, pages to read later, the source of a page, and a signature from a photo: node test/e2e-reading.mjs <Electron itself> dist
// (the internet is taken away from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { at, begin, click, deep, finish, give, home, isUi, Line, start, step, targets, text, ui, until, use, usual, wait, saved, yes } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
/** A site that says what it was asked for, and with which cookies */
const seen = [];
const page = (title, more = '') => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font:20px system-ui;padding:30px"><h1>${title}</h1><p id="p">as it was sent</p>${more}<script>document.getElementById('p').textContent='as it is now';document.cookie='who=${encodeURIComponent(title)}'</script></body></html>`;
const serve = (name) => new Promise((done) => {
  const s = http.createServer((q, r) => { seen.push({ name, url: q.url, cookie: q.headers.cookie ?? '' }); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page(q.url === '/' ? name : `Story ${q.url.slice(1)}`)); }).listen(0, '127.0.0.1', () => done(s));
});
const [a, b] = await Promise.all([serve('One'), serve('Two')]);
const port = (s) => s.address().port;
// Names that aren't of one's own network, so that being without internet matters to them
const [one, two] = [`http://one.dockyardtest.com:${port(a)}/`, `http://two.dockyardother.com:${port(b)}/`];
const s = usual({ url: one }, { url: two });
s.profiles[0].look = { color: 'harbour', mode: 'light', pins: ['home', 'timer', 'tasks', 'jots', 'later', 'typing', 'games', 'notifications', 'shot', 'source', 'focus', 'catalogue', 'layout', 'theme'] };
begin(s);
await start({}, ['--inspect=0', '--host-resolver-rules=MAP *.dockyardtest.com 127.0.0.1, MAP *.dockyardother.com 127.0.0.1']);
await yes();
const main = await Line.to(isUi);
use(main);
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
/** Takes the internet away from the page of App 1. What a session can do for that has no effect on a page that is opened */
const line = (off) => deep(`(async () => { const wc = electron.webContents.getAllWebContents().find((x) => x.getURL().startsWith(${JSON.stringify(one)})); if (!wc.debugger.isAttached()) wc.debugger.attach(); await wc.debugger.sendCommand('Network.enable'); await wc.debugger.sendCommand('Network.emulateNetworkConditions', { offline: ${off}, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); return true; })()`);
const has = (what) => until(async () => (await text()).includes(what), what);
const hasNot = (what) => until(async () => !(await text()).includes(what), `no more ${what}`);
const panes = () => ui.run(`[...document.querySelectorAll('[data-page]')].map((x) => x.dataset.page).join()`);

await step('without the internet the games are there in place of the app, and it comes back by itself', async () => {
  await until(async () => (await panes()) === 'appapp01', 'the page');
  await ui.shot('reading-bar');
  await line(true);
  await click('Reload');
  await has('You’re offline');
  assert.ok(await ui.run(`document.querySelectorAll('.lost_ .all_ button').length > 5`), 'the games');
  assert.equal(await panes(), '', 'no page is in the way');
  await wait(400);
  await ui.shot('reading-offline');
  await line(false);
  await ui.run(`window.dispatchEvent(new Event('online'))`);
  await until(async () => (await panes()) === 'appapp01', 'the page again');
  await hasNot('You’re offline');
});
await step('a game that is going on isn’t taken away', async () => {
  await line(true);
  await click('Reload');
  await has('You’re offline');
  await ui.run(`document.querySelector('.all_ button').click()`);
  await until(() => ui.run(`!document.querySelector('.lost_ .all_')`), 'the game');
  await wait(300);
  await ui.shot('reading-game');
  await line(false);
  await ui.run(`window.dispatchEvent(new Event('online'))`);
  await has('You’re back online');
  assert.ok(await ui.run(`Boolean(document.querySelector('.lost_')) && !document.querySelector('.lost_ .all_')`), 'the game is still there');
  await click('Open App 1');
  await until(async () => (await panes()) === 'appapp01', 'the page');
});
await step('the source of a page, as it was sent and as it is now', async () => {
  await click('View source');
  await until(async () => (await ui.run(`document.querySelector('.source .cm-content')?.textContent ?? ''`)).includes('as it was sent'), 'what was sent');
  assert.equal(await panes(), '');
  await wait(200);
  await ui.shot('reading-source');
  await click('As it is now');
  await until(async () => /<p id="p">as it is now/.test(await ui.run(`document.querySelector('.source .cm-content')?.textContent ?? ''`)), 'what it is now');
  await click('Tidy');
  await click('View source');
  await until(async () => (await panes()) === 'appapp01', 'the page');
});
await step('a page is kept to read later, opened in a tab, and marked as read', async () => {
  await click('Read later');
  await click('Keep this page');
  await saved((x) => x.profiles[0].workspaces[0].home.tasks.some((t) => t.url === one && t.text === 'One'), 'the page on the list');
  await ui.run(`document.querySelector('.later .field').focus()`);
  await ui.type(`${two}long-read`);
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await saved((x) => x.profiles[0].workspaces[0].home.tasks.length === 2, 'the other one');
  await has('two.dockyardother.com');
  await wait(300);
  await ui.shot('reading-list');
  const apps = (await saved((x) => x, 'it')).profiles[0].workspaces[0].apps.length;
  await click('Open two.dockyardother.com');
  await until(async () => /^r/.test(await panes()), 'its page');
  await until(() => ui.run(`document.querySelector('.tab.read')?.textContent.includes('Story long-read')`), 'its title on the tab');
  await saved((x) => x.profiles[0].workspaces[0].home.tasks.some((t) => t.text === 'Story long-read' && !t.done), 'its title on the list');
  assert.equal((await saved((x) => x, 'it')).profiles[0].workspaces[0].apps.length, apps, 'it is no app');
  await wait(300);
  await ui.shot('reading-tab');
  // A page has its own source and address too
  await click('View source');
  await until(async () => (await ui.run(`document.querySelector('.source .cm-content')?.textContent ?? ''`)).includes('as it was sent'), 'its source');
  await click('Show the page');
  await click('Main');
  await until(async () => (await panes()) === 'appapp01', 'the app');
  await click('Read Story long-read');
  await until(async () => /^r/.test(await panes()), 'the page to read');
  await click('Mark as read');
  await until(() => ui.run(`!document.querySelector('.tab.read')`), 'the tab to be gone');
  await until(async () => (await panes()) === 'appapp01', 'the app');
  await saved((x) => x.profiles[0].workspaces[0].home.tasks.some((t) => t.text === 'Story long-read' && t.done), 'the task done');
  await until(async () => !(await targets()).some((t) => t.url.endsWith('/long-read')), 'its page to be closed');
});
await step('a page of a site that is an app has the login of that app', async () => {
  await click('Tasks');
  await click('Open One');
  await until(async () => /^r/.test(await panes()), 'its page');
  assert.ok(seen.filter((x) => x.name === 'One').at(-1).cookie.includes('who=One'), 'the cookies of the app');
  await click('Close One');
  await until(() => ui.run(`!document.querySelector('.tab.read')`), 'the tab to be gone');
  assert.ok((await saved((x) => x, 'it')).profiles[0].workspaces[0].home.tasks.some((t) => t.text === 'One' && !t.done), 'it stays on the list');
});
await step('a signature from a photo lies on the page without its paper', async () => {
  const d = await PDFDocument.create();
  d.addPage([420, 594]).drawText('Sign here', { x: 40, y: 520, size: 24 });
  const file = path.join(home, 'Lease.pdf');
  fs.writeFileSync(file, await d.save());
  // Written on paper that is darker on one side, as in a photo
  const photo = await ui.run(`(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 500; const p = c.getContext('2d'); const g = p.createLinearGradient(0, 0, 900, 300); g.addColorStop(0, '#8d8676'); g.addColorStop(1, '#f3ecdc'); p.fillStyle = g; p.fillRect(0, 0, 900, 500); p.strokeStyle = '#1c2f86'; p.lineWidth = 7; p.lineCap = 'round'; p.beginPath(); p.moveTo(200, 300); p.bezierCurveTo(260, 60, 330, 60, 330, 300); p.bezierCurveTo(330, 420, 400, 180, 470, 260); p.bezierCurveTo(540, 340, 560, 200, 700, 250); p.stroke(); return c.toDataURL('image/jpeg', .9).split(',')[1]; })()`);
  const image = path.join(home, 'signature.jpg');
  fs.writeFileSync(image, Buffer.from(photo, 'base64'));
  await click('More');
  await click('Edit a PDF');
  use(await Line.to(at('dockyard-pdf:')));
  await ui.ready();
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await give('#pdf-file', 'Lease.pdf', file);
  await until(() => ui.run(`document.querySelectorAll('[data-sheet]').length === 1`), 'the page');
  await click('Sign');
  await ui.run(`HTMLInputElement.prototype.click = () => {}, true`); // the window of the system stays shut
  await click('Use a photo of it');
  await give('#picture-file', 'signature.jpg', image);
  const clear = () => ui.run(`(async () => { const i = new Image(); i.src = document.querySelector('[data-item] image').getAttribute('href'); await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const p = c.getContext('2d'); p.drawImage(i, 0, 0); const d = p.getImageData(0, 0, c.width, c.height).data; let n = 0, ink = 0; for (let k = 3; k < d.length; k += 4) { if (d[k] < 10) n++; if (d[k] > 200) ink++; } return [n / (d.length / 4), ink, c.width]; })()`);
  await until(() => ui.run(`Boolean(document.querySelector('[data-item] image'))`), 'the signature');
  const [part, ink, width] = await clear();
  assert.ok(part > 0.8 && ink > 2000 && width < 700, `${part} is clear, ${ink} of ink, ${width} wide`);
  await wait(300);
  await ui.shot('reading-sign');
  await click('Remove the paper');
  await until(async () => (await clear())[0] === 0, 'the paper again');
  await click('Remove the paper');
  await until(async () => (await clear())[0] > 0.8, 'no paper');
  await click('Save a copy');
  await until(async () => fs.readdirSync(path.join(home, 'Downloads')).some((f) => /^Lease.*\.pdf$/.test(f)), 'the file');
});
await step('it is kept with a password, and signs another PDF, also one that never had paper', async () => {
  const into = async (id, what) => { await until(() => ui.run(`Boolean(document.querySelector('#${id}'))`), id); await ui.run(`(document.querySelector('#${id}').focus(), document.querySelector('#${id}').select())`); await ui.type(what); };
  const keep = async (name) => { await click('Keep it for next time'); await into('g-name', name); await into('g-password', 'green lamp tower'); await into('g-again', 'green lamp tower'); await into('g-hint', 'The hill'); await ui.key('Enter', 'Enter', 13, 0, '\r'); await until(() => ui.run(`!document.querySelector('.cover')`), 'the dialog to go'); };
  const images = () => ui.run(`document.querySelectorAll('[data-item] image').length`);
  await ui.shot('reading-sign-keep');
  assert.ok(await ui.run(`(() => { const b = document.querySelector('.styles'); const r = b.getBoundingClientRect(); return [...b.children].every((x) => { const q = x.getBoundingClientRect(); return q.left >= r.left && q.right <= r.right; }) && r.right <= innerWidth; })()`), 'the bar holds all its buttons');
  await keep('From paper');
  await saved((s) => s.signs?.length === 1, 'the first');
  // A picture that is see-through already has no paper to take away
  const clean = path.join(home, 'clean.png');
  fs.writeFileSync(clean, Buffer.from(await ui.run(`(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 200; const p = c.getContext('2d'); p.lineWidth = 8; p.beginPath(); p.moveTo(40, 150); p.lineTo(300, 40); p.lineTo(560, 150); p.stroke(); return c.toDataURL('image/png').split(',')[1]; })()`), 'base64'));
  await click('Sign');
  await click('Use a photo');
  await give('#picture-file', 'clean.png', clean);
  await until(async () => (await images()) === 2, 'the second on the page');
  await keep('Clean');
  await saved((s) => s.signs?.length === 2 && !JSON.stringify(s.signs).includes('image/png'), 'both, locked');
  await click('Save a copy');
  await wait(500);
  const here = ui;
  use(main);
  const had = new Set((await targets()).map((t) => t.id));
  await click('More');
  await click('Edit a PDF');
  use(await Line.to((t) => t.url.startsWith('dockyard-pdf:') && !had.has(t.id)));
  await give('#pdf-file', 'Lease.pdf', path.join(home, 'Lease.pdf'));
  await until(() => ui.run(`document.querySelectorAll('[data-sheet]').length === 1`), 'the page');
  await click('Sign');
  await click('From paper');
  await into('g-word', 'green lamp tower');
  await click('Put it on the page');
  await until(async () => (await images()) === 1, 'the signature');
  await ui.shot('reading-sign-again');
  const count = () => fs.readdirSync(path.join(home, 'Downloads')).length;
  const n = count();
  await click('Save a copy');
  await until(async () => count() > n, 'the signed copy');
  // Dockyard asks before it closes a PDF that isn't saved yet, and that would hold up the end
  for (const l of [ui, here]) await until(() => l.run(`document.body.innerText.includes('Saved in your Downloads')`), 'the word that it is saved');
  use(here);
  use(main);
});
a.close(); b.close();
a.closeAllConnections(); b.closeAllConnections();
await finish();
