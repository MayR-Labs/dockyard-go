// From one database to another, and what happens if it breaks at any moment. The real ones are in databases.test.ts and e2e-move.mjs
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { type DeviceRow, KeyChanged, MOVED, type Row, type Shelf, signAt, trailed, type Vault } from '../src/main/sync/db/shelf.ts';
import { carryOver, noteIn } from '../src/main/sync/migrate.ts';

interface Db { v: Vault | null; rows: Map<string, Row & { seq: number }>; devices: DeviceRow[] }
const empty = (): Db => ({ v: null, rows: new Map(), devices: [] });
/** Keeps the promises of shelf.ts, in memory. `at` is called before each thing, and may break it */
const shelf = (db: Db, at: (what: string) => void = () => {}): Shelf => {
  const write = (rows: Row[], seq: number) => { for (const r of rows) db.rows.set(r.id, { ...r, seq }); };
  const all: Shelf = {
    look: async () => db.v && { ...db.v },
    create: async (v) => { if (db.v) throw new Error('another one was first'); [db.v, db.rows, db.devices] = [{ ...v }, new Map(), []]; },
    since: async (seq) => [...db.rows.values()].filter((r) => r.seq > seq).map(({ id, rev, body }) => ({ id, rev, body })),
    put: async (epoch, rows) => { if (db.v?.epoch !== epoch) throw new KeyChanged(); if (rows.some((r) => (db.rows.get(r.id)?.rev ?? 0) !== r.rev - 1)) return false; db.v.seq++; db.v.trail = trailed(db.v.trail); write(rows, db.v.seq); return true; },
    rewrap: async () => {},
    renew: async (v, was, rows, devices) => { if (db.v?.epoch !== was.epoch || db.v.seq !== was.seq) return false; [db.v, db.rows, db.devices] = [{ ...v, format: db.v.format }, new Map(), devices.map((d) => ({ ...d, seen: 1 }))]; write(rows, v.seq); return true; },
    moved: async (was, note) => { if (db.v?.epoch !== was.epoch) throw new KeyChanged(); if (db.v.seq !== was.seq) return false; write([note], was.seq + 1); Object.assign(db.v, { format: MOVED, epoch: was.epoch + 1, seq: was.seq + 1, trail: trailed(db.v.trail) }); return true; },
    devices: async () => db.devices, putDevice: async (d) => { db.devices.push(d); }, removeDevice: async () => {},
    destroy: async () => { Object.assign(db, empty()); }, close: async () => {},
  };
  return Object.fromEntries(Object.entries(all).map(([k, f]) => [k, async (...x: unknown[]) => { at(k); const is = await (f as (...x: unknown[]) => Promise<unknown>)(...x); at(`${k} done`); return is; }])) as unknown as Shelf;
};
const filled = async (): Promise<Db> => {
  const db = empty();
  const s = shelf(db);
  await s.create({ format: 1, vault: 'v1', epoch: 3, seq: 0, kdf: { name: 'scrypt', N: 2, r: 8, p: 1 }, salt: randomBytes(16), key: randomBytes(61), recovery: randomBytes(61), hint: 'Three words', trail: '' } as Vault);
  for (let i = 1; i < 6; i++) await s.put(3, [{ id: 'often', rev: i, body: Buffer.from(`n${i}`) }, { id: `r${i}`, rev: 1, body: randomBytes(50) }]);
  return db;
};
const note: Row = { id: 'note', rev: 1, body: Buffer.from('where it went') };
const me = { id: 'desk', body: Buffer.from('Desk') };
const go = (a: Db, b: Db, x: { a?: (w: string) => void; b?: (w: string) => void; again?: () => Promise<Shelf>; ready?: () => Promise<Vault> } = {}) => {
  const from = shelf(a, x.a);
  return carryOver({ from, again: x.again ?? (async () => shelf(a)), into: async () => shelf(b, x.b), ready: x.ready ?? (async () => (await shelf(a).look())!), me, note });
};
const flat = (db: Db) => [...db.rows.values()].map((r) => [r.id, r.rev, r.body.toString('hex')]).sort();

