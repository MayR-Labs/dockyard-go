// Invoices, quotes and receipts: what is on them, how they look, and what they add up to.
// Several businesses can have their own logo and details. All of it is kept here, and goes to other computers with the sync.

import { FONTS, type Font } from './docs.ts';
import { cleanName, id, isColor, isId, list, newId, num, oneOf, rec, str, within } from './read.ts';

export const TEMPLATES = { classic: 'Classic', modern: 'Modern', minimal: 'Minimal', bold: 'Bold', elegant: 'Elegant', side: 'Sidebar', soft: 'Soft', ledger: 'Ledger' } as const;
export type Template = keyof typeof TEMPLATES;
export const BILL_KINDS = { invoice: 'Invoice', quote: 'Quote', proforma: 'Proforma invoice', receipt: 'Receipt', credit: 'Credit note' } as const;
export type BillKind = keyof typeof BILL_KINDS;
export const BILL_STATES = { draft: 'Draft', sent: 'Sent', paid: 'Paid' } as const;
export type BillState = keyof typeof BILL_STATES;
export const PAPERS = { a4: ['A4', 210, 297], letter: ['Letter', 215.9, 279.4] } as const;

export interface BillLook {
  template: Template; accent: string; font: Font; paper: keyof typeof PAPERS;
  /** Percent of the usual height */
  logo: number; /** Its own word in place of “Invoice” */ title: string; /** At the very bottom */ footer: string;
  /** A large “Paid” over one that is */ stamp: boolean; qty: boolean;
  /** Where the address and the rest of the business stand: under its name, or at the bottom */ reach: 'top' | 'bottom'; /** The address in one line, and phone, email and so on beside each other */ beside: boolean;
  /** The logo, large and faint behind everything. Percent of its strength, and 0 is none */ mark: number;
}
export interface Brand { id: string; name: string; lines: string; email: string; phone: string; web: string; taxId: string; /** The number it is registered under, with what that is called: RC 123456 */ reg: string; /** A small picture, or nothing */ logo: string; /** Where the money goes */ pay: string; /** That it mostly works in. Empty for one from before */ currency: string; at: number }
export interface Line { id: string; text: string; qty: number; price: number; /** What of the stock it is */ good?: string }
export interface Bill {
  id: string; brand: string; kind: BillKind; number: string; state: BillState; /** 2027-01-31 */ date: string; due: string;
  to: { name: string; lines: string; email: string; taxId: string };
  items: Line[]; currency: string; off: { is: 'percent' | 'amount'; n: number }; taxes: { name: string; rate: number }[]; delivery: number; paid: number;
  notes: string; look: BillLook; at: number;
  /** Among the customers, if it is one of them */ client: string; /** A receipt for something that was sold at once, without an invoice */ sale: boolean;
  /** Where it was sent by email the last time, and when */ mailed: { to: string; at: number } | null;
}
export const MOST_BILLS = { bills: 3000, brands: 20, items: 200, taxes: 4, logo: 450_000 } as const;

