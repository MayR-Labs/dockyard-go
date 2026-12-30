import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { allGone, fromRecords, toChanges } from '../src/main/passwords/carry.ts';
import { type Lock, Vault, VaultError } from '../src/main/passwords/vault.ts';
import { newRecovery } from '../src/main/sync/crypto.ts';
import type { Rec } from '../src/shared/sync/records.ts';
import { newKept, Replica } from '../src/shared/sync/replica.ts';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-passwords-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const folder = () => fs.mkdtempSync(path.join(root, 'x'));
const fileOf = (dir: string) => path.join(dir, 'passwords.json');
const says = (code: VaultError['code']) => (e: unknown) => e instanceof VaultError && e.code === code;
const [WORD, OTHER, CODE] = ['correct horse battery', 'staple in the rain', newRecovery()];

class Shelf {
  seq = 0;
  rows = new Map<string, { rec: Rec; rev: number; seq: number }>();
  put(all: { key: string; rec: Rec; rev: number }[]): boolean {
    if (all.some((x) => (this.rows.get(x.key)?.rev ?? 0) !== x.rev)) return false;
    this.seq++;
    for (const x of all) this.rows.set(x.key, { rec: structuredClone(x.rec), rev: x.rev + 1, seq: this.seq });
    return true;
  }
}
let clock = 1_800_000_000_000;
class Computer {
  r: Replica;
  dir = folder();
  v: Vault;
  constructor(name: string) { this.r = new Replica(newKept(name), () => ++clock); this.v = new Vault(this.dir, () => {}, () => ++clock); this.v.rest = 1e12; }
  /** As the engine does it */
  sync(s: Shelf) {
    for (let i = 0; i < 9; i++) {
      const n = this.v.news();
      this.r.put(toChanges(n));
      this.v.told(n);
      for (const [key, x] of s.rows) if (x.seq > this.r.kept.cursor) this.r.receive(key, structuredClone(x.rec), x.rev);
      this.r.kept.cursor = s.seq;
      const { secrets, lock } = fromRecords(this.r.kept.records);
      this.v.arrived(secrets, lock);
      const more = this.v.news();
      this.r.put(toChanges(more));
      this.v.told(more);
      const out = this.r.outgoing();
      if (!out.length) return;
      if (s.put(out)) this.r.sent(out);
    }
    assert.fail('it never came to rest');
  }
  /** Connected anew, and nothing is known of the time before */
  anew(s: Shelf) {
    this.r = new Replica(newKept('anew'), () => ++clock);
    for (const [key, x] of s.rows) this.r.receive(key, structuredClone(x.rec), x.rev);
    this.r.kept.cursor = s.seq;
    const { secrets, lock } = fromRecords(this.r.kept.records);
    this.v.apart(secrets);
    this.v.arrived(secrets, lock);
    this.sync(s);
  }
  async opens(text: string) { this.v.lock(); return this.v.unlock(text).then(() => true, () => false); }
  restart() { const v = new Vault(this.dir, () => {}, () => ++clock); v.rest = 1e12; this.v = v; }
  has() { return this.v.list().map((x) => `${x.site.slice(8)} ${x.user} ${this.v.get(x.id).password}${x.other ? ' (other)' : ''}`).sort(); }
}
const pair = async () => {
  const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
  await a.v.make(WORD, CODE);
  a.v.add({ site: 'https://a.example', user: 'ada', password: 'one' });
  a.sync(s);
  b.sync(s);
  assert.equal(b.v.state, 'locked');
  await b.v.unlock(WORD);
  const both = () => { for (let i = 0; i < 3; i++) { a.sync(s); b.sync(s); } };
  return { s, a, b, both, id: a.v.list()[0]!.id };
};
test('the other computer gets them, locked, and opens them with the same password', async () => {
  const { s, a, b, both, id } = await pair();
  assert.deepEqual(b.has(), ['a.example ada one']);
  b.v.add({ site: 'https://b.example', user: 'ada', password: 'two' });
  a.v.change(id, { password: 'three' });
  both();
  assert.deepEqual(a.has(), ['a.example ada three', 'b.example ada two']);
  assert.deepEqual(b.has(), a.has());
  a.v.remove(id);
  both();
  assert.deepEqual(b.has(), ['b.example ada two']);
  const all = JSON.stringify([...s.rows.values()]);
  for (const x of ['a.example', 'b.example', 'ada', 'three']) assert.ok(!all.includes(x), x);
});
test('changed on two computers at once: both stay, and the same change is only one', async () => {
  const { a, b, both, id } = await pair();
  a.v.change(id, { password: 'from desk' });
  b.v.change(id, { password: 'from laptop' });
  both();
  assert.deepEqual(a.has(), b.has());
  assert.equal(a.has().length, 2);
  assert.ok(a.has().some((x) => x.includes('from desk')) && a.has().some((x) => x.includes('from laptop')) && a.has().filter((x) => x.endsWith('(other)')).length === 1, a.has().join());
  // The person takes one of them
  const other = a.v.list().find((x) => x.other)!;
  a.v.remove(other.id);
  both();
  assert.equal(b.has().length, 1);
  assert.ok(!b.has()[0]!.includes('(other)'));
  a.v.change(id, { password: 'the same' });
  b.v.change(id, { password: 'the same' });
  both();
  assert.deepEqual(a.has(), ['a.example ada the same']);
  assert.deepEqual(b.has(), a.has());
});
test('changed here and deleted there: what was changed stays', async () => {
  const { a, b, both, id } = await pair();
  a.v.remove(id);
  b.v.change(id, { password: 'needed' });
  both();
  assert.deepEqual(a.has(), ['a.example ada needed']);
  assert.deepEqual(b.has(), a.has());
});
test('a password that was saved while it was locked elsewhere, and a crash before the sync heard of it', async () => {
  const { a, b, both, s } = await pair();
  b.v.lock();
  a.v.add({ site: 'https://c.example', user: 'x', password: 'four' });
  // Dockyard ends right after it was written
  a.restart();
  a.sync(s);
  b.sync(s);
  both();
  await b.v.unlock(WORD);
  await a.v.unlock(WORD);
  assert.deepEqual(b.has(), ['a.example ada one', 'c.example x four']);
  assert.deepEqual(a.has(), b.has());
});
test('another password goes to the others, and theirs stay open', async () => {
  const { a, b, both } = await pair();
  await a.v.password(OTHER);
  both();
  assert.equal(b.v.state, 'open', 'it is the same key');
  b.v.lock();
  await assert.rejects(b.v.unlock(WORD));
  await b.v.unlock(OTHER);
  assert.equal(b.has().length, 1);
});
test('a computer was lost: the others need the new password, and what they did meanwhile isn’t lost', async () => {
  const { s, a, b, both } = await pair();
  b.v.add({ site: 'https://away.example', user: 'x', password: 'on the train' }); // not connected
  await a.v.renew(OTHER, newRecovery(), 2);
  a.sync(s);
  b.sync(s);
  assert.equal(b.v.state, 'locked');
  await assert.rejects(b.v.unlock(WORD), says('before'));
  both();
  assert.ok(a.has().includes('away.example x on the train'), 'the new key opens what the old one locked');
  await b.v.unlock(OTHER);
  both();
  assert.deepEqual(a.has(), b.has());
  const bys = new Set(Object.values(JSON.parse(fs.readFileSync(fileOf(b.dir), 'utf8')).entries as Record<string, { by: string }>).map((x) => x.by.split('.')[1]));
  assert.deepEqual([...bys], ['2'], 'nothing is left under the old key');
});
test('two computers that both had passwords become one', async () => {
  const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
  await a.v.make(WORD, CODE);
  a.v.add({ site: 'https://a.example', user: 'ada', password: 'one' });
  await b.v.make(OTHER, newRecovery());
  b.v.add({ site: 'https://b.example', user: 'ada', password: 'two' });
  a.sync(s);
  const theirs = fromRecords(Object.fromEntries([...s.rows].map(([k, x]) => [k, x.rec]))).lock;
  assert.ok(theirs && theirs !== 'gone');
  await assert.rejects(b.v.adopt(theirs, 'not that one'), says('wrong'));
  await b.v.adopt(theirs, WORD);
  for (let i = 0; i < 2; i++) { b.sync(s); a.sync(s); }
  assert.deepEqual(a.has(), ['a.example ada one', 'b.example ada two']);
  assert.deepEqual(b.has(), a.has());
  b.v.lock();
  await b.v.unlock(WORD);
});
test('both made a place for passwords before they met: nothing is lost, and one password opens it', async () => {
  const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
  for (const [c, x] of [[a, 'a'], [b, 'b']] as const) { await c.v.make(WORD, newRecovery()); c.v.add({ site: `https://${x}.example`, user: 'ada', password: x }); }
  for (let i = 0; i < 3; i++) { a.sync(s); b.sync(s); }
  for (const c of [a, b]) if (c.v.state === 'locked') await c.v.unlock(WORD);
  for (let i = 0; i < 3; i++) { a.sync(s); b.sync(s); }
  assert.deepEqual(a.has(), ['a.example ada a', 'b.example ada b']);
  assert.deepEqual(b.has(), a.has());
  for (const c of [a, b]) assert.equal(JSON.parse(fs.readFileSync(fileOf(c.dir), 'utf8')).locks.length, 1);
});
test('an empty database is no reason to forget a password', async () => {
  const { a, id } = await pair();
  a.r = new Replica(newKept('Desk'), () => ++clock);
  const s = new Shelf();
  a.sync(s);
  assert.equal(a.v.get(id).password, 'one');
  const c = new Computer('Third');
  c.sync(s);
  await c.v.unlock(WORD);
  assert.deepEqual(c.has(), ['a.example ada one']);
});
test('all of it can be deleted, on every computer, but nobody else can do that unseen', async () => {
  const { s, a, b, both } = await pair();
  const wipe = () => { a.r.put(allGone(a.r.kept.records)); a.v.wipe(); both(); };
  wipe();
  assert.equal(b.v.state, 'none');
  assert.equal(b.v.lost, 1, 'it is asked first');
  b.restart();
  assert.equal(b.v.lost, 1, 'also after a start');
  b.v.bringBack();
  assert.deepEqual([b.v.state, b.v.lost], ['locked', 0]);
  both();
  for (const c of [a, b]) { assert.equal(await c.opens(WORD), true); assert.deepEqual(c.has(), ['a.example ada one']); }
  wipe();
  b.v.letGo();
  b.restart();
  assert.deepEqual([b.v.state, b.v.lost], ['none', 0]);
  assert.deepEqual(fs.readdirSync(b.dir).filter((f) => f.startsWith('passwords')), []);
  a.sync(s);
  assert.equal(a.v.state, 'none');
});
test('whoever has only the key of the sync deletes them all: they can be had back, and a few deleted by hand ask nothing', async () => {
  const { a, b, both } = await pair();
  const ids = [1, 2, 3, 4, 5, 6].map((n) => a.v.add({ site: `https://${n}.example`, user: 'ada', password: `p${n}` }));
  both();
  const all = b.has();
  a.v.remove(ids[0]!);
  both();
  assert.equal(b.v.lost, 0);
  a.r.put(ids.slice(1).map((id) => ({ key: `secret:${id}`, set: null })));
  both();
  assert.equal(b.v.lost, 5);
  b.v.bringBack();
  both();
  assert.deepEqual(b.has(), all.filter((x) => !x.startsWith('1.')));
  assert.deepEqual(a.has(), b.has());
});
test('a lock that nobody can open: the password from before counts again, on all computers', async () => {
  const { a, b, both } = await pair();
  const forged = { ...fromRecords(a.r.kept.records).lock as Lock, epoch: 99, kid: 'ab'.repeat(8), key: Buffer.alloc(60).toString('base64'), recovery: Buffer.alloc(60).toString('base64'), at: clock + 9e9 };
  a.r.put([{ key: 'secretkey:main', set: { lock: forged } }]);
  both();
  await assert.rejects(b.v.unlock(WORD), says('before'));
  await assert.rejects(b.v.readyBack('not that one either', CODE, 0), says('wrong'));
  const code = newRecovery();
  (await b.v.readyBack(WORD, code, 0))();
  assert.equal(b.v.state, 'open');
  both();
  for (const c of [a, b]) { assert.equal(await c.opens(code), true); assert.equal(await c.opens(WORD), true); assert.deepEqual(c.has(), ['a.example ada one']); }
  assert.equal(await a.opens(CODE), false);
});
test('changed offline, then no sync any more, and connected anew without what was known: the change is still there', async () => {
  const { s, a, b, id } = await pair();
  b.v.change(id, { password: 'offline' });
  b.r.put(toChanges(b.v.news())); // the sync knows it, and the database doesn’t
  b.v.told(b.v.news());
  const late = b.r.kept.dirty.map((k) => k.slice(7));
  assert.deepEqual(late, [id]);
  b.v.again(late, false);
  b.anew(s);
  a.sync(s);
  assert.deepEqual(b.has(), ['a.example ada offline', 'a.example ada one']);
  assert.deepEqual(a.has(), b.has());
});
test('deleted while it wasn’t connected: the others keep it', async () => {
  const { s, a, b, id } = await pair();
  b.v.remove(id);
  b.anew(s);
  a.sync(s);
  assert.deepEqual(a.has(), ['a.example ada one']);
  assert.deepEqual(b.has(), a.has());
});
test('nobody knows what was handed on: everything is told again, and nothing is there twice', async () => {
  const { s, a, b } = await pair();
  b.v.again(null, true);
  b.anew(s);
  a.sync(s);
  assert.deepEqual(b.has(), ['a.example ada one']);
  assert.deepEqual(a.has(), b.has());
});
test('two computers lock them again at the same time: both keys are known, and nothing is shut in', async () => {
  const { a, b, both } = await pair();
  await a.v.renew(OTHER, newRecovery(), 2);
  await b.v.renew(OTHER, newRecovery(), 2);
  a.v.add({ site: 'https://b.example', user: 'ada', password: 'two' });
  b.v.add({ site: 'https://c.example', user: 'ada', password: 'three' });
  both();
  for (const c of [a, b]) assert.equal(await c.opens(OTHER), true);
  both();
  for (const c of [a, b]) { assert.equal(await c.opens(OTHER), true); assert.equal(c.v.left, 0); assert.equal(c.has().length, 3); }
  assert.deepEqual(a.has(), b.has());
});
test('a clock that is ahead doesn’t keep an old password alive', async () => {
  const { a, b, both } = await pair();
  clock += 3_600_000;
  await a.v.password('password number two');
  clock -= 3_600_000;
  both();
  assert.equal(await b.opens('password number two'), true);
  await b.v.password('password number three');
  both();
  assert.deepEqual([await a.opens('password number two'), await a.opens('password number three')], [false, true]);
});
test('an old backup is brought back and goes to the others: the newer password of the others stays too', async () => {
  const { s, a, b, both, id } = await pair();
  const old = JSON.parse(JSON.stringify(a.v.copy()));
  a.v.change(id, { password: 'newer' });
  both();
  b.v.restore(old);
  b.r = new Replica(newKept('Laptop'), () => ++clock);
  await b.v.unlock(WORD);
  for (let i = 0; i < 3; i++) { b.sync(s); a.sync(s); }
  assert.deepEqual(a.has(), ['a.example ada newer', 'a.example ada one']);
  assert.deepEqual(b.has(), a.has());
});
test('both brought in the same file: each password is there once, on both', async () => {
  const { a, b, both } = await pair();
  const file = [1, 2, 3].map((n) => ({ site: `https://${n}.example`, user: 'ada', password: `p${n}` }));
  a.v.addAll(file);
  b.v.addAll(file);
  both();
  assert.equal(a.has().length, 4);
  assert.deepEqual(b.has(), a.has());
});
test('changed while it wasn’t connected, and connected anew: neither is lost', async () => {
  const { s, a, b, both, id } = await pair();
  a.v.change(id, { password: 'theirs' });
  both();
  b.v.change(id, { password: 'mine' });
  b.r = new Replica(newKept('Laptop'), () => ++clock);
  b.v.apart(fromRecords(Object.fromEntries([...s.rows].map(([k, x]) => [k, x.rec]))).secrets);
  for (let i = 0; i < 3; i++) { b.sync(s); a.sync(s); }
  assert.deepEqual(a.has(), ['a.example ada mine', 'a.example ada theirs']);
  assert.deepEqual(b.has(), a.has());
});
