import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import zlib from 'node:zlib';
import { Requests, sendAsk, stopAsk } from '../src/main/api.ts';
import { asCurl, bytesOf, fill, fromCurl, lookOf, newAsk, newAuth, prepare, queryOf, readKept, toCurl, varsOf, withQuery } from '../src/shared/api.ts';
import { bring, collection } from '../src/shared/collections.ts';
import { readCurl } from '../src/shared/devmore.ts';

const vars = new Map([['base', 'https://api.example.com'], ['token', 'abc'], ['deep', '{{base}}/v2'], ['round', '{{round}}']]);
const pair = (name: string, value: string, on = true) => ({ on, name, value });

test('variables are filled in, also one in another, and what is missing is named', () => {
  assert.equal(fill('{{deep}}/users/{{ token }}', vars), 'https://api.example.com/v2/users/abc');
  const lost = new Set<string>();
  assert.equal(fill('{{nothing}}', vars, lost), '{{nothing}}');
  fill('{{round}}', vars, lost);
  assert.deepEqual([...lost], ['nothing', 'round'], 'one that means itself ends');
  assert.match(fill('{{$uuid}}', vars), /^[0-9a-f-]{36}$/);
  assert.equal(varsOf({ id: 'x', name: '', vars: [pair('a', '1'), pair('b', '2', false)] }).size, 1);
});
test('the address and its table are the same thing', () => {
  const url = '{{base}}/find?q=blue%20lamps&at={{token}}&bare#top';
  assert.deepEqual(queryOf(url), [['q', 'blue lamps'], ['at', '{{token}}'], ['bare', '']]);
  assert.equal(withQuery(url, queryOf(url)), url);
  assert.equal(withQuery('https://a.b/c', [['x', 'a&b=c'], ['y', '1+1']]), 'https://a.b/c?x=a%26b%3Dc&y=1%2B1');
  assert.equal(withQuery(url, []), '{{base}}/find#top');
});
test('a request is put together', () => {
  const a = newAsk({ method: 'POST', url: '{{base}}/users', headers: [pair('X-Two', '{{token}}'), pair('X-Off', 'no', false)], auth: { ...newAuth(), kind: 'bearer', token: '{{token}}' }, body: { kind: 'json', text: '{"a":"{{token}}"}', pairs: [], vars: '' } });
  const r = prepare(a, vars);
  assert.deepEqual([r.url, r.body, r.bad], ['https://api.example.com/users', '{"a":"abc"}', '']);
  assert.deepEqual(r.headers, [['X-Two', 'abc'], ['Authorization', 'Bearer abc'], ['Content-Type', 'application/json']]);
  assert.match(prepare({ ...a, url: '{{nowhere}}/x' }, vars).bad, /\{\{nowhere\}\}/);
  assert.match(prepare({ ...a, url: '' }, vars).bad, /address/);
  assert.match(prepare({ ...a, url: 'file:///etc/passwd' }, vars).bad, /http/);
  assert.match(prepare({ ...a, headers: [pair('X', 'a\r\nHost: b')] }, vars).bad, /can’t be sent/);
  assert.equal(prepare(newAsk({ url: 'localhost:3000/x' }), vars).url, 'http://localhost:3000/x');
  assert.equal(prepare(newAsk({ url: 'example.com' }), vars).url, 'https://example.com/');
  assert.equal(prepare(newAsk({ url: 'example.com/a?b=1', auth: { ...newAuth(), kind: 'key', name: 'key', value: 's 1', into: 'query' } }), vars).url, 'https://example.com/a?b=1&key=s%201');
  assert.equal(prepare(newAsk({ url: 'a.co', auth: { ...newAuth(), kind: 'basic', user: 'ádà', pass: 'x' } }), vars).headers[0]![1], `Basic ${Buffer.from('ádà:x').toString('base64')}`);
  const g = prepare(newAsk({ url: 'a.co', method: 'POST', body: { kind: 'graphql', text: '{ me }', pairs: [], vars: '{"n":1}' } }), vars);
  assert.deepEqual(JSON.parse(g.body!), { query: '{ me }', variables: { n: 1 } });
  const f = prepare(newAsk({ url: 'a.co', method: 'POST', body: { kind: 'parts', text: '', pairs: [pair('a', 'é'), { ...pair('b', 'x.txt'), file: true }], vars: '' } }), vars, new Map([['x.txt', { name: 'x.txt', type: 'text/plain', data: new Uint8Array([104, 105]) }]]));
  const made = bytesOf(f, 'MARK');
  assert.equal(new TextDecoder().decode(made.body!), '--MARK\r\nContent-Disposition: form-data; name="a"\r\n\r\né\r\n--MARK\r\nContent-Disposition: form-data; name="b"; filename="x.txt"\r\nContent-Type: text/plain\r\n\r\nhi\r\n--MARK--\r\n');
});
test('a line for curl goes in and comes out', () => {
  const c = readCurl(`curl -X PUT 'https://a.co/x?y=1' -H 'Authorization: Bearer t1' -H 'Content-Type: application/json' -d '{"it":"isn'\\''t"}'`);
  assert.ok(typeof c !== 'string');
  const a = fromCurl(c);
  assert.deepEqual([a.method, a.url, a.auth.kind, a.auth.token, a.body.kind, a.headers.length], ['PUT', 'https://a.co/x?y=1', 'bearer', 't1', 'json', 0]);
  const again = readCurl(toCurl(asCurl(prepare(a, vars))));
  assert.ok(typeof again !== 'string');
  assert.equal(JSON.parse(again.body!).it, 'isn\'t');
  assert.equal(again.url, 'https://a.co/x?y=1');
});
test('a collection of Postman goes in, and out again the same', () => {
  const got = bring(JSON.stringify({ info: { name: 'Shop' }, variable: [{ key: 'base', value: 'https://s.co' }], auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{t}}' }] }, item: [
    { name: 'Users', item: [{ name: 'One', request: { method: 'GET', url: { raw: '{{base}}/users/:id?x=1' } } }, { name: 'Open', request: { method: 'GET', auth: { type: 'noauth' }, url: 'https://s.co' } }] },
    { name: 'Make', request: { method: 'POST', url: '{{base}}/a', header: [{ key: 'X', value: 'y', disabled: true }], body: { mode: 'raw', raw: '{"a":1}' } } }] }));
  assert.ok(typeof got !== 'string');
  assert.deepEqual(got.asks.map((a) => [a.name, a.folder, a.url, a.auth.kind]), [['One', 'Shop / Users', '{{base}}/users/{{id}}?x=1', 'bearer'], ['Open', 'Shop / Users', 'https://s.co', 'none'], ['Make', 'Shop', '{{base}}/a', 'bearer']]);
  assert.equal(got.envs[0]!.vars[0]!.value, 'https://s.co');
  const back = bring(collection(got.asks, 'All'));
  assert.ok(typeof back !== 'string');
  assert.deepEqual(back.asks.map((a) => [a.name, a.url, a.auth, a.body, a.headers]), got.asks.map((a) => [a.name, a.url, a.auth, a.body, a.headers]));
});
test('OpenAPI gives a request for each way, with a body to begin with', () => {
  const got = bring(`openapi: 3.0.0
info: { title: Lamps }
servers: [{ url: https://lamps.example/v1 }]
security: [{ key: [] }]
paths:
  /lamps/{id}:
    parameters: [{ name: id, in: path, schema: { type: integer } }]
    get: { summary: One lamp, tags: [Lamps] }
    put:
      requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/Lamp' } } } }
components:
  securitySchemes: { key: { type: http, scheme: bearer } }
  schemas:
    Lamp: { type: object, properties: { name: { type: string, example: Sun }, parts: { type: array, items: { $ref: '#/components/schemas/Lamp' } } } }
`);
  assert.ok(typeof got !== 'string', String(got));
  assert.deepEqual(got.asks.map((a) => [a.method, a.url, a.folder]), [['GET', '{{base}}/lamps/{{id}}', 'Lamps / Lamps'], ['PUT', '{{base}}/lamps/{{id}}', 'Lamps']]);
  assert.equal(JSON.parse(got.asks[1]!.body.text).name, 'Sun');
  assert.deepEqual(got.envs[0]!.vars.map((v) => v.name), ['base', 'id', 'token']);
  assert.equal(typeof bring('{"a":1}'), 'string');
  assert.equal(typeof bring('<html>'), 'string');
});

