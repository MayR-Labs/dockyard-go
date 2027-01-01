// The events of the calendar: Dockyard's own, and how those of accounts and links are shown beside them.
// A time is the one on the wall in a zone, so 9:00 stays 9:00 when the clocks change there

import { type Clocked, moment, readRule, starts } from './calendar.ts';
import { isId, list, num, rec, str } from './read.ts';
import { DAYS, isWall, MONTHS, nth, plusDays, type Wall, weekday } from './remind.ts';

/** One time of an event that repeats, which is different from the others or isn’t there */
export interface Swap { of: Wall; off?: true; title?: string; where?: string; note?: string; from?: Wall; to?: Wall }
export interface Ev {
  id: string;
  /** What others call it, in a file or an account */
  uid: string;
  title: string;
  where: string;
  note: string;
  /** Empty is the colour of its calendar */
  color: string;
  from: Wall;
  /** When it ends. Of whole days it is the last one */
  to: Wall;
  all: boolean;
  /** Such as Africa/Lagos. Empty is wherever the computer is, as it is for whole days */
  zone: string;
  /** How it repeats, as in RFC 5545. Empty if it doesn’t */
  rule: string;
  /** Times that it isn’t there */
  not: Wall[];
  swaps: Swap[];
  /** How many minutes before it is said */
  mind: number | null;
  /** The calendar of an account that it is in. Empty is only Dockyard */
  home: string;
  /** How many are invited, in that account. Who they are stays there */
  guests: number;
  at: number;
}
/** What an account has of it too */
export type EvCard = Pick<Ev, 'title' | 'where' | 'note' | 'from' | 'to' | 'all' | 'zone' | 'rule' | 'not' | 'swaps' | 'mind' | 'guests'>;
/** One time that it happens */
export interface Shown { id: string; /** Which time of it, by when it was meant to be. Empty if it doesn’t repeat */ of: Wall | ''; title: string; where: string; color: string; from: number; to: number; all: boolean; mind: number | null }

export const MOST_EVENTS = 10_000;
export const EVENT_COLOURS = ['#2f7fd6', '#0f9a8a', '#3c9a4e', '#c98a12', '#d9622b', '#cc3d5a', '#a855c9', '#5b67d8'] as const;
export const MINDS = [0, 5, 10, 15, 30, 60, 120, 1440, 2880, 10_080] as const;
const MAX = { title: 300, where: 500, note: 20_000 };
const HOUR = 3_600_000;

