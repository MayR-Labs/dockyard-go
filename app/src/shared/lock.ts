// The lock of a profile: what is kept of it, and how long somebody who guesses has to wait

import { bool, isId, num, oneOf, rec, str } from './read.ts';

/** Nothing in here tells the PIN: only what is made of it, slowly */
export interface Lock {
  salt: string;
  hash: string;
  /** The same of the recovery key */
  recovery: string;
  /** It has only digits */
  pin: boolean;
  /** Minutes without use before it locks by itself. 0 is never */
  minutes: number;
  /** Guesses that were wrong, and until when no other is taken */
  wrong: number;
  until: number;
}
export const LOCK_AFTER = [1, 5, 15, 60, 0] as const;
export const LEAST = 4;
export const isPin = (text: string) => /^\d+$/.test(text);

const HEX = /^[0-9a-f]{32,128}$/;
export function readLocks(raw: unknown): Record<string, Lock> {
  return Object.fromEntries(Object.entries(rec(raw)).flatMap(([id, x]): [string, Lock][] => {
    const l = rec(x);
    if (!isId(id) || ![l.salt, l.hash, l.recovery].every((h) => HEX.test(str(h, '')))) return [];
    return [[id, { salt: str(l.salt, ''), hash: str(l.hash, ''), recovery: str(l.recovery, ''), pin: bool(l.pin, false), minutes: oneOf(l.minutes as never, LOCK_AFTER, 15), wrong: Math.max(0, Math.trunc(num(l.wrong, 0))), until: num(l.until, 0) }]];
  }));
}

/** Seconds to wait after so many wrong guesses: none for the first four, then half a minute, and twice as long each time */
export const waitAfter = (wrong: number): number => (wrong < 5 ? 0 : Math.min(3600, 30 * 2 ** (wrong - 5)));
