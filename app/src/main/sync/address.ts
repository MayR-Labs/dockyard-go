import net from 'node:net';
import tls from 'node:tls';

// The address of a database, however it was pasted, and whether whoever answers there is who they say

export type Kind = 'postgres' | 'mysql' | 'mongo';
export interface Address { kind: Kind; host: string; port: number; user: string; password: string; database: string; options: Record<string, string>; /** Only for MongoDB */ url: string; /** It may have several */ hosts: string[] }
/** A certificate that the person looked at and chose to trust */
export interface Trust { pem: string; print: string; /** It is the very one of the server, and not of whoever signs those */ exact: boolean }

/** Something went wrong, said in words for whoever has to put it right */
export class Trouble extends Error {
  readonly code: 'address' | 'offline' | 'login' | 'rights' | 'full' | 'untrusted' | 'other';
  constructor(code: Trouble['code'], message: string) { super(message); this.code = code; }
}
const PORTS: Record<Kind, number> = { postgres: 5432, mysql: 3306, mongo: 27017 };
const plain = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Some show a command for the terminal, or a list of host, user and password, instead of an address */
function fromParts(text: string): string | null {
  const parts: Record<string, string> = {};
  if (/\bmysql\s+-/.test(text)) {
    const names: Record<string, string> = { u: 'user', user: 'user', h: 'host', host: 'host', P: 'port', port: 'port', D: 'database', database: 'database', p: 'password', password: 'password' };
    for (const [, long, short, one, two, three] of text.matchAll(/\s(?:--([a-z]+)[= ]|-([uhPDp]) ?)(?:'([^']*)'|"([^"]*)"|([^\s'"-][^\s'"]*))/g)) { const k = names[long ?? short!]; if (k) parts[k] = one ?? two ?? three!; }
  } else {
    for (const [, name, one, two, three] of text.matchAll(/(?:^|[\s,;{'"])(?:db_)?(host|port|user|password|database|db(?=name))(?:name)?['"]?\s*[:=]\s*(?:'([^']*)'|"([^"]*)"|([^\s'",;]+))/gi)) parts[name!.toLowerCase()] = one ?? two ?? three!;
  }
  const { host, port = '', user, password, database = parts.db ?? '' } = parts;
  if (!host || !user) return null;
  const scheme = /^(5432|6543)$/.test(port) || /postgres/i.test(text) ? 'postgresql' : 'mysql';
  return `${scheme}://${encodeURIComponent(user)}:${encodeURIComponent(password || '[PASSWORD]')}@${host}${port && `:${port}`}/${encodeURIComponent(database)}`;
}

/** Takes an address out of whatever was pasted, such as a whole command. Passwords with odd signs are fine */
export function readAddress(text: string): Address {
  const one = /\b(postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?)(?:\+\w+)?:\/\/[^\s'"`]+/i;
  const found = one.exec(text.trim()) ?? one.exec(fromParts(text) ?? '');
  if (!found) throw new Trouble('address', /^https?:/i.test(text.trim()) ? 'That is the address of a website. The one for the database begins with postgresql://, mysql:// or mongodb+srv://.' : 'That doesn’t look like the address of a database. It begins with postgresql://, mysql:// or mongodb+srv://.');
  const whole = found[0];
  if (/\[[A-Z_-]*PASSWORD[A-Z_-]*\]|<[a-z_ -]*password[a-z_ -]*>|\*{4,}/i.test(plain(whole))) throw new Trouble('address', 'The password isn’t in it yet. Put your database password where it now says “password”, without the brackets.');
  const scheme = found[1]!.toLowerCase();
  const kind: Kind = scheme.startsWith('mongo') ? 'mongo' : scheme.startsWith('postgres') ? 'postgres' : 'mysql';
  const rest = whole.slice(whole.indexOf('://') + 3);
  const cut = rest.lastIndexOf('@');
  const who = cut < 0 ? '' : rest.slice(0, cut);
  const [, hosts, database = '', query = ''] = /^([^/?#]*)\/?([^?#]*)\??([^#]*)/.exec(rest.slice(cut + 1))!;
  if (!hosts) throw new Trouble('address', 'There is no server in that address.');
  const colon = who.indexOf(':');
  const [user, password] = [plain(colon < 0 ? who : who.slice(0, colon)), colon < 0 ? '' : plain(who.slice(colon + 1))];
  const [, host, port] = /^(\[[^\]]+\]|[^:]*)(?::(\d+))?$/.exec(hosts!.split(',')[0]!) ?? [];
  if (!host) throw new Trouble('address', 'There is no server in that address.');
  const options = Object.fromEntries(new URLSearchParams(query));
  // Whether it is encrypted and who is checked is decided here, and not by what somebody put into an address
  const others = query.split('&').filter((x) => x && !/^(tls|ssl)/i.test(plain(x))).join('&');
  const url = kind === 'mongo' ? `${scheme}://${who ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}@` : ''}${hosts}/${database}${others && `?${others}`}` : '';
  return { kind, host: host.replace(/^\[|\]$/g, ''), port: Number(port) || PORTS[kind], user, password, database: plain(database), options, url, hosts: hosts!.split(',').map((h) => h.replace(/:\d+$/, '').replace(/^\[|\]$/g, '')) };
}

/** On this computer, or in the same house. Everywhere else the way there has to be encrypted */
export function near(host: string): boolean {
  if (/^(localhost|.*\.(localhost|local|lan|internal|test)|[^.:]+)$/i.test(host)) return true;
  if (net.isIPv4(host)) return /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host);
  return net.isIPv6(host) && /^(::1$|f[cd]|fe80)/i.test(host);
}
const wants = (a: Address) => !a.hosts.every(near) || /^(require|verify-ca|verify-full)$/.test(a.options.sslmode ?? '') || /^(true|1|\{.*)$/.test(a.options.tls ?? a.options.ssl ?? '');

/** How the way to it is encrypted. Never without checking who is at the other end */
export function secure(a: Address, trust: Trust | null): tls.ConnectionOptions | null {
  if (!wants(a)) return null;
  return {
    rejectUnauthorized: true, minVersion: 'TLSv1.2',
    ...(trust ? { ca: [trust.pem], allowPartialTrustChain: true } : {}),
    ...(trust?.exact ? { checkServerIdentity: (host: string, cert: tls.PeerCertificate) => (cert.fingerprint256 === trust.print ? undefined : tls.checkServerIdentity(host, cert)) } : {}),
  };
}

export const isCertificate = (e: unknown): boolean => /CERT|SELF_SIGNED|UNABLE_TO_(GET_ISSUER|VERIFY)/.test(String(rootOf(e).code ?? '')) || /self[- ]signed certificate|unable to (verify the first|get (local )?issuer) certificate/i.test(rootOf(e).message);
export function rootOf(e: unknown): Error & { code?: unknown } {
  let x = e as Error & { code?: unknown; cause?: unknown; errors?: unknown[]; reason?: { servers?: Map<string, { error?: Error }> } };
  for (let i = 0; i < 6; i++) {
    const next = x?.errors?.[0] ?? x?.cause ?? (x?.reason?.servers instanceof Map ? [...x.reason.servers.values()].find((s) => s.error)?.error : undefined);
    if (!next || next === x) break;
    x = next as typeof x;
  }
  return x instanceof Error ? x : new Error(String(x));
}

/** Asks a server for its certificate. No name and no password go there: that waits until the person has said yes */
export async function certificateOf(a: Address, ms = 10_000): Promise<Trust> {
  const socket = net.connect({ host: a.host, port: a.port });
  socket.setTimeout(ms, () => socket.destroy(new Error('ETIMEDOUT')));
  try {
    await new Promise<void>((done, no) => { socket.once('connect', done); socket.once('error', no); });
    const answer = () => new Promise<Buffer>((done, no) => { socket.once('data', done); socket.once('error', no); socket.once('close', () => no(new Error('closed'))); });
    if (a.kind === 'postgres') {
      const said = answer();
      socket.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47])); // "do you speak TLS?"
      if ((await said).toString('latin1', 0, 1) !== 'S') throw new Trouble('other', 'This database doesn’t offer an encrypted connection.');
    } else if (a.kind === 'mysql') {
      await answer(); // it speaks first
      const p = Buffer.alloc(36);
      p.writeUIntLE(32, 0, 3);
      p[3] = 1;
      p.writeUInt32LE(0x0008_8a00, 4); // that we speak the usual, and want TLS
      p.writeUInt32LE(2 ** 24, 8);
      p[12] = 45;
      socket.write(p);
    }
    const s = tls.connect({ socket, rejectUnauthorized: false, ...(net.isIP(a.host) ? {} : { servername: a.host }) });
    await new Promise<void>((done, no) => { s.once('secureConnect', done); s.once('error', no); });
    const leaf = s.getPeerCertificate(true);
    let top = leaf;
    while (top.issuerCertificate && top.issuerCertificate.fingerprint256 !== top.fingerprint256) top = top.issuerCertificate;
    s.destroy();
    // MySQL makes itself one that names no address, and a signer for it whose key never leaves that server. Whatever that signed is this very server
    const own = /_Auto_Generated_/.test(String(leaf.subject.CN ?? '')) && /_Auto_Generated_CA_/.test(String(top.subject.CN ?? ''));
    return { pem: `-----BEGIN CERTIFICATE-----\n${top.raw.toString('base64').match(/.{1,64}/g)!.join('\n')}\n-----END CERTIFICATE-----\n`, print: top.fingerprint256, exact: own || top.fingerprint256 === leaf.fingerprint256 };
  } finally {
    socket.destroy();
  }
}

/** What went wrong, for somebody who has never seen a database */
export function explain(e: unknown, a: Address): Trouble {
  if (e instanceof Trouble) return e;
  const x = rootOf(e);
  const code = String(x.code ?? '');
  const says = `${x.message} ${(e as Error)?.message ?? ''}`;
  const is = (...all: string[]) => all.includes(code);
  if (is('28P01', '28000', 'ER_ACCESS_DENIED_ERROR', '18', '8000') || /auth(entication)? fail|bad auth|password authentication|access denied for user|SASL/i.test(says)) return new Trouble('login', 'The database doesn’t accept that name and password. Copy the address again, and check that the password in it is the one of the database.');
  if (/RSA public key/i.test(says)) return new Trouble('address', 'This MySQL takes a password only over an encrypted connection. Put ?ssl=true at the end of the address.');
  if (is('3D000', 'ER_BAD_DB_ERROR', 'ER_NO_DB_ERROR')) return new Trouble('address', 'There is no database of that name on the server. The name is at the end of the address, after the last slash.');
  if (is('ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'ESERVFAIL') || /tenant or user not found/i.test(says)) return new Trouble('offline', 'That server can’t be found. Are you online, and is the whole address there? A free database that slept for long may have to be started again on its website.');
  if (/^db\..+\.supabase\.co$/.test(a.host) && is('ENETUNREACH', 'EHOSTUNREACH', 'ETIMEDOUT', 'EADDRNOTAVAIL', 'ECONNREFUSED')) return new Trouble('address', 'Your network can’t reach this kind of Supabase address. In Supabase, click Connect, choose Session pooler, and paste that address.');
  if (a.kind === 'mongo' && a.host.endsWith('.mongodb.net') && /timed out|ETIMEDOUT|alert|ECONNRESET|closed|selection/i.test(`${code} ${says}`)) return new Trouble('offline', 'MongoDB Atlas doesn’t let this computer in. In Atlas, open Network Access and add your address, or 0.0.0.0/0 if yours changes.');
  if (is('ECONNREFUSED')) return new Trouble('offline', `Nothing answers at ${a.host}. Is the database running, and is the port right?`);
  if (is('ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNRESET', 'EPIPE', 'PROTOCOL_CONNECTION_LOST', 'ENETDOWN') || /time[d ]?.?out|terminated|closed|selection/i.test(says)) return new Trouble('offline', 'The database doesn’t answer. Dockyard tries again by itself.');
  if (is('42501', 'ER_TABLEACCESS_DENIED_ERROR', 'ER_DBACCESS_DENIED_ERROR', '13', '25006', 'ER_OPTION_PREVENTS_STATEMENT')) return new Trouble('rights', 'This user of the database may read but not write, or may not make tables.');
  if (is('53100', '53200', 'ER_DISK_FULL', 'ER_RECORD_FILE_FULL') || /quota|storage limit|size limit|space quota/i.test(says)) return new Trouble('full', 'The database is full, or its free allowance is used up. What you change stays on this computer until there is room.');
  if (is('53300', 'ER_CON_COUNT_ERROR', 'ER_TOO_MANY_USER_CONNECTIONS')) return new Trouble('offline', 'Too many programs use this database at the moment. Dockyard tries again by itself.');
  if (/does not support SSL|not support secure/i.test(says)) return new Trouble('other', 'This database doesn’t offer an encrypted connection, and Dockyard uses none without it over the internet.');
  if (is('ERR_TLS_CERT_ALTNAME_INVALID') || /altnames/i.test(says)) return new Trouble('other', 'The certificate of this server is for another name. Dockyard doesn’t send anything there.');
  return new Trouble('other', `The database said: ${x.message.replace(a.password || '\0', '…').slice(0, 200)}`);
}
