// People: who they are, how they are found, and how two versions of one become one

import { id, isId, list, newId, num, rec, str } from './read.ts';
import { plain } from './search.ts';

/** An email, a number or a page, and what somebody calls it, such as Work */
export interface Way { as: string; value: string }
export interface Spot { as: string; street: string; city: string; region: string; code: string; country: string }
export interface Contact {
  id: string; first: string; middle: string; last: string; prefix: string; suffix: string; nick: string; org: string; title: string;
  emails: Way[]; phones: Way[]; places: Spot[]; links: Way[];
  /** 1985-04-12, or --04-12 if nobody knows the year. Empty is unknown */
  born: string; note: string; labels: string[];
  star: boolean; /** The account that it is kept in as well. Empty is only here */ home: string; /** What that account calls it */ uid: string; at: number;
}
/** What an account has of it too */
export const PARTS = ['first', 'middle', 'last', 'prefix', 'suffix', 'nick', 'org', 'title', 'emails', 'phones', 'places', 'links', 'born', 'note', 'labels'] as const satisfies readonly (keyof Contact)[];
export type Card = Pick<Contact, (typeof PARTS)[number]>;
export const MOST_CONTACTS = 30_000;

const line = (x: unknown, most = 200) => str(x, '').replace(/\s+/g, ' ').trim().slice(0, most);
const way = (raw: unknown): Way => { const w = rec(raw); return { as: line(w.as, 40), value: line(w.value, 500) }; };
const ways = (raw: unknown): Way[] => { const all = list(raw).map(way).filter((w) => w.value); return all.filter((w, i) => all.findIndex((x) => x.value === w.value) === i).slice(0, 50); };
const spot = (raw: unknown): Spot => { const p = rec(raw); return { as: line(p.as, 40), street: str(p.street, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, 500), city: line(p.city), region: line(p.region), code: line(p.code, 40), country: line(p.country) }; };
/** A birthday, with or without its year */
export function readBorn(x: unknown): string { const m = /^(?:(\d{4})|-)-(\d\d)-(\d\d)$/.exec(str(x, '')); if (!m) return ''; const [mo, d] = [Number(m[2]), Number(m[3])]; return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(m[1] ? Number(m[1]) : 2024, mo, 0).getDate() ? (x as string) : ''; }
export const readCard = (raw: unknown): Card => {
  const c = rec(raw);
  return {
    first: line(c.first, 120), middle: line(c.middle, 120), last: line(c.last, 120), prefix: line(c.prefix, 60), suffix: line(c.suffix, 60), nick: line(c.nick, 120), org: line(c.org), title: line(c.title),
    emails: ways(c.emails), phones: ways(c.phones), places: list(c.places).map(spot).filter((p) => spotText(p)).slice(0, 20), links: ways(c.links),
    born: readBorn(c.born), note: str(c.note, '').replace(/\r\n?/g, '\n').trim().slice(0, 20_000), labels: [...new Set(list(c.labels).map((x) => line(x, 60)).filter(Boolean))].slice(0, 60),
  };
};
export const readContact = (raw: unknown): Contact => { const c = rec(raw); return { id: id(c.id), ...readCard(c), star: c.star === true, home: isId(c.home) ? c.home : '', uid: str(c.uid, '').slice(0, 400), at: num(c.at, 0) }; };
export const readContacts = (raw: unknown): Contact[] => [...new Map(list(raw).filter((x) => isId(rec(x).id)).map((x) => [rec(x).id as string, readContact(x)])).values()].slice(0, MOST_CONTACTS);
export const newContact = (more: Partial<Contact> = {}): Contact => readContact({ id: newId(), at: Date.now(), ...more });
export const cardOf = (c: Card): Card => Object.fromEntries(PARTS.map((k) => [k, c[k]])) as unknown as Card;
export const sameCard = (a: Card, b: Card): boolean => PARTS.every((k) => same(a[k], b[k]));
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

// ---------- names, and finding them ----------

