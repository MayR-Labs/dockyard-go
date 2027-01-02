import fs from 'node:fs';
import path from 'node:path';
import { type Account, accountId, type AccountView, addressOf, CALENDARS, type Doubt, KINDS, nameOfAccount, PROVIDERS, readAccounts } from '../shared/accounts.ts';
import { idFrom } from '../shared/contacts.ts';
import { isId, newId, oneOf, rec, str } from '../shared/read.ts';
import { type Book, clean, Dav, DavTrouble, few, type What } from './dav.ts';
import type { Safe } from './mail.ts';
import { writeSafely } from './store.ts';

/** What both sides have, and what it is called there */
export interface Item { id: string; /** The account that it is in. Empty is only here */ home: string; uid: string; at: number }
/** How one of them is read, written and compared. `C` is what an account has of it too */
export interface Talk<T extends Item, C> {
  what: What;
  /** What its two files begin with: the accounts, and how everything was when both sides were last the same */
  files: readonly [string, string];
  /** What a file there ends in */ ext: string;
  most: number;
  accounts: number;
  none: C;
  card(raw: unknown): C;
  of(x: T): C;
  same(a: C, b: C): boolean;
  weave(mine: C, here: C, theirs: C, there: C): { card: C; news: boolean };
  /** Where one that is the same could be found, and whether it is */
  keys(c: C): string[];
  alike(a: C, b: C): boolean;
  /** Null is something else, such as a group or a task */
  read(text: string): { card: C; uid: string; star?: boolean } | null;
  make(raw: object): T;
  write(x: T): string;
  /** The text that is there, with what is different here */
  patch(text: string, x: T): string;
}
/** One of an account: which it is here, and how it was on both sides when they were last the same */
interface Tie<C> { /** Empty is something else, such as a group */ id: string; etag: string; there: C | null; /** If it isn't the same as there, because the account doesn't keep everything */ here?: C; /** It was just written, and what the account made of it isn't known yet */ sent?: true }
type Ties<C> = Record<string, Tie<C>>;
export interface To<T> { all(): readonly T[]; /** New ones, which are kept and shown */ set(all: T[]): void; /** Something about the accounts is different */ told(): void; /** An account was added, changed or taken away by the person here */ kept?(gone?: string): void }

