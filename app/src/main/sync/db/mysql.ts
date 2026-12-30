import net from 'node:net';
import mysql from 'mysql2/promise';
import { type Address, secure, Trouble, type Trust } from '../address.ts';
import { NAMES, type Shelf } from './shelf.ts';
import { type Line, SqlShelf } from './sql.ts';

const { vault: V, records: R, devices: D } = NAMES;
const END = 'engine = InnoDB default charset = utf8mb4';
const ID = 'varchar(64) character set ascii collate ascii_bin';

/** MySQL, MariaDB, and TiDB, which speaks the same */
export async function open(a: Address, trust: Trust | null): Promise<Shelf> {
  if (!a.database) throw new Trouble('address', 'The address doesn’t say which database. Its name comes at the end, after the port and a slash.');
  const tls = secure(a, trust);
  // This driver doesn't compare a certificate with a number. Only the very certificate that was agreed on is good there
  if (tls && net.isIP(a.host) && !trust?.exact) throw new Trouble('address', 'Use the name of the server in the address, not its number. Only then can Dockyard check that it is the right one.');
  const c = await mysql.createConnection({
    host: a.host, port: a.port, user: a.user, password: a.password, database: a.database, connectTimeout: 20_000, charset: 'utf8mb4',
    ...(tls ? { ssl: { rejectUnauthorized: true, minVersion: 'TLSv1.2', verifyIdentity: !trust?.exact, ...(trust ? { ca: trust.pem } : {}) } as mysql.SslOptions } : {}),
  });
  c.on('error', () => {});
  const run = async (sql: string, values: unknown[] = []) => {
    const [r] = await c.query({ sql, values, timeout: 60_000 });
    return Array.isArray(r) ? { rows: r as Line[], count: r.length } : { rows: [], count: (r as { affectedRows: number }).affectedRows };
  };
  return new SqlShelf({
    run, close: () => c.end(), begin: 'start transaction',
    has: async (table) => (await run('select 1 from information_schema.tables where table_schema = database() and table_name = ?', [table])).count > 0,
    tables: [
      `create table if not exists ${V} (id int primary key, format int not null, vault varchar(64) not null, epoch int not null, seq bigint not null, kdf varchar(200) not null, salt varbinary(64) not null, wrapped_key varbinary(255) not null, wrapped_recovery varbinary(255), hint varchar(500) not null) ${END}`,
      `create table if not exists ${R} (id ${ID} primary key, rev int not null, seq bigint not null, body longblob not null, key ${R}_seq (seq, id)) ${END}`,
      `create table if not exists ${D} (id ${ID} primary key, body blob not null, seen_at bigint not null) ${END}`,
    ],
    upsert: (_, columns) => `on duplicate key update ${columns.map((x) => `${x} = values(${x})`).join(', ')}`,
  });
}
