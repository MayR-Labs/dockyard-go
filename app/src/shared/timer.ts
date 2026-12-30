// The rounds of a Pomodoro: work, a short break, and after some of them a long one

import { bool, num, oneOf, rec, within } from './read.ts';

export const SOUNDS = [['Bell', 'bell'], ['Chime', 'chime'], ['Marimba', 'marimba'], ['Beeps', 'beeps'], ['None', 'none']] as const;
export type Sound = (typeof SOUNDS)[number][1];

export interface Rules {
  /** In minutes */
  work: number;
  short: number;
  long: number;
  /** How many rounds of work come before the long break */
  rounds: number;
  /** The next part starts by itself */
  auto: boolean;
  /** Focus mode is on while a round of work runs */
  focus: boolean;
  sound: Sound;
  /** 0 to 100 */
  volume: number;
}

export type Phase = 'work' | 'short' | 'long';
export interface Run {
  phase: Phase;
  /** Which round of work it is, or which one the break came after */
  round: number;
  /** All of it, and what is left while it stands still, in milliseconds */
  total: number;
  left: number;
  /** When it is over, while it runs */
  ends: number | null;
}

const MINUTE = 60_000;
export const USUAL_RULES: Rules = { work: 25, short: 5, long: 15, rounds: 4, auto: false, focus: true, sound: 'bell', volume: 60 };
export const READY: readonly (readonly [string, Pick<Rules, 'work' | 'short' | 'long' | 'rounds'>])[] = [
  ['25 and 5', { work: 25, short: 5, long: 15, rounds: 4 }],
  ['50 and 10', { work: 50, short: 10, long: 30, rounds: 3 }],
  ['90 and 20', { work: 90, short: 20, long: 30, rounds: 2 }],
];

const whole = (v: unknown, min: number, max: number, or: number) => Math.round(within(v, min, max, or));
export function readRules(raw: unknown, was: Rules): Rules {
  const r = rec(raw);
  return {
    work: whole(r.work, 1, 240, was.work), short: whole(r.short, 1, 120, was.short), long: whole(r.long, 1, 240, was.long), rounds: whole(r.rounds, 1, 12, was.rounds),
    auto: bool(r.auto, was.auto), focus: bool(r.focus, was.focus), sound: oneOf(r.sound, SOUNDS.map((s) => s[1]), was.sound), volume: whole(r.volume, 0, 100, was.volume),
  };
}

const part = (phase: Phase, round: number, rules: Rules): Run => ({ phase, round, total: rules[phase] * MINUTE, left: rules[phase] * MINUTE, ends: null });
export const firstRun = (rules: Rules) => part('work', 1, rules);

export const leftOf = (r: Run, now: number) => (r.ends === null ? r.left : Math.max(0, r.ends - now));
export const started = (r: Run, now: number): Run => (r.ends === null ? { ...r, ends: now + r.left } : r);
export const paused = (r: Run, now: number): Run => ({ ...r, left: leftOf(r, now), ends: null });

/** What comes after this part. It stands still until it is started. */
export function nextRun(r: Run, rules: Rules): Run {
  if (r.phase === 'work') return part(r.round >= rules.rounds ? 'long' : 'short', r.round, rules);
  return part('work', r.phase === 'long' ? 1 : r.round + 1, rules);
}

/** New lengths count at once for a part that hasn't begun */
export const adjusted = (r: Run, rules: Rules): Run => (r.ends === null && r.left === r.total ? part(r.phase, r.round, rules) : r);

export const PHASES: Record<Phase, string> = { work: 'Focus', short: 'Short break', long: 'Long break' };

export function countdown(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- the minutes of every day ----------

export type Days = Record<string, number>;
export function readDays(raw: unknown): Days {
  const all = Object.entries(rec(raw)).filter(([d, n]) => /^\d{4}-\d\d-\d\d$/.test(d) && num(n, 0) > 0).map(([d, n]): [string, number] => [d, Math.min(1440, Math.round(n as number))]);
  return Object.fromEntries(all.sort((a, b) => a[0].localeCompare(b[0])).slice(-400));
}
export const inHours = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
