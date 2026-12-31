// A plain timer: so long, and then it rings. The Pomodoro, with its rounds, is in timer.ts

import { cleanName, num, rec, str } from './read.ts';

export interface Count {
  /** All of it, and what is left while it stands still, in milliseconds */
  total: number;
  left: number;
  /** When it is over, while it runs */
  ends: number | null;
  /** What it is for, if they said so */
  name: string;
  /** It rang, and nobody has put it away yet */
  over: boolean;
}

const [SECOND, MINUTE, HOUR] = [1000, 60_000, 3_600_000];
export const LONGEST = 24 * HOUR;
/** What is one click away */
export const LENGTHS: readonly (readonly [string, number])[] = [['5 min', 5], ['10 min', 10], ['15 min', 15], ['20 min', 20], ['30 min', 30], ['45 min', 45], ['1 hour', 60], ['1½ hours', 90], ['2 hours', 120]].map(([t, n]) => [t as string, (n as number) * MINUTE]);

const fits = (ms: number): number | null => (ms >= SECOND && ms <= LONGEST ? Math.round(ms) : null);
/** “1h 30m”, “90”, “1:30”, “half an hour”, “45 min”. A number alone is minutes */
export function lengthFrom(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/½/g, '.5').replace(/\bhalf an? hour\b/g, '30 min').replace(/\b(an?|one) (hour|minute)\b/g, '1 $2').replace(/\b(hours?) and a half\b/g, '$1 30 min').replace(/,(?=\d)/g, '.').replace(/\band\b|,/g, ' ').trim();
  if (/^\d*\.?\d+$/.test(t)) return fits(Number(t) * MINUTE);
  const clock = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(t);
  if (clock) return fits(Number(clock[1]) * HOUR + Number(clock[2]) * MINUTE + Number(clock[3] ?? 0) * SECOND);
  let all = 0;
  let last = 0;
  const rest = t.replace(/(\d*\.?\d+)\s*(h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)(?![a-z])/g, (_, n: string, unit: string) => {
    last = unit.startsWith('h') ? HOUR : unit.startsWith('m') ? MINUTE : SECOND;
    all += Number(n) * last;
    return ' ';
  }).trim();
  if (/^\d+$/.test(rest) && last === HOUR) return fits(all + Number(rest) * MINUTE); // 1h30
  return rest || !all ? null : fits(all);
}

/** What somebody types to do anything: “timer 1h”, “20 min tea”, “set a timer for 45 minutes”. Without the word, it needs a unit */
export function timerFrom(text: string): { ms: number; name: string } | null {
  const t = text.trim().replace(/\s+/g, ' ');
  const said = /^(?:(?:set|start) )?(?:an? )?timer(?: (?:for|of))?(?: (.*))?$/i.exec(t)?.[1] ?? /^(?:(?:set|start) )?(?:an? )?(.*\S) timer$/i.exec(t)?.[1];
  const words = (said ?? t).split(' ');
  for (let n = Math.min(words.length, 7); n > 0; n--) {
    const what = words.slice(0, n).join(' ');
    if (said === undefined && !/[a-z½]/i.test(what)) continue;
    const ms = lengthFrom(what);
    if (ms) return { ms, name: cleanName(words.slice(n).join(' ').replace(/^(for|to) /i, ''), '', 60) };
  }
  return null;
}

/** 1:05:09, 24:59 */
export function clockOf(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`;
}
/** 1 hour 30 minutes */
export function inWords(ms: number): string {
  const s = Math.round(ms / 1000);
  return ([[Math.floor(s / 3600), 'hour'], [Math.floor(s / 60) % 60, 'minute'], [s % 60, 'second']] as const).filter(([n]) => n).map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`).join(' ');
}

export const countLeft = (c: Count, now: number): number => (c.ends === null ? c.left : Math.max(0, c.ends - now));
export const newCount = (ms: number, name: string, now: number): Count => ({ total: ms, left: ms, ends: now + ms, name, over: false });
export const countPaused = (c: Count, now: number): Count => ({ ...c, left: countLeft(c, now), ends: null });
export const countOn = (c: Count, now: number): Count => (c.ends === null && !c.over ? { ...c, ends: now + c.left } : c);
/** A little longer, also when it has rung already */
export function countMore(c: Count, ms: number, now: number): Count {
  if (c.over) return newCount(Math.min(LONGEST, ms), c.name, now);
  const more = Math.min(ms, LONGEST - countLeft(c, now));
  return { ...c, total: Math.max(c.total + more, countLeft(c, now) + more), left: c.left + more, ends: c.ends === null ? null : c.ends + more };
}

/** From the file. One that ran out while Dockyard was closed is over */
export function readCount(raw: unknown, now: number): Count | null {
  const c = rec(raw);
  const total = num(c.total, 0);
  if (total < SECOND || total > LONGEST * 2) return null;
  const ends = typeof c.ends === 'number' && c.ends <= now + LONGEST ? c.ends : null;
  const over = c.over === true || (ends !== null && ends <= now);
  return { total, left: over ? 0 : Math.max(0, Math.min(total, num(c.left, total))), ends: over ? null : ends, name: cleanName(str(c.name, ''), '', 60), over };
}
