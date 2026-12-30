import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';

// The file: DOCKYARD-BACKUP and a 1, 16 bytes of salt, 12 of nonce, 16 to check it with, and then
// the rest, which is gzipped JSON under AES-256-GCM. Its key is made of the password by scrypt, slowly,
// so that guessing takes long. docs/backup.md says it too, so that anybody can open their own.
const HEAD = Buffer.from('DOCKYARD-BACKUP\x01', 'latin1');
const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 2 ** 20 };
export const SHORTEST = 10;

const key = (password: string, salt: Buffer) => new Promise<Buffer>((done, no) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : done(k))));

export async function seal(what: unknown, password: string): Promise<Buffer> {
  const [salt, nonce] = [randomBytes(16), randomBytes(12)];
  const c = createCipheriv('aes-256-gcm', await key(password, salt), nonce).setAAD(HEAD);
  const inside = Buffer.concat([c.update(await promisify(gzip)(JSON.stringify(what))), c.final()]);
  return Buffer.concat([HEAD, salt, nonce, c.getAuthTag(), inside]);
}

export class NotABackup extends Error {}
export class WrongPassword extends Error {}

export async function unseal(file: Uint8Array, password: string): Promise<unknown> {
  const all = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  const from = HEAD.length;
  if (all.length < from + 45 || !all.subarray(0, from - 1).equals(HEAD.subarray(0, -1))) throw new NotABackup('This is not a backup of Dockyard.');
  if (all[from - 1] !== 1) throw new NotABackup('This backup was made by a newer Dockyard. Update this one first.');
  const part = (at: number, n: number) => all.subarray(from + at, from + at + n);
  const d = createDecipheriv('aes-256-gcm', await key(password, part(0, 16)), part(16, 12), { authTagLength: 16 }).setAAD(HEAD).setAuthTag(part(28, 16));
  let inside: Buffer;
  try {
    inside = Buffer.concat([d.update(all.subarray(from + 44)), d.final()]);
  } catch {
    throw new WrongPassword('That is not its password, or the file is damaged.');
  }
  return JSON.parse((await promisify(gunzip)(inside)).toString('utf8'));
}