export const here = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const isZone = (z: string): boolean => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
export const clockedOf = (w: Wall): Clocked => { const [y, mo, d, h, mi] = w.split(/[-T:]/).map(Number) as [number, number, number, number, number]; return { y, mo: mo - 1, d, h, mi, s: 0 }; };
const two = (n: number) => String(n).padStart(2, '0');
export const wallFrom = (c: Clocked): Wall => `${String(c.y).padStart(4, '0')}-${two(c.mo + 1)}-${two(c.d)}T${two(c.h)}:${two(c.mi)}`;
const flat = (w: Wall) => Date.parse(`${w}Z`);
const unflat = (t: number): Wall => new Date(t).toISOString().slice(0, 16);
/** Minutes between two times on the same wall */
export const between = (a: Wall, b: Wall): number => (flat(b) - flat(a)) / 60_000;
export const later = (w: Wall, minutes: number): Wall => unflat(flat(w) + minutes * 60_000);
export const momentIn = (w: Wall, zone: string): number => moment(clockedOf(w), zone || null);
const faces = new Map<string, Intl.DateTimeFormat>();
/** What the wall in a zone shows at a moment */
export function wallAt(t: number, zone: string): Wall {
  let f = faces.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { ...(zone ? { timeZone: zone } : {}), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); faces.set(zone, f); }
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
  return `${p.year!.padStart(4, '0')}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const midnight = (w: Wall): Wall => `${w.slice(0, 10)}T00:00`;

const text = (x: unknown, most: number) => str(x, '').slice(0, most);
function readSwap(raw: unknown): Swap[] {
  const s = rec(raw);
  if (!isWall(s.of)) return [];
  if (s.off === true) return [{ of: s.of, off: true }];
  return [{ of: s.of, ...(typeof s.title === 'string' ? { title: text(s.title, MAX.title) } : {}), ...(typeof s.where === 'string' ? { where: text(s.where, MAX.where) } : {}), ...(typeof s.note === 'string' ? { note: text(s.note, MAX.note) } : {}), ...(isWall(s.from) ? { from: s.from } : {}), ...(isWall(s.to) ? { to: s.to } : {}) }];
}
/** From a file, a window or another computer. Null if it has no time */
export function readEv(raw: unknown): Ev | null {
  const e = rec(raw);
  if (!isId(e.id) || !isWall(e.from)) return null;
  const all = e.all === true;
  const from = all ? midnight(e.from) : e.from;
  let to = isWall(e.to) ? (all ? midnight(e.to) : e.to) : from;
  if (to < from) to = from;
  const zone = str(e.zone, '');
  const rule = str(e.rule, '').slice(0, 500);
  return {
    id: e.id, uid: text(e.uid, 500), title: text(e.title, MAX.title).trim() || 'Event', where: text(e.where, MAX.where), note: text(e.note, MAX.note), color: /^#[\da-f]{6}$/i.test(str(e.color, '')) ? str(e.color, '') : '', from, to, all,
    zone: all || !zone || !isZone(zone) ? '' : zone, rule: rule && readRule(rule) ? rule : '', not: rule ? [...new Set(list(e.not).filter(isWall))].slice(0, 2000) : [], swaps: rule ? list(e.swaps).flatMap(readSwap).slice(0, 2000) : [],
    mind: typeof e.mind === 'number' && e.mind >= -1440 && e.mind <= 40_320 ? Math.round(e.mind) : null, home: isId(e.home) ? e.home : '', guests: Math.max(0, Math.min(10_000, Math.round(num(e.guests, 0)))), at: num(e.at, 0),
  };
}
/** One that somebody just wrote */
export const newEv = (x: object): Ev => readEv(x)!;
export const readEvents = (raw: unknown): Ev[] => { const seen = new Set<string>(); return list(raw).flatMap((x) => { const e = readEv(x); if (!e || seen.has(e.id)) return []; seen.add(e.id); return [e]; }).slice(0, MOST_EVENTS); };
export function keepEv(all: Ev[], raw: unknown): Ev[] {
  const e = readEv(raw);
  if (!e) return all;
  return all.some((x) => x.id === e.id) ? all.map((x) => (x.id === e.id ? e : x)) : all.length >= MOST_EVENTS ? all : [...all, e];
}

// ---------- what an account has too ----------

const WHEN = ['from', 'to', 'all', 'zone', 'rule', 'not', 'swaps'] as const;
/** What changes together: a new time of one side and a new zone of the other would be neither */
const GROUPS: readonly (readonly (keyof EvCard)[])[] = [['title'], ['where'], ['note'], WHEN, ['mind'], ['guests']];
export const evCard = (e: EvCard): EvCard => Object.fromEntries(GROUPS.flat().map((k) => [k, e[k]])) as unknown as EvCard;
export const readEvCard = (raw: unknown): EvCard => evCard(readEv({ from: '2000-01-01T00:00', ...rec(raw), id: 'event0000' })!);
const part = (e: EvCard, keys: readonly (keyof EvCard)[]) => JSON.stringify(keys.map((k) => e[k]));
export const sameEvCard = (a: EvCard, b: EvCard): boolean => part(a, GROUPS.flat()) === part(b, GROUPS.flat());
/** Both sides may have changed it. What only one changed is taken from that one. If both changed the same, the one from here counts, and of a note both stay */
export function weaveEv(mine: EvCard, here: EvCard, theirs: EvCard, there: EvCard): { card: EvCard; news: boolean } {
  const out = { ...mine };
  for (const keys of GROUPS) {
    const [iDid, theyDid] = [part(mine, keys) !== part(here, keys), part(theirs, keys) !== part(there, keys)];
    if (keys[0] === 'guests') out.guests = theirs.guests;
    else if (theyDid && !iDid) Object.assign(out, Object.fromEntries(keys.map((k) => [k, theirs[k]])));
    else if (theyDid && keys[0] === 'note' && mine.note && theirs.note && mine.note !== theirs.note) out.note = `${mine.note}\n\n${theirs.note}`.slice(0, MAX.note);
  }
  return { card: out, news: GROUPS.some((keys) => keys[0] !== 'guests' && part(mine, keys) !== part(here, keys)) && !sameEvCard(out, theirs) };
}

/** When each of whole days is over: at the midnight after the last one */
const endOf = (to: Wall, all: boolean, zone: string): number => (all ? momentIn(plusDays(to, 1), zone) : momentIn(to, zone));

/** Each time that it happens between two moments */
export function happens(e: Ev, a: number, b: number): Shown[] {
  const zone = e.all ? '' : e.zone;
  const show = (from: number, to: number, of: Wall | '', s?: Swap): Shown => ({ id: e.id, of, title: s?.title ?? e.title, where: s?.where ?? e.where, color: e.color, from, to, all: e.all, mind: e.mind });
  const inside = (x: Shown) => x.from < b && Math.max(x.to, x.from + 1) > a;
  if (!e.rule) return [show(momentIn(e.from, zone), endOf(e.to, e.all, zone), '')].filter(inside);
  const days = e.all ? between(e.from, e.to) / 1440 : 0;
  const long = e.all ? (days + 1) * 24 * HOUR : endOf(e.to, false, zone) - momentIn(e.from, zone);
  const skip = new Set([...e.not, ...e.swaps.map((s) => s.of)]);
  // An hour more on both sides, for days on which the clocks change
  const plain = starts({ from: { wall: clockedOf(e.from), zone: zone || null, all: e.all }, long: long + HOUR, rule: readRule(e.rule) }, a, b).flatMap((t) => {
    const of = e.all ? midnight(wallAt(t, zone)) : wallAt(t, zone);
    return skip.has(of) ? [] : [show(t, e.all ? momentIn(plusDays(of, days + 1), zone) : t + long, of)];
  });
  const moved = e.swaps.filter((s) => !s.off).map((s) => { const from = s.from ?? s.of; const to = s.to ?? (e.all ? plusDays(from, days) : ''); const t = momentIn(from, zone); return show(t, to ? endOf(to, e.all, zone) : t + long, s.of, s); });
  return [...plain, ...moved].filter(inside).sort((x, y) => x.from - y.from);
}

/** What is at the same time stands beside each other. `least` is how long the shortest looks */
export function lanes<T extends { from: number; to: number }>(all: readonly T[], least = 30 * 60_000): { x: T; lane: number; of: number }[] {
  const out: { x: T; lane: number; of: number }[] = [];
  let group: { x: T; lane: number; of: number }[] = [];
  let ends: number[] = [];
  const close = () => { for (const g of group) g.of = ends.length; out.push(...group); group = []; ends = []; };
  for (const x of [...all].sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (ends.length && ends.every((e) => e <= x.from)) close();
    const free = ends.findIndex((e) => e <= x.from);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = Math.max(x.to, x.from + least);
    group.push({ x, lane, of: 1 });
  }
  close();
  return out;
}

// ---------- changing one that repeats ----------

export type Scope = 'one' | 'rest' | 'all';
export type Words = Pick<Ev, 'title' | 'where' | 'note' | 'color' | 'from' | 'to' | 'all' | 'zone' | 'rule' | 'mind'>;
const before = (rule: string, of: Wall, e: Ev): string => {
  const end = e.all ? plusDays(of, -1).slice(0, 10).replaceAll('-', '') : `${new Date(momentIn(of, e.zone) - 1000).toISOString().replace(/[-:]|\.\d+/g, '')}`;
  return [...rule.split(';').filter((x) => !/^(UNTIL|COUNT)=/i.test(x)), `UNTIL=${end}`].join(';');
};
/** How many times there were before this one, for a rule that ends after so many */
const gone = (e: Ev, of: Wall): number => starts({ from: { wall: clockedOf(e.from), zone: e.zone || null, all: e.all }, long: 0, rule: readRule(e.rule) }, momentIn(e.from, e.zone), momentIn(of, e.zone)).length;
const countOf = (rule: string): string => /COUNT=(\d+)/i.exec(rule)?.[1] ?? '';
const ruleLeft = (rule: string, n: number): string => rule.replace(/COUNT=(\d+)/i, (_, c) => `COUNT=${Math.max(1, Number(c) - n)}`);

/** What it is after a change: itself, and a new one if only the later times are different. `of` is the time that was looked at */
export function changed(e: Ev, of: Wall | '', next: Words, scope: Scope, newId: () => string): Ev[] {
  const at = Date.now();
  if (!e.rule || !of) return [{ ...e, ...next, ...(next.rule ? {} : { not: [], swaps: [] }), at }];
  if (scope === 'one') {
    const long = between(next.from, next.to);
    const s: Swap = { of, title: next.title, where: next.where, note: next.note, from: next.from, to: later(next.from, long) };
    return [{ ...e, swaps: [...e.swaps.filter((x) => x.of !== of), s], at }];
  }
  const shown = e.swaps.find((s) => s.of === of)?.from ?? of;
  const move = between(shown, next.from);
  const long = between(next.from, next.to);
  if (scope === 'rest' && of > e.from) {
    const n = gone(e, of);
    const own = countOf(next.rule) === countOf(e.rule) ? ruleLeft(next.rule, n) : next.rule;
    const rest: Ev = { ...e, ...next, id: newId(), uid: '', rule: own, not: e.not.filter((w) => w > of).map((w) => later(w, move)), swaps: e.swaps.filter((s) => s.of > of).map((s) => ({ ...s, of: later(s.of, move) })), at };
    return [{ ...e, rule: before(e.rule, of, e), not: e.not.filter((w) => w < of), swaps: e.swaps.filter((s) => s.of < of), at }, next.rule ? rest : { ...rest, not: [], swaps: [] }];
  }
  const from = later(e.from, move);
  const same = next.rule === e.rule || next.rule !== '';
  return [{ ...e, ...next, from, to: later(from, long), not: same ? e.not.map((w) => later(w, move)) : [], swaps: same ? e.swaps.map((s) => ({ ...s, of: later(s.of, move) })) : [], at }];
}
/** Without that time, or without those after it too. Null if nothing is left */
export function without(e: Ev, of: Wall | '', scope: Scope): Ev | null {
  if (!e.rule || !of || scope === 'all' || (scope === 'rest' && of <= e.from)) return null;
  const at = Date.now();
  if (scope === 'rest') return { ...e, rule: before(e.rule, of, e), not: e.not.filter((w) => w < of), swaps: e.swaps.filter((s) => s.of < of), at };
  return { ...e, not: [...e.not, of], swaps: e.swaps.filter((s) => s.of !== of), at };
}

// ---------- how it repeats ----------

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** What the form can say. Anything else is kept as it is */
export interface Repeat { every: number; unit: 'day' | 'week' | 'month' | 'year'; /** Of a week. 0 is Sunday */ days: number[]; /** Of a month: the same date, the same weekday, or the last one */ by: 'date' | 'nth' | 'last'; until: string; count: number }
export const ruleOf = (r: Repeat, from: Wall, zone: string, all: boolean): string => {
  const [d, w] = [Number(from.slice(8, 10)), weekday(from)];
  const end = r.until ? (all ? r.until.replaceAll('-', '') : new Date(momentIn(`${r.until}T23:59`, zone)).toISOString().replace(/[-:]|\.\d+/g, '')) : '';
  return [`FREQ=${{ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[r.unit]}`, ...(r.every > 1 ? [`INTERVAL=${r.every}`] : []), ...(r.unit === 'week' ? [`BYDAY=${(r.days.length ? [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) : [w]).map((x) => CODES[x]).join()}`] : []),
    ...(r.unit === 'month' && r.by !== 'date' ? [`BYDAY=${r.by === 'last' ? -1 : Math.ceil(d / 7)}${CODES[w]}`] : []), ...(end ? [`UNTIL=${end}`] : r.count ? [`COUNT=${r.count}`] : [])].join(';');
};
/** Null if the form can't show it */
export function repeatOf(rule: string, from: Wall, zone: string): Repeat | null {
  const r = readRule(rule);
  if (!r || r.pos.length || /BYMONTH=|BYHOUR|BYMINUTE|BYWEEKNO|BYYEARDAY/i.test(rule) && r.freq !== 'YEARLY') return null;
  const [d, w] = [Number(from.slice(8, 10)), weekday(from)];
  const until = r.until === null ? '' : wallAt(r.until, zone).slice(0, 10);
  const base = { every: r.every, days: [] as number[], by: 'date' as const, until, count: r.count };
  if (r.freq === 'DAILY') return r.byDay.length || r.byDate.length ? null : { ...base, unit: 'day' };
  if (r.freq === 'WEEKLY') return r.byDay.some(([n]) => n) ? null : { ...base, unit: 'week', days: r.byDay.length ? r.byDay.map(([, x]) => x) : [w] };
  if (r.freq === 'YEARLY') return r.byDay.length || (r.byMonth.length && (r.byMonth.length > 1 || r.byMonth[0] !== Number(from.slice(5, 7)) - 1)) || (r.byDate.length && (r.byDate.length > 1 || r.byDate[0] !== d)) ? null : { ...base, unit: 'year' };
  if (r.byDate.length) return r.byDay.length || r.byDate.length > 1 || r.byDate[0] !== d ? null : { ...base, unit: 'month' };
  if (!r.byDay.length) return { ...base, unit: 'month' };
  const [n, x] = r.byDay[0]!;
  return r.byDay.length > 1 || x !== w ? null : n === -1 ? { ...base, unit: 'month', by: 'last' } : n === Math.ceil(d / 7) ? { ...base, unit: 'month', by: 'nth' } : null;
}
/** The rule after it was moved to another day: what was on Mondays is on Tuesdays, and what was on the first Friday is on the first Saturday */
export function movedRule(rule: string, from: Wall, at: Wall, zone: string, all: boolean): string {
  const moved = Math.round(between(midnight(from), midnight(at)) / 1440);
  const r = rule && moved ? repeatOf(rule, from, zone) : null;
  return r ? ruleOf({ ...r, days: r.days.map((d) => (((d + moved) % 7) + 7) % 7) }, at, zone, all) : rule;
}
const big = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const joined = (all: string[]) => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
/** “Every 2 weeks on Monday and Friday, until 3 May 2027” */
export function repeatSays(rule: string, from: Wall, zone: string): string {
  const r = repeatOf(rule, from, zone);
  if (!r) return 'In its own way';
  const [d, m, w] = [Number(from.slice(8, 10)), Number(from.slice(5, 7)), big(DAYS[weekday(from)]!)];
  const every = r.every === 1 ? `every ${r.unit}` : `every ${r.every} ${r.unit}s`;
  const week = [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const on = r.unit === 'week' ? (week.join() === '1,2,3,4,5' ? (r.every === 1 ? '' : ' on weekdays') : ` on ${joined(week.map((x) => big(DAYS[x]!)))}`) : r.unit === 'month' ? (r.by === 'date' ? ` on the ${nth(d)}` : ` on the ${r.by === 'last' ? 'last' : NTH[Math.ceil(d / 7)]} ${w}`) : r.unit === 'year' ? ` on ${d} ${big(MONTHS[m - 1]!)}` : '';
  const end = r.until ? `, until ${Number(r.until.slice(8))} ${big(MONTHS[Number(r.until.slice(5, 7)) - 1]!)} ${r.until.slice(0, 4)}` : r.count ? `, ${r.count} times` : '';
  return big(`${r.unit === 'week' && r.every === 1 && week.join() === '1,2,3,4,5' ? 'on weekdays' : `${every}${on}`}${end}`);
}
export const mindSays = (n: number, all = false): string => {
  if (all || n < 0) { // of whole days it is counted from the midnight before the first one
    const days = Math.ceil(n / 1440);
    const at = days * 1440 - n;
    const time = `${two(Math.floor(at / 60))}:${two(at % 60)}`;
    return n <= 0 ? `On the day, at ${time}` : days === 1 ? `The day before, at ${time}` : days === 7 ? `A week before, at ${time}` : `${days} days before, at ${time}`;
  }
  return inWords(n);
};
const inWords = (n: number): string => (n === 0 ? 'When it begins' : n < 60 ? `${n} minutes before` : n < 1440 ? `${n / 60} ${n === 60 ? 'hour' : 'hours'} before` : n % 10_080 === 0 ? `${n / 10_080} ${n === 10_080 ? 'week' : 'weeks'} before` : `${+(n / 1440).toFixed(1)} ${n === 1440 ? 'day' : 'days'} before`);
