import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose, openList, pack, partsOf } from '../src/main/dangerlist.ts';
import { browserInEntry, browsersInRegistry, leadsTo, linksIn, MOST_RULES, readLinks, ruleOf, USUAL_LINKS, withRule } from '../src/shared/links.ts';

const rule = (profile: string) => ({ profile, workspace: '', login: '', other: '' });

test('only pages are taken out of what the program was started with', () => {
  assert.deepEqual(linksIn(['/Applications/Dockyard', '--inspect', 'https://a.example/x?y=1', 'file:///etc/passwd', 'javascript:alert(1)', 'HTTP://B.example', '-https://c.example', 'dist', 'mailto:a@b.c']), ['https://a.example/x?y=1', 'HTTP://B.example']);
  assert.equal(linksIn(Array.from({ length: 50 }, (_, i) => `https://a.example/${i}`)).length, 20);
});
test('a choice goes for the whole site, and the oldest goes first', () => {
  let all = withRule({}, 'https://mail.google.com/x', rule('one'));
  assert.equal(ruleOf(all, 'https://docs.google.com/')?.profile, 'one');
  assert.equal(ruleOf(all, 'https://google.com.evil.example/'), undefined);
  assert.equal(ruleOf(all, 'https://constructor/'), undefined);
  for (let i = 0; i < MOST_RULES; i++) all = withRule(all, `https://site${i}.example/`, rule('two'));
  assert.equal(Object.keys(all).length, MOST_RULES);
  assert.equal(ruleOf(all, 'https://mail.google.com/'), undefined);
});
test('what was kept is read, and nonsense in it is left out', () => {
  assert.deepEqual(readLinks(null), USUAL_LINKS);
  const l = readLinks({ how: 'last', safe: false, other: '/Applications/Safari.app', sites: { 'a.example': { profile: 'profile01', workspace: 7, login: 'login001' }, 'b.example': { profile: '../..' }, 'c.example': { other: '/x', profile: 'profile01' }, 'd.example': 'x' } });
  assert.deepEqual(l, { how: 'last', safe: false, other: '/Applications/Safari.app', sites: { 'a.example': { profile: 'profile01', workspace: '', login: 'login001', other: '' }, 'c.example': { profile: '', workspace: '', login: '', other: '/x' } } });
  assert.deepEqual(readLinks({ how: 'nobody', safe: 1 }, l), l);
});
test('the browsers of Windows and Linux are found', () => {
  const text = ['', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox-308046B0AF4A39CB', '    (Standard)    REG_SZ    Mozilla Firefox', '', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox-308046B0AF4A39CB\\Capabilities', '    ApplicationName    REG_SZ    Firefox', '', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox-308046B0AF4A39CB\\shell\\open\\command', '    (Standard)    REG_SZ    "C:\\Program Files\\Mozilla Firefox\\firefox.exe"', '', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Odd\\shell\\open\\command', '    (Default)    REG_SZ    C:\\odd.exe', ''].join('\r\n');
  assert.deepEqual(browsersInRegistry(text), [{ id: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', name: 'Mozilla Firefox' }, { id: 'C:\\odd.exe', name: 'Odd' }]);
  const entry = (more: string) => `[Desktop Entry]\nName=Firefox\nName[de]=Feuerfuchs\nMimeType=text/html;x-scheme-handler/http;x-scheme-handler/https;\n${more}\n[Desktop Action new]\nName=New window\n`;
  assert.equal(browserInEntry(entry('')), 'Firefox');
  assert.equal(browserInEntry(entry('NoDisplay=true')), null);
  assert.equal(browserInEntry('[Desktop Entry]\nName=Mail\nMimeType=x-scheme-handler/mailto;\n'), null);
});

// ---------- dangerous sites ----------

test('a site is known with all that is under it, and a page only by itself', () => {
  assert.deepEqual(partsOf('https://WWW.a.evil.example:8080/x/y/?q=1#z'), ['a.evil.example', 'evil.example', 'a.evil.example/x/y']);
  assert.deepEqual(partsOf('http://203.0.113.7/'), ['203.0.113.7']);
  assert.deepEqual(partsOf('ftp://evil.example/'), []);
  const l = openList(pack(['evil.example', 'pages.example/bad', '203.0.113.7'], 1_800_000_000_000))!;
  assert.deepEqual([l.at, l.count], [1_800_000_000_000, 3]);
  for (const u of ['https://evil.example/', 'http://login.evil.example/a', 'https://www.evil.example.', 'https://pages.example/bad/', 'https://pages.example/bad?x=1', 'http://203.0.113.7/x']) assert.ok(l.has(u), u);
  for (const u of ['https://notevil.example/', 'https://evil.example.org/', 'https://pages.example/', 'https://pages.example/bad/more', 'https://example/', 'http://203.0.113.8/', 'about:blank']) assert.ok(!l.has(u), u);
});
test('of many, each is found and no other one', () => {
  const l = openList(pack(Array.from({ length: 30_000 }, (_, i) => `bad${i}.example`), Date.now()))!;
  for (let i = 0; i < 30_000; i++) assert.ok(l.has(`https://bad${i}.example/`) && !l.has(`https://good${i}.example/`), String(i));
});
test('half a list, or something else, is no list', () => {
  const whole = pack(['a.example', 'b.example'], Date.now());
  assert.ok(openList(new Uint8Array(whole)));
  for (const x of [whole.subarray(0, -1), Buffer.concat([whole, Buffer.of(0)]), whole.subarray(0, 16), Buffer.alloc(0), Buffer.from('<!doctype html><title>Sign in to the network</title>')]) assert.equal(openList(x), null);
});
test('large sites and those of the catalogue are never in it, but one page of them may be', () => {
  const all = choose(
    ['Evil.zone ', 'www.evil2.zone', 'sites.google.com', 'google.com', 'genspark.ai', 'popular.zone', 'a.popular.zone', '%20bad', '', 'localhost', '192.168.1.4', '203.0.113.7', 'x.php?rand=13'],
    ['http://evil.zone/login', 'http://telegra.zone/Win-09-05', 'http://popular.zone/', 'http://popular.zone/login?next=/', 'http://small.zone/login?next=/', 'http://root.zone/?i=1', 'nonsense'],
    new Set(['popular.zone', 'telegra.zone']), ['www.genspark.ai', 'sites.google.com']);
  assert.deepEqual([...all].sort(), ['203.0.113.7', 'a.popular.zone', 'evil.zone', 'evil2.zone', 'root.zone', 'small.zone/login', 'telegra.zone/Win-09-05']);
});
test('a link is shown as it is read, and nothing can be hidden in it', () => {
  assert.deepEqual(leadsTo('https://www.example.com/a%20b/caf%C3%A9?x=1#y'), { before: '', host: 'www.example.com', after: '/a%20b/caf%C3%A9?x=1#y' });
  assert.deepEqual(leadsTo('https://example.com/caf%C3%A9'), { before: '', host: 'example.com', after: '/café' });
  assert.deepEqual(leadsTo('http://example.com:8080/'), { before: 'http://', host: 'example.com:8080', after: '' });
  assert.ok(leadsTo('https://example.com/%E2%80%AEmoc.live')!.after.includes('%E2%80%AE'), 'a letter that turns the line around');
  assert.match(leadsTo('https://аpple.com/')!.host, /^xn--/, 'letters that look like others');
  assert.deepEqual(leadsTo('mailto:ada@example.com'), { before: '', host: '', after: 'mailto:ada@example.com' });
  assert.equal(leadsTo(''), null);
});
