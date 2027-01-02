// What the screens of personal finance share

import { useState } from 'preact/hooks';
import { dayText, digitsOf, moneyText } from '../shared/bills.ts';
import { type Entry, type EntryKind, EARNED, isDebt, type Money, type MoneyKind, type Plan, type Purse, SPENT } from '../shared/money.ts';
import { Field, NumberIn } from '../pdf/room.tsx';
import type { Question } from '../bills/parts.tsx';

/** Where somebody is. `at` is one of the list, or `new` for one that isn't there yet. Without it the list is shown */
export type Place = 'front' | 'entries' | 'purses' | 'plans' | 'limits' | 'goals';
export interface Spot { place: Place; at?: string | null; edit?: boolean; /** What a new entry is, and its accounts */ is?: EntryKind; purse?: string; to?: string; /** What is looked for in the list */ find?: string }

/** What all of them may do */
export interface Does {
  m: Money;
  /** What is in each account now */
  now: Map<string, number>;
  put: <K extends MoneyKind>(kind: K, x: Money[K][number]) => void;
  drop: (kind: MoneyKind, id: string) => Promise<boolean>;
  say: (text: string) => void;
  /** Goes there. What isn't saved is asked about first */
  go: (to: Spot) => void;
  ask: (q: Question) => Promise<boolean>;
  dirty: (on: boolean) => void;
  /** Writes down that a regular payment was paid */
  pay: (p: Plan, due: string) => void;
  skip: (p: Plan, due: string) => void;
}
export type Part = Does & { at: string | null; edit: boolean };

export const named = (p: Purse | undefined): string => p?.name || 'Without a name';
export const purseOf = (m: Money, id: string): Purse | undefined => m.purses.find((p) => p.id === id);
export const coinOf = (m: Money, id: string): string => purseOf(m, id)?.currency ?? 'USD';
export const open = (m: Money): Purse[] => m.purses.filter((p) => !p.shut);
/** The account that was used last, for the next one */
export const usual = (m: Money): string => { const last = m.entries.toSorted((a, b) => b.at - a.at).find((e) => e.is !== 'move' && open(m).some((p) => p.id === e.purse)); return last?.purse ?? (open(m).find((p) => !isDebt(p.is)) ?? open(m)[0])?.id ?? ''; };

export const titleOf = (e: Entry, m: Money): string => e.what || (e.is === 'move' ? `To ${named(purseOf(m, e.to))}` : e.is === 'fix' ? 'Corrected' : e.kind || 'Without a name');
/** With a plus for what came in, and a minus for what went out */
export function Much({ e, m, from }: { e: Entry; m: Money; /** As this account sees it */ from?: string }) {
  const there = e.is === 'move' && from === e.to;
  const n = there ? e.got || e.much : e.much;
  const up = e.is === 'in' || there || (e.is === 'fix' && e.much > 0);
  const sign = e.is === 'move' && !from ? '' : up ? '+' : '−';
  return <b class={sign === '+' ? 'plus_' : ''}>{sign}{moneyText(Math.abs(n), coinOf(m, there ? e.to : e.purse))}</b>;
}
/** A few of them, where there is something else to see too */
export const Rows = ({ all, m, go, from }: { all: Entry[]; m: Money; go: Does['go']; from?: string }) => (
  <ul class="lines_">{all.map((e) => <li key={e.id}><button onClick={() => go({ place: 'entries', at: e.id })}><span><b>{titleOf(e, m)}</b><small>{[dayText(e.day), e.is === 'move' ? `${named(purseOf(m, e.purse))} to ${named(purseOf(m, e.to))}` : from ? e.kind : named(purseOf(m, e.purse))].filter(Boolean).join(', ')}</small></span><span class="much_"><Much e={e} m={m} {...(from ? { from } : {})} /></span></button></li>)}</ul>
);
export const latest = (all: Entry[]): Entry[] => all.toSorted((a, b) => (a.day > b.day ? -1 : a.day < b.day ? 1 : b.at - a.at));

/** How much of it is there, as a bar. Over the whole it turns red, if that is bad */
export const Meter = ({ n, of, name, bad = false }: { n: number; of: number; name: string; bad?: boolean }) => { const part = of > 0 ? n / of : n > 0 ? 1 : 0; return <div class={`meter_ ${bad && n > of ? 'past_' : bad && part >= 0.85 ? 'near_' : ''}`} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0, Math.min(1, part)) * 100)}><i style={{ width: `${100 * Math.max(0, Math.min(1, part))}%` }} /></div>; };

export const Amount = ({ label, value, set, currency, below = false }: { label: string; value: number; set: (n: number) => void; currency: string; below?: boolean }) => <Field label={`${label}, in ${currency}`}><NumberIn label={label} min={below ? -1e12 : 0} max={1e12} step={10 ** -digitsOf(currency)} value={value} set={set} /></Field>;
export const WhichPurse = ({ label = 'Account', value, set, m, but }: { label?: string; value: string; set: (id: string) => void; m: Money; /** Not this one */ but?: string }) => <Field label={label}><select class="in_" value={value} onChange={(e) => set(e.currentTarget.value)}><option value="">Choose one</option>{m.purses.filter((p) => (!p.shut || p.id === value) && p.id !== but).map((p) => <option key={p.id} value={p.id}>{named(p)}, {p.currency}</option>)}</select></Field>;
/** What it is for: one of the usual ones, one that they made before, or a new one */
/** All the categories that there are, with their own */
export const kindsOf = (m: Money, is: 'out' | 'in'): string[] => [...new Set([...(is === 'out' ? SPENT : EARNED), ...m.entries.filter((e) => e.is === is).map((e) => e.kind), ...m.plans.filter((p) => p.is === is).map((p) => p.kind), ...(is === 'out' ? m.limits.map((l) => l.kind) : [])])].filter(Boolean);
export function Category({ value, set, m, is = 'out' }: { value: string; set: (x: string) => void; m: Money; is?: 'out' | 'in' }) {
  const [own, setOwn] = useState(false);
  if (own) return <Field label="Your own category"><input class="in_" autofocus maxLength={40} value={value} onInput={(e) => set(e.currentTarget.value)} /></Field>;
  const all = [...new Set([...kindsOf(m, is), value])].filter(Boolean);
  return <Field label="Category"><select class="in_" value={value} onChange={(e) => { const x = e.currentTarget.value; if (x === '+') { setOwn(true); set(''); } else set(x); }}><option value="">None</option>{all.map((k) => <option key={k} value={k}>{k}</option>)}<option value="+">One of my own…</option></select></Field>;
}
export const ARROWS = 'M3 6.500h11M11 3.500l3 3-3 3M15 11.500H4M7 8.500l-3 3 3 3';
export const WALLET = 'M3 5.500h11.500v9.500H3zM3 5.500 11.500 3v2.500M14.500 8.500h-3a1.700 1.700 0 0 0 0 3.500h3';
export const AGAIN = 'M14.800 7.500A6 6 0 0 0 4 5.500M3.200 10.500A6 6 0 0 0 14 12.500M4 2.700v2.900h2.900M14 15.300v-2.900h-2.900';
export const GAUGE = 'M3 12.500a6 6 0 1 1 12 0M9 12.500l3-4';
export const FLAG = 'M4.500 15.500v-13M4.500 3.500h9l-2 3 2 3h-9';
