// Runs Dockyard for real, in a folder of its own, against two small sites on
// this computer: node test/e2e.mjs <the program of Electron, or of the made app>
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const [program, ...rest] = process.argv.slice(2);
if (!program) throw new Error('Which program?');
const shots = process.env.SHOTS;
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-e2e-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- two sites ----------
const page = (name) => `<!doctype html><title>(3) ${name}</title><link rel="icon" href="/icon.svg"><body style="font:20px system-ui;padding:30px"><h1>${name}</h1><p>needle one, needle two</p><button id="n" onclick="window.note=new Notification('Hello from ${name}',{body:'A message'});note.onclick=()=>document.title='clicked'">notify</button><a id="out" href="https://example.org/" target="_blank">out</a>`;
const site = (name) => new Promise((done) => {
  const s = http.createServer((q, r) => {
    if (q.url === '/icon.svg') return r.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="green"/></svg>');
    r.writeHead(200, { 'content-type': 'text/html' }).end(page(name));
  }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});
const [one, two] = await Promise.all([site('One'), site('Two')]);

// ---------- Dockyard, and a line to its pages ----------
let child, port;
// Nothing stays behind, also when the test is stopped
process.on('exit', () => {
  if (child?.exitCode === null) child.kill('SIGKILL');
  try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* the system clears it later */ }
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
async function start() {
  child = spawn(program, [...rest, '--remote-debugging-port=0'], { env: { ...process.env, DOCKYARD_HOME: home, DOCKYARD_TEST_MINUTE: '400' }, stdio: ['ignore', 'inherit', 'pipe'] });
  port = await new Promise((done, no) => {
    let all = '';
    child.stderr.on('data', (b) => {
      all += b;
      const at = /ws:\/\/[^:]+:(\d+)\//.exec(all);
      if (at) done(at[1]);
    });
    child.once('exit', (c) => no(new Error(`Dockyard ended with ${c}\n${all}`)));
    setTimeout(() => no(new Error(`Dockyard did not start\n${all}`)), 30_000).unref();
  });
}
async function stop() {
  const gone = new Promise((r) => child.once('exit', r));
  // Windows has no such signal: it would end the app in the middle of its work
  if (process.platform === 'win32') void ui.send('Runtime.evaluate', { expression: `dockyard.act('quit')` });
  else child.kill('SIGTERM');
  await Promise.race([gone, wait(8000).then(() => { throw new Error('Dockyard did not quit'); })]);
}
const targets = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
class Line {
  constructor(ws) { this.ws = ws; this.n = 0; this.open = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); this.open.get(m.id)?.(m); }; ws.onclose = () => { for (const f of this.open.values()) f({ error: { message: 'The page is gone' } }); }; }
  static async to(find) {
    const t = await until(async () => (await targets()).find(find), 'a page');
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
  async mouse(type, x, y, more = {}) { await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...more }); }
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
async function until(f, what, ms = 10_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`It never came: ${what}`);
    await wait(60);
  }
}
const isUi = (t) => t.url.endsWith('/index.html');
const at = (u) => (t) => t.url.startsWith(u);

let ui;
const press = (name) => ui.run(`(() => { const all = [...document.querySelectorAll('button')]; const b = all.find((x) => (x.getAttribute('aria-label') ?? x.textContent).trim().startsWith(${JSON.stringify(name)})); if (!b) throw new Error('No button ' + ${JSON.stringify(name)} + ' in ' + all.map((x) => x.getAttribute('aria-label') ?? x.textContent).join(' | ')); b.click(); })()`);
/** What a click opens may be loaded first, so a button has a moment to appear */
const click = async (name) => {
  for (let left = 20; ; left--) {
    try { return await press(name); } catch (e) { if (!left || !/No button/.test(e.message)) throw e; }
    await wait(100);
  }
};
const text = () => ui.run('document.body.innerText');
/** Chooses a file, as a person does in the window of the system */
const give = async (field, name, file) => {
  await until(() => ui.run(`Boolean(document.querySelector(${JSON.stringify(field)}))`), 'the field for a file');
  await ui.run(`(() => { const all = new DataTransfer(); all.items.add(new File([Uint8Array.from(atob(${JSON.stringify(fs.readFileSync(file).toString('base64'))}), (c) => c.charCodeAt(0))], ${JSON.stringify(name)})); const x = document.querySelector(${JSON.stringify(field)}); x.files = all.files; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
};
const state = () => JSON.parse(fs.readFileSync(path.join(home, 'dockyard.json'), 'utf8'));
const saved = (f, what) => until(async () => f(state()), what);
const apps = (s) => s.profiles.flatMap((p) => p.workspaces.flatMap((w) => w.apps));
const add = async (url, label, login) => {
  await click('Add an app');
  await until(() => ui.run(`Boolean(document.querySelector('#cat-q'))`), 'the catalogue');
  await until(() => ui.run(`(document.querySelector('#cat-q').focus(), document.activeElement?.id === 'cat-q')`), 'its field');
  await ui.type(url);
  await until(async () => (await text()).includes('Any web address') || ui.run(`Boolean([...document.querySelectorAll('.found button')][0])`), 'the address');
  await ui.key('Enter', 'Enter', 13);
  await until(() => ui.run(`document.activeElement?.id === 'acct'`), 'the question about the login');
  await ui.type(label);
  if (login) await click(login);
  await wait(50);
  await click('Add to');
};

let failed = 0;
async function step(name, f) {
  const t = Date.now();
  try {
    await f();
    console.log(`ok    ${name} (${Date.now() - t} ms)`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 4).join('\n      ')}`);
    await ui?.shot(`fail-${failed}`);
  }
}

