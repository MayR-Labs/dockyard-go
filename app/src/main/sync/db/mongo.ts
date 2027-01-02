import { Binary, type ClientSession, MongoClient } from 'mongodb';
import type { Kdf } from '../crypto.ts';
import { type Address, near, secure, Trouble, type Trust } from '../address.ts';
import { type DeviceRow, KeyChanged, MOVED, NAMES, parts, type Row, type Shelf, trailed, type Vault, within } from './shelf.ts';

interface VaultDoc { _id: 1; format: number; vault: string; epoch: number; seq: number; kdf: Kdf; salt: Binary; wrapped_key: Binary; wrapped_recovery: Binary | null; hint: string; trail: string }
interface RowDoc { _id: string; rev: number; seq: number; body: Binary }
interface DeviceDoc { _id: string; body: Binary; seen_at: number }
const bytes = (b: Binary) => Buffer.from(b.buffer.subarray(0, b.position));

export async function open(a: Address, trust: Trust | null, patience = 60_000): Promise<Shelf> {
  const tls = secure(a, trust);
  const client = new MongoClient(a.url, { ...(tls || a.url.startsWith('mongodb+srv:') ? { tls: true } : {}), ...(trust && tls ? { ca: tls.ca as string[], allowPartialTrustChain: true, ...(tls.checkServerIdentity ? { checkServerIdentity: tls.checkServerIdentity } : {}) } : {}), appName: 'Dockyard', serverSelectionTimeoutMS: 15_000, connectTimeoutMS: 15_000, maxPoolSize: 2, retryWrites: true});
  try {
    await client.connect();
    const hello = await client.db('admin').command({ hello: 1 });
    // One in the house may send on to others that aren't
    if (!tls && !a.url.startsWith('mongodb+srv:') && [hello.hosts, hello.passives, hello.arbiters].flat().some((h) => typeof h === 'string' && !near(h.replace(/:\d+$/, '').replace(/^\[|\]$/g, '')))) throw new Trouble('address', 'Some servers of this database are on the internet, and the way there isn’t encrypted. Put ?tls=true at the end of the address.');
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new Trouble('other', 'This MongoDB runs alone, and can’t save several things as one. Dockyard needs a replica set, which one server can be too: start it with --replSet. Those of MongoDB Atlas are.');
  } catch (e) {
    void client.close().catch(() => {});
    throw e;
  }
  const db = client.db(a.database || 'dockyard'); // Atlas gives an address without one
  const [vaults, records, devices] = [db.collection<VaultDoc>(NAMES.vault), db.collection<RowDoc>(NAMES.records), db.collection<DeviceDoc>(NAMES.devices)];
  const locked = (v: Pick<Vault, 'kdf' | 'salt' | 'key' | 'recovery' | 'hint'>) => ({ kdf: v.kdf, salt: new Binary(v.salt), wrapped_key: new Binary(v.key), wrapped_recovery: v.recovery && new Binary(v.recovery), hint: v.hint });
  const together = <T>(f: (s: ClientSession) => Promise<T>): Promise<T> => client.withSession((s) => s.withTransaction(async () => f(s), { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }));
  const write = async (rows: Row[], seq: number, session: ClientSession) => {
    for (const some of parts(rows, 500, 4_000_000)) await records.bulkWrite(some.map((r) => ({ replaceOne: { filter: { _id: r.id }, replacement: { rev: r.rev, seq, body: new Binary(r.body) }, upsert: true } })), { session, ordered: false });
  };
  const deviceDoc = (d: DeviceRow) => ({ body: new Binary(d.body), seen_at: d.seen });
  /** To leave a transaction without having done anything */
  class Not extends Error {}
  const allOrNone = (f: (s: ClientSession) => Promise<void>) => together(f).then(() => true, (e: unknown) => { if (e instanceof Not) return false; throw e; });

  const shelf: Shelf = {
    async look() {
      const v = await vaults.findOne({ _id: 1 });
      return v && { format: v.format, vault: v.vault, epoch: v.epoch, seq: v.seq, kdf: v.kdf, salt: bytes(v.salt), key: bytes(v.wrapped_key), recovery: v.wrapped_recovery && bytes(v.wrapped_recovery), hint: v.hint, trail: v.trail };
    },
    async create(v) {
      await records.createIndex({ seq: 1, _id: 1 });
      await devices.createIndex({ seen_at: 1 }); // so that it is there before anything is saved together
      await vaults.insertOne({ _id: 1, format: v.format, vault: v.vault, epoch: v.epoch, seq: v.seq, trail: v.trail, ...locked(v) }, { writeConcern: { w: 'majority' } });
      for (const c of [records, devices]) await c.deleteMany({}); // what is left of one whose first row was deleted
    },
    async since(seq) { return (await records.find({ seq: { $gt: seq } }, { readConcern: { level: 'majority' } }).sort({ seq: 1, _id: 1 }).toArray()).map((r) => ({ id: r._id, rev: r.rev, body: bytes(r.body) })); },
    put: (epoch, rows) => allOrNone(async (session) => {
      const v = await vaults.findOneAndUpdate({ _id: 1, epoch }, { $inc: { seq: 1 } }, { session, returnDocument: 'after' });
      if (!v) throw new KeyChanged();
      const revs = new Map((await records.find({ _id: { $in: rows.map((r) => r.id) } }, { session, projection: { rev: 1 } }).toArray()).map((r) => [r._id, r.rev]));
      if (rows.some((r) => (revs.get(r.id) ?? 0) !== r.rev - 1)) throw new Not();
      await write(rows, v.seq, session);
      await vaults.updateOne({ _id: 1 }, { $set: { trail: trailed(v.trail) } }, { session });
    }),
    async rewrap(epoch, v) { if (!(await vaults.updateOne({ _id: 1, epoch }, { $set: locked(v) }, { writeConcern: { w: 'majority' } })).matchedCount) throw new KeyChanged(); },
    renew: (v, was, rows, all) => allOrNone(async (session) => {
      if (!(await vaults.updateOne({ _id: 1, epoch: was.epoch, seq: was.seq }, { $set: { epoch: v.epoch, seq: v.seq, trail: v.trail, ...locked(v) } }, { session })).matchedCount) throw new Not();
      const kept = new Set(rows.map((r) => r.id));
      const gone = (await records.find({}, { session, projection: { _id: 1 } }).toArray()).map((r) => r._id).filter((x) => !kept.has(x));
      if (gone.length) await records.deleteMany({ _id: { $in: gone } }, { session });
      await write(rows, v.seq, session);
      await devices.deleteMany({ _id: { $nin: all.map((d) => d.id) } }, { session });
      for (const d of all) await devices.replaceOne({ _id: d.id }, deviceDoc({ ...d, seen: Date.now() }), { session, upsert: true });
    }),
    moved: (was, note) => allOrNone(async (session) => {
      const v = await vaults.findOne({ _id: 1 }, { session });
      if (v?.epoch !== was.epoch) throw new KeyChanged();
      if (!(await vaults.updateOne({ _id: 1, epoch: was.epoch, seq: was.seq }, { $set: { format: MOVED, epoch: was.epoch + 1, seq: was.seq + 1, trail: trailed(v.trail) } }, { session })).matchedCount) throw new Not();
      await write([note], was.seq + 1, session);
    }),
    async devices() { return (await devices.find().toArray()).map((d) => ({ id: d._id, body: bytes(d.body), seen: d.seen_at })); },
    async putDevice(d) { await devices.replaceOne({ _id: d.id }, deviceDoc(d), { upsert: true }); },
    async removeDevice(id) { await devices.deleteOne({ _id: id }); },
    async destroy() { for (const c of [vaults, records, devices]) await c.drop().catch(() => {}); },
    close: () => within(5000, client.close()),
  };
  // The driver tries things again by itself, adds one wait to another, and has no limit for all of it
  for (const k of Object.keys(shelf) as (keyof Shelf)[]) {
    const f = shelf[k] as (...all: unknown[]) => Promise<unknown>;
    if (k !== 'close') Object.assign(shelf, { [k]: (...all: unknown[]) => within(patience, f(...all)) });
  }
  return shelf;
}
