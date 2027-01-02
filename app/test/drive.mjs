// Starts Dockyard for real, in a folder of its own, and works its window as a person does.
// Each test file that uses it has its own Dockyard, so they can run at the same time.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const [program, ...rest] = process.argv.slice(2);
if (!program) throw new Error('Which program?');
const shots = process.env.SHOTS;
export const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-e2e-'));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Dockyard, and a line to its pages ----------
let child, port, inside;
// Nothing stays behind, also when the test is stopped
process.on('exit', () => {
  if (child?.exitCode === null) child.kill('SIGKILL');
  try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* the system clears it later */ }
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
/** A window that lies under another one isn't drawn, and several tests may run at once */
const DRAWN = ['--force-prefers-no-reduced-motion', /* the computers of GitHub have no animations */ '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion'];
export async function start(more = {}, first = []) {
  child = spawn(program, [...first, ...rest, '--remote-debugging-port=0', ...DRAWN], { env: { ...process.env, DOCKYARD_HOME: home, DOCKYARD_TEST_MINUTE: '400', DOCKYARD_TEST_SAYS: '1', DOCKYARD_TEST_DANGER: 'http://127.0.0.1:9/' /* nobody is there */, ...more }, stdio: ['ignore', 'inherit', 'pipe'] });
  port = await new Promise((done, no) => {
    let all = '';
    let heard = 0;
    child.stderr.on('data', (b) => {
      all += b;
      // No test expects one, also if all else went well
      for (const [x] of all.slice(heard).matchAll(/DOCKYARD ERROR .*\n/g)) { heard = all.indexOf(x, heard) + x.length; failed++; console.log(`FAIL  ${x.trim().slice(0, 1500)}`); }
      inside = /Debugger listening on (ws:\S+)/.exec(all)?.[1];
      const at = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(all);
      if (at) done(at[1]);
      if (/App threw an error/.test(all)) setTimeout(() => no(new Error(`Dockyard did not start\n${all}`)), 300).unref();
    });
    child.once('exit', (c) => no(new Error(`Dockyard ended with ${c}\n${all}`)));
    setTimeout(() => no(new Error(`Dockyard did not start\n${all}`)), 30_000).unref();
  });
}
/** Says yes to the questions of the system from now on. It needs a Dockyard that was started with `--inspect=0` */
export async function yes() {
  await deep(`electron.dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false }), true`);
}
/** Runs something in the main process. It needs `--inspect=0` too */
export async function deep(code) {
  const ws = new WebSocket(await until(async () => inside, 'the way inside'));
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
  try { return await new Line(ws).run(`((electron) => (${code}))(process.getBuiltinModule('module').createRequire(process.execPath)('electron'))`); } finally { ws.close(); }
}
/** To a Dockyard that was started in another way */
export const attach = (to) => { port = to; };
export const failures = () => failed;
export async function stop() {
  const gone = new Promise((r) => child.once('exit', r));
  // Windows has no such signal: it would end the app in the middle of its work
  if (process.platform === 'win32') { const main = await Line.to(isUi); await until(() => main.run(`typeof dockyard === 'object' && document.readyState === 'complete'`), 'a window that hears it, also right after the start'); void main.send('Runtime.evaluate', { expression: `dockyard.act('quit', 'now')` }); }
  else child.kill('SIGTERM');
  // Its windows are gone in a moment, but on a busy computer the system took 13 seconds to end the program
  await Promise.race([gone, wait(30_000).then(() => { throw new Error('Dockyard did not quit'); })]);
}
export const targets = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
export class Line {
  constructor(ws) { this.ws = ws; this.n = 0; this.open = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); this.open.get(m.id)?.(m); }; ws.onclose = () => { for (const f of this.open.values()) f({ error: { message: 'The page is gone' } }); }; }
  static async to(find) {
    // A busy computer may need a while for the first one
    const t = await until(async () => (await targets()).find(find), 'a page', 30_000).catch(async (e) => { throw new Error(`${e.message}. There are ${(await targets()).map((x) => x.url.slice(0, 80)).join(', ') || 'none'}`); });
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
    return new Line(ws);
  }
  send(method, params = {}) { const id = ++this.n; if (this.ws.readyState > 1) return Promise.resolve({ error: { message: 'The page is gone' } }); return new Promise((r) => { const late = setTimeout(() => r({ error: { message: `No answer to ${method}` } }), 25_000); this.open.set(id, (m) => { clearTimeout(late); r(m); }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async run(code) {
    const { result, error } = await this.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
    if (error || result.exceptionDetails) throw new Error(error?.message ?? result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  /** The page is there, and not the empty one before it */
  ready() { return until(() => this.run(`location.protocol !== 'about:' && document.readyState === 'complete' && Boolean(document.querySelector('h1, header'))`), 'the page'); }
  async key(key, code, vk, modifiers = 0, text) { for (const type of ['keyDown', 'keyUp']) await this.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, modifiers, ...(text && type === 'keyDown' ? { text } : {}) }); }
  type(text) { return this.send('Input.insertText', { text }); }
  /** With the screen locked a page counts as hidden for its first seconds, and Chromium throws a click on it away */
  async mouse(type, x, y, more = {}) { if (type === 'mousePressed') await until(() => this.run(`document.visibilityState === 'visible'`), 'the page to be shown'); await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...more }); }
  /** Whoever sits at this computer may move the mouse over the window in the middle of it. Then it is done again. */
  async drag(what, to, during) {
    for (let left = 5; ; left--) {
      const [x, y] = await this.run(`(() => { const r = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      const path = [[x, y], ...[0.3, 0.7, 1].map((k) => [x + (to[0] - x) * k, y + (to[1] - y) * k])];
      await this.run(`(window.strange = 0, window.ours = ${JSON.stringify(path)}, window.watching ??= (addEventListener('pointermove', (e) => { if (!ours.some(([x, y]) => Math.abs(x - e.clientX) < 2 && Math.abs(y - e.clientY) < 2)) strange++; }, true), true))`);
      await this.mouse('mousePressed', x, y);
      for (const p of path.slice(1)) await this.mouse('mouseMoved', ...p);
      const wrong = await Promise.resolve(during?.()).catch((e) => e);
      await this.mouse('mouseReleased', ...to);
      const strange = await this.run('strange');
      if (!strange && wrong) throw wrong;
      if (!strange || !left) return;
      await wait(700);
    }
  }
  async shot(name) { const { result } = shots ? await this.send('Page.captureScreenshot') : {}; if (result) fs.writeFileSync(path.join(shots, `${name}.png`), Buffer.from(result.data, 'base64')); }
}
export async function until(f, what, ms = 10_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`It never came: ${what}`);
    await wait(60);
  }
}
export const isUi = (t) => t.url.endsWith('/index.html');
export const at = (u) => (t) => t.url.startsWith(u);

/** A small window over the apps is a page of its own: `jots`, `calc`, `convert`, `qr` or `games` */
const isSmall = (id) => (t) => t.url.endsWith(`/float.html#${id}`);
export const small = async (id) => { await until(async () => (await targets()).some(isSmall(id)), `the small window ${id}`, 30_000).catch(async (e) => { throw new Error(`${e.message}. There are ${(await targets()).map((t) => t.url.split('/').pop()).join(', ')}`); }); const l = await Line.to(isSmall(id)); await until(() => l.run(`Boolean(document.querySelector('.afloat_'))`), `the small window ${id}`); return l; };
export const sunk = (id) => until(async () => !(await targets()).some(isSmall(id)), `an end of the small window ${id}`);

/** The window that is worked. A test sets it with `use` */
export let ui;
export const use = (l) => { ui = l; };
/** Presses a button as a hand does. A click that is made in code comes through even where a real one is swallowed */
export const press = async (name, but = '') => {
  const [x, y] = await ui.run(`(async () => {
    // What is in front comes first: a screen behind a panel may have a button of the same name, and so may a side that is folded away
    const all = [...document.querySelectorAll('button')].filter((x) => !${JSON.stringify(but)} || !x.closest(${JSON.stringify(but)})).sort((a, b) => Boolean(b.closest('[aria-modal=true]')) - Boolean(a.closest('[aria-modal=true]')) || b.checkVisibility() - a.checkVisibility());
    // What is only drawn, such as the first letter in a round picture, isn't part of the name
    const said = (x) => { const y = x.cloneNode(true); for (const e of y.querySelectorAll('[aria-hidden=true]')) e.remove(); return y.textContent; };
    const b = all.find((x) => [x.getAttribute('aria-label') ?? x.textContent, x.getAttribute('aria-label') ?? said(x)].some((y) => y.trim().startsWith(${JSON.stringify(name)})));
    if (!b) throw new Error('No button ' + ${JSON.stringify(name)} + ' in ' + all.map((x) => x.getAttribute('aria-label') ?? x.textContent).join(' | '));
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // A hand waits until it has come to rest. Before its first moment an animation stands still too
    const moves = []; for (let e = b; e; e = e.parentElement) moves.push(...e.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime < 5000));
    await Promise.race([Promise.allSettled(moves.map((a) => a.finished)), new Promise((r) => setTimeout(r, 3000))]);
    const now = () => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    let at = now();
    for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 34)); const next = now(); const same = Math.hypot(next[0] - at[0], next[1] - at[1]) < 0.5; at = next; if (same) break; }
    const top = document.elementFromPoint(...at);
    if (!b.contains(top)) throw new Error('No button to press at ${name.replace(/['`\\$]/g, '')}: over it is ' + (top?.outerHTML ?? 'nothing').slice(0, 200));
    return at;
  })()`);
  await ui.mouse('mouseMoved', x, y);
  await ui.mouse('mousePressed', x, y);
  await ui.mouse('mouseReleased', x, y);
};
/** What a click opens may be loaded first, so a button has a moment to appear */
export const click = async (name, but) => {
  for (let left = 20; ; left--) {
    try { return await press(name, but); } catch (e) { if (!left || !/No button/.test(e.message)) throw e; }
    await wait(100);
  }
};
/** To a page of the settings, which are a small window. `what` opens something over the main window, so that is worked again afterwards. Without it the settings are, until `leave` */
let behind = null;
export const prefs = async (page, what) => {
  if (!behind) {
    const main = ui;
    if (!(await targets()).some(isSmall('prefs'))) { await click('More'); await click('Settings of Dockyard'); }
    behind = main;
    use(await small('prefs'));
  }
  await until(() => ui.run(`Boolean(document.querySelector('.prefs_ nav'))`), 'the settings');
  await ui.run(`[...document.querySelectorAll('.prefs_ nav button')].find((b) => b.textContent === ${JSON.stringify(page)}).click()`);
  // A page may be called like what is on it
  if (what) { await click(what, '.prefs_ nav'); back(); }
};
/** Back to the main window, with the settings still there */
export const back = () => { if (behind) use(behind); behind = null; };
export const leave = async () => { if (behind) { void ui.key('Escape', 'Escape', 27); back(); } else await ui.run(`dockyard.act('sink', 'prefs')`); await sunk('prefs'); };
export const text = () => ui.run('document.body.innerText');
/** Chooses a file, as a person does in the window of the system */
export const give = async (field, name, file) => {
  await until(() => ui.run(`Boolean(document.querySelector(${JSON.stringify(field)}))`), 'the field for a file');
  await ui.run(`(() => { const all = new DataTransfer(); all.items.add(new File([Uint8Array.from(atob(${JSON.stringify(fs.readFileSync(file).toString('base64'))}), (c) => c.charCodeAt(0))], ${JSON.stringify(name)})); const x = document.querySelector(${JSON.stringify(field)}); x.files = all.files; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
};
/** With the businesses and the money of the person, which have files of their own */
export const state = () => { const read = (f) => JSON.parse(fs.readFileSync(path.join(home, f), 'utf8')); const s = read('dockyard.json'); return { bills: [], brands: [], clients: [], goods: [], moves: [], pays: [], costs: [], purses: [], entries: [], plans: [], limits: [], goals: [], puts: [], contacts: [], events: [], files: [], folders: [], shares: [], pages: [], ...(s.pair ? read('business.json') : {}), ...(s.purse ? read('money.json') : {}), ...(s.book ? read('contacts.json') : {}), ...(s.diary ? read('calendar.json') : {}), ...(s.drive ? read('files.json') : {}), ...s }; };
export const saved = (f, what) => until(async () => f(state()), what);
export const apps = (s) => s.profiles.flatMap((p) => p.workspaces.flatMap((w) => w.apps));
export const add = async (url, label, login) => {
  await click('Add an app');
  await until(() => ui.run(`Boolean(document.querySelector('#cat-q'))`), 'the catalogue');
  await until(() => ui.run(`(document.querySelector('#cat-q').focus(), document.activeElement?.id === 'cat-q')`), 'its field');
  await ui.type(url);
  await until(async () => (await text()).includes('Any web address') || ui.run(`Boolean([...document.querySelectorAll('.found button')][0])`), 'the address');
  await ui.key('Enter', 'Enter', 13);
  await until(() => ui.run(`document.activeElement?.id === 'app-name'`), 'the question about the name');
  if (!await ui.run(`Boolean(document.querySelector('#acct'))`)) await click('Add a line under the name');
  await until(() => ui.run(`(document.querySelector('#acct')?.focus(), document.activeElement?.id === 'acct')`), 'the line under it');
  await ui.type(label);
  if (login) await click(login);
  await wait(50);
  await click('Add to');
};

let failed = 0;
export async function step(name, f) {
  const t = Date.now();
  try {
    await f();
    console.log(`ok    ${name} (${Date.now() - t} ms)`);
    return true;
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 12).join('\n      ')}`);
    // On another computer this is all that one sees of it
    if (process.env.CI) console.log(`      The window says: ${String(await text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 1500)}`);
    await ui?.shot(`fail-${path.basename(process.argv[1], '.mjs')}-${failed}`);
    if (process.env.FIRST) await finish(); // while one works on it, the first is enough
    return false;
  }
}

/** Ends Dockyard and the test */
export async function finish() {
  await stop().catch((e) => { failed++; console.log(`FAIL  ${e.message}`); child.kill('SIGKILL'); });
  console.log(failed ? `${failed} failed` : 'All good');
  process.exit(failed ? 1 : 0);
}
/** A file that was there from before, so that nobody is asked who they are */
/** `SIZE=922x640` tries a test in a window as small as on the computers of GitHub, and `LIGHT=1` in light colours */
const [wide, high] = (process.env.SIZE ?? '').split('x').map(Number);
const sized = (what) => (high ? { ...what, profiles: what.profiles?.map((p) => ({ bounds: { x: 40, y: 40, width: wide, height: high }, ...p })) } : what);
/** A minute is short in a test, so what sleeps wakes by itself there. Only e2e.mjs looks at how it is at first */
export const begin = (all, asked = true, what = { wakes: true, ...sized(all) }) => fs.writeFileSync(path.join(home, 'dockyard.json'), JSON.stringify(asked ? { ...what, kit: { who: Object.fromEntries((what.profiles ?? []).map((p) => [p.id, true])), ...what.kit } } : what)); // the apps of the tests have logins from before there were identities, and nobody is asked about that

const sitePage = (name) => `<!doctype html><title>(3) ${name}</title><link rel="icon" href="/icon.svg"><body style="font:20px system-ui;padding:30px"><h1>${name}</h1><p>needle one, needle two</p><button id="n" onclick="window.note=new Notification('Hello from ${name}',{body:'A message'});note.onclick=()=>document.title='clicked'">notify</button><a id="out" href="https://example.org/" target="_blank">out</a>`;
/** A small site on this computer */
export const site = (name) => new Promise((done) => {
  let gone = 0;
  const s = http.createServer((q, r) => {
    if (q.url === '/icon.svg') return r.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="green"/></svg>');
    // This one is there only once
    const lost = q.url === '/gone' && gone++ > 0;
    r.writeHead(lost ? 404 : 200, { 'content-type': 'text/html' }).end(lost ? '<h1>Not here</h1>' : sitePage(name));
  }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});
/** Three apps in a workspace, the first two of the same site. Nobody is asked who they are */
export const usual = (one, two) => {
  const app = (n, label, url) => ({ id: `appapp0${n}`, name: `App ${n}`, label, url, color: '#335577', login: `login00${n}`, sleep: 15 });
  return { version: 1, me: { name: 'Ada', asked: true }, profiles: [{ id: 'profile01', name: 'Personal', open: 'spaceone1', look: { color: 'kelp', mode: process.env.LIGHT ? 'light' : 'dark' }, workspaces: [
    { id: 'spaceone1', name: 'Main', open: 'appapp01', apps: [app(1, 'first', one.url), app(2, 'second', one.url), app(3, 'other', two.url)] }, { id: 'spacetwo2', name: 'Talk', apps: [] }] }] };
};
