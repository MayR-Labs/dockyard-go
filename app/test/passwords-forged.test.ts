import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromRecords } from '../src/main/passwords/carry.ts';
import type { Lock } from '../src/main/passwords/vault.ts';
import { CODE, Computer, later, now, OTHER, pair, Shelf, WORD } from './passwords-kit.ts';

// Whoever has the key of the sync, such as from a file on a computer, and gets into the database, can write there whatever they like.

const junk = Buffer.alloc(60).toString('base64');
const put = (c: Computer, lock: object) => c.r.put([{ key: 'secretkey:main', set: { lock } }]);
const lockOf = (c: Computer) => fromRecords(c.r.kept.records).lock as Lock;
test('a lock that somebody made who has only the key of the sync: the right password goes on opening them, on all computers', async () => {
  const forge: ((l: Lock) => Lock)[] = [
    (l) => ({ ...l, epoch: 99, kid: 'ab'.repeat(8), key: junk, recovery: junk, at: now() + 9e9 }), // another key
    (l) => ({ ...l, key: junk, recovery: junk, at: now() + 9e9 }), // the same, and nothing opens it
    (l) => ({ ...l, recovery: junk, at: now() + 9e9 }), // only the recovery key
    (l) => ({ ...l, epoch: 1e6, kid: 'cd'.repeat(8), key: junk, recovery: junk, at: 1e14 }), // nothing higher is possible
    (l) => ({ ...l, epoch: Number.MAX_SAFE_INTEGER, at: Number.MAX_SAFE_INTEGER }),
    (l) => ({ ...l, vault: '0'.repeat(24), kid: 'ef'.repeat(8), key: junk, recovery: junk }), // other passwords
  ];
  for (const [i, f] of forge.entries()) for (const shut of [false, true]) {
    const { a, b, both } = await pair();
    if (shut) { a.v.lock(); b.v.lock(); }
    put(a, f(lockOf(a)));
    both();
    for (let n = 0; n < 2; n++) {
      for (const c of [a, b]) { c.restart(); assert.equal(await c.opens(WORD), true, `password, ${i} ${shut}`); assert.deepEqual(c.has(), ['a.example ada one']); both(); }
      for (const c of [a, b]) assert.equal(await c.opens(CODE), true, `recovery key, ${i} ${shut}`);
      both();
    }
    await a.v.renew(OTHER, CODE, 2);
    both();
    assert.equal(await b.opens(OTHER), true, `a new key, ${i} ${shut}`);
    const c = new Computer('New');
    both();
    c.sync({ seq: 1, rows: new Map(Object.entries(b.r.kept.records).map(([k, x]) => [k, { rec: structuredClone(x), rev: 1, seq: 1 }])), put: () => true } as unknown as Shelf);
    assert.equal(await c.opens(OTHER), true, `another computer, ${i} ${shut}`);
  }
});
test('spoiled or slowly deleted by somebody with the key of the sync: nothing is lost', async () => {
  const { a, b, both } = await pair();
  for (let n = 1; n <= 8; n++) a.v.add({ site: `https://${n}.example`, user: 'ada', password: `p${n}` });
  both();
  const all = a.has();
  const secrets = () => Object.entries(a.r.kept.records).filter(([k, x]) => k.startsWith('secret:') && !x.gone);
  a.v.lock();
  a.r.put(secrets().map(([key, x]) => ({ key, set: { shut: { ...(x.f.shut![0] as object), body: junk } } })));
  both();
  assert.deepEqual(b.has(), all);
  both();
  await a.v.unlock(WORD);
  assert.deepEqual(a.has(), all);
  both();
  for (let n = 0; n < 3; n++) { a.r.put(secrets().slice(0, 3).map(([key]) => ({ key, set: null }))); both(); later(2 * 86_400_000); }
  assert.deepEqual([b.has().length, b.v.lost, b.v.deleted], [0, 0, 9]);
  b.v.bringBack();
  both();
  assert.deepEqual(b.has(), all);
  assert.deepEqual(a.has(), all);
});
test('two changes at the same moment, with a clock that is ahead: both computers have the same password then', async () => {
  const { a, b, both } = await pair();
  later(3_600_000); await a.v.password('password number two'); later(-3_600_000);
  both();
  await a.v.password('one of the two');
  await b.v.password('the other of them');
  both();
  const works = async (c: Computer) => [await c.opens('one of the two'), await c.opens('the other of them')];
  const [x, y] = [await works(a), await works(b)];
  assert.deepEqual(x, y);
  assert.equal(x.filter(Boolean).length, 1);
});
