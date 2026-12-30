import pg from 'pg';
import { type Address, secure, type Trust } from '../address.ts';
import { NAMES, type Shelf, within } from './shelf.ts';
import { SqlShelf } from './sql.ts';

const { vault: V, records: R, devices: D } = NAMES;

export async function open(a: Address, trust: Trust | null, patience = 60_000): Promise<Shelf> {
  const client = new pg.Client({
    host: a.host, port: a.port, user: a.user, password: a.password, database: a.database || a.user || 'postgres', ssl: secure(a, trust) ?? false, enableChannelBinding: true,
    connectionTimeoutMillis: 20_000, query_timeout: patience, application_name: 'Dockyard', ...(a.options.options ? { options: a.options.options } : {}),
  });
  client.on('error', () => {}); // a line that breaks while nobody uses it. The next question fails, and says so
  try {
    await client.connect();
  } catch (e) {
    void client.end().catch(() => {});
    throw e;
  }
  const cut = () => (client as unknown as { connection: { stream: { destroy(): void } } }).connection.stream.destroy();
  const run = async (sql: string, values: unknown[] = []) => {
    let n = 0;
    const r = await client.query(sql.replace(/\?/g, () => `$${++n}`), values).catch((e: Error) => { if (/read timeout/i.test(e.message)) cut(); throw e; });
    return { rows: r.rows as Record<string, unknown>[], count: r.rowCount ?? 0 };
  };
  return new SqlShelf({
    run, close: () => within(3000, client.end()).catch(cut), begin: 'begin',
    has: async (table) => (await run('select to_regclass(?) is not null as there', [table])).rows[0]!.there === true,
    // Row security shuts out everyone but the owner. Supabase would otherwise offer the tables to the web
    tables: [
      `create table if not exists ${V} (id int primary key check (id = 1), format int not null, vault text not null, epoch int not null, seq bigint not null, kdf text not null, salt bytea not null, wrapped_key bytea not null, wrapped_recovery bytea, hint text not null, trail text not null)`,
      `create table if not exists ${R} (id text collate "C" primary key, rev int not null, seq bigint not null, body bytea not null)`,
      `create index if not exists ${R}_seq on ${R} (seq, id)`,
      `create table if not exists ${D} (id text primary key, body bytea not null, seen_at bigint not null)`,
      ...[V, R, D].map((t) => `alter table ${t} enable row level security`),
    ],
    upsert: (id, columns) => `on conflict (${id}) do update set ${columns.map((c) => `${c} = excluded.${c}`).join(', ')}`,
  });
}
