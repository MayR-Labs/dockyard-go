// Signatures that are kept for the next PDF. Each is locked with a password of its own, so what is kept here, and
// what goes to other computers, is only its name, its hint and something that nobody can read.

import { cleanName, isId, list, num, rec, str } from './read.ts';

export type Point = [number, number];
/** A signature as it goes on a page: drawn by hand, or cut out of a photo */
export type Ink = { kind: 'ink'; strokes: Point[][] } | { kind: 'image'; src: string; w: number; h: number };
/** All that belongs to one password, changed together or not at all */
export interface Safe { hint: string; salt: string; kdf: { N: number; r: number; p: number }; body: string }
export interface Signature { id: string; name: string; at: number; safe: Safe }
/** What a window may know before the password */
export type SignatureView = Pick<Signature, 'id' | 'name' | 'at'> & { hint: string };

export const LEAST_SIGN = 8;
export const MOST_SIGNS = 20;
/** Letters of a photo that is kept. Enough for any handwriting, and light for the sync */
export const MOST_PHOTO = 500_000;
/** Letters of a locked one */
const LONGEST = 3_000_000;

export function readSigns(raw: unknown): Signature[] {
  const seen = new Set<string>();
  return list(raw).flatMap((x): Signature[] => {
    const s = rec(x);
    const safe = rec(s.safe);
    const k = rec(safe.kdf);
    const body = str(safe.body, '');
    if (!isId(s.id) || seen.has(s.id) || !body || body.length > LONGEST || !str(safe.salt, '')) return [];
    seen.add(s.id);
    return [{ id: s.id, name: cleanName(str(s.name, ''), 'Signature'), at: num(s.at, 0), safe: { hint: str(safe.hint, '').slice(0, 120), salt: str(safe.salt, '').slice(0, 100), kdf: { N: num(k.N, 0), r: num(k.r, 0), p: num(k.p, 0) }, body } }];
  }).slice(0, MOST_SIGNS);
}
export const viewOf = (s: Signature): SignatureView => ({ id: s.id, name: s.name, at: s.at, hint: s.safe.hint });

/** It comes from a window, or out of a lock that somebody else may have made */
export function readInk(raw: unknown): Ink | null {
  const i = rec(raw);
  if (i.kind === 'image') {
    const [src, w, h] = [str(i.src, ''), num(i.w, 0), num(i.h, 0)];
    return src.length <= 2_000_000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src) && w > 0 && h > 0 ? { kind: 'image', src, w, h } : null;
  }
  if (i.kind !== 'ink') return null;
  const strokes = list(i.strokes).slice(0, 2000).map((s) => list(s).slice(0, 20_000).filter((p): p is Point => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n)))).filter((s) => s.length > 0);
  return strokes.length ? { kind: 'ink', strokes } : null;
}
