// The kept passwords, against pages that try to get at them: node test/e2e-pass.mjs <Electron itself> dist
// (it looks inside Dockyard, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, deep, finish, home, isUi, Line, start, step, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}

const PASSWORD = 'correct horse battery staple';
const SECRET = 'Kp9!vault-secret-77';
// Every page writes down whatever comes into any field of it, also into one that nobody sees
const SPY = `<script>window.got=[];for(const w of ['input','change'])addEventListener(w,(e)=>got.push(e.target.name+'='+e.target.value),true);</script>`;
const form = (rest = '', go = '/in') => `<form id="f" action="${go}" style="display:grid;gap:8px;width:260px"><input name="user" type="email" autocomplete="username"><input name="pass" type="password" autocomplete="current-password"><button>Sign in</button>${rest}</form>`;
let foreign = '';
const pages = {
  '/login': () => form() + `<script>f.onsubmit=(e)=>{e.preventDefault();if(f.pass.value==='wrong-one')return;history.pushState({},'','/welcome');document.body.innerHTML='<h1>Welcome</h1>'}</script>`,
  '/two': () => `<form id="f" action="/two-next"><input name="user" type="email" autocomplete="username"><button>Next</button></form>`,
  '/two-next': () => form(),
  '/hidden': () => `<h1>News</h1><form><input name="user" type="email" autocomplete="username" style="opacity:0"><input name="pass" type="password" style="position:absolute;left:-4000px"><input name="pass2" type="password" style="opacity:0"><input name="pass3" type="password" style="width:1px;height:1px"><div style="height:2px;overflow:hidden"><input name="pass4" type="password"></div></form>`,
  '/show': () => `<form id="f"><input name="user" type="email" autocomplete="username"><input name="pass" type="password"><button type="button" id="s" onclick="f.pass.type=f.pass.type==='text'?'password':'text'">Show</button><a id="g" href="/plain">Forgot?</a><button id="b">Sign in</button></form><script>f.onsubmit=(e)=>{e.preventDefault();document.body.innerHTML='<h1>Welcome</h1>'}</script>`,
  '/trick': () => form() + `<p id="p">Click here to go on</p><script>f.onsubmit=(e)=>e.preventDefault();f.pass.focus();p.onclick=()=>{f.user.value='ada@example.com';f.pass.value='made-up-by-page';f.pass.dispatchEvent(new InputEvent('input',{bubbles:true}));f.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}));setTimeout(()=>document.body.innerHTML='<h1>Welcome</h1>',50)}</script>`,
  '/frame': () => `<h1>With somebody else in it</h1><iframe id="i" src="${foreign}" width="320" height="200"></iframe>`,
  '/own-frame': () => `<h1>With itself in it</h1><iframe id="i" src="/login" width="320" height="200"></iframe>`,
  '/box': () => `<h1>Shut in</h1><iframe id="i" src="/login" sandbox="allow-scripts" width="320" height="200"></iframe>`,
  '/new': () => `<form id="f"><input name="user" type="email" autocomplete="username" value="new@example.com"><input name="one" type="password" autocomplete="new-password" maxlength="16"><input name="two" type="password" autocomplete="new-password"><button>Create account</button></form>`,
  '/plain': () => '<h1>Nothing here</h1>',
};
const serve = () => new Promise((done) => {
  const s = http.createServer((q, r) => { const p = pages[q.url.split('?')[0]] ?? pages['/plain']; r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>Site</title>${SPY}<body style="font:18px system-ui;padding:24px">${p()}`); }).listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${s.address().port}`));
});
const [good, evil] = [await serve(), await serve()];
foreign = `${evil}/login`;
const s = usual({ url: `${good}/plain` }, { url: `${evil}/login` });
s.off = ['fill']; // on a page of this computer its button lies over that of the form
begin(s);
await start({ DOCKYARD_TEST_COPIED: '900' }, ['--inspect=0']);
const main = await Line.to(isUi);
use(main);
await ui.ready();
// The clipboard and the menus of whoever sits at this computer are left alone
await deep(`(globalThis.clip = '', Object.assign(electron.clipboard, { writeText: (x) => { globalThis.clip = x; }, readText: () => globalThis.clip, clear: () => { globalThis.clip = ''; } }), electron.Menu.prototype.popup = function () { globalThis.shown = this; }, true)`);
let web = await Line.to(at(good));
const go = async (where) => { await web.send('Page.navigate', { url: where.startsWith('http') ? where : good + where }); await until(() => web.run(`location.href.startsWith(${JSON.stringify(where.startsWith('http') ? where : good + where)}) && document.readyState === 'complete'`), where); };
const touch = async (sel) => { const [x, y] = await web.run(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await web.mouse('mousePressed', x, y); await web.mouse('mouseReleased', x, y); };
const types = async (sel, what) => { await touch(sel); await web.run(`document.querySelector('${sel}').select()`); await web.type(what); };
const value = (sel) => web.run(`document.querySelector('${sel}').value`);
const act = (...a) => ui.run(`dockyard.act(${a.map((x) => JSON.stringify(x)).join(',')})`);
const has = (name) => ui.run(`[...document.querySelectorAll('button, [aria-label]')].some((x) => (x.getAttribute('aria-label') ?? x.textContent).trim().startsWith(${JSON.stringify(name)}))`);
const list = () => act('passList');
const field = async (sel, what) => { await until(() => ui.run(`Boolean(document.querySelector('${sel}'))`), sel); await ui.run(`document.querySelector('${sel}').focus()`); await ui.type(what); };
const files = (dir = home) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? files(p) : e.isFile() ? [p] : []; });