export const fullName = (c: Card): string => [c.prefix, c.first, c.middle, c.last].filter(Boolean).join(' ') + (c.suffix && (c.first || c.last) ? `, ${c.suffix}` : c.suffix);
export const nameOf = (c: Card): string => fullName(c) || c.nick || c.org || c.emails[0]?.value || c.phones[0]?.value || 'No name';
/** What stands below the name */
export const sayOf = (c: Card): string => { const name = nameOf(c); return [[c.title, c.org].filter((x) => x && x !== name).join(', '), c.emails[0]?.value, c.phones[0]?.value].find((x) => x && x !== name) ?? ''; };
export const spotText = (p: Spot): string => [p.street, [p.code, p.city].filter(Boolean).join(' '), p.region, p.country].filter(Boolean).join('\n');
export const digits = (x: string) => x.replace(/\D/g, '');
/** The same number, whether its country is written or not. Short ones have to be the same */
export const sameNumber = (a: string, b: string): boolean => { const [x, y] = [digits(a), digits(b)]; return x === y ? x !== '' : x.length > 8 && y.length > 8 && x.slice(-9) === y.slice(-9); };
export type Order = 'first' | 'last';
export function sorted(all: readonly Contact[], by: Order): Contact[] {
  const key = (c: Contact) => plain((by === 'last' ? [c.last, c.first, c.middle] : [c.first, c.middle, c.last]).filter(Boolean).join(' ') || nameOf(c));
  const how = new Intl.Collator(undefined, { numeric: true });
  return all.map((c) => ({ c, k: key(c) })).sort((a, b) => how.compare(a.k, b.k) || (a.c.id < b.c.id ? -1 : 1)).map((x) => x.c);
}
const textOf = (c: Contact) => plain([fullName(c), c.nick, c.org, c.title, ...c.emails.map((w) => w.value), ...c.phones.map((w) => w.value), ...c.labels, ...c.places.map(spotText), ...c.links.map((w) => w.value), c.note].join('\n'));
const texts = new WeakMap<Contact, string>(); // one is never changed in its place
export function findIn(all: readonly Contact[], q: string): Contact[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  const n = /^[\d\s()+./-]+$/.test(q) ? digits(q).replace(/^0+/, '') : '';
  if (!words.length) return [...all];
  return all.filter((c) => { let t = texts.get(c); if (t === undefined) texts.set(c, t = textOf(c)); return words.every((w) => t.includes(w)) || (n.length > 2 && c.phones.some((p) => digits(p.value).includes(n))); });
}
/** Those with an address that begin with this, for the field of a letter */
export function mailsFor(all: readonly Contact[], q: string, most = 6): { name: string; mail: string }[] {
  const w = plain(q.trim());
  if (!w) return [];
  return all.flatMap((c) => c.emails.map((e) => ({ name: nameOf(c), mail: e.value, star: c.star }))).filter((x) => ` ${plain(x.name)}`.includes(` ${w}`) || plain(x.mail).startsWith(w)).sort((a, b) => Number(b.star) - Number(a.star) || a.name.localeCompare(b.name)).slice(0, most).map(({ name, mail }) => ({ name: name === mail ? '' : name, mail }));
}
/** The next birthdays. `days` is how many days it takes */
export function birthdays(all: readonly Contact[], today: Date, within = 31): { c: Contact; days: number; age: number | null }[] {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return all.filter((c) => c.born).map((c) => {
    const [mo, d] = [Number(c.born.slice(-5, -3)), Number(c.born.slice(-2))];
    // Somebody who was born on a leap day has it on the 28th in other years
    const on = (y: number) => new Date(y, mo - 1, Math.min(d, new Date(y, mo, 0).getDate()));
    const next = on(t.getFullYear()) < t ? on(t.getFullYear() + 1) : on(t.getFullYear());
    const year = c.born.startsWith('-') ? 0 : Number(c.born.slice(0, 4));
    return { c, days: Math.round((next.getTime() - t.getTime()) / 86_400_000), age: year > 1800 && next.getFullYear() > year ? next.getFullYear() - year : null };
  }).filter((x) => x.days <= within).sort((a, b) => a.days - b.days);
}

