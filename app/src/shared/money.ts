// What somebody has, spends and puts aside for themself.
//
// As in a business, no sum is ever kept. An account has what was in it at first, and everything after that is an
// entry of its own. So two computers that were apart both keep what was written down on them.

import { digitsOf, plusDays, round } from './bills.ts';
import { id, isId, list, num, oneOf, rec, str, within } from './read.ts';

export const PURSES = { bank: 'Bank account', cash: 'Cash', mobile: 'Mobile money', savings: 'Savings', invested: 'Investments', card: 'Credit card', loan: 'Loan' } as const;
export type PurseKind = keyof typeof PURSES;
/** Somewhere that money is, or a debt. What is owed is below zero */
export interface Purse { id: string; name: string; is: PurseKind; currency: string; /** What was in it at first */ start: number; /** It isn't used any more, and doesn't count */ shut: boolean; note: string; at: number }
export const isDebt = (is: PurseKind): boolean => is === 'card' || is === 'loan';

/** Out and in are what they say, `move` goes from one account to another, and `fix` makes an account agree with the bank */
export type EntryKind = 'out' | 'in' | 'move' | 'fix';
export interface Entry {
  id: string; is: EntryKind; purse: string; /** Only of a move */ to: string; day: string; /** Above zero, but for a `fix` */ much: number; /** What arrived in another currency. 0 is the same */ got: number;
  what: string; kind: string; note: string; /** The regular payment that it is, and the day that it was due */ plan: string; due: string; at: number;
}
export const SPENT = ['Food', 'Eating out', 'Transport', 'Rent and home', 'Electricity and water', 'Phone and internet', 'Health', 'School', 'Clothes', 'Family', 'Giving', 'Fun', 'Subscriptions', 'Fees', 'Tax', 'Other'] as const;
export const EARNED = ['Salary', 'Business', 'Gift', 'Interest', 'Refund', 'Other income'] as const;

export const EVERY = { week: 'Every week', fortnight: 'Every two weeks', month: 'Every month', quarter: 'Every three months', half: 'Every six months', year: 'Every year' } as const;
export type Every = keyof typeof EVERY;
/** Something that comes again, such as rent or a salary */
export interface Plan { id: string; is: 'out' | 'in'; name: string; much: number; purse: string; kind: string; every: Every; /** A day that it is due on. The others are counted from it */ from: string; /** Before this nothing is due */ since: string; note: string; at: number }
/** The most that should go out for something in a month */
export interface Limit { id: string; kind: string; much: number; currency: string; at: number }
export interface Goal { id: string; name: string; much: number; currency: string; /** When it should be there, if that matters */ by: string; note: string; at: number }
/** Money that was put aside for a goal. Below zero it was taken back. It stays in the account where it is */
export interface Put { id: string; goal: string; day: string; much: number; at: number }

/** All of it. It has a file of its own */
export interface Money { purses: Purse[]; entries: Entry[]; plans: Plan[]; limits: Limit[]; goals: Goal[]; puts: Put[] }
export type MoneyKind = keyof Money;

const words = (x: unknown, most: number) => str(x, '').slice(0, most);
const day = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : '');
const any = (x: unknown) => within(x, -1e12, 1e12, 0);
const above = (x: unknown) => within(x, 0, 1e12, 0);
const of = (x: unknown) => (isId(x) ? x : '');
const coin = (x: unknown) => (/^[A-Z]{3}$/.test(str(x, '')) ? (x as string) : 'USD');

export function readPurse(raw: unknown): Purse { const x = rec(raw); return { id: id(x.id), name: words(x.name, 80), is: oneOf(x.is, Object.keys(PURSES) as PurseKind[], 'bank'), currency: coin(x.currency), start: any(x.start), shut: x.shut === true, note: words(x.note, 1000), at: num(x.at, 0) }; }
export function readEntry(raw: unknown): Entry { const x = rec(raw); const is = oneOf(x.is, ['out', 'in', 'move', 'fix'] as const, 'out'); return { id: id(x.id), is, purse: of(x.purse), to: is === 'move' ? of(x.to) : '', day: day(x.day), much: is === 'fix' ? any(x.much) : above(x.much), got: is === 'move' ? above(x.got) : 0, what: words(x.what, 200), kind: words(x.kind, 40), note: words(x.note, 1000), plan: of(x.plan), due: day(x.due), at: num(x.at, 0) }; }
export function readPlan(raw: unknown): Plan { const x = rec(raw); const from = day(x.from); return { id: id(x.id), is: oneOf(x.is, ['out', 'in'] as const, 'out'), name: words(x.name, 120), much: above(x.much), purse: of(x.purse), kind: words(x.kind, 40), every: oneOf(x.every, Object.keys(EVERY) as Every[], 'month'), from, since: day(x.since) || from, note: words(x.note, 1000), at: num(x.at, 0) }; }
export function readLimit(raw: unknown): Limit { const x = rec(raw); return { id: id(x.id), kind: words(x.kind, 40), much: above(x.much), currency: coin(x.currency), at: num(x.at, 0) }; }
export function readGoal(raw: unknown): Goal { const x = rec(raw); return { id: id(x.id), name: words(x.name, 120), much: above(x.much), currency: coin(x.currency), by: day(x.by), note: words(x.note, 1000), at: num(x.at, 0) }; }
export function readPut(raw: unknown): Put { const x = rec(raw); return { id: id(x.id), goal: of(x.goal), day: day(x.day), much: any(x.much), at: num(x.at, 0) }; }

