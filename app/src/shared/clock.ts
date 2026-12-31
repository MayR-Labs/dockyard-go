// The time on Home: how it looks, how the date is written, and how much of a day or a year is over

import { bool, list, oneOf, rec } from './read.ts';

export const CLOCKS = [['Digital', 'digital'], ['Analogue', 'analogue'], ['Percent', 'percent'], ['In words', 'words']] as const;
export const DIALS = [['Simple', 'simple'], ['Numbers', 'numbers'], ['Roman', 'roman'], ['Station', 'station'], ['Dots', 'dots'], ['Bold', 'bold']] as const;
export const LETTERS = [['Round', 'round'], ['Thin', 'thin'], ['Classic', 'classic'], ['Typewriter', 'mono']] as const;
export const COLONS = [['Still', 'still'], ['Fades', 'fade'], ['Grows', 'grow']] as const;
export const SWEEPS = [['Jumps', 'jump'], ['Glides', 'glide']] as const;
export const PARTS = [['Number', 'number'], ['Ring', 'ring'], ['Circle', 'circle']] as const;
export const SIZES = [['Small', 'small'], ['Usual', 'usual'], ['Large', 'large']] as const;
export const DATES = [['Thursday 31 December', 'long'], ['Thu 31 Dec 2026', 'short'], ['31/12/2026', 'day'], ['12/31/2026', 'month'], ['2026-12-31', 'iso'], ['Week and day of the year', 'week'], ['None', 'none']] as const;
export const SPANS = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' } as const;

export type Dial = (typeof DIALS)[number][1];
export type Span = keyof typeof SPANS;
export interface Clock {
  kind: (typeof CLOCKS)[number][1];
  /** With 12 hours */
  ampm: boolean;
  seconds: boolean;
  /** What the sign between hours and minutes does */
  colon: (typeof COLONS)[number][1];
  /** How the second hand moves */
  sweep: (typeof SWEEPS)[number][1];
  /** How the percentage looks */
  part: (typeof PARTS)[number][1];
  dial: Dial;
  letters: (typeof LETTERS)[number][1];
  size: (typeof SIZES)[number][1];
  date: (typeof DATES)[number][1];
  /** Of what Home says how much is over */
  spans: Span[];
}
export const newClock = (): Clock => ({ kind: 'digital', ampm: false, seconds: false, colon: 'still', sweep: 'jump', part: 'number', dial: 'simple', letters: 'round', size: 'usual', date: 'long', spans: ['day', 'week', 'month', 'year'] });

const ids = <T extends string>(all: readonly (readonly [string, T])[]): T[] => all.map((x) => x[1]);
export function readClock(raw: unknown, was: Clock): Clock {
  const c = rec(raw);
  return {
    kind: oneOf(c.kind, ids(CLOCKS), was.kind), ampm: bool(c.ampm, was.ampm), seconds: bool(c.seconds, was.seconds), 
    // Until 0.10 it was only on or off
    colon: oneOf(c.colon, ids(COLONS), typeof c.blink === 'boolean' ? (c.blink ? 'fade' : 'still') : was.colon), sweep: oneOf(c.sweep, ids(SWEEPS), was.sweep), part: oneOf(c.part, ids(PARTS), was.part),
    dial: oneOf(c.dial, ids(DIALS), was.dial), letters: oneOf(c.letters, ids(LETTERS), was.letters), size: oneOf(c.size, ids(SIZES), was.size), date: oneOf(c.date, ids(DATES), was.date),
    spans: Array.isArray(c.spans) ? (Object.keys(SPANS) as Span[]).filter((s) => list(c.spans).includes(s)) : was.spans,
  };
}

const two = (n: number) => String(n).padStart(2, '0');
export interface Figures { hours: string; minutes: string; seconds: string; half: 'AM' | 'PM' }
export function figures(d: Date, h24: boolean): Figures {
  const h = d.getHours();
  return { hours: h24 ? two(h) : String(h % 12 || 12), minutes: two(d.getMinutes()), seconds: two(d.getSeconds()), half: h < 12 ? 'AM' : 'PM' };
}

/** Where the hands stand, in degrees */
export const hands = (d: Date) => ({ hour: (d.getHours() % 12) * 30 + d.getMinutes() / 2, minute: d.getMinutes() * 6 + d.getSeconds() / 10, second: d.getSeconds() * 6 });

const NUMBERS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const PAST = ['', 'five', 'ten', 'quarter', 'twenty', 'twenty-five', 'half'];
/** To the nearest five minutes, as people say it: “twenty to four” */
export function inSpeech(d: Date): string {
  const five = Math.round((d.getMinutes() + d.getSeconds() / 60) / 5);
  const next = five > 6;
  const hour = NUMBERS[(d.getHours() + (next ? 1 : 0)) % 12]!;
  if (five === 0 || five === 12) return `${hour} o’clock`;
  return `${PAST[next ? 12 - five : five]} ${next ? 'to' : 'past'} ${hour}`;
}

const startOf = (d: Date, span: Span, on = 0): Date => {
  const [y, m, n] = [d.getFullYear(), d.getMonth(), d.getDate()];
  if (span === 'day') return new Date(y, m, n + on);
  if (span === 'week') return new Date(y, m, n - ((d.getDay() + 6) % 7) + on * 7); // it begins on Monday
  return span === 'month' ? new Date(y, m + on, 1) : new Date(y + on, 0, 1);
};
/** How much of it is over, from 0 to 1. A day on which the clocks change is an hour longer or shorter */
export function partOf(d: Date, span: Span): number {
  const [from, to] = [startOf(d, span).getTime(), startOf(d, span, 1).getTime()];
  return Math.min(1, Math.max(0, (d.getTime() - from) / (to - from)));
}
/** It says 100 only when it is over */
export const percent = (part: number, digits = 0): string => (Math.floor(part * 100 * 10 ** digits + 1e-9) / 10 ** digits).toFixed(digits);

export const dayOfYear = (d: Date): number => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 86_400_000) + 1;
/** As ISO counts them: the week belongs to the year that its Thursday is in */
export function weekOf(d: Date): number {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4 - (d.getDay() || 7));
  return Math.ceil(dayOfYear(t) / 7);
}
export function dateText(d: Date, as: Clock['date']): string {
  const [y, m, n] = [String(d.getFullYear()), two(d.getMonth() + 1), two(d.getDate())];
  switch (as) {
    case 'long': return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    case 'short': return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '');
    case 'day': return `${n}/${m}/${y}`;
    case 'month': return `${m}/${n}/${y}`;
    case 'iso': return `${y}-${m}-${n}`;
    case 'week': return `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, week ${weekOf(d)}, day ${dayOfYear(d)}`;
    case 'none': return '';
  }
}
