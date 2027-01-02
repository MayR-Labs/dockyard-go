// The databases themselves. Without any at hand this is skipped:
// DOCKYARD_TEST_DB="postgresql://… mysql://… mongodb://…" node --test test/databases.test.ts
import assert from 'node:assert/strict';
import { randomBytes, X509Certificate } from 'node:crypto';
import net from 'node:net';
import { describe, test } from 'node:test';
import { certificateOf, explain, near, readAddress, secure, Trouble } from '../src/main/sync/address.ts';
import { KeyChanged, MOVED, NAMES, parts, type Shelf, signAt, trailed, type Vault } from '../src/main/sync/db/shelf.ts';

const load = { postgres: () => import('../src/main/sync/db/postgres.ts'), mysql: () => import('../src/main/sync/db/mysql.ts'), mongo: () => import('../src/main/sync/db/mongo.ts') };
const open = async (url: string, trust: Parameters<typeof secure>[1] = null, patience?: number): Promise<Shelf> => { const a = readAddress(url); return (await load[a.kind]()).open(a, trust, patience); };
const urls = (process.env.DOCKYARD_TEST_DB ?? '').split(/\s+/).filter(Boolean);
const vault = (): Vault => ({ format: 1, vault: 'v1', epoch: 1, seq: 0, kdf: { name: 'scrypt', N: 2 ** 17, r: 8, p: 1 }, salt: randomBytes(16), key: randomBytes(61), recovery: randomBytes(61), trail: '', hint: 'Ìyá mi, “the trip” 🐳' });
const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `id_${from + i}`);

