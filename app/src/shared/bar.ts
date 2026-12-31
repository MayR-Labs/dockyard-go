// The bar at the top puts itself in order: what nobody uses fades, and later leaves.

import { type Pin, PINS } from './model.ts';
import { isDayNumber, rec } from './read.ts';

/** Days without use, until a tool fades and until it leaves the bar. Only days on which Dockyard was used count, so nothing is gone after a holiday */
export const FADES = 5;
export const LEAVES = 10;
/** These are there to be looked at, and not to be clicked */
const STAYS: readonly Pin[] = ['notifications'];
/** So many days are remembered */
const KNOWN = 20;

/** For each tool the last day on which it was used */
export type Used = Partial<Record<Pin, number>>;
/** A day as a number, by the clock of the computer */
export const dayNumber = (d: Date): number => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);

/** Somebody is here today. It returns the same list if that is known */
export const hereToday = (days: number[], today: number): number[] => (days.includes(today) ? days : [...days.filter((d) => d < today), today].slice(-KNOWN));

/** How many days it has gone without use */
export const idle = (days: number[], used: number | undefined): number => (used === undefined ? 0 : days.filter((d) => d > used).length);

export function idles(pins: readonly Pin[], used: Used, days: number[]): Used {
  return Object.fromEntries(pins.filter((p) => !STAYS.includes(p)).map((p) => [p, idle(days, used[p])]));
}

/** What stays in the bar, and what leaves it. A tool that was never seen before is as good as used today */
export function tidied(pins: readonly Pin[], used: Used, days: number[], today: number): { pins: Pin[]; gone: Pin[]; used: Used } {
  const known: Used = { ...used };
  for (const p of pins) known[p] ??= today;
  const gone = pins.filter((p) => !STAYS.includes(p) && idle(days, known[p]) >= LEAVES);
  return { pins: pins.filter((p) => !gone.includes(p)), gone, used: known };
}

export const readUsed = (raw: unknown): Used => Object.fromEntries(Object.entries(rec(raw)).filter(([p, d]) => Object.hasOwn(PINS, p) && isDayNumber(d)));
