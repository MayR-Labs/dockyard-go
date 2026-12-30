// Ad blocking: node test/e2e-ads.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, finish, home, isUi, Line, saved, start, step, stop, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const asked = [];
let lists = 0;
let down = false;
const server = http.createServer((q, a) => {
  if (q.headers.host.startsWith('lists.')) {
    lists++;
    if (down) return a.writeHead(500).end();
    const which = decodeURIComponent(q.url);
    return a.end(`! Title: a list\n${which.includes('easyprivacy') ? '||track.example^\n' : which.includes('easylist.txt') ? '||ads.example^\n##.ad-box\nnews.example##.promo\n' : ''}`);
  }
  asked.push(q.headers.host.split(':')[0] + q.url);
  const port = server.address().port;
  if (/\.js|pixel/.test(q.url)) return a.writeHead(200, { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }).end('window.ad = 1');
  a.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>News</title><body><h1>News</h1><script src="http://ads.example:${port}/a.js"></script><script src="http://track.example:${port}/t.js"></script><script src="/own.js"></script><div class="ad-box">Buy this</div><div class="promo">Buy that</div><p>Story</p><script>setTimeout(() => { const d = document.createElement('div'); d.className = 'ad-box'; d.id = 'late'; d.textContent = 'Later ad'; document.body.append(d); }, 400)</script>`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const news = { url: `http://news.example:${port}/` };
const rules = ['--host-resolver-rules=MAP *.example 127.0.0.1'];
const env = { DOCKYARD_TEST_ADS: `http://lists.example:${port}/` };
begin(usual(news, news));
await start(env, rules);
let main = await Line.to(isUi);
use(main);
await ui.ready();
const page = () => Line.to(at('http://news.example'));
const sees = async () => { const p = await page(); return p.run(`[...document.querySelectorAll('.ad-box, .promo')].filter((e) => e.checkVisibility()).length`); };
const got = (host) => asked.filter((x) => x.startsWith(host)).length;

await step('it is off, and nothing is fetched', async () => {
  await until(async () => (await sees()) === 3, 'the page with its ads');
  assert.deepEqual([got('ads.example') > 0, got('track.example') > 0, lists], [true, true, 0]);
});
await step('on: ads and trackers don’t come, and their holes are hidden', async () => {
  await click('More');
  await click('Ad blocking');
  await ui.run(`([...document.querySelectorAll('.switch')].find((b) => b.textContent.startsWith('Block ads')).click(), true)`);
  await until(async () => (await text()).includes('The lists are new'), 'the lists');
  assert.equal(lists, 4);
  asked.length = 0;
  await (await page()).run('(setTimeout(() => location.reload()), true)');
  await until(async () => got('news.example/own.js') === 1, 'the page again');
  await until(async () => (await sees()) === 0 && (await (await page()).run(`Boolean(document.getElementById('late'))`)), 'no ad, also not the late one');
  assert.deepEqual([got('ads.example'), got('track.example')], [0, 0]);
  await until(async () => /^2$/m.test(await text()) && (await text()).includes('ads and trackers stopped'), 'the number');
  await wait(200);
  await ui.shot('ads');
});
await step('without trackers in the lists, and not in one app', async () => {
  await ui.run(`([...document.querySelectorAll('.switch')].find((b) => b.textContent.startsWith('Trackers too')).click(), true)`);
  await until(async () => lists === 7 && (await text()).includes('The lists are new'), 'other lists');
  await until(async () => fs.readFileSync(path.join(home, 'ads', 'lists.json'), 'utf8').includes('"trackers":false'), 'them in their file');
  asked.length = 0;
  await ui.run(`([...document.querySelectorAll('.switch')].find((b) => b.textContent.startsWith('Block in')).click(), true)`);
  await until(async () => (await sees()) === 3 && got('ads.example') === 1, 'the ads, as this app may show them');
  asked.length = 0;
  await ui.run(`([...document.querySelectorAll('.switch')].find((b) => b.textContent.startsWith('Block in')).click(), true)`);
  await until(async () => got('track.example') === 1 && (await sees()) === 0, 'trackers, and no ads');
  assert.equal(got('ads.example'), 0);
  await saved((s) => s.ads.on && !s.ads.trackers && !s.ads.except.length, 'the setting');
});
await step('the next time it works at once, also without the internet', async () => {
  await stop();
  down = true;
  const before = lists;
  asked.length = 0;
  await start(env, rules);
  main = await Line.to(isUi);
  use(main);
  await ui.ready();
  await until(async () => got('news.example/own.js') >= 1, 'the page');
  await until(async () => (await sees()) === 0, 'no ads');
  assert.deepEqual([got('ads.example'), lists], [0, before]);
  await click('More');
  await click('Ad blocking');
  await click('Get new ones');
  await until(async () => (await text()).includes('New lists couldn’t be loaded'), 'word of it');
  await ui.run(`([...document.querySelectorAll('.switch')].find((b) => b.textContent.startsWith('Block ads')).click(), true)`);
  await (await page()).run('(setTimeout(() => location.reload()), true)');
  await until(async () => got('ads.example') === 1, 'ads again');
});
server.close();
await finish();
