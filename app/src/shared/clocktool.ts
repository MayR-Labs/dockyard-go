// The clock: what the stopwatch and the alarms know. The timer is in count.ts, the Pomodoro in timer.ts, and the time elsewhere in zones.ts

import type { Tool } from './model.ts';
import { cleanName, list, num, oneOf, rec, str } from './read.ts';
import { SOUNDS, type Sound } from './timer.ts';

export const PARTS = { timer: 'Pomodoro', count: 'Timer', watch: 'Stopwatch', alarm: 'Alarm', world: 'World clock' } as const;
export type Part = keyof typeof PARTS;
export const isPart = (x: unknown): x is Part => typeof x === 'string' && Object.hasOwn(PARTS, x);
/** Two of them were tools of their own before, and can still be put away by themselves */
export const partsOf = (off: readonly Tool[]): Part[] => (Object.keys(PARTS) as Part[]).filter((p) => !(p === 'timer' || p === 'count') || !off.includes(p));

// ---------- the stopwatch ----------

export interface Watch { /** Since when it runs, or null while it stands still */ from: number | null; /** What it had before that, in milliseconds */ had: number; /** How far it was at each lap */ laps: number[] }
export const MOST_LAPS = 999;
export const watched = (w: Watch, now: number): number => w.had + (w.from === null ? 0 : Math.max(0, now - w.from));
export const flipped = (w: Watch | null, now: number): Watch => (!w ? { from: now, had: 0, laps: [] } : w.from === null ? { ...w, from: now } : { ...w, from: null, had: watched(w, now) });
export const lapped = (w: Watch, now: number): Watch => (w.from === null || w.laps.length >= MOST_LAPS ? w : { ...w, laps: [...w.laps, watched(w, now)] });
/** 00:07.42, 1:05:09.00. The hundredths are cut and not rounded, as on any stopwatch */
export function watchText(ms: number, fine = true): string {
  const n = Math.floor(ms / 10);
  const two = (x: number) => String(x).padStart(2, '0');
  const [h, m, s] = [Math.floor(n / 360_000), Math.floor(n / 6000) % 60, Math.floor(n / 100) % 60];
  return `${h ? `${h}:` : ''}${two(m)}:${two(s)}${fine ? `.${two(n % 100)}` : ''}`;
}
/** Each lap: how long it took, and the whole time at its end */
export const lapsOf = (w: Watch): { took: number; at: number }[] => w.laps.map((at, i) => ({ at, took: at - (w.laps[i - 1] ?? 0) }));
/** For a spreadsheet or a message */
export const lapsText = (w: Watch): string => ['Lap\tTime\tTotal', ...lapsOf(w).map((l, i) => `${i + 1}\t${watchText(l.took)}\t${watchText(l.at)}`)].join('\n');
export function readWatch(raw: unknown, now: number): Watch | null {
  const w = rec(raw);
  const from = typeof w.from === 'number' && w.from > 0 && w.from <= now ? w.from : null;
  const had = Math.max(0, num(w.had, 0));
  if (from === null && !had) return null;
  return { from, had, laps: list(w.laps).filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0).slice(0, MOST_LAPS) };
}

// ---------- alarms ----------

export interface Alarm {
  id: string;
  hour: number;
  minute: number;
  /** The days of the week on which it repeats, Sunday is 0. Without any it rings once */
  days: number[];
  name: string;
  sound: Sound;
  on: boolean;
  /** It waits since then. Each of its times after that either rang or was missed */
  from: number;
  /** Snoozed until then */
  again: number | null;
  /** It rang for this moment, and nobody has stopped it */
  rang: number | null;
  /** The last one that could not ring, and how many there were */
  missed: { at: number; n: number } | null;
}
export const MOST_ALARMS = 50;
export const SNOOZE = 10 * 60_000;
/** So late it may still ring. After that it is said, and doesn't ring as if it were now */
export const GRACE = 2 * 60_000;

