import assert from 'node:assert/strict';
import { createHash, createHmac, createSign, generateKeyPairSync } from 'node:crypto';
import { test } from 'node:test';
import { agoText, bytesOf, CHANGES, contrast, cronText, diff, fromBase64, hashes, hslOf, makeId, md5, nextRuns, oklchOf, readCron, readJson, readJwt, readMoment, textOf, toBase64, typesFor, verifyJwt } from '../src/shared/devkit.ts';

const token = (alg: string, sign: (s: string) => Buffer) => { const s = [{ alg, typ: 'JWT' }, { sub: 'Ada Ọ', exp: 1 }].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.'); return `${s}.${sign(s).toString('base64url')}`; };
test('tokens are read, and checked with a secret or a public key', async () => {
  const j = readJwt(` Bearer ${token('HS256', (s) => createHmac('sha256', 'secret').update(s).digest())}`)!;
  assert.deepEqual([j.alg, (j.payload as { sub: string }).sub], ['HS256', 'Ada Ọ']);
  assert.equal(await verifyJwt(j, 'secret'), true);
  assert.equal(await verifyJwt(j, 'Secret'), false);
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const r = readJwt(token('RS256', (s) => createSign('sha256').update(s).sign(privateKey)))!;
  assert.equal(await verifyJwt(r, publicKey.export({ type: 'spki', format: 'pem' }) as string), true);
  assert.match(String(await verifyJwt(r, 'secret')), /public key/);
  const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const e = readJwt(token('ES256', (s) => createSign('sha256').update(s).sign({ key: ec.privateKey, dsaEncoding: 'ieee-p1363' })))!;
  assert.equal(await verifyJwt(e, ec.publicKey.export({ type: 'spki', format: 'pem' }) as string), true);
  assert.match(String(await verifyJwt(readJwt(token('none', () => Buffer.alloc(0)))!, '')), /no signature/);
  for (const x of ['', 'a.b.c', 'a.b', 'eyJhbGciOiJIUzI1NiJ9.!!.x']) assert.equal(readJwt(x), null, x);
});
test('Base64 of any text and back', () => {
  for (const s of ['', 'a', 'Ọlá 🌍', 'x'.repeat(20_000)]) for (const url of [false, true]) assert.equal(textOf(fromBase64(toBase64(bytesOf(s), url))!), s);
  assert.equal(toBase64(new Uint8Array([251, 255]), true), '-_8');
  assert.equal(fromBase64('a'), null);
  assert.equal(fromBase64('ab*d'), null);
  assert.equal(textOf(new Uint8Array([255, 254])), null);
});
test('hashes are those of everybody else', async () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'b'.repeat(56), 'c'.repeat(64), 'Ọlá'.repeat(500)]) assert.equal(md5(bytesOf(s)), createHash('md5').update(s).digest('hex'), String(s.length));
  assert.deepEqual((await hashes(bytesOf('abc')))[0], ['SHA-256', createHash('sha256').update('abc').digest('hex')]);
  assert.deepEqual((await hashes(bytesOf('abc'), 'k'))[0], ['HMAC SHA-256', createHmac('sha256', 'k').update('abc').digest('hex')]);
});
test('names that are used once', () => {
  assert.match(makeId('v4'), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(makeId('v7', 0x0123456789ab), /^01234567-89ab-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(makeId('ulid', 1469918176385), /^01ARYZ6S41[0-9A-HJKMNP-TV-Z]{16}$/);
  assert.match(makeId('nano'), /^[\w-]{21}$/);
});
test('moments, however they are written', () => {
  const at = Date.UTC(2027, 0, 1);
  for (const x of [`${at / 1000}`, `${at}`, `${at}000`, `${at}000000`, '2027-01-01T00:00:00Z', '2027-01-01T01:00+01:00']) assert.equal(readMoment(x), at, x);
  assert.equal(readMoment('tomorrow-ish'), null);
  assert.equal(readMoment('', 5), 5);
  assert.deepEqual([agoText(at - 3_600_000 * 5, at), agoText(at + 86_400_000, at)], ['5 hours ago', 'tomorrow']);
});
test('JSON says where it goes wrong, and becomes types', () => {
  const bad = readJson('{\n  "a": 1,\n  "b": x\n}');
  assert.ok(!bad.ok && bad.line === 3 && bad.column === 8, JSON.stringify(bad));
  const why = (t: string) => { const x = readJson(t); return x.ok ? '' : `${x.line}:${x.column} ${x.why}`; };
  assert.deepEqual(['{"a":1', "['a']", '[1,]', '{"a" 1}', '[1] 2', '"a\nb"', '{a:1}', ''].map(why), ['1:7 It ends too early', '1:2 Text goes in double quotes', '1:4 There is a comma too many before this', '1:6 “1” doesn’t belong here', '1:5 “2” doesn’t belong here', '1:1 This text has no end, or something in it that has to be escaped', '1:2 “a” doesn’t belong here', '1:1 It ends too early']);
  assert.equal(typesFor({ id: 1, 'the name': null, tags: ['a'], users: [{ id: 1 }, { id: 2, mail: 'x' }] }), `export interface Root {\n  id: number;\n  "the name": null;\n  tags: string[];\n  users: User[];\n}\n\nexport interface User {\n  id: number;\n  mail?: string;\n}\n`);
  assert.equal(typesFor([1, 'a']), 'export type Root = (number | string)[];\n');
});
test('words and lines', () => {
  const of = (k: keyof typeof CHANGES, s: string) => CHANGES[k][1](s);
  assert.deepEqual([of('camel', 'user ID number'), of('snake', 'parseHTTPResponse2'), of('constant', 'max-size'), of('slug', 'Ọlá & Café: 2!'), of('pascal', 'a_b')], ['userIdNumber', 'parse_http_response2', 'MAX_SIZE', 'ola-cafe-2', 'AB']);
  assert.deepEqual([of('sort', 'b10\nb9\na'), of('unique', 'a\nb\na'), of('title', 'it’s the END'), of('sentence', 'HELLO. YOU')], ['a\nb9\nb10', 'a\nb', 'It’s The End', 'Hello. You']);
  assert.deepEqual(diff('a\nb\nc\nd', 'a\nc\nx\nd').map((x) => `${x.is[0]}${x.text}`), ['sa', 'ob', 'sc', 'ix', 'sd']);
  assert.deepEqual(diff('a', 'a'), [{ is: 'same', text: 'a' }]);
});
test('colours', () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(hslOf([12, 100, 133]), 'hsl(196 83% 28%)');
  assert.equal(oklchOf([255, 0, 0]), 'oklch(62.8% 0.258 29.2)');
  assert.equal(oklchOf([255, 255, 255]), 'oklch(100.0% 0.000 0)');
});
test('cron in words, and when it runs next', () => {
  const say = (s: string) => { const c = readCron(s); return typeof c === 'string' ? c : cronText(c); };
  assert.equal(say('0 9 * * 1-5'), 'At 09:00, on Monday to Friday.');
  assert.equal(say('*/15 * * * *'), 'Every 15 minutes.');
  assert.equal(say('30 6,18 1 * *'), 'At 06:30 and 18:30, on day 1 of the month.');
  assert.equal(say('0 0 * jan,feb *'), 'At 00:00, in January and February.');
  assert.equal(say('@daily'), 'At 00:00, every day.');
  assert.equal(say('0 */2 * * *'), 'On the hour, every 2 hours, every day.');
  assert.match(say('61 * * * *'), /isn’t a minute/);
  assert.match(say('* * *'), /five parts/);
  const from = new Date(2027, 0, 1, 10, 0); // a Friday
  assert.deepEqual(nextRuns(readCron('0 9 * * 1-5') as never, from, 2), [new Date(2027, 0, 4, 9), new Date(2027, 0, 5, 9)]);
  assert.deepEqual(nextRuns(readCron('0 0 13 * 5') as never, from, 3), [new Date(2027, 0, 8), new Date(2027, 0, 13), new Date(2027, 0, 15)], 'the 13th, or a Friday');
  assert.deepEqual(nextRuns(readCron('0 0 29 2 *') as never, from, 1), [new Date(2028, 1, 29)]);
  assert.deepEqual(nextRuns(readCron('0 0 31 2 *') as never, from, 1), []);
});
