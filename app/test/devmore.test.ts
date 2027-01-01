import assert from 'node:assert/strict';
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { test } from 'node:test';
import { ANSWERS, change, ESCAPES, fluid, inBases, inNet, lookAt, makePair, modeNumber, modeText, readCurl, readMode, readNet, readNumber, seenOnly, shellWords, sizesOf, toFetch, toPython, type Curl, type Net } from '../src/shared/devmore.ts';

test('numbers are read in each base, and written in all', () => {
  assert.deepEqual(['255', '0xff', '0b1111_1111', '0o377', 'ff', '#ff', ' 1,000 ', '-5', '', '0b12', 'xyz'].map((x) => readNumber(x)), [255n, 255n, 255n, 255n, 255n, 255n, 1000n, -5n, null, null, null]);
  assert.deepEqual([readNumber('10', '2'), readNumber('10', '16'), readNumber('0b1', '16'), readNumber('0xff', '10'), readNumber('9', '8')], [2n, 16n, 177n, null, null]);
  const of = (n: bigint) => Object.fromEntries(inBases(n));
  assert.equal(of(255n).Binary, '0b1111_1111');
  assert.equal(of(255n)['8 bits, with a sign'], '-1');
  assert.equal(of(-2n)['In 8 bits'], '0xfe');
  assert.equal(of(8364n)['As a character'], '€');
  assert.equal(of(2n ** 200n).Hex, `0x1${'0'.repeat(50)}`);
});
test('each answer of a server is there once, in order', () => {
  const n = ANSWERS.map((x) => x[0]);
  assert.deepEqual(n, [...new Set(n)].toSorted((a, b) => a - b));
});
test('a line for curl is read as the shell would', () => {
  assert.deepEqual(shellWords(`a 'b c' "d \\"e\\" \\n" f\\ g $'x\\ny' ''`), ['a', 'b c', 'd "e" \\n', 'f g', 'x\ny', '']);
  assert.equal(shellWords("a 'b"), null);
  const c = readCurl(`curl -X POST 'https://api.example.com/v1/users?a=1' \\\n  -H 'Content-Type: application/json' -H "Accept: application/json" \\\n  -u ada:secret --data-raw '{"name":"Ada","on":true}' --compressed -k`) as Curl;
  assert.deepEqual([c.url, c.method, c.left], ['https://api.example.com/v1/users?a=1', 'POST', ['-k']]);
  assert.deepEqual(c.headers.at(-1), ['Authorization', 'Basic YWRhOnNlY3JldA==']);
  const js = toFetch(c);
  assert.ok(js.includes("method: 'POST'") && js.includes('"name": "Ada"') && js.includes('response.json()'), js);
  assert.ok(toPython(c).includes('json={"name": "Ada", "on": True}'));
  const g = readCurl('curl -G example.com/find -d q=a -d p=2') as Curl;
  assert.deepEqual([g.url, g.method, g.body], ['http://example.com/find?q=a&p=2', 'GET', null]);
  const f = readCurl("curl https://x.org -F name=Ada -F 'pic=@me.png'") as Curl;
  assert.ok(f.method === 'POST' && toFetch(f).includes("form.append('pic', file); // me.png"));
  assert.deepEqual((readCurl('curl -d a=1 x.org') as Curl).headers, [['Content-Type', 'application/x-www-form-urlencoded']]);
  assert.match(readCurl('wget x.org') as string, /begin with curl/);
  assert.match(readCurl('curl -s') as string, /no address/);
  assert.match(readCurl('curl x.org -H') as string, /nothing after -H/);
});
test('code from curl runs, whatever is in the texts', () => {
  for (const v of ["it's", 'a\\b', 'line\nbreak', '${x}`', '\u2028']) {
    const code = toFetch({ url: 'https://x.org', method: 'POST', headers: [['X-Y', v]], body: v, form: [], left: [] });
    const got: unknown[] = [];
    new Function('fetch', `return (async () => { ${code} })()`)((...a: unknown[]) => { got.push(a); return Promise.resolve({ ok: true, text: () => '' }); });
    assert.deepEqual(got, [['https://x.org', { method: 'POST', headers: { 'X-Y': v }, body: v }]]);
  }
});
test('what is escaped comes back as it was', () => {
  const text = `It's "50%" \\ <b>&amp;</b>\n\tẸ̀ 🎉 $HOME a.b*c /x/`;
  for (const [id, x] of Object.entries(ESCAPES)) if (id !== 'html') assert.equal(x.from!(x.to(text)), text, id);
  assert.equal(ESCAPES.html.to(`<a href="x">it's</a>`), '&lt;a href=&quot;x&quot;&gt;it&#39;s&lt;/a&gt;');
  assert.equal(ESCAPES.unicode.to('é🎉'), '\\u00e9\\ud83c\\udf89');
  assert.equal(ESCAPES.js.from!('\\u{1f389}\\x41'), '🎉A');
  assert.equal(new RegExp(`^${ESCAPES.regex.to(text)}$`).test(text), true);
});
test('data changes its format, and what is wrong is said', () => {
  const to = (t: string, a: Parameters<typeof change>[1], b: Parameters<typeof change>[2]) => { const x = change(t, a, b); return x.ok ? x.text : `no: ${x.why}`; };
  assert.equal(to('{"a":1,"b":{"c":["x","y"]}}', 'json', 'yaml'), 'a: 1\nb:\n  c:\n    - x\n    - y');
  assert.deepEqual(JSON.parse(to('title = "T"\n[db]\nport = 5432\nwhen = 2027-01-02', 'toml', 'json')), { title: 'T', db: { port: 5432, when: '2027-01-02' } });
  assert.equal(to('{"db":{"host":"x y","port":1},"note":"a\\nb"}', 'json', 'env'), 'DB_HOST="x y"\nDB_PORT=1\nNOTE="a\\nb"');
  assert.deepEqual(JSON.parse(to('# no\nexport A="x # y"\nB=two # why\nC=\'$Z\'\nD=', 'env', 'json')), { A: 'x # y', B: 'two', C: '$Z', D: '' });
  assert.deepEqual(JSON.parse(to('https://x.org/?a=1&b=2&a=3#z', 'query', 'json')), { a: ['1', '3'], b: '2' });
  assert.equal(to('{"a":[1,2],"b":{"c":"d e"}}', 'json', 'query'), 'a=1&a=2&b.c=d+e');
  assert.match(to('[1]', 'json', 'toml'), /^no: TOML can only begin/);
  assert.match(to('{', 'json', 'yaml'), /^no: /);
  assert.match(to('a: [', 'yaml', 'json'), /^no: /);
  assert.equal(to('', 'json', 'yaml'), '');
});
test('characters that nobody sees are found, and taken out', () => {
  const x = lookAt('a\u200bb\u00a0c\u202e');
  assert.deepEqual(x.filter((c) => c.hidden).map((c) => c.code), ['U+200B', 'U+00A0', 'U+202E']);
  assert.equal(seenOnly('a\u200bb\u00a0c\u202e\n\td'), 'ab c\n\td');
  assert.equal(seenOnly('👩🏽‍💻 ❤️'), '👩🏽‍💻 ❤️', 'emoji stay whole');
  assert.deepEqual(lookAt('p\u0430ypal').filter((c) => c.false).map((c) => [c.char, c.name]), [['\u0430', 'Cyrillic, among Latin letters']]);
  assert.ok(lookAt('Привет, αβγ hello').every((c) => !c.false), 'a whole word of them is fine');
  assert.equal(lookAt('€')[0]!.bytes, 'e2 82 ac');
});
test('a network says where it begins and ends', () => {
  const rows = (t: string) => Object.fromEntries((readNet(t) as Net).rows);
  assert.deepEqual(rows('10.1.2.3/22'), { Network: '10.1.0.0/22', Mask: '255.255.252.0', Wildcard: '0.0.3.255', 'First one to use': '10.1.0.1', 'Last one to use': '10.1.3.254', Broadcast: '10.1.3.255', 'For devices': '1,022', Kind: 'Private' });
  assert.equal(rows('8.8.8.8 255.255.255.0').Network, '8.8.8.0/24');
  assert.equal(rows('0.0.0.0/0')['For devices'], '4,294,967,294');
  assert.equal(rows('200.1.1.4/31')['For devices'], '2');
  assert.deepEqual(['1.2.3', '1.2.3.4/33', '1.2.3.4 255.0.255.0', '1.2.3.400/8'].map((x) => typeof readNet(x)), ['string', 'string', 'string', 'string']);
  const n = readNet('192.168.1.0/24') as Net;
  assert.deepEqual([inNet(n, '192.168.1.77'), inNet(n, '192.168.2.1'), inNet(n, 'x')], [true, false, null]);
});
test('rights of files are the same as numbers and as letters', () => {
  for (const [a, b] of [['755', 'rwxr-xr-x'], ['644', 'rw-r--r--'], ['4755', 'rwsr-xr-x'], ['2644', 'rw-r-Sr--'], ['1777', 'rwxrwxrwt'], ['000', '---------']] as const) { assert.equal(modeText(readMode(a)!), b); assert.equal(modeNumber(readMode(b)!), a); }
  assert.equal(readMode('drwxr-xr-x@'), 0o755);
  assert.equal(readMode('888'), null);
});
test('a key pair belongs together', async () => {
  for (const kind of ['ed25519', 'p256', 'rsa2048'] as const) {
    const p = await makePair(kind);
    const data = Buffer.from('hello');
    const hash = kind === 'ed25519' ? null : 'sha256';
    assert.ok(verify(hash, data, createPublicKey(p.open), sign(hash, data, createPrivateKey(p.secret))), kind);
    assert.ok(!('d' in JSON.parse(p.jwk)), 'the secret isn’t in the public one');
  }
});
test('sizes in CSS', () => {
  assert.deepEqual(Object.fromEntries(sizesOf('24px')!).rem, '1.5rem');
  assert.equal(sizesOf('1.5rem', 20)![0]![1], '30px');
  assert.equal(sizesOf('12pt')![0]![1], '16px');
  assert.equal(sizesOf('big'), null);
  assert.equal(fluid(16, 24, 400, 1200), 'clamp(1rem, 0.75rem + 1vw, 1.5rem)');
  assert.equal(fluid(16, 24, 400, 400), null);
});