/** What a calendar is called there, and its colour */
const called = (raw: unknown) => { const r = rec(raw); return { ...(typeof r.name === 'string' && r.name.trim() ? { name: r.name.trim().slice(0, 100) } : {}), ...(typeof r.color === 'string' && /^#[\da-f]{6}$/i.test(r.color) ? { color: r.color } : {}) }; };
/** So many at once that it may be a mistake */
const many = (n: number, of: number) => (n > 1 && n === of) || (n >= 5 && n > of * 0.2);

/**
 * Keeps contacts, or events, the same as in accounts of the person, such as Google or iCloud.
 *
 * The passwords are in a file of this computer that only its user can read, and aren't in a backup. With the sync the
 * accounts go along, locked, unless somebody turned that off. What is in them goes along too, so two computers may both speak with the same account:
 * what it calls something decides what it is called here, so that none is there twice.
 */
export class Kept<T extends Item, C> {
  readonly #file: string;
  readonly #tied: string;
  readonly #safe: Safe | null;
  readonly #to: To<T>;
  readonly #talk: Talk<T, C>;
  #accounts: Account[] = [];
  #ties: Record<string, Ties<C>> = {};
  readonly #doubts = new Map<string, Doubt>();
  readonly #busy = new Map<string, Promise<void>>();
  #later: NodeJS.Timeout | null = null;
  /** Why something of an account isn't here */
  #full = '';

  constructor(talk: Talk<T, C>, dir: string, to: To<T>, safe: Safe | null = null) {
    this.#talk = talk;
    this.#file = path.join(dir, `${talk.files[0]}.json`);
    this.#tied = path.join(dir, `${talk.files[1]}.json`);
    this.#to = to;
    this.#safe = safe;
    const read = (f: string) => { try { return rec(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return {}; } };
    const all = read(this.#file);
    try { this.#accounts = readAccounts(rec(typeof all.locked === 'string' ? JSON.parse(safe!.decryptString(Buffer.from(all.locked, 'base64'))) : all).accounts, talk.accounts); } catch { /* they are from another computer */ }
    const ties = rec(read(this.#tied).ties);
    for (const a of this.#accounts) this.#ties[a.id] = Object.fromEntries(Object.entries(rec(ties[a.id])).map(([url, t]) => [url, this.#tie(t)]));
  }
  #tie(raw: unknown): Tie<C> { const t = rec(raw); const { card } = this.#talk; return { id: isId(t.id) ? t.id : '', etag: str(t.etag, ''), there: t.there ? card(t.there) : null, ...(t.here ? { here: card(t.here) } : {}), ...(t.sent ? { sent: true as const } : {}) }; }
  #write(): void {
    const text = JSON.stringify({ version: 1, accounts: this.#accounts });
    writeSafely(this.#file, process.platform === 'win32' && this.#safe?.isEncryptionAvailable() ? JSON.stringify({ version: 1, locked: this.#safe.encryptString(text).toString('base64') }) : text);
    writeSafely(this.#tied, JSON.stringify({ version: 1, ties: this.#ties }));
  }
  view(): AccountView[] {
    const n = new Map<string, number>();
    for (const c of this.#to.all()) if (c.home) n.set(c.home, (n.get(c.home) ?? 0) + 1);
    return this.#accounts.map(({ secret: _, book, ...a }) => ({ ...a, name: nameOfAccount({ ...a, book }), count: n.get(a.id) ?? 0, busy: this.#busy.has(a.id), doubt: this.#doubts.get(a.id) ?? null }));
  }
  #dav(raw: unknown): { dav: Dav; kind: Account['kind']; user: string; secret: string } {
    const r = rec(raw);
    const kind = oneOf(r.kind, KINDS, 'other');
    const user = str(r.user, '').trim();
    // Google shows an app password in four groups, and people copy it that way
    const secret = kind === 'google' || kind === 'yahoo' ? str(r.secret, '').replace(/\s/g, '') : str(r.secret, '').trim();
    if (!user) throw new DavTrouble('Type the name or the email of the account.');
    if (!secret) throw new DavTrouble('Type the password.');
    const url = (this.#talk.what === 'events' ? CALENDARS[kind]?.url(user) : PROVIDERS[kind].url(user)) || addressOf(str(r.url, ''));
    if (!URL.parse(url)) throw new DavTrouble('Type the address of the server.');
    return { dav: new Dav(this.#talk.what, url, user, secret), kind, user, secret };
  }
  /** Which lists there are. Nothing is kept yet */
  async look(raw: unknown): Promise<Book[]> {
    const { dav, user } = this.#dav(raw);
    return (await dav.books()).map((b) => { const a = this.#accounts.find((x) => x.id === accountId(clean(b.url), user)); return a ? { ...b, ...(a.name ? { name: a.name } : {}), ...(a.color ? { color: a.color } : {}), known: true as const } : b; });
  }
  /** Keeps one, and brings what is in it. The same one again gets its new password */
  add(raw: unknown): string {
    const { kind, user, secret } = this.#dav(raw);
    const book = clean(str(rec(raw).book, ''));
    if (!URL.parse(book)) throw new DavTrouble(this.#talk.what === 'events' ? 'Choose a calendar.' : 'Choose a list of contacts.');
    const a: Account = { id: accountId(book, user), kind, user, secret, book, way: rec(raw).way === 'in' ? 'in' : 'both', at: 0, error: '', ...called(raw) };
    const was = this.#accounts.some((x) => x.id === a.id);
    if (!was && this.#accounts.length >= this.#talk.accounts) throw new DavTrouble(`There are ${this.#talk.accounts} already.`);
    this.#accounts = was ? this.#accounts.map((x) => (x.id === a.id ? a : x)) : [...this.#accounts, a];
    this.#ties[a.id] ??= {};
    // Those that are only here go there too, if somebody wants that
    if (rec(raw).all === true && a.way === 'both') this.#to.set(this.#to.all().map((c) => (c.home ? c : { ...c, home: a.id })));
    this.#write();
    this.#to.kept?.();
    void (this.#busy.get(a.id) ?? Promise.resolve()).then(() => this.sync(a.id)); // one may be on its way with the password from before
    return a.id;
  }
  /** Another name or colour for it, here. What it is called there stays */
  call(id: string, raw: unknown): void {
    const a = this.#accounts.find((x) => x.id === id);
    if (!a) return;
    Object.assign(a, called(raw));
    this.#write();
    this.#to.kept?.();
    this.#to.told();
  }
  /** For the other computers: who and where, and not how it went here */
  carried(): Record<string, object> { return Object.fromEntries(this.#accounts.map(({ id, at: _, error: __, ...a }) => [id, a])); }
  /** One that was connected, changed or taken away at another computer */
  take(id: string, raw: unknown): void {
    if (raw === null) return this.#drop(id);
    const [a] = readAccounts([{ ...rec(raw), id }], 1);
    if (!a || a.id !== id || accountId(a.book, a.user) !== id) return;
    const was = this.#accounts.find((x) => x.id === id);
    if (!was && this.#accounts.length >= this.#talk.accounts) return;
    const next = { ...a, at: was?.at ?? 0, error: was && was.secret === a.secret ? was.error : '' };
    this.#accounts = was ? this.#accounts.map((x) => (x === was ? next : x)) : [...this.#accounts, next];
    this.#ties[id] ??= {};
    this.#write();
    this.#to.told();
    // What is in it may still be on its way through the sync
    if (!was || was.secret !== a.secret) setTimeout(() => void this.sync(id), 3000).unref();
  }
  /** What was the same here and there is forgotten, such as when everything here was replaced. Then nothing is deleted there */
  anew(): void { for (const id of Object.keys(this.#ties)) this.#ties[id] = {}; this.#doubts.clear(); this.#write(); }
  /** What came from it stays here */
  forget(id: string): void { if (!this.#accounts.some((a) => a.id === id)) return; this.#drop(id); this.#to.kept?.(id); }
  #drop(id: string): void {
    this.#accounts = this.#accounts.filter((a) => a.id !== id);
    delete this.#ties[id];
    this.#doubts.delete(id);
    this.#write();
    this.#to.told();
  }
  /** Something was changed here. A moment later it goes there, with what else was changed in the meantime */
  changed(): void { if (!this.#accounts.length) return; if (this.#later) clearTimeout(this.#later); this.#later = setTimeout(() => { this.#later = null; void this.all(); }, 4000); this.#later.unref(); }
  async all(): Promise<void> { await Promise.all(this.#accounts.map((a) => this.sync(a.id))); }

  /** `yes` deletes the many, `no` brings them back where they are missing */
  sync(id: string, answer?: 'yes' | 'no'): Promise<void> {
    const on = this.#busy.get(id);
    if (on) return answer ? on.then(() => this.sync(id, answer)) : on;
    const a = this.#accounts.find((x) => x.id === id);
    if (!a) return Promise.resolve();
    const run = (async () => {
      let error = '';
      this.#full = '';
      try { await this.#run(a, answer); error = this.#full; } catch (e) { if (!(e instanceof DavTrouble)) console.error(e); error = e instanceof DavTrouble ? e.message : 'Something went wrong. Dockyard tries again later.'; }
      this.#busy.delete(id);
      if (!this.#accounts.includes(a)) return this.#to.told(); // it was taken away in the meantime, or has a new password
      a.error = error;
      if (!error || error === this.#full) a.at = Date.now();
      try { this.#write(); } catch (e) { console.error(e); }
      this.#to.told();
    })();
    this.#busy.set(id, run);
    this.#to.told();
    return run;
  }

  async #run(a: Account, answer?: 'yes' | 'no'): Promise<void> {
    const dav = new Dav(this.#talk.what, a.book, a.user, a.secret);
    // What is written is read again: an account may give it another name, or leave something out
    for (let round = 0; round < 4; round++) {
      const ties = this.#ties[a.id];
      const list = await dav.list(a.book);
      if (!ties || this.#ties[a.id] !== ties) return;
      const news = await dav.cards(a.book, [...list].filter(([url, etag]) => ties[url]?.etag !== etag || !etag).map(([url]) => url));
      if (this.#ties[a.id] !== ties) return;
      this.#take(a, ties, list, news, round ? undefined : answer);
      if (!(await this.#give(a, ties, dav, list, round ? undefined : answer))) return;
    }
  }

  /** What is new there, comes here. In one go, so that nothing is typed in between */
  #take(a: Account, ties: Ties<C>, list: Map<string, string>, news: Map<string, { etag: string; text: string }>, answer?: 'yes' | 'no'): void {
    const before = this.#to.all();
    const { of: cardOf, same: sameCard, weave, keys: keysOf, alike, make, none: NONE, most, what } = this.#talk;
    const all = new Map(before.map((c) => [c.id, c]));
    // One that was just written may have another address there by now
    const taken = new Set(Object.entries(ties).filter(([url]) => list.has(url)).map(([, t]) => t.id));
    const named = new Map(before.filter((c) => c.home === a.id && c.uid && !taken.has(c.id)).map((c) => [c.uid, c]));
    const free = new Map<string, T[]>();
    for (const c of before) if (!taken.has(c.id) && (!c.home || c.home === a.id)) for (const k of keysOf(cardOf(c))) free.set(k, [...(free.get(k) ?? []), c]);
    for (const [url, { etag, text }] of news) {
      const got = this.#talk.read(text);
      if (!got) { ties[url] = { id: '', etag, there: null }; continue; }
      const { card, uid, star } = got;
      const t = ties[url];
      const mark = etag || list.get(url) || '';
      const mine = t && all.get(t.id);
      if (t?.id && mine && mine.home === a.id) {
        if (t.sent) { const here = t.here ?? t.there ?? card; ties[url] = { id: t.id, etag: mark, there: card, ...(sameCard(here, card) ? {} : { here }) }; if (uid !== mine.uid) all.set(mine.id, { ...mine, uid }); continue; }
        const was = t.there ?? card;
        const { card: both, news: back } = weave(cardOf(mine), t.here ?? was, card, was);
        if (!sameCard(both, cardOf(mine)) || uid !== mine.uid) all.set(mine.id, make({ ...mine, ...both, uid, at: Date.now() }));
        // Without news both are the same now. Otherwise what is different here goes there next
        ties[url] = back ? { id: t.id, etag: mark, there: card } : { id: t.id, etag: mark, there: card, here: both };
        continue;
      }
      // It was deleted here or is kept elsewhere now, and goes there too. But not if somebody changed it there since
      if (t?.id && (mine || (t.there && sameCard(t.there, card)))) { ties[url] = { ...t, etag: mark }; continue; }
      const own = /^dockyard-([a-z0-9]{6,32})$/.exec(uid)?.[1];
      const same = named.get(uid) ?? (own && all.has(own) && !taken.has(own) && (all.get(own)!.home === a.id || !all.get(own)!.home) ? all.get(own) : undefined) ?? keysOf(card).flatMap((k) => free.get(k) ?? []).find((c) => !taken.has(c.id) && alike(cardOf(c), card));
      if (same) {
        const { card: both, news: back } = weave(cardOf(same), NONE, card, NONE);
        all.set(same.id, make({ ...same, ...both, home: a.id, uid, ...(star ? { star } : {}) }));
        ties[url] = { id: same.id, etag: mark, there: card, ...(back ? {} : { here: both }) };
        taken.add(same.id);
        continue;
      }
      if (all.size >= most) { this.#full = `Dockyard keeps ${most.toLocaleString('en')} ${what} at most, so not all of them are here.`; continue; }
      let id = own ?? idFrom(`${a.id} ${uid || url}`);
      if (all.has(id)) id = newId();
      all.set(id, make({ ...card, id, home: a.id, uid, ...(star ? { star } : {}), at: Date.now() }));
      ties[url] = { id, etag: mark, there: card };
      taken.add(id);
    }
    // Deleted there
    const gone = Object.entries(ties).filter(([url]) => !list.has(url));
    const lose = gone.filter(([, t]) => { const c = taken.has(t.id) ? undefined : all.get(t.id); return c && c.home === a.id && !t.sent && sameCard(cardOf(c), t.here ?? t.there ?? NONE); });
    const size = Object.values(ties).filter((t) => t.id).length;
    const doubt = many(lose.length, size) && answer !== 'yes';
    if (doubt && answer !== 'no') this.#doubts.set(a.id, { where: 'here', n: lose.length }); else if (this.#doubts.get(a.id)?.where === 'here') this.#doubts.delete(a.id);
    for (const [url, t] of gone) {
      const going = lose.some(([u]) => u === url);
      if (going && doubt && answer !== 'no') continue; // until somebody says what to do
      delete ties[url]; // what was changed here since then goes there again
      if (going && !doubt) all.delete(t.id);
    }
    if (all.size !== before.length || before.some((c) => all.get(c.id) !== c)) this.#to.set([...all.values()]);
  }

  /** What is new here, goes there. True if something did, or has to be looked at again */
  async #give(a: Account, ties: Ties<C>, dav: Dav, list: Map<string, string>, answer?: 'yes' | 'no'): Promise<boolean> {
    const now = () => this.#to.all().filter((c) => c.home === a.id);
    const here = new Map(now().map((c) => [c.id, c]));
    if (a.way === 'in') { if (this.#doubts.get(a.id)?.where === 'there') this.#doubts.delete(a.id); return false; }
    const { of: cardOf, same: sameCard, none: NONE, ext, write, patch } = this.#talk;
    let did = false;
    const gone = Object.entries(ties).filter(([url, t]) => t.id && !here.has(t.id) && list.has(url));
    const size = Object.values(ties).filter((t) => t.id).length;
    if (many(gone.length, size) && answer !== 'yes') {
      if (answer === 'no') { for (const [url] of gone) delete ties[url]; this.#doubts.delete(a.id); did = gone.length > 0; } else this.#doubts.set(a.id, { where: 'there', n: gone.length });
    } else {
      if (this.#doubts.get(a.id)?.where === 'there') this.#doubts.delete(a.id);
      await few(gone, 4, async ([url, t]) => { if (await dav.drop(url, t.etag)) delete ties[url]; else did = true; });
    }
    const tied = new Map(Object.entries(ties).filter(([, t]) => t.id).map(([url, t]) => [t.id, { url, t }]));
    const waits = this.#doubts.get(a.id)?.where === 'here';
    const todo = now().flatMap((c): { c: T; x: { url: string; t: Tie<C> } | null }[] => { const x = tied.get(c.id); return !x ? [{ c, x: null }] : (waits && !list.has(x.url)) || sameCard(cardOf(c), x.t.here ?? x.t.there ?? NONE) ? [] : [{ c, x }]; });
    // It is changed in the card that is there, so that what isn't known here stays in it
    const cards = await dav.cards(a.book, todo.flatMap(({ x }) => (x ? [x.url] : [])));
    let refused = '';
    await few(todo, 4, async ({ c, x }) => {
      if (refused) return;
      try {
        if (!x) {
          const url = clean(new URL(`${encodeURIComponent(c.uid || `dockyard-${c.id}`)}.${ext}`, a.book.replace(/\/*$/, '/')).href);
          did = true;
          if (await dav.put(url, write(c), '')) ties[url] = { id: c.id, etag: '', there: cardOf(c), sent: true };
          return;
        }
        const card = cards.get(x.url);
        if (!card) return;
        did = true;
        if (card.etag !== x.t.etag) return; // it is new there as well
        if (await dav.put(x.url, patch(card.text, c), card.etag)) ties[x.url] = { id: c.id, etag: '', there: x.t.there, here: cardOf(c), sent: true };
      } catch (e) { if (e instanceof DavTrouble && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) refused = e.message; else throw e; }
    });
    if (refused) throw new DavTrouble(`What you changed here couldn’t go there: ${refused}`);
    return did;
  }
}
