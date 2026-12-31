// A small business: its customers, what it sells, what came in and what went out.
//
// Money and stock are never kept as one number. Each payment and each change of the stock is an entry of
// its own, and what was sold is read from the invoices. So two computers that were apart both keep what
// was done on them, and nothing is counted twice.

import { type Bill, type Brand, digitsOf, MOST_BILLS, readBill, readBrand, round, totals } from './bills.ts';
import { id, isId, list, num, oneOf, rec, str, within } from './read.ts';

export interface Client { id: string; brand: string; name: string; lines: string; email: string; phone: string; taxId: string; note: string; at: number }
/** Something that is sold. A service has no stock */
export interface Good { id: string; brand: string; name: string; code: string; unit: string; price: number; cost: number; currency: string; is: 'thing' | 'service'; /** It is time to buy more below this. 0 is never */ low: number; at: number }
export const MOVES = { bought: 'Bought', made: 'Made', returned: 'Came back', lost: 'Lost or broken', used: 'Used', count: 'Counted' } as const;
export type MoveWhy = keyof typeof MOVES;
/** A change of the stock that isn't a sale */
export interface Move { id: string; brand: string; good: string; day: string; n: number; why: MoveWhy; note: string; at: number }
export const WAYS = { transfer: 'Bank transfer', cash: 'Cash', card: 'Card', other: 'Another way' } as const;
export type Way = keyof typeof WAYS;
/** What somebody paid for an invoice. Below zero it was given back */
export interface Pay { id: string; brand: string; bill: string; day: string; much: number; how: Way; note: string; at: number }
export const COSTS = ['Stock', 'Rent', 'Salaries', 'Transport', 'Electricity', 'Internet and phone', 'Software', 'Advertising', 'Tax', 'Fees', 'Repairs', 'Other'] as const;
export interface Cost { id: string; brand: string; day: string; what: string; kind: string; to: string; much: number; currency: string; note: string; at: number }

/** Everything of the businesses. It has a file of its own */
export interface Shop { bills: Bill[]; brands: Brand[]; clients: Client[]; goods: Good[]; moves: Move[]; pays: Pay[]; costs: Cost[] }
export type ShopKind = keyof Shop;

const words = (x: unknown, most: number) => str(x, '').slice(0, most);
const day = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : '');
const money = (x: unknown) => within(x, -1e12, 1e12, 0);
const of = (x: unknown) => (isId(x) ? x : '');
const coin = (x: unknown) => (/^[A-Z]{3}$/.test(str(x, '')) ? (x as string) : 'USD');

export function readClient(raw: unknown): Client { const c = rec(raw); return { id: id(c.id), brand: of(c.brand), name: words(c.name, 120), lines: words(c.lines, 600), email: words(c.email, 200), phone: words(c.phone, 80), taxId: words(c.taxId, 80), note: words(c.note, 2000), at: num(c.at, 0) }; }
export function readGood(raw: unknown): Good { const g = rec(raw); return { id: id(g.id), brand: of(g.brand), name: words(g.name, 200), code: words(g.code, 60), unit: words(g.unit, 20), price: money(g.price), cost: money(g.cost), currency: coin(g.currency), is: oneOf(g.is, ['thing', 'service'] as const, 'thing'), low: within(g.low, 0, 1e9, 0), at: num(g.at, 0) }; }
export function readMove(raw: unknown): Move { const x = rec(raw); return { id: id(x.id), brand: of(x.brand), good: of(x.good), day: day(x.day), n: within(x.n, -1e9, 1e9, 0), why: oneOf(x.why, Object.keys(MOVES) as MoveWhy[], 'count'), note: words(x.note, 300), at: num(x.at, 0) }; }
export function readPay(raw: unknown): Pay { const x = rec(raw); return { id: id(x.id), brand: of(x.brand), bill: of(x.bill), day: day(x.day), much: money(x.much), how: oneOf(x.how, Object.keys(WAYS) as Way[], 'transfer'), note: words(x.note, 300), at: num(x.at, 0) }; }
export function readCost(raw: unknown): Cost { const x = rec(raw); return { id: id(x.id), brand: of(x.brand), day: day(x.day), what: words(x.what, 200), kind: words(x.kind, 40), to: words(x.to, 120), much: money(x.much), currency: coin(x.currency), note: words(x.note, 1000), at: num(x.at, 0) }; }