export function readBillLook(raw: unknown): BillLook {
  const l = rec(raw);
  return {
    template: oneOf(l.template, Object.keys(TEMPLATES) as Template[], 'classic'), accent: isColor(l.accent) ? l.accent : '#0c6485', font: oneOf(l.font, Object.keys(FONTS) as Font[], 'hanken'), paper: oneOf(l.paper, ['a4', 'letter'] as const, 'a4'),
    logo: within(l.logo, 40, 250, 100), title: str(l.title, '').slice(0, 40), footer: str(l.footer, '').slice(0, 300), stamp: l.stamp !== false, qty: l.qty !== false,
    reach: oneOf(l.reach, ['top', 'bottom'] as const, 'top'), beside: l.beside === true, mark: Math.round(within(l.mark, 0, 30, 0)),
  };
}
const isLogo = (x: unknown): x is string => typeof x === 'string' && x.length <= MOST_BILLS.logo && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x);
const words = (x: unknown, most: number) => str(x, '').slice(0, most);
export function readBrand(raw: unknown): Brand {
  const b = rec(raw);
  return { id: id(b.id), name: words(b.name, 120), lines: words(b.lines, 600), email: words(b.email, 200), phone: words(b.phone, 80), web: words(b.web, 200), taxId: words(b.taxId, 80), reg: words(b.reg, 80), logo: isLogo(b.logo) ? b.logo : '', pay: words(b.pay, 1000), currency: isCoin(b.currency) ? b.currency : '', at: num(b.at, 0) };
}
const isCoin = (x: unknown): x is string => typeof x === 'string' && /^[A-Z]{3}$/.test(x);
const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));
/** Large enough for any currency, and small enough to be added up exactly */
const money = (x: unknown) => within(x, -1e12, 1e12, 0);
export function readBill(raw: unknown): Bill {
  const b = rec(raw);
  const [to, off] = [rec(b.to), rec(b.off)];
  return {
    id: id(b.id), brand: isId(b.brand) ? b.brand : '', kind: oneOf(b.kind, Object.keys(BILL_KINDS) as BillKind[], 'invoice'), number: words(b.number, 40), state: oneOf(b.state, Object.keys(BILL_STATES) as BillState[], 'draft'),
    date: isDay(b.date) ? b.date : '', due: isDay(b.due) ? b.due : '', to: { name: words(to.name, 120), lines: words(to.lines, 600), email: words(to.email, 200), taxId: words(to.taxId, 80) },
    items: list(b.items).slice(0, MOST_BILLS.items).map(rec).map((x) => ({ id: id(x.id), text: words(x.text, 1000), qty: within(x.qty, -1e6, 1e6, 1), price: money(x.price), ...(isId(x.good) ? { good: x.good } : {}) })),
    currency: isCoin(b.currency) ? b.currency : 'USD', off: { is: off.is === 'amount' ? 'amount' : 'percent', n: Math.max(0, money(off.n)) },
    taxes: list(b.taxes).slice(0, MOST_BILLS.taxes).map(rec).map((x) => ({ name: words(x.name, 40), rate: within(x.rate, -100, 100, 0) })), delivery: money(b.delivery), paid: Math.max(0, money(b.paid)),
    notes: words(b.notes, 2000), look: readBillLook(b.look), at: num(b.at, 0), client: isId(b.client) ? b.client : '', sale: b.sale === true, mailed: typeof rec(b.mailed).to === 'string' && rec(b.mailed).to ? { to: words(rec(b.mailed).to, 1300), at: num(rec(b.mailed).at, 0) } : null,
  };
}

// ---------- adding up ----------

const places = new Map<string, number>();
/** Digits behind the point: two for most, none for yen, three for dinars */
export function digitsOf(currency: string): number {
  let n = places.get(currency);
  if (n === undefined) { try { n = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2; } catch { n = 2; } places.set(currency, n); }
  return n;
}
/** 1.005 is a little less inside a computer. People expect 1.01 */
export function round(n: number, digits: number): number { const k = 10 ** digits; return (Math.sign(n) * Math.round(Math.abs(n) * k * (1 + Number.EPSILON * 4))) / k || 0; }
export interface Totals { lines: number[]; sub: number; off: number; taxes: number[]; total: number; due: number }
/** Every line and every tax is rounded by itself, the way they stand on the paper, so whoever adds them up gets the same */
export function totals(b: Pick<Bill, 'items' | 'off' | 'taxes' | 'delivery' | 'paid' | 'currency' | 'state' | 'kind'>): Totals {
  const d = digitsOf(b.currency);
  const lines = b.items.map((x) => round(x.qty * x.price, d));
  const sum = (all: number[]) => round(all.reduce((n, x) => n + x, 0), d);
  const sub = sum(lines);
  const off = round(b.off.is === 'percent' ? (sub * Math.min(100, b.off.n)) / 100 : Math.min(b.off.n, Math.max(0, sub)), d);
  const taxes = b.taxes.map((t) => round(((sub - off) * t.rate) / 100, d));
  const total = sum([sub, -off, ...taxes, b.delivery]);
  return { lines, sub, off, taxes, total, due: b.state === 'paid' || b.kind === 'receipt' ? 0 : round(total - b.paid, d) };
}
/** With the sign that people there know, if there is one: ₦, $, € */
export const moneyText = (n: number, currency: string): string => { try { return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; } };

