// When a task is due. The time is the one on the clock on the wall, without a zone: 9:00 stays 9:00 in summer and in another country

import type { Task } from './home.ts';
import { str } from './read.ts';

/** 2027-05-03T09:00 */
export type Wall = string;
/** How it repeats. A month has the day that was meant, so the 31st is the 28th in February and the 31st again in March */
export type Every = 'day' | 'weekdays' | 'week' | `month ${number}`;
export interface When { due: Wall; rep?: Every; /** Do not disturb and focus mode don’t hold it back */ through?: true }

const two = (n: number) => String(n).padStart(2, '0');
export const wallOf = (d: Date): Wall => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
const SHAPE = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/;
const parts = (w: Wall) => SHAPE.exec(w)!.slice(1).map(Number) as [number, number, number, number, number];
/** The moment, on this computer. A time that is skipped when the clocks go forward is the one an hour later */
export const momentOfWall = (w: Wall): number => { const [y, m, d, h, min] = parts(w); return new Date(y, m - 1, d, h, min).getTime(); };
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m from 1
export const isWall = (x: unknown): x is Wall => {
  if (typeof x !== 'string' || !SHAPE.test(x)) return false;
  const [y, m, d, h, min] = parts(x);
  return y >= 2000 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m) && h < 24 && min < 60;
};
export const isEvery = (x: unknown): x is Every => typeof x === 'string' && /^(day|weekdays|week|month ([1-9]|[12]\d|3[01]))$/.test(x);

