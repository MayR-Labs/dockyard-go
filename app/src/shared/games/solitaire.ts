import { shuffled } from './index.ts';

/** 0 to 51: the suit is the tens of thirteen, in the order spades, hearts, clubs, diamonds */
export type Card = number;
export const SUITS = ['♠', '♥', '♣', '♦'] as const;
export const suit = (c: Card) => Math.floor(c / 13);
export const rank = (c: Card) => (c % 13) + 1;
export const red = (c: Card) => suit(c) % 2 === 1;
export const face = (c: Card) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank(c)] ?? String(rank(c));
export const spoken = (c: Card) => `${{ 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }[rank(c)] ?? rank(c)} of ${['spades', 'hearts', 'clubs', 'diamonds'][suit(c)]}`;

export interface Pile { down: Card[]; up: Card[] }
export interface Deal { stock: Card[]; waste: Card[]; home: Card[][]; piles: Pile[]; draw: 1 | 3; moves: number }
export type From = { pile: number; at: number } | 'waste' | { home: number };

export function make(draw: 1 | 3, random = Math.random): Deal {
  const cards = shuffled(Array.from({ length: 52 }, (_, i) => i), random);
  const piles = Array.from({ length: 7 }, (_, i): Pile => ({ down: cards.splice(0, i), up: cards.splice(0, 1) }));
  return { stock: cards, waste: [], home: [[], [], [], []], piles, draw, moves: 0 };
}

const copy = (d: Deal): Deal => ({ ...d, stock: [...d.stock], waste: [...d.waste], home: d.home.map((h) => [...h]), piles: d.piles.map((p) => ({ down: [...p.down], up: [...p.up] })), moves: d.moves + 1 });

/** The next cards of the stock, or the whole waste back into it */
export function turn(d: Deal): Deal | null {
  if (!d.stock.length && !d.waste.length) return null;
  const n = copy(d);
  if (!n.stock.length) {
    n.stock = n.waste.reverse();
    n.waste = [];
  } else for (let i = 0; i < d.draw && n.stock.length; i++) n.waste.push(n.stock.pop()!);
  return n;
}

export function held(d: Deal, from: From): Card[] {
  if (from === 'waste') return d.waste.slice(-1);
  if ('home' in from) return d.home[from.home]!.slice(-1);
  return d.piles[from.pile]!.up.slice(from.at);
}
function take(d: Deal, from: From, count: number): void {
  if (from === 'waste') d.waste.pop();
  else if ('home' in from) d.home[from.home]!.pop();
  else {
    const p = d.piles[from.pile]!;
    p.up.splice(-count);
    if (!p.up.length && p.down.length) p.up.push(p.down.pop()!);
  }
}

export function toPile(d: Deal, from: From, to: number): Deal | null {
  const cards = held(d, from);
  const first = cards[0];
  const last = d.piles[to]!.up.at(-1);
  if (first === undefined || (typeof from === 'object' && 'pile' in from && from.pile === to)) return null;
  if (last === undefined ? rank(first) !== 13 : red(last) === red(first) || rank(last) !== rank(first) + 1) return null;
  const n = copy(d);
  take(n, from, cards.length);
  n.piles[to]!.up.push(...cards);
  return n;
}
export function toHome(d: Deal, from: From): Deal | null {
  const cards = held(d, from);
  const c = cards[0];
  if (cards.length !== 1 || c === undefined || (typeof from === 'object' && 'home' in from) || d.home[suit(c)]!.length !== rank(c) - 1) return null;
  const n = copy(d);
  take(n, from, 1);
  n.home[suit(c)]!.push(c);
  return n;
}

/** Where a click sends a card: home if it can, else to the pile where it does most */
export function send(d: Deal, from: From): Deal | null {
  const home = toHome(d, from);
  if (home) return home;
  if (typeof from === 'object' && 'pile' in from && from.at === 0 && !d.piles[from.pile]!.down.length && rank(held(d, from)[0] ?? 0) === 13) return null; // a king has nowhere better
  const to = d.piles.map((p, i) => [i, p.up.length] as const).sort((a, b) => b[1] - a[1]);
  for (const [i] of to) {
    const n = toPile(d, from, i);
    if (n) return n;
  }
  return null;
}

export const won = (d: Deal) => d.home.every((h) => h.length === 13);
/** Nothing is hidden any more: the rest goes by itself */
export const ready = (d: Deal) => !won(d) && !d.stock.length && d.waste.length <= 1 && d.piles.every((p) => !p.down.length);
export function finish(d: Deal): Deal | null {
  for (const from of ['waste' as const, ...d.piles.map((p, pile) => ({ pile, at: p.up.length - 1 }))]) {
    const n = held(d, from).length ? toHome(d, from) : null;
    if (n) return n;
  }
  return null;
}
