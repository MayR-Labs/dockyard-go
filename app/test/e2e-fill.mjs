// Filling forms with people who don't exist: node test/e2e-fill.mjs <Electron itself> dist
// (a menu of the system can only be read from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import http from 'node:http';
import { at, begin, deep, finish, isUi, Line, saved, site, start, step, text, ui, until, use, usual, wait } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const inner = `<!doctype html><form><label>Company <input name="company"></label><label>City <input name="city"></label></form>`;
const page = `<!doctype html><title>Shop</title><body style="font:16px system-ui;margin:0;padding:20px;display:grid;grid-template-columns:1fr 1fr;gap:20px">
<form id="a" onsubmit="window.sent=1;return false" style="display:grid;gap:6px;align-content:start">
<h2 id="blank">Sign up</h2>
<label>First name <input name="first" required></label><label>Last name <input name="last"></label>
<label for="mail">E-mail</label><input id="mail" type="email"><label>Password <input type="password" name="pass" minlength="8"></label>
<label>Repeat the password <input type="password" name="pass2"></label>
<span>Phone</span><input id="tel">
<select id="land" name="country"><option value="">Choose a country</option><option value="NG">Nigeria</option><option value="FR">France</option></select>
<select id="state" name="state"><option value="">First the country</option></select>
<label><input type="checkbox" name="terms" id="terms" required> I agree to the terms</label>
<label><input type="radio" name="size" value="s"> S</label><label><input type="radio" name="size" value="m"> M</label>
<input id="trap" name="website" style="position:absolute;left:-5000px"><input id="ro" name="ref" readonly value="keep"><input type="hidden" id="tok" value="keep">
<div style="height:0;overflow:hidden"><input name="folded"></div><input name="clear" style="opacity:0"><input name="gone" type="checkbox" style="display:none"><fieldset disabled style="border:0;padding:0"><input name="off"></fieldset><div inert><input name="inert"></div>
<label>Town <input name="town" value="Ibadan"></label><label>Plan <select name="plan"><option value="a">A</option><option value="b" selected>B</option></select></label><label><input type="checkbox" name="news" checked> News</label>
<input type="file" id="pic" accept="image/*"><div id="bio" contenteditable data-placeholder="About you" style="border:1px solid"></div>
<input id="tracked" name="username"><button>Send</button></form>
<div><form id="b"><label>Coupon <input id="other" name="coupon"></label><label>City <input name="town"></label></form>
<iframe id="f" src="/inner" width="300" height="120"></iframe></div>
<script>
// Like React: a setter on the field itself remembers the value, and a change that it knows already is no change
const t = document.querySelector('#tracked'); let known = ''; window.heard = [];
const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
Object.defineProperty(t, 'value', { configurable: true, get() { return own.get.call(this); }, set(v) { known = v; own.set.call(this, v); } });
t.addEventListener('input', () => { if (own.get.call(t) !== known) { known = own.get.call(t); heard.push(known); } });
document.querySelector('#land').addEventListener('change', (e) => setTimeout(() => { const s = document.querySelector('#state'); s.innerHTML = '<option value="">Choose</option><option>Lagos</option><option>Kano</option>'; }, 200));
</script>`;
const shop = await new Promise((done) => { const s = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(q.url === '/inner' ? inner : page)).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/`, close: () => { s.closeAllConnections(); s.close(); } })); });
const two = await site('Two');
const s = usual(shop, two);
s.kit = { fill: { region: 'NG' } };
begin(s);
await start({}, ['--inspect=0']);
const main = await Line.to(isUi);
use(main);
await ui.ready();
const web = await Line.to(at(shop.url));
await until(() => web.run(`document.readyState === 'complete' && Boolean(document.querySelector('#f').contentDocument?.querySelector('input'))`), 'the shop');
await deep(`(electron.Menu.prototype.popup = function () { globalThis.shown = this; }, true)`);
const values = (sel = '#a') => web.run(`Object.fromEntries([...document.querySelectorAll('${sel} input, ${sel} select')].map((x) => [x.name || x.id, x.type === 'checkbox' ? x.checked : x.value]))`);
const spot = (sel) => web.run(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + Math.min(20, r.width / 2), r.y + r.height / 2]; })()`);
const menu = async (sel, dx = 0, dy = 0) => {
  await deep(`(globalThis.shown = null, true)`);
  const [x, y] = await spot(sel);
  for (const type of ['mousePressed', 'mouseReleased']) await web.mouse(type, x + dx, y + dy, { button: 'right', buttons: type === 'mousePressed' ? 2 : 0 });
  return until(() => deep(`globalThis.shown?.items.map((x) => x.label)`), 'the menu');
};
const choose = (label) => deep(`(globalThis.shown.items.find((x) => x.label === ${JSON.stringify(label)}).click(), true)`);

