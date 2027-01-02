import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allGone, fromRecords } from '../src/main/passwords/carry.ts';
import type { Lock } from '../src/main/passwords/vault.ts';
import { newRecovery } from '../src/main/sync/crypto.ts';
import { CODE, Computer, OTHER, pair, Shelf, WORD } from './passwords-kit.ts';
import { worked } from './worked.ts';

// Deleted and begun anew, brought back, or moved from one sync to another: which passwords count then.

const lockOf = (c: Computer) => fromRecords(c.r.kept.records).lock as Lock;
const put = (c: Computer, lock: object) => c.r.put([{ key: 'secretkey:main', set: { lock } }]);
/** They go on as before, and after a while nobody has anything to say any more */
const rests = (s: Shelf, all: Computer[], what: string) => {
  for (let i = 0; i < 4; i++) for (const c of all) c.sync(s);
  const { seq } = s;
  for (let i = 0; i < 4; i++) for (const c of all) c.sync(s);
  assert.equal(s.seq, seq, what);
};
const gone = (c: Computer) => { c.r.put(allGone(c.r.kept.records)); c.v.wipe(); };

test('deleted on one computer only, and connected again: it follows the others', async () => {
  const { s, a, b } = await pair();
  a.v.wipe();
  a.anew(s);
  await b.v.password(OTHER);
  rests(s, [a, b], 'one that is locked');
  for (const c of [a, b]) { assert.equal(await c.opens(WORD), false); assert.equal(await c.opens(OTHER), true); }
  rests(s, [a, b], 'both open');
});
test('deleted for all, and brought back by another one: that one counts', async () => {
  for (const start of [false, true]) {
    const { s, a, b, both } = await pair();
    gone(a);
    both();
    b.v.bringBack();
    both();
    await b.v.password(OTHER);
    b.v.lock();
    if (start) a.restart();
    rests(s, [b, a], 'brought back');
    const c = new Computer('New');
    c.sync(s);
    for (const x of [a, b, c]) { assert.equal(await x.opens(WORD), false); assert.equal(await x.opens(OTHER), true); assert.deepEqual(x.has(), ['a.example ada one']); }
    rests(s, [a, b, c], 'and all open');
  }
});
test('deleted, and a backup from before a change brought back: the password of the others counts', async () => {
  const { s, a, b } = await pair();
  const copy = JSON.parse(JSON.stringify(a.v.copy()));
  await b.v.password(OTHER);
  b.sync(s);
  a.v.wipe();
  a.v.restore(copy);
  a.anew(s);
  rests(s, [a, b], 'a backup');
  assert.equal(await a.opens(OTHER), true);
  assert.equal(await b.opens(OTHER), true);
  rests(s, [a, b], 'open');
});
test('the lock of deleted passwords doesn’t come back, also where nobody has ever seen them', async () => {
  for (const start of [false, true]) for (const shut of [false, true]) {
    const { s, a, b, both } = await pair();
    const old = lockOf(a);
    gone(a);
    if (start) a.restart();
    a.sync(s);
    const code = newRecovery();
    await a.v.make(WORD, code);
    a.v.add({ site: 'https://new.example', user: 'ada', password: 'new' });
    a.sync(s);
    const c = new Computer('Later');
    c.sync(s);
    assert.equal(await c.opens(WORD), true);
    if (shut) { a.v.lock(); c.v.lock(); }
    for (const x of [c, a]) { put(x, old); rests(s, [a, c], `sent again ${start} ${shut}`); }
    both();
    for (const x of [a, b, c]) {
      assert.equal(await x.opens(WORD), true);
      rests(s, [a, b, c], 'one of them opened');
      assert.equal(await x.opens(CODE), false);
      assert.equal(await x.opens(code), true);
      assert.deepEqual(x.has(), ['new.example ada new']);
    }
    // A change of the new ones keeps that
    await a.v.renew(OTHER, newRecovery(), 1);
    rests(s, [a, b, c], 'a new key');
    put(a, old);
    rests(s, [a, b, c], 'and the old one again');
    const d = new Computer('Last');
    d.sync(s);
    for (const x of [a, b, c, d]) { assert.equal(await x.opens(OTHER), true); assert.equal(await x.opens(WORD), false); }
  }
});
test('both began while they were apart: they agree on one, and on its recovery key', async () => {
  for (let i = 0; i < 4; i++) {
    const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
    const [x, y] = [newRecovery(), newRecovery()];
    await a.v.make(WORD, x);
    await b.v.make(WORD, y);
    a.v.add({ site: 'https://a.example', user: 'ada', password: 'a' });
    b.v.add({ site: 'https://b.example', user: 'ada', password: 'b' });
    rests(s, [a, b], 'they meet');
    for (const c of [a, b, a, b]) { assert.equal(await c.opens(WORD), true); rests(s, [a, b], 'opened'); }
    const works = async (c: Computer) => [await c.opens(x), await c.opens(y)];
    const [p, q] = [await works(a), await works(b)];
    assert.deepEqual(p, q);
    assert.equal(p.filter(Boolean).length, 1);
    for (const c of [a, b]) { assert.equal(await c.opens(WORD), true); assert.deepEqual(c.has(), ['a.example ada a', 'b.example ada b']); }
  }
});
test('from one sync to another and back: everything goes along, and all come to rest', async () => {
  const { s, a, b } = await pair();
  const [s2, d] = [new Shelf(), new Computer('Other')];
  await d.v.make(OTHER, newRecovery());
  d.v.add({ site: 'https://d.example', user: 'd', password: 'd' });
  d.sync(s2);
  await a.v.adopt(lockOf(d), OTHER);
  a.anew(s2);
  assert.equal(await d.opens(OTHER), true);
  rests(s2, [a, d], 'the other sync');
  for (const c of [a, d]) { assert.equal(await c.opens(OTHER), true); assert.deepEqual(c.has(), ['a.example ada one', 'd.example d d']); }
  await a.v.adopt(lockOf(b), WORD);
  a.anew(s);
  assert.equal(await b.opens(WORD), true);
  rests(s, [a, b], 'and back');
  for (const c of [a, b]) { assert.equal(await c.opens(OTHER), false); assert.equal(await c.opens(WORD), true); assert.ok(c.has().includes('d.example d d')); }
  rests(s, [a, b], 'open');
});
test('a false lock that takes for ever isn’t tried', async () => {
  const { s, a } = await pair();
  const real = lockOf(a);
  const time = async () => { const t = worked(); assert.equal(await a.opens(WORD), true); return worked() - t; };
  const usual = await time();
  a.v.lock();
  for (let i = 0; i < 4; i++) { put(a, { ...real, kid: String(i).padStart(16, '0'), kdf: { name: 'scrypt', N: 2 ** 20, r: 8, p: 4 }, at: real.at + 1 + i }); a.sync(s); }
  const slow = await time();
  assert.ok(slow < usual * 4 + 1000, `${slow} and not ${usual}`);
});
test('no room for what was deleted, and one entry twice: they don’t go on writing', async () => {
  const { s, a, b } = await pair();
  b.v.lock();
  const [key, x] = Object.entries(a.r.kept.records).find(([k]) => k.startsWith('secret:'))!;
  const shut = x.f.shut![0] as { by: string };
  const names = Array.from({ length: 10_000 }, (_, n) => `secret:junk${n}`);
  for (const set of [{ shut: { by: shut.by, body: 'AAAA' } }, null]) { a.r.put(names.map((k) => ({ key: k, set }))); a.sync(s); b.sync(s); }
  a.r.put([{ key: 'secret:zzzzzzzz', set: { shut } }, { key, set: { shut } }]);
  rests(s, [a, b], 'full');
  assert.equal(await b.opens(WORD), true);
  rests(s, [a, b], 'open');
  for (const c of [a, b]) assert.deepEqual(c.has(), ['a.example ada one']);
});
test('a backup from another computer, and then the same lock from the sync: the password opens it', async () => {
  for (const word of [WORD, OTHER]) {
    const { s, a, b } = await pair();
    b.v.lock();
    const code = newRecovery();
    await a.v.renew(word, code, 1);
    b.v.restore(JSON.parse(JSON.stringify(a.v.copy())));
    a.sync(s);
    rests(s, [b, a], 'both have it');
    for (const again of [false, true]) {
      if (again) b.restart();
      assert.equal(await b.opens(word), true);
      assert.equal(await b.opens(CODE), false);
      assert.equal(await b.opens(code), true);
      assert.deepEqual(b.has(), ['a.example ada one']);
    }
    rests(s, [a, b], 'open');
  }
});
test('a new key on each of them: once each has the password of the other one, both read everything', async () => {
  for (const [first, last] of [[0, 1], [1, 0]] as const) {
    const { s, a, b } = await pair();
    await a.v.renew('password of the desk', newRecovery(), 1);
    if (first) await a.v.renew('password of the desk', newRecovery(), 1);
    await b.v.renew('password of the laptop', newRecovery(), 1);
    if (last) await b.v.renew('password of the laptop', newRecovery(), 1);
    for (const c of last ? [b, a, b] : [a, b, a]) c.sync(s);
    // First where the lower one is asked for. The higher one goes to the database then, and the other computer asks for that
    const [high, low] = first ? [a, b] : [b, a];
    const [top, under] = first ? ['password of the desk', 'password of the laptop'] : ['password of the laptop', 'password of the desk'];
    assert.equal(await high.v.unlockOld(under), true);
    rests(s, [a, b], 'the other password typed');
    assert.equal(lockOf(low).epoch, 3);
    assert.equal(await low.v.unlockOld(top), true);
    a.v.add({ site: 'https://new.example', user: 'ada', password: 'n' });
    rests(s, [a, b], 'and a new entry');
    for (const c of [a, b]) assert.deepEqual(c.has(), ['a.example ada one', 'new.example ada n']);
  }
});
test('somebody takes a part of the lock away: it is put right, and the password goes on opening it', async () => {
  const spoil: ((l: Lock) => object)[] = [(l) => ({ ...l, seals: {} }), (l) => ({ ...l, older: '' }), (l) => ({ ...l, row: 'x' }), (l) => ({ ...l, gave: { ['a'.repeat(24)]: 5 } }), (l) => ({ ...l, sync: 900 })];
  for (const [i, f] of spoil.entries()) {
    const { s, a, b } = await pair();
    b.v.lock();
    await a.v.renew(OTHER, newRecovery(), 1);
    a.sync(s);
    const evil = new Computer('Evil');
    evil.anew(s);
    evil.r.put([{ key: 'secretkey:main', set: { lock: f(lockOf(a)) } }]);
    const out = evil.r.outgoing();
    assert.ok(s.put(out));
    b.sync(s);
    rests(s, [a, b], `put right ${i}`);
    assert.equal(await b.opens(OTHER), true, `the one that was locked ${i}`);
    assert.equal(await b.opens(WORD), false);
    const c = new Computer('New');
    c.sync(s);
    assert.equal(await c.opens(OTHER), true, `a new one ${i}`);
    rests(s, [a, b, c], `at rest ${i}`);
  }
});
