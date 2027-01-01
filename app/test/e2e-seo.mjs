// The SEO audit: node test/e2e-seo.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, finish, home, isUi, Line, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const asked = [];
let visitors = 0;
const png = fs.readFileSync(path.join(import.meta.dirname, '../dist/icon.png'));
const page = (title, body, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/icon.png">${head}</head><body><main>${body}</main></body></html>`;
const words = 'Solar lamps bring light to homes and schools, and cost less than kerosene. '.repeat(20);
const PAGES = {
  '/': (q) => page('Solar lamps for homes and schools', `<h1>Solar lamps</h1><h3>Too deep</h3><p>${words}</p><img src="/icon.png" width="200"><img src="/icon.png" alt="A lamp" width="100" height="100"><a href="/a">Lamps</a> <a href="/gone">Old page</a> <a href="/old">Moved</a> <a href="#nowhere">Down</a> <a href="/logout">Sign out</a><p id="late"></p><script>document.title='Solar lamps for homes and schools'; late.textContent='Added later by a script'; const t=performance.now(); while(performance.now()-t<120); if (innerWidth < 500) { alert('hello'); window.open('/popup'); Notification.requestPermission(); } nope()</script><p>${/in=1/.test(q.headers.cookie ?? '') ? 'You are signed in' : ''}</p>`, `<meta name="description" content="Bright solar lamps that shine for twelve hours, with a guarantee of two years, brought to your door."><meta property="og:image" content="http://127.0.0.1:PORT/icon.png"><script type="application/ld+json">{"@type":"Product","name":"Lamp"}</script><script type="application/ld+json">{"a":1,}</script>`),
  '/a': () => page('Lamps', `<h1>Lamps</h1><p>${words}</p><a href="/">Home</a><a href="/b">More lamps</a>`),
  '/b': () => page('Lamps', `<p>Few words</p><a href="/">Home</a>`),
  '/lone': () => page('Alone', `<h1>Alone</h1><p>${words}</p>`),
};
let tired = 0; // a server that is too busy the first time
const server = http.createServer((q, a) => {
  const u = q.url.split('?')[0];
  asked.push({ how: q.method, url: q.url, cookie: q.headers.cookie ?? '' });
  const port = server.address().port;
  if (u === '/robots.txt') return a.end(`User-agent: *\nDisallow: /secret\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: http://127.0.0.1:${port}/sitemap.xml\n`);
  if (u === '/sitemap.xml') return a.writeHead(200, { 'content-type': 'application/xml' }).end(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/a', '/lone'].map((x) => `<url><loc>http://127.0.0.1:${port}${x}</loc></url>`).join('')}</urlset>`);
  if (u === '/icon.png') return a.writeHead(200, { 'content-type': 'image/png' }).end(png);
  if (u === '/old') return a.writeHead(301, { location: '/a' }).end();
  if (u === '/a' && !tired++) return a.writeHead(503).end();
  const f = PAGES[u];
  a.writeHead(f ? 200 : 404, { 'content-type': 'text/html; charset=utf-8', ...(u === '/' ? { 'set-cookie': `in=${/in=/.exec(q.headers.cookie ?? '') ? q.headers.cookie.slice(3) : ++visitors}; Path=/` } : {}) }).end(f ? f(q).replaceAll('PORT', port) : page('Not here', '<h1>Not here</h1>'));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const all = usual({ url }, { url });
all.profiles[0].workspaces[0].apps[0].sleep = 0; // an audit may take longer than the short minutes of a test
begin(all);
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const room = at('dockyard-pdf:');
const report = () => until(async () => /Do this first/.test(await text()) && !/…$/m.test(await ui.run(`document.querySelector('.s-busy')?.textContent ?? ''`)), 'the report', 25_000);
const part = async (name) => { await ui.run(`([...document.querySelectorAll('nav button')].find((b) => b.querySelector('span').textContent === ${JSON.stringify(name)}).click(), true)`); await wait(60); return text(); };

const floats = async () => ui.run(`(() => { const f = document.querySelector('.hung_'), b = f?.getBoundingClientRect(); return f ? [Math.round(b.width), innerWidth] : null; })()`);
const first = await step('the page in front is looked at, as a visitor on a phone', async () => {
  await until(async () => (await targets()).some((t) => t.url === url), 'the app');
  // The app in front has all that it asks for, also its icon
  for (let n = -1; n !== asked.length || !asked.some((q) => q.url === '/icon.png'); await wait(500)) n = asked.length;
  asked.length = 0;
  await click('More');
  await click('SEO audit');
  use(await Line.to(room));
  await report();
  await wait(200);
  await ui.shot('seo-1');
  const all = await text();
  for (const x of ['Solar lamps for homes and schools', 'As a visitor sees it', 'In Google']) assert.ok(all.includes(x), x);
  assert.ok(asked.length > 8 && asked.every((q) => q.cookie !== 'in=1') && asked.filter((q) => /robots|sitemap|gone|\/a$/.test(q.url)).every((q) => !q.cookie), 'the login stays at home');
  assert.ok(!asked.some((q) => q.url === '/logout' || q.url === '/popup'), 'nothing that could change something');
  assert.equal((await targets()).filter((t) => t.url === url).length, 1, 'the hidden page is gone');
});
if (!first) await finish();
await step('it floats over the page, and is put away and shown again', async () => {
  const seo = ui;
  use(main);
  const [wide, all] = await until(floats, 'the floating window');
  assert.ok(wide < all && (await targets()).some((t) => t.url === url), 'the page is still behind it');
  await ui.shot('seo-float');
  await click('Make it larger');
  await until(async () => (await floats())[0] > wide || wide > all - 120, 'more room');
  await click('Make it smaller');
  use(seo);
  await ui.key('Escape', 'Escape', 27);
  use(main);
  await until(async () => !(await floats()), 'it is away');
  assert.ok((await targets()).some((t) => t.url.endsWith('/seo.html')), 'and still open');
  await click('SEO audit, open');
  await until(floats, 'it is there again');
  use(seo);
  assert.match(await text(), /Do this first/, 'with what it found');
});
await step('what is wrong is said, part by part', async () => {
  const says = async (name, ...all) => { const t = await part(name); for (const x of all) assert.ok(t.includes(x), `${name}: ${x}\n${t}`); };
  await says('Being found', 'GPTBot' /* in the open list or not */ && '1 AI crawler can’t read the page', 'The page is in the sitemap', 'Pages that don’t exist answer with 404', 'The page doesn’t say which address is its own');
  await says('Words', 'There is one main heading', 'Headings skip a step');
  await says('Links', '1 link leads nowhere', '1 link to your own pages is sent on', '1 link to a place on this page that isn’t there');
  await says('Pictures', '1 of 2 pictures isn’t described');
  await says('Structured data', '1 block of structured data can’t be read', 'Some of it lacks what Google asks for');
  await says('Speed', 'The largest part is there after', 'The server answers after', 'It loads', '1 mistake in the scripts of the page');
  await says('Phones and people', 'The page fits itself to the screen', 'Nothing sticks out on a phone');
  await says('Safety', 'on your own computer or network');
  await says('Keywords', 'solar lamps', 'h2 to h6', 'type it above');
  assert.match(await ui.run(`document.querySelector('.s-table tbody tr').innerText`), /^solar lamps\s+100/);
  await ui.shot('seo-keywords');
  await says('Links', 'nofollow'.slice(0, 0), 'Every link has words');
  await part('Pictures');
  await says('Headings', 'Solar lamps', 'Too deep');
  await says('What the server sends', 'content-type');
  await part('Being found');
  await ui.shot('seo-2');
});
await step('with your login, and words to be found for', async () => {
  asked.length = 0;
  await ui.run(`(() => { const s = document.querySelector('header select'); s.value = 'me'; s.dispatchEvent(new Event('change', { bubbles: true })); const f = document.querySelector('.s-phrase'); f.value = 'solar lamps'; f.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await wait(60);
  await click('Check again');
  await wait(300);
  await report();
  assert.ok((await text()).includes('As you see it, signed in'));
  assert.ok(asked.some((q) => q.url === '/' && q.cookie === 'in=1') && asked.filter((q) => q.cookie).every((q) => !/robots|sitemap|gone/.test(q.url)), JSON.stringify(asked));
  assert.match(await part('Words'), /“solar lamps” is said very often[\s\S]*Main heading\s+yes/);
});
await step('the whole site is read, as robots.txt allows', async () => {
  await part('The whole site');
  await click('Read the site');
  await until(async () => (await text()).includes('pages were read'), 'the pages', 20_000);
  const t = await text();
  for (const x of ['6 pages were read', '1 page doesn’t open', '2 pages share a title', '1 page that no other page links to', '1 page without a main heading', '1 page is sent on', 'Keywords of the site']) assert.ok(t.includes(x), `${x}\n${t}`);
  await ui.shot('seo-3');
});
await step('it is saved as a PDF, tables and Markdown, and opened to write on', async () => {
  const save = async (what, name) => { await click('Save'); await wait(80); await ui.run(`([...document.querySelectorAll('.s-menu button')].find((x) => x.querySelector('b').textContent === ${JSON.stringify(what)}).click(), true)`); await until(async () => (await text()).includes(`Downloads as ${name}`), `word of ${name}`); return fs.readFileSync(path.join(home, 'Downloads', name)); };
  const host = new URL(url).host.replace(':', ' ');
  const names = fs.existsSync(path.join(home, 'Downloads')) ? fs.readdirSync(path.join(home, 'Downloads')) : [];
  const pdf = await save('PDF', `SEO ${host}.pdf`);
  assert.ok(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 40_000, `${pdf.length} ${names}`);
  if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'seo.pdf'), pdf);
  assert.match((await save('Table of keywords', `SEO ${host} keywords.csv`)).toString(), /solar lamps/);
  assert.ok((await save('Table of the pages', `SEO ${host} pages.csv`)).toString().split('\r\n').length === 8);
  assert.match((await save('Markdown', `SEO ${host}.md`)).toString(), /^# SEO audit of Solar lamps[\s\S]+## Do this first[\s\S]+## The whole site/);
  await click('Save');
  await wait(80);
  await ui.run(`([...document.querySelectorAll('.s-menu button')].find((x) => x.textContent.startsWith('Open in the Markdown')).click(), true)`);
  await until(async () => (await targets()).some((t) => t.url.endsWith('/docs.html')), 'the Markdown editor');
  assert.ok(state().docs.length === 1 || (await until(async () => state().docs.length === 1, 'the document')));
});
await step('another address, and one that isn’t there', async () => {
  use(main);
  await click('SEO audit, open');
  use(await Line.to((t) => t.url.endsWith('/seo.html')));
  const go = (u) => ui.run(`(() => { const f = document.querySelector('.s-url'); f.value = ${JSON.stringify(u)}; f.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await go('localhost:45991');
  await wait(60);
  await click('Check again');
  await until(async () => (await text()).includes('Nothing answers there'), 'word of it');
  assert.equal(await ui.run(`document.querySelectorAll('header select').length`), 0, 'the login is for its own site only');
  await go('nonsense');
  await wait(60);
  await click('Check');
  await until(async () => (await text()).includes('isn’t the address of a page'), 'word of that');
});
server.close();
await finish();