export const plusDays = (w: Wall, n: number): Wall => { const [y, m, d] = parts(w); return `${new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)}${w.slice(10)}`; };
/** 0 is Sunday */
export const weekday = (w: Wall): number => { const [y, m, d] = parts(w); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const inMonth = (w: Wall, more: number, day: number): Wall => {
  const [y, m] = parts(w);
  const [year, month] = [y + Math.floor((m - 1 + more) / 12), ((m - 1 + more) % 12) + 1];
  return `${year}-${two(month)}-${two(Math.min(day, daysIn(year, month)))}${w.slice(10)}`;
};
/** The next time after `now`, counted from when it was due */
export function nextDue(due: Wall, rep: Every, now: Wall): Wall {
  const last = now > due ? now : due;
  if (rep.startsWith('month')) {
    const day = Number(rep.slice(6));
    for (let i = 0; ; i++) { const at = inMonth(due, i, day); if (at > last) return at; }
  }
  // Not one by one through years in which nobody was here
  const gone = Math.max(0, Math.floor((Date.parse(`${last.slice(0, 10)}Z`) - Date.parse(`${due.slice(0, 10)}Z`)) / 86_400_000) - 7);
  let at = plusDays(due, rep === 'week' ? gone - (gone % 7) : gone);
  do at = plusDays(at, rep === 'week' ? 7 : 1); while (at <= last || (rep === 'weekdays' && [0, 6].includes(weekday(at))));
  return at;
}

/** When it is to be said: the time it was put off to, or the one it has */
export const sayAt = (t: Task): Wall | null => (t.done ? null : (t.again ?? t.due ?? null));
/** Done. One that repeats goes on to its next time */
export function finished(t: Task, now: Wall): Task {
  const { again: _, ...rest } = t;
  return t.rep && t.due ? { ...rest, done: false, due: nextDue(t.due, t.rep, now) } : { ...rest, done: true };
}
/** Put off. One that repeats keeps its own time for the next one */
export const putOff = (t: Task, to: Wall): Task => { const { again: _, ...rest } = t; return t.rep ? { ...rest, again: to } : { ...rest, due: to }; };
/** At the same time tomorrow, or in ten minutes */
export function laterOf(t: Task, how: 'ten' | 'tomorrow', now: Date): Wall {
  if (how === 'ten') return wallOf(new Date(Math.ceil(now.getTime() / 60_000) * 60_000 + 600_000));
  return `${plusDays(wallOf(now), 1).slice(0, 10)}${(t.due ?? wallOf(now)).slice(10)}`;
}
/** From a file, a change, or another computer. What isn’t a time is none */
export function readWhen(t: Record<string, unknown>): Pick<Task, 'due' | 'rep' | 'again' | 'through'> {
  if (!isWall(t.due)) return {};
  return { due: t.due, ...(isEvery(t.rep) ? { rep: t.rep } : {}), ...(isWall(t.again) ? { again: t.again } : {}), ...(t.through === true ? { through: true as const } : {}) };
}
export const withWhen = (t: Task, w: When | null): Task => {
  const { due: _, rep: _1, again: _2, through: _3, ...rest } = t;
  return w ? { ...rest, due: w.due, ...(w.rep ? { rep: w.rep } : {}), ...(w.through ? { through: true as const } : {}) } : rest;
};

// ---------- in words ----------
export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const big = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
/** “today 14:00”, “Friday 09:00”, “3 May 09:00”, “3 May 2028 09:00” */
export function dueText(w: Wall, now: Wall): string {
  const apart = Math.round((Date.parse(`${w.slice(0, 10)}Z`) - Date.parse(`${now.slice(0, 10)}Z`)) / 86_400_000);
  const [y, m, d] = parts(w);
  const day = apart === 0 ? 'today' : apart === 1 ? 'tomorrow' : apart === -1 ? 'yesterday' : apart > 0 && apart < 7 ? big(DAYS[weekday(w)]!) : `${d} ${big(MONTHS[m - 1]!)}${y === Number(now.slice(0, 4)) ? '' : ` ${y}`}`;
  return `${day} ${w.slice(11)}`;
}
export const everyText = (rep: Every, due: Wall): string => (rep === 'day' ? 'every day' : rep === 'weekdays' ? 'on weekdays' : rep === 'week' ? `every ${big(DAYS[weekday(due)]!)}` : `every month on the ${nth(Number(rep.slice(6)))}`);
export const whenSays = (w: Pick<When, 'due' | 'rep'>, now: Wall): string => big(`${dueText(w.due, now)}${w.rep ? `, ${everyText(w.rep, w.due)}` : ''}`);

// ---------- what somebody types ----------
const DAY = `${DAYS.join('|')}|mon|tues?|weds?|thu(?:rs?)?|fri|sat|sun`;
const MONTH = `${MONTHS.join('|')}|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec`;
const dayNumber = (s: string) => DAYS.findIndex((d) => d.startsWith(s.slice(0, 3).toLowerCase()));
const monthNumber = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.slice(0, 3).toLowerCase())) + 1;
/** What may come after a time or a day: the end, a mark, or another word about time */
const AFTER = `(?=\\s*(?:$|[,.;!]|(?:at|by|on|every|each|from|in the|this|next|today|tonight|tomorrow|tmrw?|daily|weekly|monthly|noon|midnight|sharp|${DAY}|\\d{1,2}(?::\\d\\d|\\s?[ap]m)?\\s*$)(?![\\w])))`;
const rx = (s: string) => new RegExp(`(?<![\\w’'/.:-])(?:${s})(?![\\w’'])`, 'i');

const PART: Record<string, number> = { morning: 9, afternoon: 14, evening: 18, night: 20 };