// ---------- new ones ----------

export const dayOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plusDays = (day: string, n: number): string => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const dayText = (day: string): string => (day ? new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }) : '');
const FIRST: Record<BillKind, string> = { invoice: 'INV-0001', quote: 'QUO-0001', proforma: 'PRO-0001', receipt: 'REC-0001', credit: 'CRE-0001' };
/** One more than the highest of that kind. INV-0009 goes on with INV-0010, and 2027/9 with 2027/10 */
export function nextNumber(all: Bill[], brand: string, kind: BillKind): string {
  const own = all.filter((b) => b.brand === brand && b.kind === kind && /\d/.test(b.number)).sort((a, b) => b.at - a.at);
  const split = (s: string) => /^(.*?)(\d+)(\D*)$/s.exec(s)!;
  const [first] = own;
  if (!first) return FIRST[kind];
  const [, head, , tail] = split(first.number);
  const high = own.map((b) => split(b.number)).filter((x) => x[1] === head && x[3] === tail).reduce((m, x) => (BigInt(x[2]!) > BigInt(m) ? x[2]! : m), '0');
  return `${head}${String(BigInt(high) + 1n).padStart(high.length, '0')}${tail}`;
}
/** A new one goes on from the last: the same look, currency, taxes and days to pay */
export function newBill(all: Bill[], brand: string, today: string, kind: BillKind = 'invoice', now = Date.now(), currency = ''): Bill {
  const last = all.filter((b) => b.brand === brand).sort((a, b) => b.at - a.at)[0];
  const days = last?.date && last.due ? Math.round((Date.parse(last.due) - Date.parse(last.date)) / 86_400_000) : 14;
  return readBill({ id: newId(), brand, kind, number: nextNumber(all, brand, kind), date: today, due: plusDays(today, Math.max(0, days)), items: [{ id: newId(), text: '', qty: 1, price: 0 }], currency: last?.currency ?? (currency || 'USD'), sale: kind === 'receipt', taxes: last?.taxes ?? [], notes: last?.notes ?? '', look: last?.look ?? {}, at: now });
}
/** The same work again, or a receipt for an invoice */
export const again = (b: Bill, all: Bill[], today: string, kind = b.kind, now = Date.now()): Bill => ({ ...structuredClone(b), id: newId(), kind, number: nextNumber(all, b.brand, kind), state: kind === 'receipt' ? 'paid' : 'draft', date: today, due: kind === 'receipt' ? '' : newBill(all, b.brand, today).due, paid: 0, sale: false, mailed: null, look: { ...b.look, title: kind === b.kind ? b.look.title : '' }, at: now });
export const isLate = (b: Bill, today: string): boolean => b.state === 'sent' && b.kind === 'invoice' && b.due !== '' && b.due < today;
export const billName = (b: Bill): string => cleanName([b.look.title || BILL_KINDS[b.kind], b.number, b.to.name].filter(Boolean).join(' '), 'Invoice', 120);
/** What is still to come, in each currency */
export function owed(all: Bill[]): [string, number][] {
  const out = new Map<string, number>();
  for (const b of all) if (b.state === 'sent' && b.kind === 'invoice') out.set(b.currency, round((out.get(b.currency) ?? 0) + totals(b).due, digitsOf(b.currency)));
  return [...out].filter(([, n]) => n !== 0);
}
/** Some write what it is in front of their number. Then it isn't said twice */
export const taxText = (n: string): string => (/^(tax|tin|vat|gst|ein|nif|pin|utr)\b/i.test(n.trim()) ? n.trim() : `Tax ID ${n.trim()}`);
/** An address of several lines in one, without two commas in a row */
export const inOneLine = (lines: string): string => lines.split('\n').map((x) => x.trim().replace(/,+$/, '')).filter(Boolean).join(', ');
/** Black or white, whichever is easier to read on that colour */
export function inkOn(c: string): '#ffffff' | '#111417' {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? '#111417' : '#ffffff';
}