/** How each kind is read, and how many there may be */
export const SHOP: { [K in ShopKind]: { read: (raw: unknown) => Shop[K][number]; most: number } } = {
  bills: { read: readBill, most: MOST_BILLS.bills }, brands: { read: readBrand, most: MOST_BILLS.brands }, clients: { read: readClient, most: 5000 },
  goods: { read: readGood, most: 5000 }, moves: { read: readMove, most: 20_000 }, pays: { read: readPay, most: 20_000 }, costs: { read: readCost, most: 20_000 },
};
export const KINDS = Object.keys(SHOP) as ShopKind[];
export const isShopKind = (x: unknown): x is ShopKind => typeof x === 'string' && Object.hasOwn(SHOP, x);
export const emptyShop = (): Shop => ({ bills: [], brands: [], clients: [], goods: [], moves: [], pays: [], costs: [] });
export const shopOf = (s: Shop): Shop => ({ bills: s.bills, brands: s.brands, clients: s.clients, goods: s.goods, moves: s.moves, pays: s.pays, costs: s.costs });
export function readShop(raw: unknown): Shop {
  const from = rec(raw);
  const all = <K extends ShopKind>(k: K): Shop[K] => {
    const { read, most } = SHOP[k];
    return [...new Map(list(from[k]).filter((x) => isId(rec(x).id)).map((x) => [rec(x).id as string, read(x)])).values()].slice(0, most) as Shop[K];
  };
  return { bills: all('bills'), brands: all('brands'), clients: all('clients'), goods: all('goods'), moves: all('moves'), pays: all('pays'), costs: all('costs') };
}

/** What is there after one was put in or changed */
export function putIn<K extends ShopKind>(shop: Shop, k: K, raw: unknown): Shop[K] {
  const x = SHOP[k].read(raw);
  const all = shop[k] as { id: string }[];
  const next = all.some((y) => y.id === x.id) ? all.map((y) => (y.id === x.id ? x : y)) : [...all, x];
  if (next.length > SHOP[k].most) throw new Error('There are too many');
  return next as Shop[K];
}
/** What goes with it goes too. What an invoice says about a customer or a product stays on the invoice */
export function takeOut(shop: Shop, k: ShopKind, id: string): Shop {
  const but = <T extends { id: string }>(all: T[], is: (x: T) => boolean) => (all.some(is) ? all.filter((x) => !is(x)) : all);
  if (k === 'brands' && shop.bills.some((b) => b.brand === id)) throw new Error('It has invoices');
  const next = { ...shop, [k]: but(shop[k] as { id: string }[], (x) => x.id === id) } as Shop;
  if (k === 'bills') next.pays = but(next.pays, (x) => x.bill === id);
  if (k === 'goods') next.moves = but(next.moves, (x) => x.good === id);
  if (k === 'brands') for (const y of ['clients', 'goods', 'moves', 'pays', 'costs'] as const) (next[y] as { id: string; brand: string }[]) = but(next[y] as { id: string; brand: string }[], (x) => x.brand === id);
  return next;
}
/** Only what one business has */
export const inBrand = (s: Shop, brand: string): Shop => {
  const own = <T extends { brand: string }>(all: T[]) => all.filter((x) => x.brand === brand);
  const bills = own(s.bills);
  const has = new Set(bills.map((b) => b.id)); // an invoice may have gone from one business to another, and its payments with it
  return { bills, brands: s.brands.filter((b) => b.id === brand), clients: own(s.clients), goods: own(s.goods), moves: own(s.moves), pays: s.pays.filter((p) => has.has(p.bill)), costs: own(s.costs) };
};

// ---------- money ----------

const sum = (all: number[], currency: string) => round(all.reduce((n, x) => n + x, 0), digitsOf(currency));
export const paysOf = (pays: Pay[], bill: string): Pay[] => pays.filter((p) => p.bill === bill).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at));
/** As it stands on the paper: with everything that was paid for it */
export const paidUp = (b: Bill, pays: Pay[]): Bill => { const got = paysOf(pays, b.id); return got.length ? { ...b, paid: sum([b.paid, ...got.map((p) => p.much)], b.currency) } : b; };
/** What is still to come for it */
export const dueOf = (b: Bill, pays: Pay[]): number => totals(paidUp(b, pays)).due;
/** Another one of the same business has that number */
export const clash = (b: Bill, all: Bill[]): Bill | undefined => (b.number.trim() ? all.find((x) => x.id !== b.id && x.brand === b.brand && x.kind === b.kind && x.number.trim().toLowerCase() === b.number.trim().toLowerCase()) : undefined);
/** It went out, so it counts */
const counts = (b: Bill) => b.state !== 'draft';
/** Something that was sold at once, with a receipt and no invoice */
export const isSale = (b: Bill): boolean => b.kind === 'receipt' && b.sale;