test('all of it arrives with its numbers, and the old one says where it went', async () => {
  const [a, b] = [await filled(), empty()];
  const [was, rows] = [{ ...a.v! }, flat(a)];
  const now = await go(a, b);
  assert.deepEqual(flat(b), rows);
  assert.deepEqual(b.v, now);
  assert.deepEqual([b.v!.format, b.v!.epoch, b.v!.seq], [1, 3, was.seq + 1]);
  for (let i = 0; i < was.seq; i++) assert.equal(signAt(b.v!, i + 1), signAt(was, i + 1), 'for the others it is the same one');
  assert.deepEqual(b.devices.map((d) => d.id), ['desk']);
  assert.deepEqual([a.v!.format, a.v!.epoch], [MOVED, 4]);
  assert.equal((await noteIn(shelf(a), a.v!, 'note'))!.body.toString(), 'where it went');
  await assert.rejects(shelf(a).put(3, [{ id: 'late', rev: 1, body: Buffer.from('x') }]), KeyChanged, 'nobody writes there any more');
});
test('what another computer writes while it is copied comes along', async () => {
  const [a, b] = [await filled(), empty()];
  let once = true;
  await go(a, b, { b: (w) => { if (w === 'renew done' && once) { once = false; void shelf(a).put(3, [{ id: 'often', rev: 6, body: Buffer.from('just now') }]); } } });
  assert.equal(b.rows.get('often')!.body.toString(), 'just now');
  assert.equal(a.v!.format, MOVED);
});
test('wherever it breaks before the last step, the old one is as it was and the new one is empty', async () => {
  for (const [what, x] of Object.entries({ create: 'b', renew: 'b', 'renew done': 'b', since: 'b', 'since done': 'b', 'since of the old one': 'a', moved: 'a' })) {
    const [a, b] = [await filled(), empty()];
    const before = JSON.stringify([a.v, flat(a)]);
    const at = (w: string) => { if (w === what.replace(' of the old one', '')) throw new Error('the line broke'); };
    if (what === 'moved') await assert.rejects(go(a, b, { a: at }), /very last step/);
    else {
      await assert.rejects(go(a, b, { [x]: at }), /the line broke/, what);
      assert.equal(b.v, null, `${what}: nothing is left`);
    }
    assert.equal(JSON.stringify([a.v, flat(a)]), before, what);
  }
});
test('what arrived otherwise than it was sent is noticed', async () => {
  for (const spoil of [(b: Db) => { b.rows.get('often')!.body = Buffer.from('odd'); }, (b: Db) => { b.rows.delete('r2'); }, (b: Db) => { b.v!.hint = 'Another'; }]) {
    const [a, b] = [await filled(), empty()];
    await assert.rejects(go(a, b, { b: (w) => { if (w === 'renew done') spoil(b); } }), /isn’t the same/);
    assert.deepEqual([a.v!.format, b.v], [1, null]);
  }
});
test('if the answer to the last step is lost, it is looked at again', async () => {
  const [a, b] = [await filled(), empty()];
  const lost = (w: string) => { if (w === 'moved done') throw new Error('the line broke'); };
  await go(a, b, { a: lost });
  assert.deepEqual([a.v!.format, b.v!.format], [MOVED, 1], 'it was done');
  const [c, d] = [await filled(), empty()];
  await assert.rejects(go(c, d, { a: lost, again: async () => { throw new Error('offline'); } }), /very last step/);
  assert.ok(d.v && d.rows.size, 'the copy may be all there is, so it stays');
});
test('a database with a Dockyard in it isn’t touched, and two that move at once don’t both win', async () => {
  const [a, b] = [await filled(), await filled()];
  const before = JSON.stringify([b.v, flat(b)]);
  await assert.rejects(go(a, b), /Choose an empty one/);
  assert.equal(JSON.stringify([b.v, flat(b)]), before);
  const [c, d] = [empty(), empty()];
  const ready = async () => { if (a.v!.format === MOVED) throw new Error('it moved'); return { ...a.v! }; };
  await assert.rejects(go(a, c, { ready, b: (w) => { if (w === 'renew done') void shelf(a).moved(a.v!, { ...note, body: Buffer.from('elsewhere') }); } }), /it moved/);
  assert.deepEqual([c.v, d.v], [null, null]);
  const f = await filled();
  await assert.rejects(go(f, d, { b: (w) => { if (w === 'renew done') void shelf(f).put(3, [{ id: `x${Math.random()}`, rev: 1, body: Buffer.from('x') }]); } }), /writing at the moment/);
  assert.deepEqual([f.v!.format, d.v], [1, null]);
});