await start();
ui = await Line.to(isUi);
await step('it starts with a welcome and the catalogue', async () => {
  await until(async () => (await text()).includes('Welcome to Dockyard'), 'the welcome');
  await ui.shot('welcome');
});
await step('the catalogue has icons, and they come with the app', async () => {
  const icons = await ui.run(`(async () => {
    const all = [...document.querySelectorAll('.stacks img, .found img')];
    const bad = [];
    for (const i of all) { i.loading = 'eager'; await i.decode().catch(() => {}); if (i.naturalWidth !== 96) bad.push(i.src); }
    return { stacks: document.querySelectorAll('.stacks img').length, found: document.querySelectorAll('.found img').length, away: all.filter((i) => !i.src.startsWith('file:')).length, bad };
  })()`);
  if (icons.stacks < 10 || icons.found < 20 || icons.away || icons.bad.length) throw new Error(JSON.stringify(icons));
});
await step('an address becomes an app', async () => {
  await add(one.url, 'first');
  await Line.to(at(one.url));
  await saved((s) => apps(s).length === 1, 'one app');
});
await step('its icon and its count show', async () => {
  await until(() => ui.run(`document.querySelector('.app .tile img')?.src.startsWith('data:image/svg')`), 'the icon');
  await until(() => ui.run(`document.querySelector('.app .badge')?.textContent === '3'`), 'the badge');
});
let a, b;
await step('a second one of the same site has its own login', async () => {
  a = await Line.to(at(one.url));
  await a.ready();
  await a.run(`document.cookie='login=first;max-age=9999'; localStorage.setItem('who','first')`);
  await add(one.url, 'second');
  await until(async () => (await targets()).filter(at(one.url)).length === 2, 'two pages');
  for (const t of (await targets()).filter(at(one.url))) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (!(await l.run('document.cookie'))) b = l;
  }
  assert.ok(b, 'both have the cookie');
  assert.equal(await b.run(`localStorage.getItem('who')`), null);
  await b.run(`document.cookie='login=second;max-age=9999'`);
  assert.equal(await a.run('document.cookie'), 'login=first');
});
await step('a third one shares the first login', async () => {
  await add(one.url, 'shared', `The same as ${new URL(one.url).host}, first`);
  const s = await saved((x) => apps(x).length === 3 && x, 'three apps');
  const [x, , z] = apps(s);
  assert.equal(x.login, z.login);
  assert.notEqual(x.login, apps(s)[1].login);
  await ui.shot('three');
});
await step('split view shows two, and the divider answers the keyboard', async () => {
  await add(two.url, 'other');
  await click('Split view');
  await until(() => ui.run(`document.querySelectorAll('.panel .hit').length > 1`), 'the choice');
  await ui.run(`document.querySelector('.panel .hit').click()`);
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 2`), 'two panes');
  await ui.run(`document.querySelector('.divider').focus()`);
  await ui.key('ArrowRight', 'ArrowRight', 39);
  await saved((s) => s.profiles[0].workspaces[0].ratio === 54, 'the ratio');
  await ui.shot('split');
});
await step('⌘K finds an app, and Escape closes it', async () => {
  await click('Go to or do anything');
  await until(() => ui.run(`document.activeElement?.getAttribute('role') === 'combobox'`), 'the field');
  await ui.type('sec');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('second')`), 'the app');
  await ui.shot('palette');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.palette')`), 'closed');
});
await step('a page that notifies is written down, and do not disturb is kept', async () => {
  const other = await Line.to(at(two.url));
  await other.run(`document.querySelector('#n').click()`);
  await click('Notifications');
  await until(async () => (await text()).includes('Hello from Two'), 'the notification');
  await ui.run(`document.querySelector('.switch').click()`);
  await saved((s) => s.dnd, 'do not disturb');
  await ui.shot('notifications');
  await ui.run(`document.querySelector('.note').click()`);
});
await step('an app out of view falls asleep, and one that must stay awake does not', async () => {
  const s = state();
  const w = s.profiles[0].workspaces[0];
  const hidden = w.apps.filter((x) => x.id !== w.open && x.id !== w.second);
  assert.equal(hidden.length, 2);
  // It has been out of view for a while, so without this it could sleep again before it is counted
  await ui.run(`dockyard.act('sleep', ${JSON.stringify(hidden[1].id)})`);
  await until(async () => (await targets()).length < 5, 'one asleep');
  await ui.run(`dockyard.act('changeApp', ${JSON.stringify(hidden[0].id)}, { sleep: 0 }).then(() => dockyard.act('changeApp', ${JSON.stringify(hidden[1].id)}, { sleep: 5 }))`);
  await ui.run(`dockyard.act('wake', ${JSON.stringify(hidden[0].id)}).then(() => dockyard.act('wake', ${JSON.stringify(hidden[1].id)}))`);
  await until(async () => (await targets()).length === 5, 'four pages and the window');
  await until(async () => (await targets()).length === 4, 'one asleep');
  await wait(1200);
  assert.equal((await targets()).length, 4);
  await click(`${hidden[1].name}, ${hidden[1].label}`);
  await until(async () => (await targets()).length === 5, 'awake again');
});
await step('a page can be searched', async () => {
  const s = state().profiles[0].workspaces[0];
  await ui.run(`window.hits = null; dockyard.onFind((r) => { window.hits = r; })`);
  await ui.run(`dockyard.act('find', ${JSON.stringify(s.open)}, 'needle')`);
  await until(() => ui.run('window.hits?.of === 2'), 'two matches');
  await ui.run(`dockyard.act('endFind', ${JSON.stringify(s.open)})`);
});
await step('theme, workspaces and a second profile', async () => {
  await click('Theme');
  await until(async () => (await text()).includes('Theme for Personal'), 'the panel');
  await click('Dark');
  await click('Kelp');
  await saved((s) => s.profiles[0].look.mode === 'dark' && s.profiles[0].look.color === 'kelp', 'the look');
  await ui.shot('theme');
  await ui.key('Escape', 'Escape', 27);
  await ui.run(`dockyard.act('addWorkspace', 'Talk')`);
  await saved((s) => s.profiles[0].workspaces.length === 2, 'the workspace');
  await until(async () => (await text()).includes('Add to Talk'), 'its catalogue');
  await ui.run(`dockyard.act('addProfile', 'Studio')`);
  await until(async () => (await targets()).filter(isUi).length === 2, 'its window');
  await saved((s) => s.windows.length === 2 && s.profiles[1].look.color !== 'kelp', 'the profile');
});
await step('the list moves by its dots, and its edge makes it wider or only icons', async () => {
  const main = JSON.stringify(state().profiles[0].workspaces[0].id);
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  // A window that is covered isn't drawn, and the mouse waits for that
  await ui.run(`dockyard.act('openProfile', ${JSON.stringify(state().profiles[0].id)})`);
  await ui.run(`dockyard.act('openWorkspace', ${main})`);
  await until(() => ui.run(`document.visibilityState === 'visible' && new Promise((r) => { requestAnimationFrame(() => r(true)); setTimeout(() => r(false), 300); })`), 'a window that is drawn');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length === 2`), 'the panes');
  const [w, h] = await ui.run('[innerWidth, innerHeight]');
  const box = (what) => ui.run(`(() => { const r = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
  const free = async () => { // no page lies under the list
    const [l, t, r, b] = await box('nav.apps');
    for (const i of [0, 1]) {
      const p = await ui.run(`(() => { const r = document.querySelectorAll('[data-page]')[${i}].getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
      assert.ok(p[2] - p[0] > 100 && p[3] - p[1] > 100 && (p[0] >= r || p[2] <= l || p[1] >= b || p[3] <= t), `a page at ${p} and the list at ${[l, t, r, b]}`);
    }
  };
  await ui.drag('.resize', [330, 300]);
  await look((l) => l.width === 330 && l.names, 'a wider list');
  await free();
  await ui.drag('.resize', [60, 300]);
  await look((l) => !l.names, 'only icons');
  await ui.drag('.resize', [90, 300]);
  await look((l) => !l.names && l.icon === 50, 'larger icons');
  await free();
  for (const [side, to] of [['right', [w - 30, h / 2]], ['bottom', [w / 2, h - 20]], ['top', [w / 2, 80]], ['left', [20, h / 2]]]) {
    await ui.drag('.grip', to, async () => {
      await until(() => ui.run(`Boolean(document.querySelector('.zone.on.${side}'))`), `the place ${side}`);
      if (side === 'bottom') await ui.shot('moving');
    });
    await look((l) => l.list === side, side);
    await until(() => ui.run(`Boolean(document.querySelector('nav.apps.${side}')) && !document.querySelector('.zones')`), 'the list there');
    await free();
    if (side === 'bottom') {
      await ui.drag('.resize', [w / 2, h - 100]);
      await look((l) => l.icon === 64, 'a higher list has larger icons');
      await free();
    }
  }
  const [x, y] = await box('.app');
  await ui.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + 5, y: y + 5, deltaX: 0, deltaY: 100, modifiers: 4 });
  await look((l) => l.icon === 60, '⌘ and the wheel');
  assert.equal(await ui.run(`Boolean(document.querySelector('.panel'))`), false, 'moving it does not open the panel');
});
await step('the layout is a click away, and goes back to how it was', async () => {
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  await ui.run(`document.querySelector('nav.apps .list').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 40, clientY: innerHeight - 40 }))`);
  await until(() => ui.run(`(() => { const r = document.querySelector('.panel')?.getBoundingClientRect(); return r && r.bottom <= innerHeight && r.left === 40; })()`), 'the panel at the pointer');
  await click('Bottom');
  await click('Icons and names');
  await ui.run(`(() => { const i = document.querySelector('#icon-size'); i.value = 44; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('Only in a split');
  await look((l) => l.list === 'bottom' && l.names && l.icon === 44 && !l.bar, 'the choices');
  await ui.shot('layout');
  await click('Hidden');
  await until(() => ui.run(`!document.querySelector('nav.apps')`), 'no list');
  await click('Back to how it was at first');
  await look((l) => l.list === 'left' && !l.hidden && l.bar && l.icon === 32 && l.width === 244, 'the usual');
  await ui.key('Escape', 'Escape', 27);
});
await step('a gradient, own colours, the shortcuts and About', async () => {
  const look = (f, what) => saved((s) => f(s.profiles[0].look), what);
  await click('Theme');
  await click('Deep water');
  await look((l) => l.blend?.from === '#0b3c5d', 'the gradient');
  await until(() => ui.run(`getComputedStyle(document.querySelector('header')).backgroundImage.startsWith('linear-gradient')`), 'the gradient on the frame');
  await click('My own colours');
  await ui.run(`(() => { const i = document.querySelector('.own input[type=color]'); i.value = '#ffee00'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await look((l) => l.blend?.from === '#ffee00', 'own colours');
  await ui.shot('gradient');
  await click('Kelp');
  await look((l) => l.blend === null && l.color === 'kelp', 'one colour');
  await ui.key('Escape', 'Escape', 27);
  await click('More');
  await click('Keyboard shortcuts');
  await until(() => ui.run(`document.querySelectorAll('.keyline').length > 25`), 'the shortcuts');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Search the shortcuts'`), 'the search field');
  await ui.type('split');
  await until(() => ui.run(`document.querySelectorAll('.keyline').length === 2`), 'the ones for a split');
  await ui.key('Escape', 'Escape', 27);
  await click('More');
  await click('About Dockyard');
  await until(async () => (await text()).includes('MLabs Technologies Ltd') && (await text()).includes('with Chromium'), 'About');
  await click('Done');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length > 0`), 'the pages again');
});
await step('Home asks for a name, and has tasks, one thing for today, a photo and a quote', async () => {
  const home = (f, what) => saved((s) => f(s.profiles[0].workspaces.find((w) => w.id === s.profiles[0].open).home, s), what);
  await click('Home');
  await until(() => ui.run(`document.querySelector('.home .back.here')?.naturalWidth === 1920`), 'the photo');
  assert.equal(await ui.run(`document.querySelectorAll('[data-page]').length`), 0, 'no page lies over it');
  await until(() => ui.run(`document.activeElement?.id === 'your-name'`), 'the question');
  await ui.type('Ada');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await until(async () => /Good \w+, Ada|Still up, Ada/.test((await text()).replace(/\s+/g, ' ').replace(' ,', ',')), 'the greeting');
  await saved((x) => x.me.name === 'Ada' && x.me.asked, 'the name');
  await ui.run(`document.querySelector('.tasks form input').focus()`);
  for (const t of ['first task', 'second task']) { await ui.type(t); await ui.key('Enter', 'Enter', 13, 0, '\r'); }
  await home((h) => h.tasks.length === 2, 'two tasks');
  await ui.run(`document.querySelector('.tasks .tick').click()`);
  await home((h) => h.tasks[1].text === 'first task' && h.tasks[1].done, 'the finished one goes last');
  await ui.run(`document.querySelector('#aim').focus()`);
  await ui.type('ship it');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await home((h) => h.aim.text === 'ship it', 'the one thing');
  await ui.shot('home');
  await click('Change Home');
  await until(() => ui.run(`Boolean(document.querySelector('.panel .switch'))`), 'its panel');
  await click('Show it when this workspace opens');
  await click('Quote');
  await home((h) => h.first && !h.show.quote, 'the choices');
  await ui.run(`(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; c.getContext('2d').fillRect(0, 0, 900, 600); return dockyard.act('addPhoto', c.toDataURL('image/jpeg')); })()`);
  assert.equal(await ui.run(`dockyard.act('addPhoto', 'data:image/jpeg;base64,bm90IGEgcGljdHVyZQ==')`), false, 'only pictures');
  await click('My own');
  await until(() => ui.run(`document.querySelector('.home .back.here')?.naturalWidth === 900 && document.querySelectorAll('.mine .shot').length === 1`), 'an own photo');
  await click('Dockyard’s');
  await ui.key('Escape', 'Escape', 27);
});
await step('⌘K writes a task down, and Home comes first where it should', async () => {
  await click('Go to or do anything');
  await until(() => ui.run(`document.activeElement?.getAttribute('role') === 'combobox'`), 'the field');
  await ui.type('call the bank');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('Add the task')`), 'the task');
  await ui.key('Enter', 'Enter', 13);
  await until(() => ui.run(`[...document.querySelectorAll('.tasks textarea')].some((x) => x.value === 'call the bank')`), 'it on Home');
  await click('Talk');
  await until(async () => (await text()).includes('Add to Talk'), 'the other workspace');
  await click('Main');
  await until(() => ui.run(`Boolean(document.querySelector('.home .tasks'))`), 'Home first');
  await ui.run(`dockyard.act('saveHome', ${JSON.stringify(state().profiles[0].open)}, { first: false })`);
});
await step('notes can be written, changed, found, deleted and brought back, over any app', async () => {
  const jots = (f, what) => saved((x) => f(x.profiles[0].workspaces.find((w) => w.id === x.profiles[0].open).jots), what);
  await ui.run(`document.querySelector('.app:not(.goes-home)').click()`);
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length > 0`), 'the pages');
  await click('Notes');
  await click('Write the first one');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Note'`), 'the note');
  await ui.type('a thing to remember');
  await jots((n) => n[0]?.text === 'a thing to remember', 'the note in the file');
  await until(() => ui.run(`document.querySelector('.float .far_ img')?.naturalWidth === 320`), 'the page behind the glass');
  await click('New note');
  await until(() => ui.run(`document.querySelector('.notes textarea').value === '' && document.activeElement?.getAttribute('aria-label') === 'Note'`), 'an empty one');
  await ui.type('another');
  await ui.run(`document.querySelector('.notes .title').focus()`);
  await ui.type('With a title');
  await jots((n) => n.length === 2 && n.some((x) => x.title === 'With a title' && x.text === 'another'), 'two');
  await ui.shot('notes');
  await ui.run(`[...document.querySelectorAll('.notes .open_')].find((b) => b.textContent.includes('a thing')).click()`);
  await until(() => ui.run(`document.querySelector('.notes textarea').value === 'a thing to remember' && document.activeElement?.getAttribute('aria-label') === 'Note'`), 'the first one again');
  await ui.type(' tomorrow');
  await jots((n) => n.some((x) => x.text === 'a thing to remember tomorrow'), 'the change');
  await click('Delete With a title');
  await jots((n) => n.length === 1, 'one left');
  await click('Bring it back');
  await jots((n) => n.length === 2, 'both');
  await click('Delete With a title');
  await jots((n) => n.length === 1, 'one left again');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.float')`), 'the pages again');
});
await step('the bar at the top is arranged, and tasks open from it', async () => {
  const pins = (f, what) => saved((x) => f(x.profiles[0].look.pins.join(' ')), what);
  await click('Tasks');
  await until(() => ui.run(`[...document.querySelectorAll('.panel .tasks textarea')].some((x) => x.value === 'call the bank')`), 'the tasks');
  await click('More');
  await click('Top bar');
  await click('Take Games out');
  await pins((p) => !p.includes('games'), 'without games');
  await click('Put Screenshot in');
  await pins((p) => p.endsWith('theme shot'), 'with screenshots');
  await click('Move Notes to the left');
  await pins((p) => p.startsWith('timer jots tasks'), 'another order');
  assert.equal(await ui.run(`[...document.querySelectorAll('.pins button')].map((b) => b.getAttribute('aria-label')).slice(0, 3).join()`), 'Pomodoro,Notes,Tasks');
  await ui.shot('bar');
  await click('Back to how it was at first');
  await pins((p) => p === 'timer tasks jots typing games notifications layout theme', 'as at first');
  await ui.key('Escape', 'Escape', 27);
});
await step('a round runs, rings, is written down, and focus mode hides an app', async () => {
  const [first] = state().profiles[0].workspaces[0].apps;
  await ui.run(`dockyard.act('openWorkspace', ${JSON.stringify(state().profiles[0].workspaces[0].id)}).then(() => dockyard.act('openApp', ${JSON.stringify(first.id)}))`);
  await ui.run(`dockyard.act('changeApp', ${JSON.stringify(first.id)}, { away: true })`);
  await ui.run(`window.rang = 0; dockyard.onRing(() => { window.rang++; }); dockyard.act('rules', { work: 8, short: 1, rounds: 2, sound: 'none' })`); // eight minutes are 3.2 seconds here
  await click('Pomodoro');
  await until(() => ui.run(`Boolean(document.querySelector('.dial'))`), 'the panel');
  await click('Start');
  await until(() => ui.run(`/^0[67]:/.test(document.querySelector('.pill')?.textContent ?? '')`), 'the time in the frame');
  await ui.shot('timer');
  await ui.key('Escape', 'Escape', 27);
  await until(async () => (await text()).includes('can wait') && !(await ui.run(`Boolean(document.querySelector('.app[aria-label*="first"]'))`)), 'the app out of sight');
  await ui.shot('focus');
  await until(() => ui.run('window.rang === 1'), 'the end of the round');
  await until(() => ui.run(`Boolean(document.querySelector('.app[aria-label*="first"]')) && document.querySelector('.pill').getAttribute('aria-label').includes('Short break')`), 'the app again, and a break');
  await saved((s) => Object.values(s.days)[0] === 8, 'eight minutes');
  await ui.run(`dockyard.act('timer', 'stop').then(() => dockyard.act('focus', true))`);
  await until(async () => (await text()).includes('can wait'), 'focus mode by hand');
  await click('End focus mode');
  await until(() => ui.run(`document.querySelectorAll('[data-page]').length > 0 && !document.querySelector('.pill')`), 'everything back');
  await ui.run(`dockyard.act('changeApp', ${JSON.stringify(first.id)}, { away: false })`);
});
await step('eleven games open, one can be won, and the typing test writes down its result', async () => {
  const open = (name) => ui.run(`[...document.querySelectorAll('.games .inner_ button')].find((b) => b.querySelector('b').textContent === ${JSON.stringify(name)}).click()`);
  const letter = (c) => ui.key(c, c === ' ' ? 'Space' : `Key${c.toUpperCase()}`, c.toUpperCase().charCodeAt(0), 0, c);
  await ui.run(`document.querySelector('.app:not(.goes-home)').click()`);
  await click('Games');
  const back = async () => { await ui.run(`document.querySelector('.backto').click()`); await until(() => ui.run(`Boolean(document.querySelector('.games'))`), 'the games again'); };
  const names = await until(async () => { const n = await ui.run(`[...document.querySelectorAll('.games .inner_ button b')].map((b) => b.textContent)`); return n.length === 11 && n; }, 'the games');
  for (const n of names) {
    await open(n);
    await until(() => ui.run(`document.querySelector('.game h1')?.textContent === ${JSON.stringify(n)} && document.querySelector('.table').childElementCount > 0`), n);
    await back();
  }
  await open('Sudoku');
  await until(() => ui.run(`document.querySelectorAll('.sudoku .grid button').length === 81`), 'the puzzle');
  for (let i = 0; i < 60 && !(await ui.run(`Boolean(document.querySelector('.says_'))`)); i++) await click('Give me one');
  await saved((s) => s.games.sudoku?.done === true, 'the solved sudoku');
  assert.ok(await ui.run(`document.querySelectorAll('[data-page]').length > 0`), 'the page stays where it is');
  await back();
  await open('Typing Test');
  await click('Whole text');
  await ui.run(`(() => { const s = document.querySelector('select[aria-label=Text]'); s.value = 'own'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(() => ui.run(`Boolean(document.querySelector('#own-text'))`), 'the field for a text');
  await ui.run(`document.querySelector('#own-text').focus()`);
  await ui.type('a dock is where ships sleep');
  await click('Use this text');
  for (const c of 'a dockk') await letter(c);
  await ui.key('Backspace', 'Backspace', 8);
  for (const c of ' is where ships sleep') await letter(c);
  const r = await saved((s) => s.games.typing?.results.at(-1), 'the result');
  assert.ok(r.wpm > 10 && r.accuracy > 95 && r.accuracy < 100, JSON.stringify(r));
  await ui.shot('typing');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`Boolean(document.querySelector('.typing .text'))`), 'another test');
  await ui.key('Escape', 'Escape', 27);
  await until(() => ui.run(`!document.querySelector('.float')`), 'nothing over the page');
});
await step('an app of one’s own has a name and an icon, and comes back in the catalogue', async () => {
  await ui.run(`dockyard.act('addWorkspace', 'Own')`);
  await until(async () => (await text()).includes('Own'), 'the workspace');
  await click('Add an app');
  await until(() => ui.run(`Boolean(document.querySelector('.cats'))`), 'the catalogue');
  await click('My apps');
  await click('Make your own app');
  await until(() => ui.run(`document.activeElement?.id === 'mk-url'`), 'the form');
  await ui.type(one.url);
  await ui.run(`document.querySelector('#mk-name').focus()`);
  await ui.type('Shop admin');
  await ui.run(`(() => { const d = new DataTransfer(); d.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="4" fill="purple"/></svg>'], 'a.svg', { type: 'image/svg+xml' })); const i = document.querySelector('.artfield input'); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(() => ui.run(`document.querySelector('.artfield img')?.src.startsWith('data:image/webp') ?? false`), 'the picture');
  assert.equal(await ui.run(`[...document.querySelectorAll('.suggest button')][0].disabled`), true, 'an address on this computer can’t be suggested');
  await ui.shot('own');
  await click('Save and add');
  await until(() => ui.run(`document.activeElement?.id === 'acct'`), 'the question about the login');
  await click('Add to');
  const s = await saved((x) => x.mine.length === 1 && x.profiles.flatMap((p) => p.workspaces).find((w) => w.name === 'Own')?.apps[0] && x, 'the app');
  const a = apps(s).find((x) => x.name === 'Shop admin');
  assert.ok(a.art.startsWith('data:image/webp') && a.art === s.mine[0].art);
  await ui.run(`dockyard.act('removeMine', ${JSON.stringify(s.mine[0].id)})`);
  await saved((x) => x.mine.length === 0 && apps(x).some((y) => y.name === 'Shop admin'), 'the app without its entry');
});
await step('a page is photographed, whole and in part, and developer mode makes it a phone', async () => {
  await ui.run(`dockyard.act('openWorkspace', ${JSON.stringify(state().profiles[0].workspaces[0].id)})`);
  await until(() => ui.run(`Boolean(document.querySelector('[data-page]'))`), 'a page');
  await ui.run(`dockyard.act('closeSide', 1)`);
  const { id, url } = apps(state()).find((x) => x.label === 'other');
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(id)})`);
  await until(() => ui.run(`document.querySelector('[data-page]')?.dataset.page === ${JSON.stringify(id)}`), 'the page in view');
  const p = await Line.to(at(url));
  await p.ready();
  await p.run(`(document.body.insertAdjacentHTML('beforeend', '<div id="long" style="height:3000px;background:linear-gradient(red,blue)"></div>'), 1)`);
  const files = () => fs.readdirSync(path.join(home, 'Downloads')).filter((f) => f.endsWith('.png'));
  const pixels = (f) => { const b = fs.readFileSync(path.join(home, 'Downloads', f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const shoot = async (way) => { await click('More'); await click('Screenshot'); await click(way); };
  await shoot('The whole page');
  await until(() => ui.run(`Boolean(document.querySelector('.picture img')?.naturalWidth)`), 'the picture');
  await ui.shot('screenshot');
  await ui.run(`[...document.querySelectorAll('.picture button')].find((b) => b.textContent === 'Save').click()`);
  await until(async () => files().length === 1, 'the file');
  const dense = await p.run('devicePixelRatio');
  assert.ok(pixels(files()[0])[1] >= 3000 * dense, String(pixels(files()[0])));
  await shoot('A part of it');
  await until(() => ui.run(`Boolean(document.querySelector('.select_'))`), 'the field to draw in');
  const [x, y] = await ui.run(`(() => { const r = document.querySelector('.select_').getBoundingClientRect(); return [r.x, r.y]; })()`);
  await ui.mouse('mousePressed', x + 20, y + 20);
  await ui.mouse('mouseMoved', x + 220, y + 120);
  await ui.mouse('mouseReleased', x + 220, y + 120);
  await until(() => ui.run(`Boolean(document.querySelector('.picture [role=img]'))`), 'the part');
  const first = files()[0];
  await ui.run(`[...document.querySelectorAll('.picture button')].find((b) => b.textContent === 'Save').click()`);
  await until(async () => files().length === 2, 'the second file');
  const [w, h] = pixels(files().find((f) => f !== first));
  assert.ok(Math.abs(w - 200 * dense) < 4 && Math.abs(h - 100 * dense) < 4, `${w} ${h}`);

  await ui.run(`dockyard.act('dev', true)`);
  await until(() => ui.run(`Boolean(document.querySelector('.devbar'))`), 'the bar for developers');
  await ui.run(`(() => { const s = document.querySelector('.devbar select'); s.value = 'Phone'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(() => p.run('innerWidth === 390 && screen.width === 390'), 'a phone');
  await p.run('location.reload()').catch(() => {});
  await wait(500);
  await until(() => p.run('innerWidth === 390'), 'still a phone');
  await ui.run(`dockyard.act('dev', false)`);
  await until(() => p.run('innerWidth !== 390'), 'the usual size');
});
await step('a workspace goes into a file for somebody else, and comes back without the logins', async () => {
  const from = state().profiles[0].workspaces[0];
  await click('More');
  await click('Share this workspace');
  await click('Save the file');
  const file = path.join(home, 'Downloads', `${from.name}.dockyard.json`);
  await until(async () => fs.existsSync(file), 'the file');
  const text = fs.readFileSync(file, 'utf8');
  for (const a of from.apps) assert.ok(!text.includes(a.login), 'no login is in it');
  await click('More');
  await click('Open a shared workspace');
  await give('#shared-file', path.basename(file), file);
  await ui.shot('shared');
  await click('Add the workspace');
  await saved((s) => s.profiles[0].workspaces.filter((w) => w.name === from.name).length === 2, 'the workspace');
  const made = state().profiles[0].workspaces.at(-1);
  assert.deepEqual(made.apps.map((a) => a.url), from.apps.map((a) => a.url));
  assert.ok(!made.apps.some((a) => from.apps.some((b) => a.login === b.login || a.id === b.id)));
});
await step('a locked backup brings everything back, also the logins', async () => {
  const s = state();
  const signed = s.profiles[0].workspaces[0].apps[0];
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(signed.id)})`);
  await until(() => ui.run(`document.querySelector('[data-page]')?.dataset.page === ${JSON.stringify(signed.id)}`), 'the app');
  let page = await Line.to(at(signed.url));
  await page.ready();
  await page.run(`(document.cookie = 'kept=yes; max-age=9999; path=/', 1)`);
  await ui.run(`dockyard.act('saveJots', ${JSON.stringify(s.profiles[0].workspaces[0].id)}, [{ id: 'jotjot001', text: 'before the backup', at: 1 }])`);
  await click('More');
  await click('Backup');
  await until(() => ui.run(`document.activeElement?.id === 'b-one'`), 'the password');
  const password = 'only for this test';
  await ui.type(password);
  await ui.run(`document.querySelector('#b-two').focus()`);
  await ui.type(password);
  await ui.run(`document.querySelector('.item input').click()`);
  await click('Save the backup');
  const dir = path.join(home, 'Downloads');
  const name = await until(async () => fs.readdirSync(dir).find((f) => f.endsWith('.dockyard-backup')), 'the backup', 20_000);
  assert.ok(!fs.readFileSync(path.join(dir, name)).includes('before the backup'));

  await page.run(`(document.cookie = 'kept=; max-age=0; path=/', 1)`);
  await ui.run(`dockyard.act('saveJots', ${JSON.stringify(s.profiles[0].workspaces[0].id)}, [])`);
  await ui.run(`dockyard.act('addWorkspace', 'After the backup')`);
  await saved((x) => x.profiles[0].workspaces.some((w) => w.name === 'After the backup'), 'the change');
  await click('More');
  await click('Backup');
  await click('Bring one back');
  await give('#backup-file', name, path.join(dir, name));
  const tell = async (word) => { await ui.run(`(document.querySelector('#b-open').focus(), document.querySelector('#b-open').select(), 1)`); await ui.type(word); await click('Look inside'); };
  await tell('not the password');
  await until(async () => (await text()).includes('That is not its password'), 'the no');
  await tell(password);
  await until(async () => (await text()).includes('This replaces what is in Dockyard now'), 'what is in it');
  await ui.shot('restore');
  await click('Replace everything');
  await saved((x) => !x.profiles[0].workspaces.some((w) => w.name === 'After the backup'), 'the state from before');
  ui.ws.close();
  await until(async () => (await targets()).filter(isUi).length === state().windows.length, 'the new windows');
  for (const t of (await targets()).filter(isUi)) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (await l.run(`document.body.innerText.includes('second')`)) ui = l;
  }
  assert.equal(state().profiles[0].workspaces[0].jots[0]?.text, 'before the backup');
  assert.ok(fs.readdirSync(home).some((f) => f.includes('.before-restore-')));
  page = await Line.to(at(signed.url));
  await page.ready();
  assert.match(await page.run('document.cookie'), /kept=yes/);
});
await step('a page of an app can’t use what is for the window', async () => {
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(apps(state()).find((x) => x.label === 'other').id)})`);
  const b = await Line.to(at(two.url));
  await until(() => b.run(`document.readyState === 'complete' && location.protocol !== 'about:'`), 'the page');
  assert.equal(await b.run('typeof window.dockyard'), 'undefined');
  assert.equal(await b.run('typeof require'), 'undefined');
});
await step('logins and windows are there after a restart', async () => {
  await ui.run(`dockyard.act('openWorkspace', ${JSON.stringify(state().profiles[0].workspaces[0].id)})`);
  await wait(600);
  await stop();
  await start();
  await until(async () => (await targets()).filter(isUi).length === 2, 'both windows');
  const s = state();
  assert.equal(apps(s).length, 9);
  for (const t of (await targets()).filter(isUi)) {
    const l = await Line.to((x) => x.id === t.id);
    await l.ready();
    if (await l.run(`document.body.innerText.includes('second')`)) ui = l;
  }
  for (const [label, cookie] of [['first', 'login=first'], ['second', 'login=second']]) {
    const x = apps(s).find((y) => y.label === label);
    await ui.run(`dockyard.act('openApp', ${JSON.stringify(x.id)})`);
    await until(async () => {
      for (const t of (await targets()).filter(at(one.url))) if ((await (await Line.to((y) => y.id === t.id)).run('document.cookie')).split('; ').includes(cookie)) return true;
      return false;
    }, `${label} signed in`);
  }
});
await stop().catch((e) => { failed++; console.log(`FAIL  ${e.message}`); child.kill('SIGKILL'); });
one.close();
two.close();
console.log(failed ? `${failed} failed` : 'All good');
process.exit(failed ? 1 : 0);