/** By the clock on the wall, so it stays at 7:00 when the clocks change or the computer is in another country */
export function nextOf(a: Pick<Alarm, 'hour' | 'minute' | 'days'>, after: number): number {
  const d = new Date(after);
  for (let i = 0; i < 8; i++) {
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, a.hour, a.minute);
    if (at.getTime() > after && (!a.days.length || a.days.includes(at.getDay()))) return at.getTime();
  }
  return after + 7 * 86_400_000; // can't be
}
/** When it makes a sound next */
export const ringsAt = (a: Alarm): number | null => (a.again ?? (a.on ? nextOf(a, a.from) : null));

/** What has come since the last look. Null if nothing has */
export function looked(a: Alarm, now: number): { alarm: Alarm; rings: boolean; missed: boolean } | null {
  const times: number[] = [];
  if (a.on) for (let at = nextOf(a, a.from); at <= now && times.length < 1000; at = nextOf(a, at)) { times.push(at); if (!a.days.length) break; }
  const on = a.on && !(times.length && !a.days.length);
  const snoozed = a.again !== null && a.again <= now;
  if (snoozed) times.push(a.again!);
  if (!times.length) return null;
  times.sort((x, y) => x - y);
  const last = times.at(-1)!;
  const rings = now - last < GRACE;
  const late = rings ? times.slice(0, -1) : times;
  return {
    alarm: { ...a, on, from: now, again: snoozed ? null : a.again, rang: rings ? last : null, missed: late.length ? { at: late.at(-1)!, n: late.length + (a.missed?.n ?? 0) } : a.missed },
    rings, missed: late.length > 0,
  };
}

const whole = (x: unknown, most: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= most;
/** What somebody wrote of one. Null if there is no time in it */
export function alarmFrom(raw: unknown, id: string, now: number): Alarm | null {
  const a = rec(raw);
  if (!whole(a.hour, 23) || !whole(a.minute, 59)) return null;
  return { id, hour: a.hour as number, minute: a.minute as number, days: [...new Set(list(a.days).filter((d): d is number => whole(d, 6)))].sort(), name: cleanName(str(a.name, ''), '', 60), sound: oneOf(a.sound, SOUNDS.map((s) => s[1]), 'bell'), on: true, from: now, again: null, rang: null, missed: null };
}
const moment = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
/** From the file. What still rang when Dockyard ended was not heard */
export function readAlarms(raw: unknown, now: number): Alarm[] {
  const seen = new Set<string>();
  return list(rec(raw).all).slice(0, MOST_ALARMS).flatMap((x) => {
    const r = rec(x);
    const id = str(r.id, '');
    const a = /^[\w-]{1,40}$/.test(id) && !seen.has(id) ? alarmFrom(x, id, now) : null;
    if (!a) return [];
    seen.add(id);
    const [rang, m, n] = [moment(r.rang), moment(rec(r.missed).at), num(rec(r.missed).n, 1)];
    return [{ ...a, on: r.on === true, from: Math.min(now, moment(r.from) ?? now), again: moment(r.again), missed: rang ? { at: rang, n: 1 + (m ? n : 0) } : m ? { at: m, n } : null }];
  });
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEK: readonly (readonly [number, string])[] = [1, 2, 3, 4, 5, 6, 0].map((d) => [d, DAYS[d]!]);
export const clockText = (hour: number, minute: number): string => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
export function daysText(days: readonly number[]): string {
  if (!days.length) return 'Once';
  if (days.length === 7) return 'Every day';
  const is = [...days].sort().join('');
  if (is === '12345') return 'On weekdays';
  if (is === '06') return 'At the weekend';
  return WEEK.filter(([d]) => days.includes(d)).map(([, name]) => (days.length === 1 ? `Every ${name}` : name.slice(0, 3))).join(', ');
}
/** “07:00 today”, “07:00 on Monday”, “07:00 on 3 May”. `now` is where it is seen from */
export function whenText(at: number, now: number): string {
  const [d, n] = [new Date(at), new Date(now)];
  const apart = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime()) / 86_400_000);
  const day = apart === 0 ? 'today' : apart === 1 ? 'tomorrow' : apart === -1 ? 'yesterday' : Math.abs(apart) < 7 ? `on ${DAYS[d.getDay()]}` : `on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  return `${clockText(d.getHours(), d.getMinutes())} ${day}`;
}
export const missedText = (m: { at: number; n: number }, now: number): string => `${whenText(m.at, now)}${m.n > 1 ? `, and ${m.n - 1} more before that` : ''}`;