/** How each kind is read, and how many there may be */
const MONEY: { [K in MoneyKind]: { read: (raw: unknown) => Money[K][number]; most: number } } = {
  purses: { read: readPurse, most: 200 }, entries: { read: readEntry, most: 40_000 }, plans: { read: readPlan, most: 500 },
  limits: { read: readLimit, most: 500 }, goals: { read: readGoal, most: 200 }, puts: { read: readPut, most: 10_000 },
};
export const MONEY_KINDS = Object.keys(MONEY) as MoneyKind[];
export const isMoneyKind = (x: unknown): x is MoneyKind => typeof x === 'string' && Object.hasOwn(MONEY, x);
export const noMoney = (): Money => ({ purses: [], entries: [], plans: [], limits: [], goals: [], puts: [] });
export const moneyOf = (s: Money): Money => ({ purses: s.purses, entries: s.entries, plans: s.plans, limits: s.limits, goals: s.goals, puts: s.puts });
export function readMoney(raw: unknown): Money {
  const from = rec(raw);
  const all = <K extends MoneyKind>(k: K): Money[K] => [...new Map(list(from[k]).filter((x) => isId(rec(x).id)).map((x) => [rec(x).id as string, MONEY[k].read(x)])).values()].slice(0, MONEY[k].most) as Money[K];
  return { purses: all('purses'), entries: all('entries'), plans: all('plans'), limits: all('limits'), goals: all('goals'), puts: all('puts') };
}

/** What is there after one was put in or changed */
export function keepIn<K extends MoneyKind>(m: Money, k: K, raw: unknown): Money[K] {
  const x = MONEY[k].read(raw);
  const all = m[k] as { id: string }[];
  const next = all.some((y) => y.id === x.id) ? all.map((y) => (y.id === x.id ? x : y)) : [...all, x];
  if (next.length > MONEY[k].most) throw new Error('There are too many');
  return next as Money[K];
}
/** Whether anything would be lost, or add up to something else, without this account */
export const inUse = (m: Money, purse: string): boolean => m.entries.some((e) => e.purse === purse || e.to === purse) || m.plans.some((p) => p.purse === purse);
/** What was put aside goes with its goal. What was paid stays when a regular payment goes */
export function takeFrom(m: Money, k: MoneyKind, id: string): Money {
  const but = <T>(all: T[], is: (x: T) => boolean) => (all.some(is) ? all.filter((x) => !is(x)) : all);
  if (k === 'purses' && inUse(m, id)) throw new Error('It is in use');
  const next = { ...m, [k]: but(m[k] as { id: string }[], (x) => x.id === id) } as Money;
  if (k === 'goals') next.puts = but(next.puts, (x) => x.goal === id);
  return next;
}

// ---------- adding up ----------

const sum = (all: number[], currency: string) => round(all.reduce((n, x) => n + x, 0), digitsOf(currency));
const coins = (m: Money) => new Map(m.purses.map((p) => [p.id, p.currency]));
/** What is in each account now */
export function balances(m: Money): Map<string, number> {
  const currency = coins(m);
  const out = new Map(m.purses.map((p) => [p.id, p.start]));
  const add = (purse: string, n: number) => { const had = out.get(purse); if (had !== undefined) out.set(purse, sum([had, n], currency.get(purse)!)); };
  for (const e of m.entries) {
    add(e.purse, e.is === 'in' || e.is === 'fix' ? e.much : -e.much);
    if (e.is === 'move') add(e.to, e.got || e.much);
  }
  return out;
}
/** All accounts of a currency together: what is there, and what is owed */
export function worth(m: Money, currency: string, now = balances(m)): { has: number; owes: number } {
  const own = m.purses.filter((p) => p.currency === currency && !p.shut).map((p) => now.get(p.id) ?? 0);
  return { has: sum(own.filter((n) => n > 0), currency), owes: sum(own.filter((n) => n < 0).map((n) => -n), currency) };
}
/** The currencies that there are accounts in, the one of the most accounts first */
export function coinsIn(m: Money): string[] {
  const n = new Map<string, number>();
  for (const p of m.purses) n.set(p.currency, (n.get(p.currency) ?? 0) + (p.shut ? 0 : 1));
  return [...n].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}
