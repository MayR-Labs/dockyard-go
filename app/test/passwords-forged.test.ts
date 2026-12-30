import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allGone, fromRecords } from '../src/main/passwords/carry.ts';
import type { Lock } from '../src/main/passwords/vault.ts';
import { newRecovery } from '../src/main/sync/crypto.ts';
import { CODE, Computer, later, now, OTHER, pair, says, Shelf, WORD } from './passwords-kit.ts';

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
    (await a.v.readyNew(OTHER, CODE, 2, 'as the sync does it'))();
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
const bodies = (c: Computer) => Object.entries(c.r.kept.records).filter(([k, x]) => k.startsWith('secret:') && !x.gone).map(([key, x]) => ({ key, shut: x.f.shut![0] as object }));
test('true entries, from long ago or in the place of others: what they replace can be had back', async () => {
  for (const shut of [false, true]) {
    const { a, b, both, id } = await pair();
    const [was] = bodies(a);
    a.v.change(id, { password: 'the newer one' });
    for (let n = 1; n <= 6; n++) a.v.add({ site: `https://${n}.example`, user: 'ada', password: `p${n}` });
    both();
    const all = a.has();
    if (shut) { a.v.lock(); b.v.lock(); }
    a.r.put([{ key: was!.key, set: { shut: was!.shut } }]);
    both();
    a.r.put(bodies(a).map(({ key }) => ({ key, set: { shut: was!.shut } })));
    both();
    for (const c of [a, b]) assert.equal(await c.opens(WORD), true);
    both();
    for (const c of [a, b]) {
      if (c.v.deleted) c.v.bringBack();
      both();
      for (const x of all) assert.ok(c.has().includes(x), `${x}, ${shut}`);
    }
    assert.deepEqual(a.has(), b.has());
  }
});
test('deleted, spoiled and deleted again: the good one is still there', async () => {
  for (const shut of [false, true]) {
    const { a, b, both } = await pair();
    const [one] = bodies(a);
    if (shut) { a.v.lock(); b.v.lock(); }
    for (const set of [null, { shut: { ...one!.shut, body: junk } }, null]) { a.r.put([{ key: one!.key, set }]); both(); }
    for (const c of [a, b]) { assert.equal(await c.opens(WORD), true); assert.equal(c.v.deleted, 1); }
    a.v.bringBack();
    both();
    assert.equal(b.v.deleted, 0, 'it is here again');
    assert.deepEqual(b.has(), ['a.example ada one']);
  }
});
test('many false locks don’t push out a true one that nobody has opened yet', async () => {
  const { s, a, b, both } = await pair();
  b.v.lock();
  await a.v.renew(OTHER, newRecovery(), 2);
  a.sync(s);
  b.sync(s);
  const real = lockOf(a);
  for (let n = 0; n < 14; n++) { put(b, { ...real, key: junk, recovery: junk, at: now() + n }); b.sync(s); }
  assert.equal(await b.opens(WORD), false);
  assert.equal(await b.opens(OTHER), true);
  a.v.lock();
  both();
  assert.equal(await a.opens(OTHER), true);
});
test('a lock whose seal is broken isn’t used on a new computer, though the password would open it', async () => {
  const { s, a } = await pair();
  const was = lockOf(a);
  await a.v.password(OTHER);
  a.sync(s);
  put(a, { ...was, at: 1e14 - 1 });
  a.v.lock();
  a.sync(s);
  const c = new Computer('New');
  c.sync(s);
  await assert.rejects(c.v.unlock(WORD), says('other'));
  assert.equal(await a.opens(OTHER), true);
  a.sync(s);
  c.sync(s);
  assert.equal(await c.opens(OTHER), true);
  const d = new Computer('With its own');
  await d.v.make(WORD, CODE);
  await assert.rejects(d.v.adopt({ ...was, at: 1e14 - 1 }, WORD), says('other'));
});
test('a note, and what there is no more room for', async () => {
  const { a, b, both, id } = await pair();
  const [was] = bodies(a);
  a.v.change(id, { note: 'first school' });
  both();
  a.r.put([{ key: was!.key, set: { shut: was!.shut } }]);
  both();
  const notes = (c: Computer) => c.v.list().map((x) => c.v.get(x.id).note);
  assert.equal(b.v.deleted, 1);
  b.v.bringBack();
  both();
  for (const c of [a, b]) assert.ok(notes(c).includes('first school'));
  // Somebody fills the place for what was deleted, with what nobody can open or with the name of the true key
  for (const by of [`${'9'.repeat(24)}.1.${'9'.repeat(16)}`, (was!.shut as { by: string }).by]) for (const shut of [false, true]) {
    const all = a.has();
    if (shut) { a.v.lock(); b.v.lock(); }
    const names = Array.from({ length: 10_050 }, (_, n) => `secret:junk${by[0]}${shut}${n}`);
    a.r.put(names.map((key) => ({ key, set: { shut: { by, body: junk }, of: null } })));
    both();
    a.r.put(names.map((key) => ({ key, set: null })));
    both();
    a.r.put(bodies(a).map(({ key }) => ({ key, set: null })));
    both();
    for (const c of [a, b]) assert.equal(await c.opens(WORD), true);
    both();
    for (const c of [a, b]) { if (c.v.deleted) c.v.bringBack(); both(); }
    for (const c of [a, b]) for (const x of all) assert.ok(c.has().includes(x), `${x} ${by[0]} ${shut}`);
  }
});
test('the lock of passwords that were given up doesn’t come back', async () => {
  for (const shut of [false, true]) {
    const { a, b, both } = await pair();
    const old = lockOf(a);
    a.r.put(allGone(a.r.kept.records));
    a.v.wipe();
    both();
    const code = newRecovery();
    await a.v.make(WORD, code);
    a.v.add({ site: 'https://new.example', user: 'ada', password: 'new' });
    both();
    assert.equal(await b.opens(WORD), true);
    both();
    if (shut) { a.v.lock(); b.v.lock(); }
    put(a, old);
    both();
    for (const c of [a, b]) { c.restart(); assert.equal(await c.opens(CODE), false); assert.equal(await c.opens(code), true); assert.deepEqual(c.has(), ['new.example ada new']); }
    assert.equal(lockOf(a).vault === old.vault, false);
  }
});
