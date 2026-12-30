import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressFrom, countIn, nameFrom, onTheWeb, opensOutside, signInHint, sameSite, siteOf } from '../src/shared/web.ts';

test('the site of an address', () => {
  assert.equal(siteOf('https://mail.google.com/mail/u/0'), 'google.com');
  assert.equal(siteOf('https://www.bbc.co.uk/news'), 'bbc.co.uk');
  assert.equal(siteOf('https://shop.example.com.ng'), 'example.com.ng');
  assert.equal(siteOf('http://localhost:3000'), 'localhost');
  assert.equal(siteOf('http://10.0.0.1:80'), '10.0.0.1');
  assert.equal(siteOf('nonsense'), '');
  assert.ok(sameSite('https://a.github.com', 'https://github.com/x'));
  assert.ok(!sameSite('https://github.com.evil.io', 'https://github.com'));
  assert.ok(!sameSite('nonsense', 'nonsense'));
});

test('what somebody types', () => {
  assert.equal(addressFrom('tools.example.com'), 'https://tools.example.com/');
  assert.equal(addressFrom(' http://a.io/x '), 'http://a.io/x');
  assert.equal(addressFrom('localhost:3000'), 'http://localhost:3000/');
  assert.equal(addressFrom('example.com:8080/a?b'), 'https://example.com:8080/a?b');
  for (const no of ['figma', 'two words.com', '', 'javascript:alert(1)', 'file:///etc/passwd', 'ftp://a.com', 'https://me:pw@a.com']) assert.equal(addressFrom(no), null, no);
});

test('the count in a title', () => {
  assert.equal(countIn('(3) WhatsApp'), 3);
  assert.equal(countIn('Inbox (1,204) - me@example.com - Gmail'), 1204);
  assert.equal(countIn('[2] Chat'), 2);
  assert.equal(countIn('(99+) Messages'), 99);
  assert.equal(countIn('Report 2026'), 0);
  assert.equal(countIn('f(x) explained'), 0);
});

test('names and links', () => {
  assert.equal(nameFrom('https://app.linear.app/x'), 'Linear');
  assert.equal(nameFrom('http://10.0.0.1:81/'), '10.0.0.1:81');
  assert.ok(opensOutside('mailto:a@b.c'));
  assert.ok(!opensOutside('file:///x') && !opensOutside('smb://x') && !opensOutside('javascript:1'));
});

test('Google’s sign-in gets a hint where it stops, and nothing else does', () => {
  assert.match(signInHint('https://accounts.google.com/v3/signin/challenge/pk/presend?x=1')!.text, /Passkeys/);
  assert.match(signInHint('https://accounts.google.com/v3/signin/rejected?x=1')!.text, /refused/);
  assert.equal(signInHint('https://accounts.google.com/v3/signin/challenge/pwd'), null);
  assert.equal(signInHint('https://example.com/v3/signin/rejected'), null);
  assert.equal(signInHint(''), null);
});

test('only what anybody can open can be suggested', () => {
  for (const u of ['https://linear.app/', 'http://a.co.uk/x', 'https://xn--bcher-kva.example.de/']) assert.ok(onTheWeb(u), u);
  for (const u of ['http://localhost:3000/', 'http://127.0.0.1/', 'http://[::1]/', 'https://wiki.internal/', 'http://nas.local/', 'https://intranet/', 'https://box.tail1.ts.net/', 'file:///x', 'x']) assert.equal(onTheWeb(u), false, u);
});