/** By month, the latest first. Moving money and correcting an account are neither */
export function byMonth(m: Money, currency: string, today: string, n = 6): { month: string; came: number; went: number }[] {
  const of = coins(m);
  const own = m.entries.filter((e) => of.get(e.purse) === currency);
  const [y, mo] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  return Array.from({ length: n }, (_, i) => {
    const month = new Date(Date.UTC(y, mo - 1 - i, 1)).toISOString().slice(0, 7);
    const all = (is: EntryKind) => sum(own.filter((e) => e.is === is && e.day.startsWith(month)).map((e) => e.much), currency);
    return { month, came: all('in'), went: all('out') };
  });
}
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** What went out in a month, by what it was for, the most first */
export function byKind(m: Money, currency: string, month: string): { kind: string; much: number }[] {
  const of = coins(m);
  const out = new Map<string, { kind: string; much: number }>();
  for (const e of m.entries) {
    if (e.is !== 'out' || !e.day.startsWith(month) || of.get(e.purse) !== currency) continue;
    const key = e.kind.trim().toLowerCase();
    const x = out.get(key) ?? { kind: e.kind.trim(), much: 0 };
    x.much = sum([x.much, e.much], currency);
    out.set(key, x);
  }
  return [...out.values()].sort((a, b) => b.much - a.much);
}
/** Each budget with what went out for it in that month */
export function budgets(m: Money, month: string): { limit: Limit; spent: number; left: number }[] {
  const by = new Map<string, { kind: string; much: number }[]>();
  return m.limits.map((limit) => {
    if (!by.has(limit.currency)) by.set(limit.currency, byKind(m, limit.currency, month));
    const spent = by.get(limit.currency)!.find((x) => same(x.kind, limit.kind))?.much ?? 0;
    return { limit, spent, left: sum([limit.much, -spent], limit.currency) };
  }).sort((a, b) => b.spent / (b.limit.much || 1) - a.spent / (a.limit.much || 1));
}
/** What somebody called it the last time, so that it needn't be chosen again */
export const kindOf = (m: Money, what: string, is: 'out' | 'in'): string => (what.trim() ? m.entries.filter((e) => e.is === is && e.kind && same(e.what, what)).sort((a, b) => b.at - a.at)[0]?.kind ?? '' : '');

// ---------- what comes again ----------

/** The day some times after the first. The 31st is the last day of a shorter month, and the 31st again after it */
export function nth(from: string, every: Every, n: number): string {
  if (every === 'week' || every === 'fortnight') return plusDays(from, n * (every === 'week' ? 7 : 14));
  const months = n * { month: 1, quarter: 3, half: 6, year: 12 }[every];
  const [y, m, d] = from.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}
const MOST_TIMES = 3000;
/** The days until `until` on which it is due and wasn't paid, the first one first */
export function dues(m: Money, p: Plan, until: string): string[] {
  if (!p.from) return [];
  const paid = new Set(m.entries.filter((e) => e.plan === p.id).map((e) => e.due));
  const out: string[] = [];
  for (let n = 0; n < MOST_TIMES; n++) {
    const d = nth(p.from, p.every, n);
    if (d > until) break;
    if (d >= p.since && !paid.has(d)) out.push(d);
  }
  return out;
}
/** When it is due next. It may be in the past */
export function nextDue(m: Money, p: Plan): string {
  if (!p.from) return '';
  const paid = new Set(m.entries.filter((e) => e.plan === p.id).map((e) => e.due));
  for (let n = 0; n < MOST_TIMES; n++) { const d = nth(p.from, p.every, n); if (d >= p.since && !paid.has(d)) return d; }
  return '';
}
/** What is late, and what is due until then. Each regular payment once, with its next day */
export const coming = (m: Money, until: string): { plan: Plan; due: string }[] => m.plans.map((plan) => ({ plan, due: nextDue(m, plan) })).filter((x) => x.due && x.due <= until).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.plan.at - b.plan.at));
const monthEnd = (today: string) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).toISOString().slice(0, 10);
/** What still has to go out until the month ends, with what is late */
export function stillOut(m: Money, currency: string, today: string): number {
  const of = coins(m);
  const end = monthEnd(today);
  return sum(m.plans.filter((p) => p.is === 'out' && of.get(p.purse) === currency).map((p) => p.much * dues(m, p, end).length), currency);
}
/** It was paid. Its id comes from the day that it was due, so if two computers say so, it is one payment and not two */
export const paidNow = (p: Plan, due: string, today: string, now = Date.now()): Entry => readEntry({ id: `${p.id.slice(0, 24)}${due.replaceAll('-', '')}`, is: p.is, purse: p.purse, day: today, much: p.much, what: p.name, kind: p.kind, plan: p.id, due, at: now });

// ---------- putting aside ----------

export const aside = (m: Money, g: Goal): number => sum(m.puts.filter((p) => p.goal === g.id).map((p) => p.much), g.currency);
/** How much a month gets it there in time. Nothing if there is no day, or if it is there already */
export function eachMonth(g: Goal, has: number, today: string): number {
  if (!g.by || has >= g.much) return 0;
  const [a, b] = [today, g.by].map((d) => d.split('-').map(Number) as [number, number, number]) as [[number, number, number], [number, number, number]];
  const months = Math.max(1, (b[0] - a[0]) * 12 + b[1] - a[1] + (b[2] >= a[2] ? 0 : -1));
  const k = 10 ** digitsOf(g.currency);
  return Math.ceil(((g.much - has) / months) * k - 1e-6) / k;
}
