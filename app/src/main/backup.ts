import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';

// The file: DOCKYARD-BACKUP and a 1, 16 bytes of salt, 12 of nonce, 16 to check it with, and then
// the rest, which is gzipped JSON under AES-256-GCM. Its key is made of the password by scrypt, slowly,
// so that guessing takes long. docs/backup.md says it too, so that anybody can open their own.
const HEAD = Buffer.from('DOCKYARD-BACKUP\x01', 'latin1');
const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 2 ** 20 };
export const SHORTEST = 10;

export const keyOf = (password: string, salt: Buffer) => new Promise<Buffer>((done, no) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : done(k))));

export const newSalt = (): Buffer => randomBytes(16);
export async function seal(what: unknown, password: string): Promise<Buffer> { const salt = newSalt(); return sealWith(what, { key: await keyOf(password, salt), salt }); }
/** With a key that was made before, for the backups that make themselves. The password opens them as it opens all others */
export async function sealWith(what: unknown, { key, salt }: { key: Buffer; salt: Buffer }): Promise<Buffer> {
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, nonce).setAAD(HEAD);
  const inside = Buffer.concat([c.update(await promisify(gzip)(JSON.stringify(what))), c.final()]);
  return Buffer.concat([HEAD, salt, nonce, c.getAuthTag(), inside]);
}

export class NotABackup extends Error {}
export class WrongPassword extends Error {}

export const unseal = (file: Uint8Array, password: string): Promise<unknown> => unsealWith(file, (salt) => keyOf(password, salt));
export async function unsealWith(file: Uint8Array, find: (salt: Buffer) => Promise<Buffer> | Buffer): Promise<unknown> {
  const all = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  const from = HEAD.length;
  if (all.length < from + 45 || !all.subarray(0, from - 1).equals(HEAD.subarray(0, -1))) throw new NotABackup('This is not a backup of Dockyard.');
  if (all[from - 1] !== 1) throw new NotABackup('This backup was made by a newer Dockyard. Update this one first.');
  const part = (at: number, n: number) => all.subarray(from + at, from + at + n);
  const d = createDecipheriv('aes-256-gcm', await find(part(0, 16)), part(16, 12), { authTagLength: 16 }).setAAD(HEAD).setAuthTag(part(28, 16));
  let inside: Buffer;
  try {
    inside = Buffer.concat([d.update(all.subarray(from + 44)), d.final()]);
  } catch {
    throw new WrongPassword('That is not its password, or the file is damaged.');
  }
  return JSON.parse((await promisify(gunzip)(inside)).toString('utf8'));
}