// ---------- two that are one ----------

const nameKey = (c: Card) => plain([c.first, c.last].join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Whether two are surely the same person: the same name, and nothing that says otherwise, or a way to reach them that is the same */
export const samePerson = (a: Card, b: Card): boolean => {
  const mails = a.emails.some((x) => b.emails.some((y) => x.value.toLowerCase() === y.value.toLowerCase()));
  const phones = a.phones.some((x) => b.phones.some((y) => sameNumber(x.value, y.value)));
  const [n, m] = [nameKey(a), nameKey(b)];
  if (n && n === m) return mails || phones || !(a.emails.length || a.phones.length) || !(b.emails.length || b.phones.length);
  return (!n || !m) && (mails || phones) && !(a.org && b.org && a.org !== b.org);
};
/** Where one that is the same person could be found */
export const keysOf = (c: Card): string[] => [`n${c.first} ${c.last}`.toLowerCase(), ...c.emails.map((e) => `m${e.value.toLowerCase()}`), ...c.phones.map((p) => `p${digits(p.value).slice(-9)}`)];
/** Who of these is the same person as somebody that is here already */
export function known(all: readonly Contact[], cards: readonly Card[]): (Contact | null)[] {
  const by = new Map<string, Contact[]>();
  for (const c of all) for (const k of keysOf(c)) { const g = by.get(k); if (g) g.push(c); else by.set(k, [c]); }
  return cards.map((c) => keysOf(c).flatMap((k) => by.get(k) ?? []).find((x) => samePerson(x, c)) ?? null);
}
/** Groups that could each be one person. `apart` are pairs that somebody said are two */
export function twins(all: readonly Contact[], apart: ReadonlySet<string> = new Set()): Contact[][] {
  const by = new Map<string, Contact[]>();
  const put = (k: string, c: Contact) => { const g = by.get(k); if (g) g.push(c); else by.set(k, [c]); };
  for (const c of all) {
    const n = nameKey(c);
    if (n.includes(' ')) put(`n${n}`, c);
    for (const e of c.emails) put(`m${e.value.toLowerCase()}`, c);
    for (const p of c.phones) { const d = digits(p.value); if (d.length > 6) put(`p${d.slice(-9)}`, c); }
  }
  const up = new Map<string, string>();
  const root = (x: string): string => { const p = up.get(x); if (!p || p === x) return x; const r = root(p); up.set(x, r); return r; };
  for (const [k, g] of by) {
    if (g.length < 2 || g.length > 12) continue; // the number of an office isn't a person
    for (let i = 1; i < g.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [g[j]!, g[i]!];
      // A family may share a telephone, and a couple an address: then their names say that they are two
      if (a.id === b.id || apart.has(pairOf(a, b)) || (k[0] !== 'n' && nameKey(a) && nameKey(b) && nameKey(a) !== nameKey(b) && !(k[0] === 'm' && near(nameKey(a), nameKey(b))))) continue;
      up.set(root(a.id), root(b.id));
    }
  }
  const groups = new Map<string, Contact[]>();
  for (const c of all) if (up.size) { const r = root(c.id); groups.set(r, [...(groups.get(r) ?? []), c]); }
  return [...groups.values()].filter((g) => g.length > 1);
}
export const pairOf = (a: Contact, b: Contact): string => [a.id, b.id].sort().join(' ');
/** One name has all the words of the other, such as Ada and Ada Obi */
const near = (a: string, b: string) => { const [x, y] = [a.split(' '), b.split(' ')]; return x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)); };
const both = (a: Way[], b: Way[], eq: (x: string, y: string) => boolean): Way[] => [...a, ...b.filter((w) => !a.some((x) => eq(x.value, w.value)))];
const low = (x: string, y: string) => x.toLowerCase() === y.toLowerCase();
/** All of them in the first one. Nothing that somebody wrote is lost */
export function join(all: readonly Contact[]): Contact {
  // One that an account has goes first, so that it stays there. Of those, the one that says the most
  const [head, ...rest] = [...all].sort((a, b) => Number(Boolean(b.home)) - Number(Boolean(a.home)) || JSON.stringify(cardOf(b)).length - JSON.stringify(cardOf(a)).length);
  return rest.reduce((c, x): Contact => {
    const named = nameKey(c).length >= nameKey(x).length ? c : x;
    const notes = [c.note, x.note].filter(Boolean);
    return readContact({
      ...c, first: named.first, middle: named.middle || c.middle || x.middle, last: named.last, prefix: c.prefix || x.prefix, suffix: c.suffix || x.suffix, nick: c.nick || x.nick, org: c.org || x.org, title: c.title || x.title, born: c.born && !c.born.startsWith('-') ? c.born : x.born || c.born,
      emails: both(c.emails, x.emails, low), phones: both(c.phones, x.phones, sameNumber), links: both(c.links, x.links, low), places: [...c.places, ...x.places.filter((p) => !c.places.some((y) => plain(spotText(y)) === plain(spotText(p))))],
      note: notes[0]?.includes(notes[1] ?? '') ? notes[0] : notes.join('\n\n'), labels: [...c.labels, ...x.labels], star: c.star || x.star, at: Date.now(),
    });
  }, head!);
}