export interface Flow { day: string; much: number; currency: string }
/** What came in. An invoice that was marked as paid without a payment counts on its day */
export function cameIn(s: Shop): Flow[] {
  const by = new Map(s.bills.map((b) => [b.id, b]));
  const out: Flow[] = s.pays.flatMap((p) => { const b = by.get(p.bill); return b ? [{ day: p.day, much: p.much, currency: b.currency }] : []; });
  for (const b of s.bills) {
    if (isSale(b) && counts(b)) out.push({ day: b.date, much: totals(b).total, currency: b.currency });
    else if (b.kind === 'invoice' && counts(b)) {
      const got = paysOf(s.pays, b.id).map((p) => p.much);
      const rest = b.state === 'paid' ? sum([totals(b).total, ...got.map((n) => -n)], b.currency) : b.paid;
      if (rest) out.push({ day: b.date, much: rest, currency: b.currency });
    } else if (b.kind === 'credit' && b.state === 'paid') out.push({ day: b.date, much: -totals(b).total, currency: b.currency });
  }
  return out;
}
/** By month, the latest first: what came in, what went out */
export function months(s: Shop, currency: string, today: string, n = 6): { month: string; came: number; went: number }[] {
  const came = cameIn(s).filter((x) => x.currency === currency);
  const went = s.costs.filter((x) => x.currency === currency);
  const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7);
    const all = (x: { day: string; much: number }[]) => sum(x.filter((z) => z.day.startsWith(d)).map((z) => z.much), currency);
    return { month: d, came: all(came), went: all(went) };
  });
}
export interface Debt { name: string; client: string; currency: string; much: number; late: number; bills: Bill[] }
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Who owes what, the most first. `late` is what should have been paid by today */
export function debts(s: Shop, today: string): Debt[] {
  const out = new Map<string, Debt>();
  for (const b of s.bills) {
    if (b.kind !== 'invoice' || b.state !== 'sent') continue;
    const due = dueOf(b, s.pays);
    if (due <= 0) continue;
    const key = `${b.client || b.to.name.trim().toLowerCase()} ${b.currency}`;
    const d = out.get(key) ?? { name: s.clients.find((c) => c.id === b.client)?.name || b.to.name, client: b.client, currency: b.currency, much: 0, late: 0, bills: [] };
    d.much = sum([d.much, due], b.currency);
    if (b.due && b.due < today) d.late = sum([d.late, due], b.currency);
    d.bills.push(b);
    out.set(key, d);
  }
  return [...out.values()].sort((a, b) => b.late - a.late || b.much - a.much);
}
/** The currencies that a business has to do with, its own first */
export const coinsOf = (s: Shop, own: string): string[] => [...new Set([own, ...s.bills.filter(counts).map((b) => b.currency), ...s.costs.map((c) => c.currency)])].filter(Boolean);

// ---------- customers ----------

export const billsOf = (c: Client, bills: Bill[]): Bill[] => bills.filter((b) => b.client === c.id || (!b.client && same(b.to.name, c.name) && c.name.trim() !== ''));
/** Those who are on an invoice, and not among the customers yet */
export function strangers(s: Shop): Bill['to'][] {
  const known = new Set(s.clients.map((c) => c.name.trim().toLowerCase()));
  return [...new Map(s.bills.toSorted((a, b) => a.at - b.at).filter((b) => b.to.name.trim() && !b.client && !known.has(b.to.name.trim().toLowerCase())).map((b) => [b.to.name.trim().toLowerCase(), b.to])).values()];
}

// ---------- stock ----------

export interface Step { day: string; n: number; what: string; note: string; /** The entry, or the invoice */ move?: string; bill?: string; at: number }
/** Everything that changed how many there are, the latest first */
export function history(g: Good, s: Shop): Step[] {
  const out: Step[] = s.moves.filter((x) => x.good === g.id).map((x) => ({ day: x.day, n: x.n, what: MOVES[x.why], note: x.note, move: x.id, at: x.at }));
  for (const b of s.bills) {
    const back = b.kind === 'credit';
    if (!counts(b) || !(b.kind === 'invoice' || back || isSale(b))) continue;
    const n = b.items.filter((x) => x.good === g.id).reduce((m, x) => m + x.qty, 0);
    if (n) out.push({ day: b.date, n: round(back ? n : -n, 3), what: back ? 'Came back' : 'Sold', note: [b.number, b.to.name].filter(Boolean).join(', '), bill: b.id, at: b.at });
  }
  return out.sort((a, b) => (a.day > b.day ? -1 : a.day < b.day ? 1 : b.at - a.at));
}
/** How many there are now, of everything */
export function stock(s: Shop): Map<string, number> {
  const out = new Map<string, number>();
  const add = (good: string, n: number) => out.set(good, round((out.get(good) ?? 0) + n, 3));
  for (const x of s.moves) add(x.good, x.n);
  for (const b of s.bills) if (counts(b) && (b.kind === 'invoice' || b.kind === 'credit' || isSale(b))) for (const x of b.items) if (x.good) add(x.good, b.kind === 'credit' ? x.qty : -x.qty);
  return out;
}
export const isLow = (g: Good, n: number): boolean => g.is === 'thing' && (n < 0 || (g.low > 0 && n <= g.low));
