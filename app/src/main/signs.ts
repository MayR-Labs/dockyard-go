import { cleanName, newId } from '../shared/read.ts';
import { type Ink, LEAST_SIGN, MOST_SIGNS, readInk, type Safe, type Signature } from '../shared/signs.ts';
import { KDF, padded, readHint, tells, unpadded, unwrap, wrap, WrongKey } from './sync/crypto.ts';

// A signature is locked the way the key of the sync is: with a key made of its password, slowly, and AES-256-GCM.
// There is no recovery key. Whoever forgets the password draws it again.

const place = (id: string) => `signature-${id}`; // so that one can't be put in the place of another

async function shut(id: string, ink: Ink, password: string, hint: string): Promise<Safe> {
  if (password.length < LEAST_SIGN) throw new Error(`Use at least ${LEAST_SIGN} characters.`);
  if (tells(readHint(hint), password)) throw new Error('The hint gives the password away. The hint isn’t locked.');
  const w = await wrap(padded(Buffer.from(JSON.stringify(ink), 'utf8')), password, place(id), 1);
  return { hint: readHint(hint), salt: w.salt.toString('base64'), kdf: { N: w.kdf.N, r: w.kdf.r, p: w.kdf.p }, body: w.key.toString('base64') };
}

export async function lockSign(name: string, raw: unknown, password: string, hint: string, now = Date.now()): Promise<Signature> {
  const ink = readInk(raw);
  if (!ink) throw new Error('That signature can’t be kept. If it is a photo, it may be too large.');
  const id = newId();
  return { id, name: cleanName(name, 'My signature'), at: now, safe: await shut(id, ink, password, hint) };
}
export async function openSign(s: Signature, password: string): Promise<Ink> {
  const { salt, kdf, body } = s.safe;
  const ink = await unwrap({ salt: Buffer.from(salt, 'base64'), kdf: { ...KDF, ...kdf }, key: Buffer.from(body, 'base64') }, password, place(s.id), 1)
    .then((b) => readInk(JSON.parse(unpadded(b).toString('utf8'))), (e: unknown) => { throw e instanceof WrongKey ? new Error('That isn’t its password.') : e; });
  if (!ink) throw new Error('It is damaged. Delete it and draw it again.');
  return ink;
}
export const relockSign = async (s: Signature, old: string, password: string, hint: string): Promise<Signature> => ({ ...s, safe: await shut(s.id, await openSign(s, old), password, hint) });
export const room = (all: Signature[]): void => { if (all.length >= MOST_SIGNS) throw new Error(`There is room for ${MOST_SIGNS} signatures. Delete one first.`); };
