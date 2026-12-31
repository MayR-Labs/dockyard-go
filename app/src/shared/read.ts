// Reading what may be anything: a file that somebody changed, or a message

export const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
export const str = (v: unknown, or: string) => (typeof v === 'string' ? v : or);
export const bool = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);
export const num = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
export const within = (v: unknown, min: number, max: number, or: number) => Math.max(min, Math.min(max, num(v, or)));
export const oneOf = <T>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const color = (v: unknown) => (isColor(v) ? v : '#26323a');

/** A small picture that somebody chose as an icon */
export const isArt = (v: unknown): v is string => typeof v === 'string' && v.length <= 80_000 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
export const art = (v: unknown): string | null => (isArt(v) ? v : null);

export function newId(): string {
  return crypto.randomUUID().replaceAll('-', '').slice(0, 12);
}
/** It becomes the name of a folder, so it can't be just anything */
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{6,32}$/.test(v);
export const id = (v: unknown) => (isId(v) ? v : newId());

export function cleanName(text: string, fallback: string, max = 40): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max).trim() || fallback;
}
/** A day, counted from 1970. A clock may be wrong, but not by centuries */
export const isDayNumber = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0 && (x as number) < 100_000;