/**
 * What came of a contact that may have changed here and in an account since they were last the same.
 * `here` and `there` are how it was then on each side. They may differ: an account doesn't keep everything.
 */
export function weave(mine: Card, here: Card, theirs: Card, there: Card): { card: Card; /** The account has to hear of it */ news: boolean } {
  const out: Record<string, unknown> = {};
  let news = false;
  for (const k of PARTS) {
    const [iDid, theyDid] = [!same(mine[k], here[k]), !same(theirs[k], there[k])];
    if (!iDid) { out[k] = theyDid ? theirs[k] : mine[k]; continue; }
    if (same(mine[k], theirs[k])) { out[k] = mine[k]; continue; }
    news = true;
    if (!theyDid) { out[k] = mine[k]; continue; }
    // Both changed it. Of a list each change counts, of a note both stay, and of anything else the one from here
    const [m, h, t, o] = [mine[k], here[k], theirs[k], there[k]];
    if (Array.isArray(m)) {
      const has = (all: unknown, x: unknown) => (all as unknown[]).some((y) => same(x, y));
      out[k] = [...(m as unknown[]).filter((x) => !has(o, x) || has(t, x)), ...(t as unknown[]).filter((x) => !has(h, x) && !has(o, x) && !has(m, x))];
    } else out[k] = k === 'note' && t && m ? `${m as string}\n\n${t as string}` : m;
  }
  const card = readCard(out);
  return { card, news: news && !sameCard(card, theirs) };
}

/** What is there after one was put in or changed */
export function keepContact(all: readonly Contact[], raw: unknown): Contact[] {
  const c = readContact(raw);
  const next = all.some((x) => x.id === c.id) ? all.map((x) => (x.id === c.id ? c : x)) : [...all, c];
  if (next.length > MOST_CONTACTS) throw new Error('There are too many');
  return next;
}
/** For an account it is the same one on each computer, whoever gets it first. A hash that is the same everywhere, and nobody has to hide anything from */
export function idFrom(text: string): string {
  let [a, b, c] = [0x811c9dc5, 0x9747b28c, 0x5bd1e995];
  for (let i = 0; i < text.length; i++) { const x = text.charCodeAt(i); a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ x, 0x85ebca6b) + a | 0; c = Math.imul(c + x ^ (b >>> 13), 0xc2b2ae35); }
  return [a, b, c].map((x) => (x >>> 0).toString(36).padStart(7, '0')).join('');
}