await step('the menu over a form fills that form, and no other', async () => {
  const items = await menu('#blank');
  assert.ok(items.includes('Fake fill form') && !items.includes('Fake fill field'), items.join());
  await choose('Fake fill form');
  await until(async () => (await text()).includes('with made-up data'), 'word of it');
  const v = await values();
  assert.ok(v.first && v.last, JSON.stringify(v));
  assert.match(v.mail, /@example\.com$/);
  assert.ok(v.pass.length >= 8 && v.pass === v.pass2);
  assert.match(v.tel, /^080\d{8}$/);
  assert.equal(v.country, 'NG');
  assert.ok(['Lagos', 'Kano'].includes(v.state), `the state: ${v.state}`);
  assert.equal(v.terms, true);
  assert.deepEqual([v.website, v.ref, v.tok], ['', 'keep', 'keep']);
  assert.deepEqual([v.folded, v.clear, v.gone, v.off, v.inert], ['', '', false, '', ''], 'nobody sees these, or can type in them');
  assert.deepEqual([v.town, v.plan, v.news], ['Ibadan', 'b', true], 'the page had filled these');
  assert.deepEqual(await web.run(`[document.querySelectorAll('[name=size]:checked').length, document.querySelector('#pic').files[0]?.name, document.querySelector('#bio').textContent.length > 20, heard.length, heard[0] === document.querySelector('#tracked').value, window.sent ?? 0]`), [1, 'picture.png', true, 1, true, 0]);
  assert.deepEqual(await values('#b'), { coupon: '', town: '' });
  await web.shot('fill-1');
});
await step('what somebody typed stays, and only the rest is filled', async () => {
  await web.run(`(document.querySelector('#a').reset(), document.querySelector('[name=first]').value = 'Zainab', document.querySelector('[name=pass]').value = 'my own words 7', document.querySelector('[name=size][value=m]').checked = true)`);
  await menu('#blank');
  await choose('Fake fill form');
  const v = await until(async () => { const x = await values(); return x.last && x.mail && x.pass2 ? x : null; }, 'the rest');
  assert.deepEqual([v.first, v.pass, v.pass2, v.town], ['Zainab', 'my own words 7', 'my own words 7', 'Ibadan']);
  assert.equal(await web.run(`document.querySelector('[name=size]:checked').value`), 'm');
  await wait(1100);
  const before = await values();
  await menu('#blank');
  await choose('Fake fill form');
  await until(async () => (await text()).includes('Nothing left to fill'), 'word of it');
  assert.deepEqual(await values(), before);
});
await step('one field by itself, also right after another form', async () => {
  await web.run(`document.querySelector('[name=last]').value = ''`);
  await menu('#blank');
  await choose('Fake fill form');
  await until(async () => (await values()).last, 'the form');
  const items = await menu('#other');
  assert.ok(items.includes('Fake fill field'), items.join());
  await choose('Fake fill field');
  await until(async () => (await values('#b')).coupon, 'something in it');
  await wait(1600); // it looks at the form two times more, for lists that come late
  assert.equal((await values('#b')).town, '');
});
await step('a form in a frame of the page', async () => {
  await web.run(`document.activeElement.blur()`);
  await until(() => web.run(`!document.querySelector('dockyard-fill')`), 'an end of the button of the other form');
  const items = await menu('#f', 90, -36);
  assert.ok(items.includes('Fake fill form'), items.join());
  await choose('Fake fill form');
  await until(() => web.run(`[...document.querySelector('#f').contentDocument.querySelectorAll('input')].every((x) => x.value)`), 'both fields in the frame');
});
await step('on a site of one’s own there is a button beside the field', async () => {
  await web.run(`(document.querySelector('#a').reset(), document.querySelector('#b').reset(), true)`);
  const [x, y] = await spot('[name=first]');
  await web.mouse('mousePressed', x, y);
  await web.mouse('mouseReleased', x, y);
  await until(() => web.run(`Boolean(document.querySelector('dockyard-fill:popover-open'))`), 'the button');
  assert.equal(await web.run(`document.querySelector('dockyard-fill').shadowRoot`), null, 'the page can’t reach into it');
  // It ends where the field ends, right over it
  const near = await web.run(`(() => { const r = document.querySelector('[name=first]').getBoundingClientRect(); return [r.right - 60, r.top - 20]; })()`);
  await until(() => web.run(`document.elementFromPoint(${near.join()})?.localName === 'dockyard-fill'`), 'the button over its field');
  await web.shot('fill-2');
  const form = await web.run(`(() => { const r = document.querySelector('[name=first]').getBoundingClientRect(); return [r.right - 110, r.top - 20]; })()`);
  await web.mouse('mousePressed', ...form);
  await web.mouse('mouseReleased', ...form);
  await until(async () => { const v = await values(); return v.first && v.last && v.mail; }, 'the form');
  assert.equal(await web.run(`document.activeElement.name`), 'first');
  assert.equal((await values('#b')).coupon, '');
});
await step('it can be put away', async () => {
  await main.run(`dockyard.act('tool', 'fill', false)`);
  await saved((x) => x.off.includes('fill'), 'that it is off');
  await web.send('Page.reload');
  await wait(300);
  await until(() => web.run(`document.readyState === 'complete' && document.querySelector('#f').contentDocument?.readyState === 'complete'`), 'the shop again');
  const [x, y] = await spot('[name=last]');
  await web.mouse('mousePressed', x, y);
  await web.mouse('mouseReleased', x, y);
  await wait(400);
  assert.equal(await web.run(`Boolean(document.querySelector('dockyard-fill'))`), false);
  assert.ok(!(await menu('[name=last]')).some((l) => l.startsWith('Fake')));
});
shop.close(); two.close();
await finish();
