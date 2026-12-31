import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';

// How the database is kept from reading anything. docs/sync.md says it too.
//
// One key of 32 random bytes, made on the first computer, locks every record. It never goes to the
// database as it is: only locked, once with a key made of the password and once with the recovery key.
// Nothing about the password itself is kept, not even a hash.

export interface Kdf { name: 'scrypt'; N: number; r: number; p: number }
export const KDF: Kdf = { name: 'scrypt', N: 2 ** 17, r: 8, p: 1 };
export class WrongKey extends Error {}

export const lock = (key: Buffer, what: Buffer, about: string): Buffer => {
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, nonce).setAAD(Buffer.from(about, 'utf8'));
  const inside = Buffer.concat([c.update(what), c.final()]);
  return Buffer.concat([Buffer.from([1]), nonce, c.getAuthTag(), inside]);
};
export const open = (key: Buffer, all: Buffer, about: string): Buffer => {
  if (all.length < 29 || all[0] !== 1) throw new WrongKey('It is locked in a way that this Dockyard doesn’t know.');
  const d = createDecipheriv('aes-256-gcm', key, all.subarray(1, 13), { authTagLength: 16 }).setAAD(Buffer.from(about, 'utf8')).setAuthTag(all.subarray(13, 29));
  try {
    return Buffer.concat([d.update(all.subarray(29)), d.final()]);
  } catch {
    throw new WrongKey('That key doesn’t open it.');
  }
};
export const derive = (key: Buffer, what: string): Buffer => Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), `dockyard-sync ${what}`, 32));

// ---------- the key, and who can open it ----------

export const newKey = (): Buffer => randomBytes(32);

async function fromPassword(password: string, salt: Buffer, k: Kdf): Promise<Buffer> {
  // The database says how it was made. One that lies must not be able to stop the computer, or to make guessing cheap
  if (k.name !== 'scrypt' || !Number.isInteger(Math.log2(k.N)) || k.N < 2 ** 15 || k.N > 2 ** 20 || k.r !== 8 || !(k.p >= 1 && k.p <= 4)) throw new WrongKey('The database asks for a kind of key that this Dockyard doesn’t know.');
  return promisify<string, Buffer, number, object, Buffer>(scrypt)(password.normalize('NFKC'), salt, 32, { N: k.N, r: k.r, p: k.p, maxmem: 256 * k.N * k.r });
}
const about = (vault: string, epoch: number, by: string) => `dockyard-key|${vault}|${epoch}|${by}`;

export interface Wrapped { salt: Buffer; kdf: Kdf; key: Buffer }
export async function wrap(key: Buffer, password: string, vault: string, epoch: number, kdf = KDF): Promise<Wrapped> {
  const salt = randomBytes(16);
  return { salt, kdf, key: lock(await fromPassword(password, salt, kdf), key, about(vault, epoch, 'password')) };
}
export const unwrap = async (w: Wrapped, password: string, vault: string, epoch: number): Promise<Buffer> => open(await fromPassword(password, w.salt, w.kdf), w.key, about(vault, epoch, 'password'));

// Without letters that look like others: no I, L, O and U
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 160 random bits, in eight groups of four */
export function newRecovery(): string {
  const bits = [...randomBytes(20)].map((b) => b.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{5}/g)!.map((b) => LETTERS[Number.parseInt(b, 2)]).join('').match(/.{4}/g)!.join('-');
}
/** However somebody types it. Null if it can't be one */
export function readRecovery(text: string): Buffer | null {
  const all = text.toUpperCase().replace(/[\s\-–—]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (all.length !== 32 || [...all].some((c) => !LETTERS.includes(c))) return null;
  const bits = [...all].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => Number.parseInt(b, 2)));
}
const recoveryKey = (code: string) => { const b = readRecovery(code); if (!b) throw new WrongKey('That isn’t a recovery key.'); return derive(b, 'recovery'); };
export const wrapRecovery = (key: Buffer, code: string, vault: string, epoch: number): Buffer => lock(recoveryKey(code), key, about(vault, epoch, 'recovery'));
export const unwrapRecovery = (wrapped: Buffer, code: string, vault: string, epoch: number): Buffer => open(recoveryKey(code), wrapped, about(vault, epoch, 'recovery'));

export const readHint = (h: unknown): string => (typeof h === 'string' ? h.replace(/\s+/g, ' ').trim().slice(0, 120) : '');
/** A hint is for everyone who can read the database, so it can't have the password in it */
export function tells(hint: string, password: string): boolean {
  const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const [h, p] = [plain(hint), plain(password)];
  return h.length > 0 && (h.includes(p) || (h.length >= 4 && p.includes(h)));
}

// ---------- records ----------

/** Short things all look equally long, and long ones say only about how long they are */
export function padded(b: Buffer): Buffer {
  const n = b.length + 4;
  let size = 256;
  if (n > size) {
    const e = Math.floor(Math.log2(n));
    const step = 2 ** Math.max(0, e - Math.floor(Math.log2(e)) - 1);
    size = Math.ceil(n / step) * step;
  }
  const out = Buffer.alloc(size);
  out.writeUInt32BE(b.length);
  b.copy(out, 4);
  return out;
}
export const unpadded = (b: Buffer): Buffer => { const n = b.readUInt32BE(); if (n > b.length - 4) throw new WrongKey('It is damaged.'); return b.subarray(4, 4 + n); };

/** Locks and opens records of one vault */
export class Box {
  readonly #body: Buffer;
  readonly #name: Buffer;
  readonly #where: string;
  constructor(key: Buffer, vault: string, epoch: number) {
    this.#body = derive(key, 'records');
    this.#name = derive(key, 'names');
    this.#where = `dockyard-record|${vault}|${epoch}`;
  }
  /** What a record is called in the database. It says nothing about what it is */
  name(key: string): string { return createHmac('sha256', this.#name).update(key).digest('base64url').slice(0, 27); }
  /** A record is bound to its name and its number, so the database can't put one in the place of another */
  seal(name: string, rev: number, what: unknown): Buffer { return lock(this.#body, padded(gzipSync(JSON.stringify(what))), `${this.#where}|${name}|${rev}`); }
  open(name: string, rev: number, body: Buffer): unknown { return JSON.parse(gunzipSync(unpadded(open(this.#body, body, `${this.#where}|${name}|${rev}`)), { maxOutputLength: 32 * 2 ** 20 }).toString('utf8')); }
}