await step('nothing is noticed before somebody wants it', async () => {
  await go('/login');
  await types('[name=user]', 'ada@example.com');
  await types('[name=pass]', SECRET);
  await touch('button');
  await until(() => web.run(`location.pathname === '/welcome'`), 'the page after it');
  await wait(1600);
  assert.ok(!(await has('Keep the password')) && !(await has('Passwords for this page')));
});
await step('a place for them is made, and the recovery key is shown once', async () => {
  await click('More');
  await click('Passwords');
  await until(async () => (await text()).includes('Only for the exact site'), 'what it is');
  await ui.shot('pass-begin');
  await click('Begin');
  await field('#s-one', PASSWORD);
  await field('#s-two', PASSWORD);
  await field('#s-hint', 'What the comic says');
  await click('Lock them with it');
  await until(async () => (await text()).includes('Your recovery key for your passwords'), 'the key');
  await ui.key('Escape', 'Escape', 27);
  assert.ok((await text()).includes('Your recovery key for your passwords'), 'a stray Escape doesn’t take it away');
  assert.ok(!(await has('Go on without it')), 'with passwords it can’t be left out');
  await click('Copy');
  await click('I’ve kept it safe');
  await until(async () => (await text()).includes('There are none yet'), 'the empty list');
  await ui.shot('pass-empty');
  await click('Close Passwords');
});
await step('after a sign-in it asks, and what is kept is nowhere in the open', async () => {
  await go('/login');
  await types('[name=user]', 'ada@example.com');
  await types('[name=pass]', 'wrong-one');
  await touch('button');
  await wait(1800);
  assert.ok(!(await has('Keep the password')), 'the field is still there, so it was wrong');
  await types('[name=pass]', SECRET);
  await touch('button');
  await until(() => has('Keep the password'), 'the question');
  await ui.shot('pass-ask');
  await click('Save');
  await until(async () => (await list()).length === 1, 'one of them');
  const [x] = await list();
  assert.deepEqual([x.site, x.user, x.login, 'password' in x], [good, 'ada@example.com', 'login001', false]);
  await wait(400);
  for (const f of files()) assert.ok(!fs.readFileSync(f).includes(SECRET), path.relative(home, f));
  await until(async () => !(await has('Keep the password')), 'the question to go');
});
await step('one click on the key fills it in, and the same one isn’t asked for again', async () => {
  await go('/login');
  assert.equal(await value('[name=pass]'), '', 'nothing by itself');
  await click('Sign in with a kept password');
  await until(async () => (await value('[name=pass]')) === SECRET, 'the password');
  assert.equal(await value('[name=user]'), 'ada@example.com');
  assert.ok((await web.run('got')).includes(`pass=${SECRET}`), 'the page heard of the change');
  await touch('button');
  await until(() => web.run(`location.pathname === '/welcome'`), 'the page after it');
  await wait(1900);
  assert.ok(!(await has('Keep the password')));
});
await step('a name first, and the password on the next page', async () => {
  await go('/two');
  await click('Sign in with a kept password');
  await until(async () => (await value('[name=user]')) === 'ada@example.com', 'the name');
  await touch('button');
  await until(() => web.run(`location.pathname === '/two-next' && document.querySelector('[name=pass]')?.value === ${JSON.stringify(SECRET)}`), 'the password');
});
await step('no other site gets it, not even in the middle of a click', async () => {
  const [x] = await list();
  await go(`${evil}/login`);
  await act('passFill', 'appapp01', x.id);
  await wait(200);
  assert.deepEqual([await value('[name=user]'), await value('[name=pass]')], ['', '']);
  for (const late of [0, 0, 1, 2, 4, 8, 15, 30]) {
    await go('/login');
    // The page goes away at the very moment that it is filled
    await Promise.all([act('passFill', 'appapp01', x.id), wait(late).then(() => web.run(`location.href = ${JSON.stringify(`${evil}/login`)}, true`))]);
    await until(() => web.run(`location.origin === ${JSON.stringify(evil)} && document.readyState === 'complete'`), 'the other site');
    await wait(500);
    assert.deepEqual(await web.run('got'), [], `after ${late} ms`);
    assert.equal(await value('[name=pass]'), '');
  }
});
await step('fields that nobody sees stay empty, and so do frames of others', async () => {
  const [x] = await list();
  await go('/hidden');
  await act('passFill', 'appapp01', x.id);
  await wait(300);
  assert.deepEqual(await web.run('got'), []);
  assert.deepEqual(await web.run(`[...document.querySelectorAll('input')].map((e) => e.value)`), ['', '', '', '', '']);
  for (const where of ['/frame', '/box', '/own-frame']) {
    await go(where);
    await wait(300);
    await act('passFill', 'appapp01', x.id);
    await wait(300);
    const seen = await deep(`Promise.all(electron.webContents.getAllWebContents().flatMap((w) => w.mainFrame.framesInSubtree).filter((f) => f.parent && f.url.endsWith('/login')).map((f) => f.executeJavaScript('JSON.stringify([got, document.querySelector("[name=pass]").value])')))`);
    assert.deepEqual(seen, ['[[],""]'], where);
  }
});
await step('a page can’t ask for it, or say that somebody signed in', async () => {
  await go('/login');
  const tried = await web.run(`(() => { const names = Object.getOwnPropertyNames(window).filter((x) => /dockyard/i.test(x)); f.user.value = 'a@b.c'; f.pass.value = 'made-up-by-page'; f.pass.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); f.querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true })); return names; })()`);
  assert.deepEqual(tried, []);
  await wait(1900);
  assert.ok(!(await has('Keep the password')));
  // Somebody clicks on something, and the page uses that click to say that they signed in
  await go('/trick');
  await wait(300);
  await touch('#p');
  await wait(2200);
  assert.ok(!(await has('Keep the password')) && !(await has('Change the kept')));
});
await step('“Show” and “Forgot?” aren’t signing in, and what was shown is still a password', async () => {
  await go('/show');
  await types('[name=user]', 'zoe@example.com');
  await types('[name=pass]', 'half');
  await touch('#s');
  assert.equal(await web.run('f.pass.type'), 'text');
  await wait(2000);
  assert.ok(!(await has('Keep the password')), 'half of it isn’t offered');
  await touch('#g');
  await until(() => web.run(`location.pathname === '/plain'`), 'the other page');
  await wait(1900);
  assert.ok(!(await has('Keep the password')), 'nor after leaving');
  await go('/show');
  await types('[name=user]', 'zoe@example.com');
  await types('[name=pass]', 'the-whole-one-7');
  await touch('#s');
  await touch('#b');
  await until(() => has('Keep the password'), 'the question');
  await click('Not now');
  await until(async () => !(await has('Keep the password')), 'the question to go');
});
await step('locked with the screen, and the key above the page unlocks it and goes on', async () => {
  await deep(`(electron.powerMonitor.emit('lock-screen'), true)`);
  assert.equal((await list()).code, 'locked');
  await go('/login');
  await touch('[name=pass]');
  await until(() => has('Unlock passwords'), 'the key');
  await click('Unlock passwords');
  await field('#s-word', 'not this one');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await until(async () => (await text()).includes('That isn’t the password'), 'a no');
  await ui.shot('pass-locked');
  await ui.run(`document.querySelector('#s-word').select()`);
  assert.ok((await text()).includes('Your hint: What the comic says'), 'the hint');
  await ui.type(PASSWORD);
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await until(async () => (await value('[name=pass]')) === SECRET, 'the password');
  assert.ok(!(await ui.run(`Boolean(document.querySelector('.panel'))`)), 'the panel is gone');
});
await step('a new password is made, as long as the site allows, and kept', async () => {
  await go('/new');
  await touch('[name=one]');
  await deep(`(globalThis.shown = null, true)`);
  await until(async () => (await has('Sign in with a kept password')) || has('Passwords for this page'), 'the key');
  await click((await has('Sign in with a kept password')) ? 'Sign in with a kept password' : 'Passwords for this page');
  await until(() => deep(`Boolean(globalThis.shown)`), 'the menu');
  assert.deepEqual(await deep(`shown.items.map((x) => x.label).filter(Boolean)`), ['Sign in as ada@example.com', 'Fill in a new password', 'Fill in five new words', 'All passwords']);
  await deep(`(shown.items.find((x) => x.label === 'Fill in a new password').click(), true)`);
  await until(async () => (await value('[name=one]')).length === 16, 'a password of 16');
  const made = await value('[name=one]');
  assert.equal(await value('[name=two]'), made);
  await until(async () => /The new password for .* is kept/.test(await text()), 'the bar');
  const x = await until(async () => (await list()).find((y) => y.user === 'new@example.com'), 'the new one, before anybody said anything');
  assert.equal((await act('passOne', x.id)).password, made);
  await ui.shot('pass-made');
  await click('Save the name');
  await until(async () => !(await has('The new password')), 'the bar to go');
  assert.equal((await list()).filter((y) => y.user === 'new@example.com').length, 1);
  // And one more, which isn't wanted after all
  await go('/new');
  await touch('[name=one]');
  await deep(`(globalThis.shown = null, true)`);
  await act('passKey', 'appapp01');
  await until(() => deep(`Boolean(globalThis.shown)`), 'the menu');
  await deep(`(shown.items.find((y) => y.label === 'Fill in five new words').click(), true)`);
  await until(() => has('Use it instead of the old one'), 'the bar');
  assert.equal((await list()).length, 3);
  await click('Don’t keep it');
  await until(async () => (await list()).length === 2, 'it to be gone');
});
await step('the list: searched, copied for a moment, changed and deleted', async () => {
  await click('More');
  await click('Passwords');
  await until(async () => (await has('Copy the password of ada')) && has('Copy the password of new'), 'both');
  await ui.shot('pass-list');
  await field('[type=search]', 'ada');
  await until(async () => !(await has('Copy the password of new')), 'only one');
  await ui.key('ArrowDown', 'ArrowDown', 40);
  await until(() => ui.run(`document.activeElement.getAttribute('aria-label')?.includes('ada@example.com')`), 'the keys go through it');
  await click('Copy the password of ada');
  await until(() => deep(`globalThis.clip === ${JSON.stringify(SECRET)}`), 'the clipboard');
  await until(() => deep(`globalThis.clip === ''`), 'it to be empty again', 3000);
  await click(good.replace('http://', 'http://') + ', ada');
  await click('Show');
  await until(async () => (await text()).includes(SECRET), 'the password');
  await ui.shot('pass-one');
  await click('Change');
  await until(() => ui.run(`document.querySelector('#k-pass')?.value === ${JSON.stringify(SECRET)}`), 'the form');
  await ui.run(`(document.querySelector('#k-pass').focus(), document.querySelector('#k-pass').select())`);
  await ui.type('Another-one-42!');
  await ui.shot('pass-change');
  await click('Save the change');
  await until(async () => (await text()).includes('1 password before this'), 'the one before');
  await deep(`(electron.dialog.showMessageBox = async () => ({ response: 0 }), true)`);
  await click('Delete');
  await until(async () => (await list()).length === 1, 'one less');
  await click('Options');
  await wait(300);
  await ui.shot('pass-more');
  await click('Close Passwords');
});
await step('they are brought from a browser, and taken out again', async () => {
  const is = await act('passRead', `name,url,username,password,note\nGitHub,https://github.com/login,ada,gh-pass-1234,\nBank,https://bank.example/x,ada,b4nk-pass-5678,"two, lines"\nbad,android://x,ada,zzz,\n`);
  assert.deepEqual([is.found, is.left.length], [2, 1]);
  assert.deepEqual(await act('passBring'), { n: 2, gone: false });
  // The very file is deleted, and only after a yes. The dialog says yes since the step before
  const from = path.join(home, 'export.csv');
  const csv = 'name,url,username,password,note\nShop,https://shop.example/x,ada,sh0p-pass-1,\n';
  fs.writeFileSync(from, csv);
  await act('passRead', csv.replace('sh0p', 'other'), from);
  assert.deepEqual([await act('passBring'), fs.existsSync(from)], [{ n: 1, gone: false }, true], 'another file is there now');
  await act('passRead', csv, from);
  assert.deepEqual([await act('passBring'), fs.existsSync(from)], [{ n: 1, gone: true }, false]);
  assert.equal((await act('passTake', 'nope')).code, 'wrong');
  const file = await act('passTake', PASSWORD);
  assert.ok(file.startsWith(home) && fs.readFileSync(file, 'utf8').includes('b4nk-pass-5678'));
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o77, 0);
  fs.rmSync(file);
});
await step('with more of them: what should be changed is said, the list stays beside the one in view, and one is made', async () => {
  for (const [site, user, password] of [['github.com', 'ada', 'gh-pass-1234'], ['gmail.com', 'ada@example.com', 'correct horse battery staple'], ['notion.so', 'ada', 'sunshine99'], ['figma.com', 'ada@example.com', 'gh-pass-1234']]) await act('passAdd', { site, user, password, login: '', note: '' });
  await click('More');
  await click('Passwords');
  await until(async () => (await text()).includes('Change these first') || ui.run(`document.querySelector('.pass_').clientWidth < 740 && document.querySelectorAll('.vlist_ .item').length > 5`), 'what to do'); // in a small window there is only room for the list
  await ui.shot('pass-overview');
  assert.ok(await ui.run(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.vlist_, .vside_')].every((x) => x.scrollWidth <= x.clientWidth + 1)`), 'nothing is cut off');
  await ui.run(`([...document.querySelectorAll('.vfew_ button')].find((b) => b.textContent.startsWith('Easy to guess')).click(), true)`);
  await until(() => ui.run(`document.querySelectorAll('.vlist_ .item').length > 0 && [...document.querySelectorAll('.vlist_ [data-id]')].every((x) => x.getAttribute('aria-label').includes('easy to guess'))`), 'only those');
  await click('notion.so, ada');
  await until(async () => (await text()).includes('This one is easy to guess'), 'the one in view');
  await ui.shot('pass-weak');
  await click('Change');
  await click('Make a strong one');
  await until(() => ui.run(`document.querySelector('#k-pass').value.length === 20`), 'one of 20');
  await ui.run(`(() => { const r = document.querySelector('.vmake_ input'); r.value = '32'; r.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await until(() => ui.run(`document.querySelector('#k-pass').value.length === 32`), 'one of 32');
  await until(async () => (await text()).includes('Very strong'), 'how good it is');
  await wait(300);
  await ui.shot('pass-made-here');
  await click('Save the change');
  await until(async () => (await text()).includes('1 password before this'), 'the one before');
  assert.equal((await list()).find((x) => x.site === 'https://notion.so').short, false);
  await click('Close Passwords');
  for (const x of (await list()).filter((y) => ['https://github.com', 'https://gmail.com', 'https://notion.so', 'https://figma.com'].includes(y.site))) await act('passRemove', x.id);
});
await step('Never means never, and nothing says which site that was', async () => {
  await go('/login');
  await types('[name=user]', 'eve@example.com');
  await types('[name=pass]', 'something-else-9');
  await touch('button');
  await until(() => has('Keep the password'), 'the question');
  await click('Never here');
  await until(async () => !(await has('Keep the password')), 'the question to go');
  assert.ok(!fs.readFileSync(path.join(home, 'passwords.json'), 'utf8').includes('127.0.0.1'));
  await go('/login');
  await types('[name=user]', 'eve@example.com');
  await types('[name=pass]', 'something-else-9');
  await touch('button');
  await wait(2200);
  assert.ok(!(await has('Keep the password')));
});
await step('a backup has them only if that was ticked, and brings them back, locked', async () => {
  const look = async (file) => ui.run(`dockyard.act('openBackup', Uint8Array.from(atob(${JSON.stringify(fs.readFileSync(file).toString('base64'))}), (c) => c.charCodeAt(0)), 'another long one')`);
  assert.equal((await look(await act('backup', 'another long one', false, false))).passwords, 0);
  const file = await act('backup', 'another long one', false, true);
  const had = (await list()).map((x) => `${x.site} ${x.user}`).sort();
  assert.equal((await act('passWipe', 'nope')).error, 'That isn’t the password.');
  assert.equal(await act('passWipe', PASSWORD), true);
  assert.equal((await act('passState')).state, 'none');
  assert.ok(!files().some((f) => path.basename(f).startsWith('passwords.json') && /"body"/.test(fs.readFileSync(f, 'utf8'))), 'nothing of them is left on the disk');
  assert.equal((await look(file)).passwords, had.length);
  await act('restore').catch(() => {}); // the window makes way for another
  use(await until(async () => { const l = await Line.to(isUi); return (await l.run(`dockyard.act('passState')`))?.state === 'locked' && l; }, 'a new window'));
  await act('passUnlock', PASSWORD);
  assert.deepEqual((await list()).map((x) => `${x.site} ${x.user}`).sort(), had);
  web = await Line.to(at(good));
});
await step('a password that nobody knows any more: all of it can be begun anew', async () => {
  await act('passLock');
  await click('More');
  await click('Passwords');
  await click('I forgot it');
  await until(async () => (await text()).includes('If you have neither'), 'what can be done');
  await ui.shot('pass-forgot');
  await deep(`(electron.dialog.showMessageBox = async () => ({ response: 1 }), true)`);
  await click('Delete them and begin anew');
  await wait(300);
  assert.equal((await act('passState')).state, 'locked', 'no means no');
  await deep(`(electron.dialog.showMessageBox = async () => ({ response: 0 }), true)`);
  await click('Delete them and begin anew');
  await until(async () => (await text()).includes('Only for the exact site'), 'the beginning');
  assert.ok(!files().some((f) => path.basename(f).startsWith('passwords.json')));
  await act('passMake', PASSWORD);
  await click('Close Passwords');
});
await step('put away, it is nowhere', async () => {
  await act('tool', 'pass', false);
  await go('/login');
  await touch('[name=pass]');
  await wait(400);
  assert.ok(!(await has('Sign in with a kept password')) && !(await has('Unlock passwords')));
});
await finish();