/** “send report by 2pm”, “call Ada tomorrow 9”, “pay rent every 1st”. Null if there is no time in it. It only knows a few ways to say it, and what it understood is shown before it is kept */
export function remindFrom(text: string, at: Date): { text: string; when: When } | null {
  const now = wallOf(at);
  const today = now.slice(0, 10);
  let rest = ` ${text.replace(/\s+/g, ' ').trim()} `;
  /** Takes it out of the text, if it is there */
  const take = (...all: RegExp[]): RegExpExecArray | null => { for (const r of all) { const m = r.exec(rest); if (m) { rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; return m; } } return null; };
  let day: string | null = null; // the date
  let time: string | null = null;
  let rep: Every | null = null;
  let usual: string | null = null; // the time of a part of the day
  const on = (n: number) => `${plusDays(now, n).slice(0, 10)}`;
  const ahead = (d: number) => (d - weekday(now) + 7) % 7;

  // So long from now
  const span = take(rx(`in (an?|one|two|three|half an|\\d{1,3}) (min(?:ute)?s?|hours?|hrs?|days?|weeks?|months?)`));
  if (span) {
    const word = span[1]!.toLowerCase();
    const n = word === 'half an' ? 0.5 : ({ a: 1, an: 1, one: 1, two: 2, three: 3 } as Record<string, number>)[word] ?? Number(word);
    const unit = span[2]!.toLowerCase();
    if (/^(min|h)/.test(unit)) {
      const then = wallOf(new Date(at.getTime() + n * (unit.startsWith('m') ? 60_000 : 3_600_000)));
      [day, time] = [then.slice(0, 10), then.slice(11)];
    } else if (unit.startsWith('mo')) day = inMonth(now, n, Number(today.slice(8))).slice(0, 10);
    else day = on(Math.round(n * (unit.startsWith('w') ? 7 : 1)));
  }

  // How often
  let of: RegExpExecArray | null;
  let date: number | null = null; // the day of a month
  if ((of = take(rx(`(?:every|each) month on the (\\d{1,2})(?:st|nd|rd|th)?|(?:every|each) (\\d{1,2})(?:st|nd|rd|th)(?: of (?:the|each|every) month)?|on the (\\d{1,2})(?:st|nd|rd|th)? of (?:every|each) month`)))) {
    const n = Number(of[1] ?? of[2] ?? of[3]);
    if (n >= 1 && n <= 31) { rep = `month ${n}`; date = n; }
  } else if (take(rx('(?:every|each) (?:weekday|working day|work day)|on weekdays'))) rep = 'weekdays';
  else if ((of = take(rx(`(?:every|each) (${DAY})(?: (morning|afternoon|evening|night))?`)))) { rep = 'week'; day = on(ahead(dayNumber(of[1]!))); if (of[2]) usual = `${two(PART[of[2].toLowerCase()]!)}:00`; }
  else if ((of = take(rx('(?:every|each) (day|morning|afternoon|evening|night|week|month)'), /(?<= )(daily|weekly|monthly)(?= $)/i))) {
    const w = of[1]!.toLowerCase();
    rep = w === 'week' || w === 'weekly' ? 'week' : w === 'month' || w === 'monthly' ? 'month 1' : 'day';
    if (PART[w]) usual = `${two(PART[w])}:00`;
  }

  // Which day
  if (!day && !date) {
    if ((of = take(rx(`(?:by |on |for |until )?(today|tonight|tomorrow|tmrw?)(?: (morning|afternoon|evening|night))?`), rx('this (morning|afternoon|evening)')))) {
      const w = of[1]!.toLowerCase();
      day = on(w.startsWith('tom') || w.startsWith('tm') ? 1 : 0);
      const p = w === 'tonight' ? 'night' : (of[2] ?? of[1])!.toLowerCase();
      if (PART[p]) usual = `${two(PART[p])}:00`;
    } else if ((of = take(rx(`(?:by |on |due )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})(?:,? (20\\d\\d))?`), rx(`(?:by |on |due )?(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?`)))) {
      const first = /^\d/.test(of[1]!);
      const [d, m] = [Number(first ? of[1] : of[2]), monthNumber((first ? of[2] : of[1])!)];
      const y = Number(of[3] ?? today.slice(0, 4));
      const made = (year: number) => `${year}-${two(m)}-${two(d)}`;
      if (isWall(`${made(y)}T00:00`)) day = !of[3] && made(y) < today ? made(y + 1) : made(y);
      else return null;
    } else if ((of = take(rx('(?:by |on )?(20\\d\\d-\\d\\d-\\d\\d)')))) { if (!isWall(`${of[1]}T00:00`)) return null; day = of[1]!; }
    else if ((of = take(rx(`(?:by|on|due|for)(?: the)? (\\d{1,2})(?:st|nd|rd|th)${AFTER}`)))) { const n = Number(of[1]); if (n >= 1 && n <= 31) date = n; }
    else if ((of = take(rx(`(?:(?:by|on|due|next|this|until|for)(?: next| this)? )(${DAY})(?: (morning|afternoon|evening|night))?`), rx(`(${DAYS.join('|')})(?: (morning|afternoon|evening|night))?${AFTER}`)))) {
      day = on(ahead(dayNumber(of[1]!)) || 7);
      if (of[2]) usual = `${two(PART[of[2].toLowerCase()]!)}:00`;
    }
  }

  // At what time. A number alone needs a word before it, or a day, or nothing behind it
  if (!time) {
    const clock = (h: number, m: number, half?: string): string | null => {
      if (m > 59 || h > 23 || (half && (h < 1 || h > 12))) return null;
      const hour = half ? (h % 12) + (/p/i.test(half) ? 12 : 0) : h;
      return `${two(hour)}:${two(m)}`;
    };
    if ((of = take(rx('(?:at |by |before |@ ?)?(\\d{1,2})(?:[:.](\\d\\d))? ?([ap])\\.?m\\.?'), rx('(?:at |by |before |@ ?)?(\\d{1,2}):(\\d\\d)'), rx('(?:at |by |before )?(noon|midday|midnight)')))) {
      time = /^\d/.test(of[1]!) ? clock(Number(of[1]), Number(of[2] ?? 0), of[3]) : /midnight/i.test(of[1]!) ? '00:00' : '12:00';
      if (!time) return null;
      if (/midnight/i.test(of[1]!) && day === today) day = on(1);
    } else {
      // Nobody means three in the night
      const plain = take(rx(`(?:at |by |before |@ ?)(\\d{1,2})(?: o’?'?clock)?${AFTER}`), ...(day || rep || date ? [/(?<= )(\d{1,2})(?= $)/] : []));
      if (plain) { const h = Number(plain[1]); time = clock(h >= 1 && h <= 6 ? h + 12 : h, 0); if (!time) return null; }
    }
  }
  if (!day && !date && !time && !rep) return null;

  const hour = time ?? usual ?? '09:00';
  const next = (d: string) => `${d}T${hour}`;
  let due: Wall;
  if (date) {
    due = next(inMonth(now, 0, date).slice(0, 10));
    if (due <= now) due = next(inMonth(now, 1, date).slice(0, 10));
  } else if (day) {
    due = next(day);
    // Later today, if that is all they said
    if (due <= now && !time && day === today) due = wallOf(new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours() + 1));
    if (due <= now && rep === 'week') due = plusDays(due, 7);
    if (rep?.startsWith('month')) rep = `month ${Number(due.slice(8, 10))}`;
  } else {
    due = next(today);
    if (due <= now) due = plusDays(due, 1);
    if (rep === 'weekdays') while ([0, 6].includes(weekday(due))) due = plusDays(due, 1);
    if (rep?.startsWith('month')) rep = `month ${Number(due.slice(8, 10))}`;
  }
  if (!isWall(due)) return null;
  const said = rest.replace(/\s+/g, ' ').trim().replace(/^(?:remind me (?:to|about|of)|reminder(?: to|:)?|please) /i, '').replace(/(?:[\s,;:–-]+(?:by|at|on|due|for|from|every|until|and))*[\s,;:–-]*$/i, '').replace(/\s+([,.;!?])/g, '$1').trim();
  return { text: said || str(text, '').trim(), when: { due, ...(rep ? { rep } : {}) } };
}