// ---------- sending ----------
const heard: { method: string; url: string; headers: http.IncomingHttpHeaders; body: string }[] = [];
const serve = () => http.createServer((q, a) => {
  const parts: Buffer[] = [];
  q.on('data', (b) => parts.push(b));
  q.on('end', () => {
    heard.push({ method: q.method!, url: q.url!, headers: q.headers, body: Buffer.concat(parts).toString() });
    if (q.url === '/zip') return a.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip' }).end(zlib.gzipSync('{"zip":true}'));
    if (q.url === '/see') return a.writeHead(303, { location: '/json' }).end();
    if (q.url === '/keep') return a.writeHead(307, { location: '/json' }).end();
    if (q.url === '/away') return a.writeHead(302, { location: `http://127.0.0.1:${(two.address() as { port: number }).port}/json` }).end();
    if (q.url === '/round') return a.writeHead(302, { location: '/round' }).end();
    if (q.url === '/slow') { a.writeHead(200, { 'content-type': 'text/plain' }); a.write('begun'); return; }
    if (q.url === '/never') return;
    a.writeHead(201, 'Made', { 'content-type': 'application/json', 'set-cookie': ['a=1', 'b=2'] }).end('{"ok":"é"}');
  });
});
const [one, two] = [serve(), serve()];
let base = '';
before(async () => { await Promise.all([one, two].map((s) => new Promise<void>((r) => s.listen(0, '127.0.0.1', r)))); base = `http://127.0.0.1:${(one.address() as { port: number }).port}`; });
after(() => { for (const s of [one, two]) { s.closeAllConnections(); s.close(); } });
const send = (url: string, more = {}) => sendAsk('x', { method: 'GET', url: base + url, headers: [], body: null, follow: true, wait: 5, ...more });

