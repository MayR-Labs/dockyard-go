import type { Kdf } from '../crypto.ts';
import { type DeviceRow, KeyChanged, MOVED, NAMES, parts, type Row, type Shelf, trailed, type Vault } from './shelf.ts';

export type Line = Record<string, unknown>;
/** What differs between PostgreSQL and MySQL */
export interface Dialect {
  /** Every ? is a value */
  run(sql: string, values?: unknown[]): Promise<{ rows: Line[]; count: number }>;
  close(): Promise<void>;
  has(table: string): Promise<boolean>;
  tables: string[];
  /** "… or change these columns, if there is one" */
  upsert(id: string, columns: string[]): string;
  begin: string;
}
const { vault: V, records: R, devices: D } = NAMES;
const marks = (rows: number, columns: number) => Array(rows).fill(`(${Array(columns).fill('?').join(',')})`).join(',');
const bytes = (v: unknown) => Buffer.from(v as Uint8Array);

export class SqlShelf implements Shelf {
  readonly #d: Dialect;
  constructor(d: Dialect) { this.#d = d; }

  async #together<T>(f: () => Promise<T>): Promise<T> {
    await this.#d.run(this.#d.begin);
    try {
      const x = await f();
      await this.#d.run('commit');
      return x;
    } catch (e) {
      await this.#d.run('rollback').catch(() => {});
      throw e;
    }
  }
  /** Whoever has this row writes, and the others wait. So the numbers have no holes */
  async #hold(epoch: number): Promise<{ seq: number; trail: string }> {
    const { rows } = await this.#d.run(`select epoch, seq, trail from ${V} where id = 1 for update`);
    if (!rows[0] || Number(rows[0].epoch) !== epoch) throw new KeyChanged();
    return { seq: Number(rows[0].seq), trail: String(rows[0].trail) };
  }

  async look(): Promise<Vault | null> {
    if (!(await this.#d.has(V))) return null;
    const { rows: [r] } = await this.#d.run(`select * from ${V} where id = 1`);
    return r ? { format: Number(r.format), vault: String(r.vault), epoch: Number(r.epoch), seq: Number(r.seq), kdf: JSON.parse(String(r.kdf)) as Kdf, salt: bytes(r.salt), key: bytes(r.wrapped_key), recovery: r.wrapped_recovery ? bytes(r.wrapped_recovery) : null, hint: String(r.hint), trail: String(r.trail) } : null;
  }

  async create(v: Vault): Promise<void> {
    for (const t of this.#d.tables) await this.#d.run(t);
    await this.#d.run(`insert into ${V} (id, format, vault, epoch, seq, kdf, salt, wrapped_key, wrapped_recovery, hint, trail) values (1,?,?,?,?,?,?,?,?,?,?)`, [v.format, v.vault, v.epoch, v.seq, JSON.stringify(v.kdf), v.salt, v.key, v.recovery, v.hint, v.trail]);
    // Whatever is left of one whose first row was deleted can't be opened by anybody
    for (const t of [R, D]) await this.#d.run(`delete from ${t}`);
  }

  async since(seq: number): Promise<Row[]> {
    const out: Row[] = [];
    for (let [s, id] = [seq, '~']; ;) {
      const { rows } = await this.#d.run(`select id, rev, seq, body from ${R} where seq > ? or (seq = ? and id > ?) order by seq, id limit 200`, [s, s, id]);
      out.push(...rows.map((r) => ({ id: String(r.id), rev: Number(r.rev), body: bytes(r.body) })));
      if (rows.length < 200) return out;
      const last = rows.at(-1)!;
      [s, id] = [Number(last.seq), String(last.id)];
    }
  }

  async #write(rows: Row[], seq: number): Promise<void> {
    for (const some of parts(rows)) await this.#d.run(`insert into ${R} (id, rev, seq, body) values ${marks(some.length, 4)} ${this.#d.upsert('id', ['rev', 'seq', 'body'])}`, some.flatMap((r) => [r.id, r.rev, seq, r.body]));
  }

  put(epoch: number, rows: Row[]): Promise<boolean> {
    return this.#together(async () => {
      const was = await this.#hold(epoch);
      const seq = was.seq + 1;
      for (const some of parts(rows, 500)) {
        const { rows: there } = await this.#d.run(`select id, rev from ${R} where id in (${some.map(() => '?').join(',')}) for update`, some.map((r) => r.id));
        const revs = new Map(there.map((r) => [String(r.id), Number(r.rev)]));
        if (some.some((r) => (revs.get(r.id) ?? 0) !== r.rev - 1)) return false;
      }
      await this.#write(rows, seq);
      await this.#d.run(`update ${V} set seq = ?, trail = ? where id = 1`, [seq, trailed(was.trail)]);
      return true;
    });
  }

  rewrap(epoch: number, v: Pick<Vault, 'kdf' | 'salt' | 'key' | 'recovery' | 'hint'>): Promise<void> {
    return this.#together(async () => {
      await this.#hold(epoch);
      await this.#d.run(`update ${V} set kdf = ?, salt = ?, wrapped_key = ?, wrapped_recovery = ?, hint = ? where id = 1`, [JSON.stringify(v.kdf), v.salt, v.key, v.recovery, v.hint]);
    });
  }

  renew(v: Vault, was: Pick<Vault, 'epoch' | 'seq'>, rows: Row[], devices: Omit<DeviceRow, 'seen'>[]): Promise<boolean> {
    return this.#together(async () => {
      if ((await this.#hold(was.epoch)).seq !== was.seq) return false;
      await this.#d.run(`delete from ${R}`);
      await this.#write(rows, v.seq);
      await this.#d.run(`delete from ${D}`);
      for (const d of devices) await this.putDevice({ ...d, seen: Date.now() });
      await this.#d.run(`update ${V} set epoch = ?, seq = ?, kdf = ?, salt = ?, wrapped_key = ?, wrapped_recovery = ?, hint = ?, trail = ? where id = 1`, [v.epoch, v.seq, JSON.stringify(v.kdf), v.salt, v.key, v.recovery, v.hint, v.trail]);
      return true;
    });
  }

  moved(was: Pick<Vault, 'epoch' | 'seq'>, note: Row): Promise<boolean> {
    return this.#together(async () => {
      const now = await this.#hold(was.epoch);
      if (now.seq !== was.seq) return false;
      await this.#write([note], was.seq + 1);
      // With another number of the key, also those who looked a moment ago can't write any more
      await this.#d.run(`update ${V} set format = ?, epoch = ?, seq = ?, trail = ? where id = 1`, [MOVED, was.epoch + 1, was.seq + 1, trailed(now.trail)]);
      return true;
    });
  }

  async devices(): Promise<DeviceRow[]> {
    const { rows } = await this.#d.run(`select id, body, seen_at from ${D}`);
    return rows.map((r) => ({ id: String(r.id), body: bytes(r.body), seen: Number(r.seen_at) }));
  }
  async putDevice(d: DeviceRow): Promise<void> { await this.#d.run(`insert into ${D} (id, body, seen_at) values (?,?,?) ${this.#d.upsert('id', ['body', 'seen_at'])}`, [d.id, d.body, d.seen]); }
  async removeDevice(id: string): Promise<void> { await this.#d.run(`delete from ${D} where id = ?`, [id]); }
  async destroy(): Promise<void> { for (const t of [V, R, D]) await this.#d.run(`drop table if exists ${t}`); }
  close(): Promise<void> { return this.#d.close(); }
}