// Each has its own server, so they don't wait for each other
describe('real ones', { concurrency: true }, () => {
  for (const url of urls) {
    test(`${readAddress(url).kind}: everything that sync asks of it`, { timeout: 60_000 }, async (t) => {
      const [a, b] = [await open(url), await open(url)];
      t.after(async () => { await a.destroy(); await Promise.all([a.close(), b.close()]); });
      await a.destroy();
      assert.equal(await a.look(), null, 'an empty one');
      const v = vault();
      await a.create(v);
      assert.deepEqual(await b.look(), v);
      await assert.rejects(b.create({ ...vault(), vault: 'v2' }), 'another one was first');
      assert.equal((await b.look())!.vault, 'v1');

      const big = randomBytes(700_000);
      const rows = [...ids(620).map((id) => ({ id, rev: 1, body: randomBytes(300) })), { id: 'Abc', rev: 1, body: big }, { id: 'abc', rev: 1, body: Buffer.from('small') }, { id: '-_x', rev: 1, body: Buffer.from([0, 255, 39, 92]) }];
      assert.equal(await a.put(1, rows), true);
      assert.equal((await b.look())!.seq, 1);
      const got = await b.since(0);
      assert.equal(got.length, 623);
      assert.deepEqual(new Map(got.map((r) => [r.id, r.body.toString('hex')])), new Map(rows.map((r) => [r.id, r.body.toString('hex')])), 'every byte, and names that differ only in capitals');
      assert.deepEqual(await b.since(1), []);

      assert.equal(await b.put(1, [{ id: 'abc', rev: 2, body: Buffer.from('two') }, { id: 'new', rev: 1, body: Buffer.from('n') }]), true);
      assert.equal(await a.put(1, [{ id: 'other', rev: 1, body: Buffer.from('o') }, { id: 'abc', rev: 2, body: Buffer.from('late') }]), false, 'somebody was first');
      assert.deepEqual((await a.since(1)).map((r) => [r.id, r.rev, r.body.toString()]).sort(), [['abc', 2, 'two'], ['new', 1, 'n']], 'and nothing of it is there');

      // Both at once, again and again. No change may be lost, and none may hide behind a number that was read already
      const seen = { a: new Map<string, number>(), b: new Map<string, number>() };
      const work = async (s: Shelf, who: 'a' | 'b') => {
        let cursor = 0;
        for (let i = 0; i < 12; i++) {
          for (;;) {
            const now = (await s.look())!.seq;
            for (const r of await s.since(cursor)) seen[who].set(r.id, r.rev);
            cursor = now;
            if (await s.put(1, [{ id: 'shared', rev: (seen[who].get('shared') ?? 0) + 1, body: Buffer.from(who) }, { id: `${who}${i}`, rev: 1, body: Buffer.from('x') }])) break;
          }
        }
      };
      await Promise.all([work(a, 'a'), work(b, 'b')]);
      const all = new Map((await a.since(0)).map((r) => [r.id, r.rev]));
      assert.equal(all.get('shared'), 24);
      assert.equal([...all.keys()].filter((k) => /^[ab]\d+$/.test(k)).length, 24);

      await a.putDevice({ id: 'one', body: Buffer.from('Desk'), seen: 5 });
      await a.putDevice({ id: 'one', body: Buffer.from('Desk 2'), seen: 1_800_000_000_000 });
      await b.putDevice({ id: 'two', body: Buffer.from('Laptop'), seen: 7 });
      assert.deepEqual((await b.devices()).map((d) => [d.id, d.body.toString(), d.seen]).sort(), [['one', 'Desk 2', 1_800_000_000_000], ['two', 'Laptop', 7]]);
      await b.removeDevice('two');
      assert.equal((await a.devices()).length, 1);

      const next = vault();
      await a.rewrap(1, { ...next, recovery: null });
      assert.deepEqual(await b.look(), { ...next, recovery: null, seq: (await a.look())!.seq, trail: (await a.look())!.trail });
      await assert.rejects(a.rewrap(9, next), KeyChanged);

      const last = (await a.look())!;
      assert.equal(last.trail.length, last.seq * 4, 'a sign for each time');
      assert.equal(await a.put(1, [{ id: 'sign', rev: 1, body: Buffer.from('x') }]), true);
      const { seq, trail } = (await a.look())!;
      assert.deepEqual([signAt({ seq, trail }, last.seq), trail.length], [signAt(last, last.seq), seq * 4]);
      const fresh = { ...vault(), epoch: 2, seq: seq + 1 };
      assert.equal(await a.renew(fresh, { epoch: 1, seq: seq - 1 }, [], []), false, 'something was changed in the meantime');
      assert.equal((await a.since(0)).length, all.size + 1);
      assert.equal(await a.renew(fresh, { epoch: 1, seq }, [{ id: 'shared', rev: 25, body: Buffer.from('new key') }], [{ id: 'one', body: Buffer.from('Desk') }]), true);
      assert.deepEqual((await b.since(seq)).map((r) => [r.id, r.rev]), [['shared', 25]]);
      assert.equal((await b.since(0)).length, 1);
      await assert.rejects(b.put(1, [{ id: 'z', rev: 1, body: Buffer.from('z') }]), KeyChanged, 'with the old key nobody writes');

      // And closed for good, with a note
      const end = (await a.look())!;
      assert.equal(await a.moved({ epoch: 2, seq: end.seq - 1 }, { id: 'note', rev: 1, body: Buffer.from('there') }), false, 'somebody wrote in the meantime');
      await assert.rejects(a.moved({ epoch: 1, seq: end.seq }, { id: 'note', rev: 1, body: Buffer.from('there') }), KeyChanged);
      assert.deepEqual(await b.look(), end, 'and nothing of it is there');
      assert.equal(await a.moved(end, { id: 'note', rev: 1, body: Buffer.from('there') }), true);
      const left = (await b.look())!;
      assert.deepEqual([left.format, left.epoch, left.seq, left.trail.length], [MOVED, 3, end.seq + 1, end.trail.length + 4]);
      assert.deepEqual((await b.since(left.seq - 1)).map((r) => [r.id, r.body.toString()]), [['note', 'there']]);
      await assert.rejects(b.put(2, [{ id: 'z', rev: 1, body: Buffer.from('z') }]), KeyChanged, 'nobody writes there any more');

      await b.destroy();
      assert.equal(await a.look(), null);
    });

    test(`${readAddress(url).kind}: a wrong password, and nobody at the door, are said in words`, { timeout: 60_000 }, async () => {
      const a = readAddress(url);
      if (a.password) await assert.rejects(open(url.replace(`:${a.password}@`, ':nope@')).catch((e: unknown) => { throw explain(e, a); }), { code: 'login' });
      await assert.rejects(open(url.replace(`:${a.port}`, ':1')).catch((e: unknown) => { throw explain(e, { ...a, port: 1 }); }), (e: Trouble) => e.code === 'offline' && !e.message.includes(a.password || '\0'));
    });
  }

  for (const url of urls) {
    test(`${readAddress(url).kind}: a line that goes silent doesn’t hold anything up`, { timeout: 60_000 }, async (t) => {
      const a = readAddress(url);
      let silent = false;
      const all = new Set<net.Socket>();
      const between = net.createServer((here) => {
        const there = net.connect(a.port, a.host);
        for (const [x, y] of [[here, there], [there, here]] as const) { all.add(x); x.on('data', (d) => { if (!silent) y.write(d); }); x.on('error', () => {}); }
      });
      await new Promise<void>((done) => between.listen(0, '127.0.0.1', done));
      t.after(() => { for (const x of all) x.destroy(); between.close(); });
      const { port } = between.address() as net.AddressInfo;
      const s = await open(url.replace(`:${a.port}`, `:${port}`).replace('replicaSet=rs0', 'directConnection=true'), null, 1500);
      await s.look();
      silent = true;
      const from = Date.now();
      await assert.rejects(s.put(1, [{ id: 'x', rev: 1, body: Buffer.from('x') }]).catch((e: unknown) => { throw explain(e, a); }), { code: 'offline' });
      await s.close().catch(() => {});
      assert.ok(Date.now() - from < 12_000, `${Date.now() - from} ms`);
    });
  }

  // Servers with a certificate of their own, as Supabase and Aiven have: DOCKYARD_TEST_TLS="postgresql://…@localhost:5432/db?sslmode=require …"
  for (const url of (process.env.DOCKYARD_TEST_TLS ?? '').split(/\s+/).filter(Boolean)) {
    test(`${readAddress(url).kind}: a certificate that nobody vouches for is shown first, and then only that one is good`, { timeout: 60_000 }, async () => {
      const a = readAddress(url);
      const { isCertificate } = await import('../src/main/sync/address.ts');
      await assert.rejects(open(url), isCertificate);
      const trust = await certificateOf(a);
      assert.match(trust.print, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
      assert.equal(trust.exact, a.kind === 'mongo' || /_Auto_Generated_CA_/.test(new X509Certificate(trust.pem).subject), 'whoever signed it, if the server says who that is');
      const s = await open(url, trust);
      await s.look();
      await s.close();
      if (!trust.exact) await assert.rejects(open(url.replace('localhost', '127.0.0.1'), trust), 'the same certificate at another name');
    });
  }
});

test('an address is read however it was pasted', () => {
  const a = readAddress(`psql 'postgresql://ada:p%40ss@ep-cool-1.eu.aws.neon.tech/neondb?sslmode=require&channel_binding=require'`);
  assert.deepEqual([a.kind, a.host, a.port, a.user, a.password, a.database], ['postgres', 'ep-cool-1.eu.aws.neon.tech', 5432, 'ada', 'p@ss', 'neondb']);
  const odd = readAddress('mysql://ada:a@b:c/d#e%@db.example.com:4000/dock');
  assert.deepEqual([odd.host, odd.port, odd.password, odd.database], ['db.example.com', 4000, 'a@b:c/d#e%', 'dock']);
  const m = readAddress('mongodb+srv://ada:p@ss@cluster0.ab1.mongodb.net/?retryWrites=true');
  assert.equal(m.url, 'mongodb+srv://ada:p%40ss@cluster0.ab1.mongodb.net/?retryWrites=true');
  assert.equal(readAddress('postgresql://a:b@[::1]:5433/x').host, '::1');
  // Some show a command or a list instead
  const want = ['mysql', 'gw01.eu.tidbcloud.com', 4000, 'x1.root', 'S3cret', 'test'];
  const is = (t: string) => { const x = readAddress(t); return [x.kind, x.host, x.port, x.user, x.password, x.database]; };
  assert.deepEqual(is(`mysql -u 'x1.root' -h gw01.eu.tidbcloud.com -P 4000 -D 'test' --ssl-mode=VERIFY_IDENTITY --ssl-ca=/etc/ssl/cert.pem -p'S3cret'`), want);
  assert.deepEqual(is(`mysql --comments -u 'x1.root' -h gw01.eu.tidbcloud.com -P 4000 -D 'test' -pS3cret`), want);
  assert.deepEqual(is(`HOST: gw01.eu.tidbcloud.com PORT: 4000 USERNAME: x1.root PASSWORD: S3cret DATABASE: test`), want);
  assert.deepEqual(is(`DB_HOST='gw01.eu.tidbcloud.com'\nDB_PORT='4000'\nDB_USERNAME='x1.root'\nDB_PASSWORD='S3cret'\nDB_DATABASE='test'`), want);
  assert.deepEqual(is(`mysql+pymysql://x1.root:S3cret@gw01.eu.tidbcloud.com:4000/test?ssl_verify_cert=true`), want);
  assert.deepEqual(is('host=ep-1.neon.tech port=5432 user=ada password=b dbname=neondb'), ['postgres', 'ep-1.neon.tech', 5432, 'ada', 'b', 'neondb']);
  assert.throws(() => readAddress(`mysql -u 'x1.root' -h gw01.eu.tidbcloud.com -P 4000 -D test -p`), /password isn’t in it yet/);
  for (const x of ['postgresql://postgres:[YOUR-PASSWORD]@db.abc.supabase.co:5432/postgres', 'mongodb+srv://ada:<db_password>@c.mongodb.net/', 'postgresql://ada:********@ep-1.neon.tech/neondb']) assert.throws(() => readAddress(x), /password isn’t in it yet/, x);
  for (const x of ['', 'hello', 'https://neon.tech', 'postgresql://']) assert.throws(() => readAddress(x), Trouble, x);
});

test('over the internet it is always encrypted, and checked', () => {
  for (const h of ['localhost', '127.0.0.1', '192.168.1.4', '10.0.0.2', '172.20.0.1', '::1', 'nas.local', 'nas']) assert.ok(near(h), h);
  for (const h of ['db.example.com', '172.32.0.1', '8.8.8.8', '2a05:d018::1', 'localhost.example.com']) assert.ok(!near(h), h);
  assert.equal(secure(readAddress('postgresql://a:b@localhost/x'), null), null);
  for (const u of ['postgresql://a:b@db.example.com/x', 'postgresql://a:b@db.example.com/x?sslmode=disable', 'mysql://a:b@db.example.com/x', 'postgresql://a:b@localhost/x?sslmode=require']) assert.equal(secure(readAddress(u), null)?.rejectUnauthorized, true, u);
});

test('an address can’t turn off who is checked, nor hide a server on the internet behind one that is near', () => {
  const m = readAddress('mongodb://a:b@db.example.com/x?tlsInsecure=true&retryWrites=true&tlsAllowInvalidCertificates=true&ssl=false&%74lsAllowInvalidHostnames=true');
  assert.equal(m.url, 'mongodb://a:b@db.example.com/x?retryWrites=true');
  assert.equal(secure(m, null)?.rejectUnauthorized, true);
  assert.equal(readAddress('mongodb+srv://a:b@c.example.com/x?tls=false').url, 'mongodb+srv://a:b@c.example.com/x');
  assert.ok(secure(readAddress('mongodb://a:b@nas,db.example.com:27018/x'), null));
  assert.equal(secure(readAddress('mongodb://a:b@nas,[::1]:27018/x'), null), null);
});

test('a database that was put back is noticed, also after more was written', () => {
  const grown = (n: number, t = '') => { for (let i = 0; i < n; i++) t = trailed(t); return t; };
  const [old, then] = [grown(5), grown(3)];
  const now = grown(4, then);
  assert.equal(signAt({ seq: 7, trail: now }, 3), signAt({ seq: 3, trail: then }, 3));
  assert.notEqual(signAt({ seq: 7, trail: now }, 5), signAt({ seq: 5, trail: old }, 5));
  const long = grown(600);
  assert.equal(long.length, 2000);
  assert.deepEqual([signAt({ seq: 600, trail: long }, 100), signAt({ seq: 600, trail: long }, 101)?.length, signAt({ seq: 0, trail: '' }, 0)], [null, 4, null]);
});

test('what went wrong is said for somebody who never saw a database', () => {
  const supa = readAddress('postgresql://postgres:x@db.abc.supabase.co:5432/postgres');
  assert.match(explain(Object.assign(new Error('connect'), { code: 'ENETUNREACH' }), supa).message, /Session pooler/);
  const atlas = readAddress('mongodb+srv://a:b@c0.x.mongodb.net/');
  assert.match(explain(new Error('Server selection timed out after 15000 ms'), atlas).message, /Network Access/);
  assert.equal(explain(new AggregateError([Object.assign(new Error('x'), { code: 'ECONNREFUSED' })]), supa).code, 'address');
  assert.ok(!explain(new Error('odd: x-secret'), { ...supa, password: 'x-secret' }).message.includes('x-secret'));
});

test('large things go in parts', () => {
  const p = parts([{ body: Buffer.alloc(600) }, { body: Buffer.alloc(600) }, { body: Buffer.alloc(5000) }, { body: Buffer.alloc(1) }], 200, 1000);
  assert.deepEqual(p.map((x) => x.length), [1, 1, 1, 1]);
  assert.equal(NAMES.vault.startsWith('dockyard_'), true);
});