test('an answer comes back whole', async () => {
  const a = await send('/json', { method: 'POST', headers: [['X-Mine', 'yes'], ['Content-Type', 'application/json'], ['Content-Length', '999']], body: new TextEncoder().encode('{"é":1}') });
  assert.deepEqual([a.status, a.reason, a.error], [201, 'Made', '']);
  assert.deepEqual(lookOf(a), { look: 'json', text: '{"ok":"é"}', type: 'application/json' });
  assert.equal(a.headers.filter(([n]) => n === 'set-cookie').length, 2);
  const h = heard.at(-1)!;
  assert.deepEqual([h.method, h.body, h.headers['x-mine'], h.headers['content-length']], ['POST', '{"é":1}', 'yes', '8']);
  const z = await send('/zip');
  assert.equal(lookOf(z).text, '{"zip":true}');
  assert.ok(z.size === 12 && z.sent !== 12 && z.times.some((t) => t.name === 'Waiting for the server'));
});
test('it goes where it is sent on to, and a key stays with its site', async () => {
  const post = { method: 'POST', body: new TextEncoder().encode('hi'), headers: [['Authorization', 'Bearer s'], ['X-Api-Key', 'k'], ['X-Plain', 'p']] };
  const a = await send('/see', post);
  assert.deepEqual([a.status, a.chain.length, heard.at(-1)!.method, heard.at(-1)!.body, heard.at(-1)!.headers.authorization], [201, 1, 'GET', '', 'Bearer s']);
  await send('/keep', post);
  assert.deepEqual([heard.at(-1)!.method, heard.at(-1)!.body], ['POST', 'hi']);
  await send('/away', post);
  assert.deepEqual([heard.at(-1)!.headers.authorization, heard.at(-1)!.headers['x-api-key'], heard.at(-1)!.headers['x-plain']], [undefined, undefined, 'p']);
  assert.equal((await send('/see', { follow: false })).status, 303);
  assert.match((await send('/round')).error, /again and again/);
});
test('it ends when it has to, and says why', async () => {
  assert.match((await send('/never', { wait: 1 })).error, /in time/);
  const slow = send('/slow');
  setTimeout(() => stopAsk('x'), 200);
  const a = await slow;
  assert.equal(lookOf(a).text, 'begun');
  assert.match(a.error, /You stopped it/);
  assert.match((await sendAsk('x', { url: 'http://127.0.0.1:1/', headers: [] })).error, /Nobody answers/);
  assert.match((await sendAsk('x', { url: 'file:///etc/passwd' })).error, /http/);
});
test('what is kept comes back, and what is odd is mended', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-api-'));
  try {
    const a = new Requests(dir);
    assert.deepEqual(a.kept, readKept(null));
    a.keep({ asks: [newAsk({ name: 'One', url: 'a.co' }), { method: 'rm -rf', wait: 9999 }], past: [{ at: 1, status: 200, ms: 3, ask: newAsk() }] });
    const b = new Requests(dir).kept;
    assert.deepEqual([b.asks[0]!.name, b.asks[1]!.method, b.asks[1]!.wait, b.past.length], ['One', 'GET', 600, 1]);
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, 'api.json')).mode & 0o77, 0, 'for nobody else');
    fs.writeFileSync(path.join(dir, 'api.json'), '{broken');
    assert.equal(new Requests(dir).kept.asks.length, 0);
    assert.ok(fs.readdirSync(dir).some((f) => f.includes('broken')));
  } finally { fs.rmSync(dir, { recursive: true }); }
});
