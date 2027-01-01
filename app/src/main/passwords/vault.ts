import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { newId, num, rec, str } from '../../shared/read.ts';
import { changed, strengthOf, type Listed, MOST, readSecret, type Secret, siteOf } from '../../shared/secrets.ts';
import { writeSafely } from '../store.ts';
import { KDF, derive, type Kdf, lock, newKey, open, padded, readHint, readRecovery, tells, unpadded, unwrap, unwrapRecovery, wrap, wrapRecovery, WrongKey } from '../sync/crypto.ts';

// Where the passwords are kept. docs/passwords.md says it too.
//
// One key of 32 random bytes locks every entry. In the file it is only locked: once with a key made of
// the password, slowly, and once with the recovery key. While the vault is open the key is in the memory of
// this process, and it is wiped when the vault locks. It knows nothing about windows, pages or databases.

/** The key, and who can open it. It goes to the other computers as it is */
export interface Lock {
  vault: string;
  epoch: number;
  /** This one key. Two computers that make a new one at the same time come to the same epoch, and still have two keys */
  kid: string;
  salt: string;
  kdf: Kdf;
  key: string;
  recovery: string;
  /** The keys from before, locked with this one. A computer that was away may still have something under them */
  older: string;
  /** The number that the key of the sync had then. If that is higher now, the sync got a new key and this didn't */
  sync: number;
  /** Which password and recovery key of the sync these are the same as. Empty if they aren't */
  row: string;
  at: number;
  /** Made with the key itself, and with those before it. So whoever has only the key of the sync can't make a lock that is believed */
  seals: Record<string, string>;
  /** The names of other passwords that these took the place of, such as after they were deleted and begun anew, and when that was decided */
  gave: Record<string, number>;
  /** What reminds them of the password. Anyone who has the file can read it. It isn't in the print or the seals: a Dockyard from before there were hints has to get the same ones */
  hint: string;
  /** Only here: it came with a backup, or with a Dockyard that this one left. It opens what is under it, and never counts */
  aside?: true;
}
/** An entry as it is in the file and in the database. `by` says which key opens it */
export interface Shut { by: string; body: string; /** The other version of that one */ of?: string }
/** What the others have to hear about. Null if it was deleted */
export type News = { secrets: Record<string, Shut | null>; lock: Lock | null };

export type VaultState = 'none' | 'locked' | 'open' | 'newer' | 'broken';
export class VaultError extends Error {
  readonly code: 'locked' | 'wrong' | 'before' | 'short' | 'none' | 'other';
  constructor(code: VaultError['code'], message: string) { super(message); this.code = code; }
}

export const LEAST = 10;
const restOf = (minutes: number) => Math.max(5, Math.min(240, Math.round(minutes) || 15)) * 60_000;
type Name = Pick<Lock, 'vault' | 'epoch' | 'kid'>;
const byOf = (l: Name) => `${l.vault}.${l.epoch}.${l.kid}`;
/** All of it, so that one that somebody changed anything in is another one. Its first part is the name of the passwords */
const idOf = (l: Lock) => `${byOf(l)} ${l.at} ${createHash('sha256').update(JSON.stringify([l.salt, l.kdf.N, l.kdf.r, l.kdf.p, l.key, l.recovery, l.older, l.sync, l.row, ...[l.gave, l.seals].map((x) => Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))])).digest('base64')}`;
const sealOf = (l: Lock, key: Buffer) => createHmac('sha256', derive(key, 'lock')).update(JSON.stringify([l.vault, l.epoch, l.kid, l.salt, l.kdf.N, l.kdf.r, l.kdf.p, l.key, l.recovery, l.older, l.sync, l.row, l.at, ...(Object.keys(l.gave).length ? [Object.entries(l.gave).sort(([a], [b]) => (a < b ? -1 : 1))] : [])])).digest();
const sealed = (l: Lock, by: string, key: Buffer | undefined) => { const s = key && raw(l.seals[by] ?? ''); return Boolean(s && s.length === 32 && timingSafeEqual(s, sealOf(l, key))); };
/** Of two for the same passwords. Every computer puts them in the same order, so all come to the same one */
const over = (a: Lock, b: Lock): boolean => a.epoch !== b.epoch ? a.epoch > b.epoch : a.at !== b.at ? a.at > b.at : idOf(a) > idOf(b);
/** Of two for different passwords: whether the first took the place of the other. If each did, it is what was decided last */
const instead = (a: Pick<Lock, 'vault' | 'gave'>, b: Pick<Lock, 'vault' | 'gave'>): boolean => { const [x, y] = [a.gave[b.vault] ?? 0, b.gave[a.vault] ?? 0]; return a.vault !== b.vault && (x > y || (x === y && x > 0 && a.vault < b.vault)); };
const latest = (all: Record<string, number>[]): Record<string, number> => { const out: Record<string, number> = {}; for (const [k, at] of all.flatMap((x) => Object.entries(x))) out[k] = Math.max(at, out[k] ?? 0); return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 100)); };
/** What was deleted elsewhere can be had back for so long. If so many go in a day, or all of them, somebody is asked */
const [KEPT, DAY] = [30 * 86_400_000, 86_400_000];
/** Whoever has the new one still has all that the old one was */
const holds = (now: Secret, old: Secret): boolean => now.site === old.site && (['user', 'note', 'login'] as const).every((k) => now[k] === old[k] || !old[k]) && (now.password === old.password || now.before.some((b) => b.password === old.password));
/** While it is locked nobody can say which of them is real, so many are kept */
const LOCKS = 60;
const usual = (k: Kdf): boolean => k.N === KDF.N && k.r === KDF.r && k.p === KDF.p;
const newKid = () => randomBytes(8).toString('hex');
const MANY = 5;
const place = (l: Name) => `passwords-${l.vault}-${l.kid}`; // so that a lock of the sync never fits here, nor the other way round
const about = (by: string, what: string) => `dockyard-secret|${by}|${what}`;
/** Two of these are the same to a person */
const printed = (s: Secret) => JSON.stringify([s.site, s.login, s.user, s.password, s.note]);
const b64 = (b: Buffer) => b.toString('base64');
const raw = (s: string) => Buffer.from(s, 'base64');

export function readLock(x: unknown): Lock | null {
  const l = rec(x);
  const k = rec(l.kdf);
  const [epoch, at] = [num(l.epoch, 1), num(l.at, 0)];
  // No clock and no person gets that far. Whoever writes such a number wants the next one to be impossible
  if (!Number.isInteger(epoch) || epoch < 1 || epoch > 1e6 || !Number.isInteger(at) || at < 0 || at > 1e14) return null;
  if (!/^[0-9a-f]{24}$/.test(str(l.vault, '')) || !/^[0-9a-f]{16}$/.test(str(l.kid, '')) || !str(l.salt, '') || !str(l.key, '') || !str(l.recovery, '') || k.name !== 'scrypt') return null;
  const gave = Object.fromEntries(Object.entries(rec(l.gave)).filter((e): e is [string, number] => /^[0-9a-f]{24}$/.test(e[0]) && Number.isInteger(e[1]) && (e[1] as number) > 0 && (e[1] as number) <= 1e14));
  const seals = Object.fromEntries(Object.entries(rec(l.seals)).filter((e): e is [string, string] => typeof e[1] === 'string'));
  return { vault: str(l.vault, ''), epoch, kid: str(l.kid, ''), salt: str(l.salt, ''), kdf: { name: 'scrypt', N: num(k.N, 0), r: num(k.r, 0), p: num(k.p, 0) }, key: str(l.key, ''), recovery: str(l.recovery, ''), older: str(l.older, ''), sync: num(l.sync, 0), row: str(l.row, ''), at, gave, seals, hint: readHint(l.hint) };
}
const readMine = (x: unknown): Lock | null => { const l = readLock(x); return l && rec(x).aside === true ? { ...l, aside: true } : l; };
export function readShut(x: unknown): Shut | null {
  const s = rec(x);
  if (!/^[0-9a-f]{24}\.\d+\.[0-9a-f]{16}$/.test(str(s.by, '')) || !str(s.body, '')) return null;
  return { by: str(s.by, ''), body: str(s.body, ''), ...(typeof s.of === 'string' ? { of: s.of } : {}) };
}

export class Vault {
  readonly #file: string;
  readonly #tell: () => void;
  readonly #now: () => number;
  /** The first one is what counts. The others stay as long as something is still under them */
  #locks: Lock[] = [];
  #entries = new Map<string, Shut>();
  #used: Record<string, number> = {};
  /** Changed here, and not handed to the sync yet */
  #news = new Set<string>();
  #newLock = false;
  /** A change that the sync may have heard of already. It is on the disk before that, so whatever happens then, one of the two opens it */
  #next: Lock | null = null;
  /** What the sync has if that change got there. Null if there is no sync to wait for */
  #waits: string | null = null;
  #nextKey: Buffer | null = null;
  /** The lock that was opened last, or made here. It stays until another one was opened, whatever comes from elsewhere */
  #proved = '';
  /** The lock that the sync has */
  #record = '';
  /** How an entry was before another computer changed it, until the new one could be opened */
  #prior = new Map<string, Shut>();
  /** What was deleted on other computers */
  #stash = new Map<string, { x: Shut; at: number }>();
  /** All of it was */
  #gone = false;
  /** Sites that aren't asked about, each only as a print that says nothing by itself */
  #never = new Set<string>();
  #salt = '';
  /** The locks that the spare file has. One that isn't good any more must not stay in there */
  #spared: Lock[] | null = null;
  #state: VaultState = 'none';
  /** By which key: only while it is open */
  readonly #keys = new Map<string, Buffer>();
  #timer: NodeJS.Timeout | null = null;
  #rest = 15 * 60_000;
  #until = 0;

  constructor(dir: string, tell: () => void = () => {}, now: () => number = Date.now) {
    this.#file = path.join(dir, 'passwords.json');
    this.#tell = tell;
    this.#now = now;
    this.#load();
  }

  // ---------- the file ----------

  #load(): void {
    const spare = `${this.#file}.bak`;
    let text: string;
    try {
      text = fs.readFileSync(this.#file, 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') { this.#state = 'broken'; return; }
      return;
    }
    if (this.#read(text)) { this.#spare(text); return; }
    if (this.#state === 'newer') return;
    // It stays as it is under another name, so that somebody can still look into it
    try { fs.copyFileSync(this.#file, `${this.#file}.broken-${this.#now()}`); } catch { /* the disk is full */ }
    try { if (this.#read(fs.readFileSync(spare, 'utf8'))) return this.#aged(); } catch { /* there is none */ }
    this.#state = 'broken';
  }
  /** This is from the last start. What it calls new may be old by now, so the others are believed, and it stays beside what they have */
  #aged(): void {
    for (const id of [...this.#news]) { const x = this.#entries.get(id); this.#news.delete(id); if (x) { const next = newId(); this.#entries.set(next, x); this.#news.add(next); } }
    this.#newLock = false;
  }
  #spare(text: string): void { try { writeSafely(`${this.#file}.bak`, text, true); this.#spared = this.#locks; } catch { /* the one that counts is there */ } }
  #read(text: string): boolean {
    try {
      const all = rec(JSON.parse(text));
      if (num(all.version, 0) > 1) { this.#state = 'newer'; return false; }
      const locks = (Array.isArray(all.locks) ? all.locks : []).map(readMine);
      if (!locks.length || locks.some((l) => !l)) return false;
      const entries = Object.entries(rec(all.entries)).map(([id, x]) => [id, readShut(x)] as const);
      if (entries.some(([, x]) => !x)) return false;
      this.#locks = locks as Lock[];
      this.#entries = new Map(entries as [string, Shut][]);
      this.#used = Object.fromEntries(Object.entries(rec(all.used)).filter((e): e is [string, number] => typeof e[1] === 'number' && this.#entries.has(e[0])));
      this.#news = new Set((Array.isArray(all.news) ? all.news : []).filter((x): x is string => typeof x === 'string'));
      this.#newLock = all.newLock === true;
      this.#next = readLock(all.next);
      this.#waits = typeof all.waits === 'string' ? all.waits : null;
      [this.#proved, this.#record, this.#gone] = [str(all.proved, ''), str(all.record, ''), all.gone === true];
      this.#prior = new Map(Object.entries(rec(all.prior)).flatMap(([id, x]) => { const s = readShut(x); return s ? [[id, s] as const] : []; }));
      this.#stash = new Map(Object.entries(rec(all.stash)).flatMap(([id, y]) => { const [s, at] = [readShut(rec(y).x), num(rec(y).at, 0)]; return s && this.#now() - at < KEPT ? [[id, { x: s, at }] as const] : []; }));
      this.#salt = str(all.salt, '');
      this.#never = new Set((Array.isArray(all.never) ? all.never : []).filter((x): x is string => typeof x === 'string'));
      this.#rest = restOf(num(all.rest, this.#rest / 60_000));
      this.#state = 'locked';
      return true;
    } catch { return false; }
  }
  /** Written at once: a password that somebody has just saved must not wait for anything */
  #write(): void {
    const text = `${JSON.stringify({ version: 1, locks: this.#locks, next: this.#next, waits: this.#waits, proved: this.#proved, record: this.#record, gone: this.#gone, entries: Object.fromEntries(this.#entries), prior: Object.fromEntries(this.#prior), stash: Object.fromEntries(this.#stash), used: this.#used, news: [...this.#news], newLock: this.#newLock, salt: this.#salt, never: [...this.#never], rest: this.#rest / 60_000 })}\n`;
    writeSafely(this.#file, text, true);
    if (this.#spared !== this.#locks) this.#spare(text);
  }
  /** Does something, and if it can't be written to the disk it wasn't done */
  #do<T>(f: () => T): T {
    const was = { locks: this.#locks, next: this.#next, waits: this.#waits, proved: this.#proved, record: this.#record, gone: this.#gone, prior: new Map(this.#prior), stash: new Map(this.#stash), salt: this.#salt, entries: new Map(this.#entries), used: { ...this.#used }, news: new Set(this.#news), newLock: this.#newLock, never: new Set(this.#never), rest: this.#rest };
    try {
      const x = f();
      this.#write();
      this.#tell();
      return x;
    } catch (e) {
      this.#locks = was.locks;
      this.#next = was.next;
      [this.#waits, this.#proved, this.#record, this.#gone, this.#prior, this.#stash] = [was.waits, was.proved, was.record, was.gone, was.prior, was.stash];
      this.#salt = was.salt;
      this.#entries = was.entries;
      this.#used = was.used;
      this.#news = was.news;
      this.#newLock = was.newLock;
      this.#never = was.never;
      this.#rest = was.rest;
      throw e;
    }
  }

  // ---------- open and shut ----------

  /** What is over is over, also if nobody has noticed yet */
  get state(): VaultState { if (this.#state === 'open' && this.#now() >= this.#until) this.lock(); return this.#state; }
  get count(): number { return this.#entries.size; }
  /** The number that the key of the sync had when this was locked last */
  get sync(): number { return this.#locks[0]?.sync ?? 0; }
  /** Which password and recovery key of the sync these have */
  get row(): string { return this.#locks[0]?.row ?? ''; }
  /** Entries under a key from before that nobody has given yet */
  get left(): number { return this.#state === 'open' ? [...this.#entries].filter(([id, x]) => !this.#keys.has(x.by) && !this.#open(id)).length : 0; }

  /** Seen before anything is open */
  get hint(): string { return this.#locks[0]?.hint ?? ''; }

  #good(password: string, hint = ''): void {
    if (password.length < LEAST) throw new VaultError('short', `Use at least ${LEAST} characters. A few words are easy to remember and hard to guess.`);
    if (tells(readHint(hint), password)) throw new VaultError('other', 'The hint gives the password away. Everyone who sits at this computer can read the hint.');
  }
  async #locked(key: Buffer, password: string, code: string, n: Name, older: string, sync: number, row: string, gave: Record<string, number>, hint: string, after = 0): Promise<Lock> {
    const w = await wrap(key, password, place(n), n.epoch);
    return { vault: n.vault, epoch: n.epoch, kid: n.kid, salt: b64(w.salt), kdf: w.kdf, key: b64(w.key), recovery: b64(wrapRecovery(key, code, place(n), n.epoch)), older, sync, row, at: this.#after(after), gave, seals: {}, hint: readHint(hint) };
  }
  /** With each of these keys, as far as they are of the same vault */
  #sealed(l: Lock, keys: Map<string, Buffer>): Lock { return { ...l, seals: Object.fromEntries([...keys].filter(([by]) => by.startsWith(`${l.vault}.`)).map(([by, k]) => [by, b64(sealOf(l, k))])) }; }
  /** Later than that one, also if the clock of the other computer is ahead */
  #after(at: number): number { return Math.max(this.#now(), at + 1); }

  /** The first time. `code` is the recovery key, which is shown once and kept nowhere */
  async make(password: string, code: string, sync = 0, row = '', hint = ''): Promise<void> {
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#good(password, hint);
    const key = newKey();
    const n = { vault: randomBytes(12).toString('hex'), epoch: 1, kid: newKid() };
    const l = this.#sealed(await this.#locked(key, password, code, n, '', sync, row, Object.fromEntries(this.#buried().map((v) => [v, this.#now()])), hint), new Map([[byOf(n), key]]));
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#do(() => { this.#locks = [l]; this.#proved = idOf(l); this.#newLock = true; });
    this.#opened(new Map([[byOf(l), key]]));
  }

  /** The names of those that were deleted here. A name is only a number by chance */
  #buried(): string[] { try { const x: unknown = JSON.parse(fs.readFileSync(this.#graves, 'utf8')); return Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && /^[0-9a-f]{24}$/.test(v)) : []; } catch { return []; } }
  get #graves(): string { return path.join(path.dirname(this.#file), 'passwords-deleted.json'); }

  async #try(l: Lock, text: string): Promise<Buffer | null> {
    if (readRecovery(text)) { try { return unwrapRecovery(raw(l.recovery), text, place(l), l.epoch); } catch { /* a password may look like one */ } }
    try {
      return await unwrap({ salt: raw(l.salt), kdf: l.kdf, key: raw(l.key) }, text, place(l), l.epoch);
    } catch (e) {
      if (e instanceof WrongKey) return null;
      throw e;
    }
  }
  /** The keys that this one opens: its own, and those from before it */
  #ring(l: Lock, key: Buffer): Map<string, Buffer> {
    const keys = new Map([[byOf(l), key]]);
    if (l.older) {
      try {
        const all = rec(JSON.parse(open(derive(key, 'older'), raw(l.older), about(byOf(l), 'older')).toString('utf8')));
        for (const [by, k] of Object.entries(all)) if (typeof k === 'string' && !keys.has(by)) keys.set(by, raw(k));
      } catch { /* they were only for what is still under them */ }
    }
    return keys;
  }
  /** Of the locks whose key is known and that are as they were made, the one that counts */
  #best(keys: Map<string, Buffer>): Lock | null {
    const good = this.#locks.filter((l) => !l.aside && sealed(l, byOf(l), keys.get(byOf(l))));
    const all = [...new Set(good.map((l) => l.vault))].map((vault) => ({ vault, gave: latest(good.filter((l) => l.vault === vault).map((l) => l.gave)) }));
    const left = all.filter((a) => !all.some((b) => instead(b, a))).map((a) => a.vault);
    // Of different passwords, those that the sync has. All computers see the same ones there
    const vault = [this.#there, this.#locks[0]?.vault].find((v) => v && left.includes(v)) ?? left[0] ?? good[0]?.vault;
    const best = good.filter((l) => l.vault === vault).reduce<Lock | null>((a, b) => (a && over(a, b) ? a : b), null);
    return best && this.#whole(best, good, keys);
  }
  /** With all that others of the same passwords say about which ones they took the place of. If those from here were others, they say so of them too */
  #whole(best: Lock, good: Lock[], keys: Map<string, Buffer>): Lock {
    let gave = latest(good.filter((l) => l.vault === best.vault).map((l) => l.gave));
    const was = this.#proved.slice(0, 24);
    if (was && was !== best.vault) {
      const old = { vault: was, gave: latest(this.#locks.filter((l) => l.vault === was && (l.aside || idOf(l) === this.#proved || good.includes(l))).map((l) => l.gave)) };
      if (!instead({ vault: best.vault, gave }, old)) { const at = Math.max(this.#now(), (old.gave[best.vault] ?? 0) + 1); gave = latest([gave, Object.fromEntries([was, ...Object.keys(old.gave)].filter((v) => v !== best.vault).map((v) => [v, at]))]); }
    }
    const same = Object.keys(gave).length === Object.keys(best.gave).length && Object.entries(gave).every(([v, at]) => best.gave[v] === at);
    return same ? best : this.#sealed({ ...best, gave, at: this.#after(best.at) }, keys);
  }
  /** This one counts from now on */
  #counts(best: Lock, locks: Lock[]): void {
    this.#locks = [best, ...locks.filter((l) => idOf(l) !== idOf(best)).map((l): Lock => (instead(best, l) && !l.aside ? { ...l, aside: true } : l))];
    this.#proved = idOf(best);
  }
  /** The name of the passwords that the sync has. Empty without one */
  get #there(): string { return this.#record.slice(0, 24); }
  /** The sync has other passwords than these. Only somebody who knows the password of the sync can say which are right */
  get other(): boolean { return this.#record !== '' && this.#locks.length > 0 && !this.#may(this.#locks[0]!); }
  /** What the sync has is an earlier one of the same passwords, or of those that these took the place of */
  #may(best: Lock): boolean {
    if (this.#there === best.vault) return true;
    const theirs = this.#locks.find((l) => idOf(l) === this.#record && sealed(l, byOf(l), this.#keys.get(byOf(l))));
    return instead(best, theirs ?? { vault: this.#there, gave: {} });
  }
  /** What the sync has can be opened here too, and this one counts more */
  #late(best: Lock): boolean { const l = this.#locks.find((x) => idOf(x) === this.#record); return Boolean(l && this.#keys.has(byOf(l)) && !this.#newLock && this.#tells(best)); }
  #tells(best: Lock): boolean { return this.#record !== '' && this.#record !== idOf(best) && this.#may(best); }

  /** With the password or the recovery key */
  async unlock(text: string): Promise<void> {
    if (this.state === 'open') return;
    const [had, next] = [this.#locks, this.#next];
    if (this.#state !== 'locked' || !had.length) throw new VaultError('none', 'There are no passwords here.');
    const keys = new Map<string, Buffer>();
    const opens: Lock[] = [];
    const wipe = () => { for (const k of keys.values()) k.fill(0); };
    const last = had.find((l) => idOf(l) === this.#proved);
    for (const l of [...new Set([had[0]!, ...(last ? [last] : []), ...(next ? [next] : []), ...had])]) {
      // Dockyard makes them all equally slow. Of any other, somebody only wants it to take for ever
      if (keys.has(byOf(l)) || (l !== last && l !== next && !usual(l.kdf))) continue;
      const k = await this.#try(l, text);
      if (!k) continue;
      opens.push(l);
      for (const [by, x] of this.#ring(l, k)) if (!keys.has(by)) keys.set(by, x);
    }
    const mine = opens.filter((l) => !l.aside);
    if (!mine.length) { wipe(); throw new VaultError('wrong', opens.length ? 'That is the password of what you brought back or had before. Type the one that you have now, and open the others after that.' : readRecovery(text) ? 'That recovery key doesn’t open it.' : 'That isn’t the password.'); }
    let best = this.#best(keys);
    if (!best && !(next && mine.includes(next))) { wipe(); throw new VaultError('other', 'Somebody changed the lock of your passwords in the database, so this computer doesn’t use it. Unlock them on a computer where you had them before. That puts it right for all.'); }
    const after = best;
    // A newer one that was made by somebody who had this key. It is another password, and this one isn't good any more
    const newer = after && had.some((l) => !l.aside && l.epoch > after.epoch && !keys.has(byOf(l)) && sealed(l, byOf(after), keys.get(byOf(after))));
    const early = next && mine.includes(next);
    if (newer || (best && !early && !mine.some((l) => byOf(l) === byOf(best!) && l.key === best!.key && l.recovery === best!.recovery) && !(await this.#try(best, text)))) { wipe(); throw new VaultError('before', 'That was the password before. It was changed on another computer.'); }
    if (this.#locks !== had || this.#next !== next || this.#state !== 'locked') { wipe(); return this.unlock(text); } // something came while this was worked out
    try {
      if (early && (this.#waits === null || !best)) { this.#promote(); best = this.#locks[0]!; }
      const drop = next && !early && this.#waits === null;
      if (best !== this.#locks[0] || this.#proved !== idOf(best!) || drop || this.#tells(best!)) this.#do(() => {
        this.#counts(best!, had);
        if (drop) this.#next = null;
        this.#newLock ||= this.#tells(best!);
      });
    } catch { /* the disk is full. They can be read all the same */ }
    this.#opened(keys);
  }
  /** For entries that are still under a password from before */
  async unlockOld(text: string): Promise<boolean> {
    this.#ready();
    let any = false;
    for (const old of this.#locks.slice(1)) {
      if (this.#keys.has(byOf(old))) continue;
      const k = await this.#try(old, text);
      if (!k || !this.#isOpen()) { k?.fill(0); continue; }
      for (const [by, x] of this.#ring(old, k)) if (!this.#keys.has(by)) this.#keys.set(by, x);
      any = true;
    }
    this.#settle();
    return any;
  }
  /** Whether that is the password now. Asked again before something that can't be taken back, or that shows everything */
  async is(text: string): Promise<boolean> { const l = this.#locks[0]; const k = l ? await this.#try(l, text) : null; k?.fill(0); return k !== null; }

  #opened(keys: Map<string, Buffer>): void {
    for (const [by, k] of this.#keys) if (keys.get(by) !== k) k.fill(0);
    this.#keys.clear();
    for (const [by, k] of keys) this.#keys.set(by, k);
    this.#state = 'open';
    this.touch();
    this.#settle();
    this.#tell();
  }
  /** Asked again after anything that takes time */
  #isOpen(): boolean { return this.#state === 'open'; }
  #forget(): void { for (const k of this.#keys.values()) k.fill(0); this.#keys.clear(); this.#nextKey?.fill(0); this.#nextKey = null; }
  /** The key is wiped where it was kept. JavaScript may have left copies elsewhere until their memory is used again */
  lock(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    this.#forget();
    if (this.#state !== 'open') return;
    this.#state = 'locked';
    this.#tell();
  }

  // ---------- it locks itself ----------

  /** After how long without use, in milliseconds */
  set rest(ms: number) { this.#rest = ms; if (this.#state === 'open') this.touch(); }
  get minutes(): number { return this.#rest / 60_000; }
  minutesTo(n: number): void { if (this.#locks.length) this.#do(() => { this.#rest = restOf(n); }); this.touch(); }
  /** It was used. A computer that slept doesn't count the time, so the clock is looked at too */
  touch(): void {
    if (this.#state !== 'open') return;
    this.#until = this.#now() + this.#rest;
    this.#wait();
  }
  #wait(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => { if (this.#now() >= this.#until) this.lock(); else this.#wait(); }, Math.max(20, Math.min(30_000, this.#until - this.#now())));
    this.#timer.unref?.();
  }
  /** Every use asks this first, so what is over is over even if no timer ran */
  #ready(): Lock {
    if (this.#state === 'open' && this.#now() >= this.#until) this.lock();
    if (this.#state !== 'open') throw new VaultError(this.#state === 'none' ? 'none' : 'locked', this.#state === 'none' ? 'There are no passwords here.' : 'Unlock your passwords first.');
    return this.#locks[0]!;
  }

  // ---------- entries ----------

  #shut(x: Secret, l: Lock, key: Buffer): Shut { return { by: byOf(l), body: b64(lock(derive(key, 'entries'), padded(Buffer.from(JSON.stringify(x), 'utf8')), about(byOf(l), 'entry'))) }; }
  /** If somebody spoiled it, it is the one from before that */
  #open(id: string): Secret | null { const [x, p] = [this.#entries.get(id), this.#prior.get(id)]; return (x && this.#unlocked(id, x)) ?? (p && this.#unlocked(id, p)) ?? null; }
  #unlocked(id: string, x: Shut): Secret | null {
    const key = this.#keys.get(x.by);
    if (!key) return null;
    try {
      const s = readSecret({ ...JSON.parse(unpadded(open(derive(key, 'entries'), raw(x.body), about(x.by, 'entry'))).toString('utf8')), ...(id ? { id } : {}) });
      return s && { ...s, ...(x.of ? { other: true } : {}) };
    } catch { return null; } // damaged. It stays where it is
  }
  #put(x: Secret): void {
    const l = this.#locks[0]!;
    this.#entries.set(x.id, this.#shut(x, l, this.#keys.get(byOf(l))!));
    this.#news.add(x.id);
    this.#prior.delete(x.id);
  }

  list(): Listed[] {
    this.#ready();
    const all = [...this.#entries.keys()].flatMap((id) => this.#open(id) ?? []);
    const times = new Map<string, number>();
    for (const x of all) times.set(x.password, (times.get(x.password) ?? 0) + 1);
    return all.map((x) => ({ id: x.id, site: x.site, login: x.login, user: x.user, at: x.at, used: this.#used[x.id] ?? 0, note: x.note !== '', before: x.before.length, other: x.other === true, again: times.get(x.password)! - 1, short: strengthOf(x.password) < 2 }));
  }
  get(id: string): Secret {
    this.#ready();
    const x = this.#open(id);
    if (!x) throw new VaultError('none', 'That password isn’t here any more.');
    return x;
  }
  add(x: { site: string; login?: string; user: string; password: string; note?: string; at?: number }): string {
    this.#ready();
    const s = readSecret({ ...x, id: newId(), at: x.at ?? this.#now() });
    if (!s) throw new VaultError('other', siteOf(x.site) ? 'There is no password to keep.' : 'That isn’t the address of a website.');
    if (this.#entries.size >= MOST.all) throw new VaultError('other', `There is room for ${MOST.all} passwords.`);
    const there = this.#twinOf(s);
    if (there) return there;
    this.#do(() => this.#put(s));
    this.touch();
    return s.id;
  }
  /** Many at once are written once: all of them, or none */
  addAll(all: { site: string; login?: string; user: string; password: string; note?: string; at?: number }[]): number {
    this.#ready();
    const known = new Set([...this.#entries.keys()].flatMap((id) => { const s = this.#open(id); return s ? [printed(s)] : []; }));
    const good = all.flatMap((x) => readSecret({ ...x, id: newId(), at: x.at ?? this.#now() }) ?? []).filter((s) => !known.has(printed(s)) && known.add(printed(s)));
    if (this.#entries.size + good.length > MOST.all) throw new VaultError('other', `There is room for ${MOST.all} passwords.`);
    if (good.length) this.#do(() => good.forEach((s) => this.#put(s)));
    this.touch();
    return good.length;
  }
  #twinOf(s: Secret): string | null { for (const id of this.#entries.keys()) { const x = this.#open(id); if (x && printed(x) === printed(s)) return id; } return null; }
  change(id: string, to: Partial<Pick<Secret, 'site' | 'login' | 'user' | 'password' | 'note'>>): void {
    const s = readSecret(changed(this.get(id), to, this.#now()));
    if (!s) throw new VaultError('other', 'That can’t be kept. It needs the address of a website and a password.');
    this.#do(() => { this.#put(s); });
    this.touch();
  }
  remove(id: string): void {
    this.#ready();
    if (!this.#entries.has(id)) return;
    this.#do(() => { this.#entries.delete(id); this.#prior.delete(id); delete this.#used[id]; this.#news.add(id); });
    this.touch();
  }
  used(id: string): void { this.#ready(); if (this.#entries.has(id)) this.#do(() => { this.#used[id] = this.#now(); }); this.touch(); }

  // ---------- sites that aren't asked about ----------

  #print(site: string): string { return createHash('sha256').update(`${this.#salt}|${site}`).digest('base64').slice(0, 22); }
  isNever(site: string): boolean { return this.#salt !== '' && this.#never.has(this.#print(site)); }
  never(site: string, yes: boolean): void { if (this.#locks.length) this.#do(() => { this.#salt ||= randomBytes(16).toString('hex'); if (yes) this.#never.add(this.#print(site)); else this.#never.delete(this.#print(site)); }); }
  get nevers(): number { return this.#never.size; }
  forgetNevers(): void { this.#do(() => { this.#never = new Set(); this.#salt = ''; }); }

  // ---------- other keys ----------

  /** Another password for the same key. The same one again with another hint is fine too */
  async password(password: string, hint = ''): Promise<void> { (await this.ready({ password, hint }))(); }
  /** The recovery key from before is no good any more */
  async recovery(code: string): Promise<void> { (await this.ready({ code }))(); }
  /** For a computer that was lost: another key, and every entry again under it */
  async renew(password: string, code: string, sync: number, hint = ''): Promise<void> { (await this.readyNew(password, code, sync, undefined, hint))(); }

  /**
   * The same key, locked in another way. It is made ready and written down before the sync hears of it. What comes back
   * makes it count, also if the vault has locked itself meanwhile. `row` is what the sync will have if it goes well. If
   * nobody knows whether it did, `decided` says so later. `same`: password and recovery key are both those of the sync then
   */
  async ready(to: { password?: string; /** Of that password. The one from before goes with the password from before */ hint?: string; code?: string; sync?: number; row?: string; same?: boolean }): Promise<() => void> {
    if (to.password !== undefined) this.#good(to.password, to.hint);
    const l = this.#ready();
    const w = to.password === undefined ? null : await wrap(this.#keys.get(byOf(l))!, to.password, place(l), l.epoch);
    this.#still(l);
    const key = this.#keys.get(byOf(l))!;
    const next: Lock = { ...l, ...(w ? { salt: b64(w.salt), kdf: w.kdf, key: b64(w.key), hint: readHint(to.hint) } : {}), ...(to.code === undefined ? {} : { recovery: b64(wrapRecovery(key, to.code, place(l), l.epoch)) }), sync: to.sync ?? l.sync, row: to.same && to.row ? to.row : '', at: this.#after(l.at) };
    return this.#stage(this.#sealed(next, this.#keys), null, to.row ?? null);
  }
  /** Another key */
  async readyNew(password: string, code: string, sync: number, row?: string, hint = ''): Promise<() => void> {
    this.#good(password, hint);
    const l = this.#ready();
    const key = newKey();
    const n: Name = { vault: l.vault, epoch: l.epoch + 1, kid: newKid() };
    // Whoever has the new key may have the old ones: with them it opens what a computer that is away now locks until then
    const older = b64(lock(derive(key, 'older'), Buffer.from(JSON.stringify(Object.fromEntries([...this.#keys].filter(([k]) => k.startsWith(`${l.vault}.`)).map(([k, v]) => [k, b64(v)])))), about(byOf(n), 'older')));
    const next = await this.#locked(key, password, code, n, older, sync, row ?? '', l.gave, hint, l.at);
    this.#still(l);
    return this.#stage(this.#sealed(next, new Map([...this.#keys, [byOf(n), key]])), key, row ?? null);
  }
  #stage(next: Lock, key: Buffer | null, waits: string | null): () => void {
    this.#do(() => { this.#next = next; this.#waits = waits; });
    this.#nextKey = key;
    return () => { if (this.#next === next) this.#promote(); };
  }
  #promote(): void {
    const next = this.#next!;
    // Over other passwords it goes only with the sync, which asked for its password
    const tells = this.#waits !== null || !this.other;
    this.#do(() => { this.#locks = [next, ...this.#locks.filter((l) => byOf(l) !== byOf(next))]; [this.#next, this.#waits, this.#proved] = [null, null, idOf(next)]; this.#newLock ||= tells; });
    const key = this.#nextKey;
    this.#nextKey = null;
    if (this.#state !== 'open') { key?.fill(0); return; }
    if (key) this.#keys.set(byOf(next), key);
    if (this.#keys.has(byOf(next))) this.#settle(); else this.lock();
  }
  /** What the sync has now. So it is known whether a change that nobody heard the end of got there */
  decided(row: string): void {
    if (!this.#next || this.#waits === null) return;
    if (this.#waits === row) this.#promote();
    else { this.#do(() => { this.#next = null; this.#waits = null; }); this.#nextKey?.fill(0); this.#nextKey = null; }
  }
  /** There is no sync any more that could say it. Whichever of the two is typed next is right */
  undecided(): void { if (this.#next && this.#waits !== null) this.#do(() => { this.#waits = null; }); }
  #still(l: Lock): void { if (this.state !== 'open' || this.#locks[0] !== l) throw new VaultError('locked', 'It was locked meanwhile. Unlock your passwords and try it again.'); }
  /** Locks that nothing needs any more go. `first` counts, and the one that was opened last stays until another one was */
  #trimmed(locks: Lock[]): Lock[] {
    const needed = new Set([...this.#entries.values(), ...this.#prior.values(), ...[...this.#stash.values()].map((s) => s.x)].map((x) => x.by));
    const kept: Lock[] = [];
    // Nobody can tell the real ones from others yet
    if (this.#state !== 'open') { const twice = new Map<string, Lock>(); for (const l of locks) { const x = twice.get(idOf(l)); if (!x || (x.aside && !l.aside)) twice.set(idOf(l), l); } const some = [...twice.values()]; const many = some.length > LOCKS; const all = many ? some.filter((l, i) => i < LOCKS / 2 || i >= some.length - LOCKS / 2 || idOf(l) === this.#proved || needed.has(byOf(l)) && !some.slice(0, i).some((x) => byOf(x) === byOf(l))) : some; return all.length === this.#locks.length && all.every((l, i) => l === this.#locks[i]) ? this.#locks : all; }
    for (const l of [...locks].sort((a, b) => Number(idOf(b) === this.#proved) - Number(idOf(a) === this.#proved) || Number(a.aside === true) - Number(b.aside === true))) {
      const [id, by] = [idOf(l), byOf(l)];
      if (kept.some((k) => idOf(k) === id)) continue;
      if (l === locks[0] || id === this.#proved || id === this.#record || (needed.has(by) && !kept.some((k) => byOf(k) === by))) kept.push(l);
    }
    const all = [locks[0]!, ...kept.filter((l) => l !== locks[0])];
    return all.length === this.#locks.length && all.every((l, i) => l === this.#locks[i]) ? this.#locks : all;
  }
  /**
   * Something that another computer deleted or replaced. Each has a name of its own, so that nothing takes its place.
   * It says whether there was room. What nobody here can open makes way first
   */
  #keep(x: Shut): boolean {
    if (!this.#room()) return false;
    this.#stash.set(newId(), { x: { by: x.by, body: x.body }, at: this.#now() });
    return true;
  }
  #room(): boolean {
    if (this.#stash.size >= 2 * MOST.all) { const ours = new Set(this.#locks.map(byOf)); for (const [id, y] of this.#stash) if (this.#state === 'open' ? !this.#keys.has(y.x.by) : !ours.has(y.x.by)) this.#stash.delete(id); }
    return this.#stash.size < 2 * MOST.all;
  }
  /** Puts everything whose key is known under the one that counts */
  #settle(): void {
    const best = this.#state === 'open' ? this.#best(this.#keys) : null;
    if (best && (best !== this.#locks[0] || this.#proved !== idOf(best) || this.#late(best))) this.#do(() => { this.#counts(best, this.#locks); this.#newLock ||= this.#tells(best); });
    const l = this.#locks[0];
    const key = l && this.#keys.get(byOf(l));
    if (this.#state !== 'open' || !key) return;
    const now = byOf(l);
    const known = (x: Shut) => this.#keys.has(x.by);
    const old = [...this.#entries].filter(([, x]) => x.by !== now && known(x));
    const twins = [...this.#entries].filter(([, x]) => x.of);
    // What came from elsewhere is good if it opens. If its key is known and it doesn't, somebody spoiled it
    const settled = [...this.#prior].filter(([id, p]) => { const x = this.#entries.get(id); return !x || (known(x) && (known(p) || this.#unlocked(id, x) !== null)); });
    // The same one twice, such as after both computers brought in the same file. Every computer keeps the same one of them
    const [first, double] = [new Map<string, string>(), new Set<string>()];
    for (const id of [...this.#entries.keys()].sort()) { const x = this.#entries.get(id)!; const s = x.of ? null : this.#open(id); if (!s) continue; if (first.has(printed(s))) double.add(id); else first.set(printed(s), id); }
    // Of those deleted elsewhere, the ones that are here under another name weren't lost
    const here = new Map<string, Secret[]>();
    for (const id of this.#entries.keys()) { const s = this.#open(id); if (s) here.set(s.site, [...(here.get(s.site) ?? []), s]); }
    const seen = new Set<string>();
    const back = [...this.#stash].filter(([, y]) => { if (!known(y.x)) return false; const s = this.#unlocked('', y.x); if (!s || (here.get(s.site) ?? []).some((h) => holds(h, s)) || seen.has(printed(s))) return true; seen.add(printed(s)); return false; });
    const aged = [...this.#stash].some((e) => e[1].x.by !== now && known(e[1].x) && !back.includes(e));
    if (!old.length && !twins.length && !double.size && !settled.length && !back.length && !aged && this.#trimmed(this.#locks) === this.#locks) return;
    this.#do(() => {
      for (const [id] of settled) { const [x, p] = [this.#entries.get(id), this.#prior.get(id)!]; const [now, old] = [x && this.#unlocked(id, x), this.#unlocked(id, p)]; if (x && !now && old) { this.#entries.set(id, p); this.#news.add(id); } else if (now && old && !holds(now, old)) this.#keep(p); this.#prior.delete(id); }
      for (const [id] of old) { const s = this.#open(id); if (s) { delete s.other; const { of } = this.#entries.get(id)!; this.#entries.set(id, { ...this.#shut(s, l, key), ...(of ? { of } : {}) }); this.#news.add(id); } }
      // The same change on two computers isn't two versions
      for (const [id, x] of twins) { const [a, b] = [this.#open(id), this.#open(x.of!)]; if (a && b && printed(a) === printed(b)) { this.#entries.delete(id); delete this.#used[id]; this.#news.add(id); } else if (a && !this.#entries.has(x.of!)) this.#put({ ...a, other: undefined }); }
      for (const id of double) if (this.#entries.has(id)) { this.#entries.delete(id); delete this.#used[id]; this.#news.add(id); }
      for (const [id] of back) this.#stash.delete(id);
      for (const [id, y] of this.#stash) if (known(y.x) && y.x.by !== now) { const s = this.#unlocked('', y.x); if (s) this.#stash.set(id, { x: this.#shut(s, l, key), at: y.at }); }
      this.#locks = this.#trimmed(this.#locks);
    });
  }

  // ---------- with other computers ----------

  /** What the sync hasn't heard of yet. It is said again until `told` */
  news(): News {
    return { secrets: Object.fromEntries([...this.#news].map((id) => [id, this.#entries.get(id) ?? null])), lock: this.#newLock ? (this.#locks[0] ?? null) : null };
  }
  /** Only what is still as it was said */
  told(n: News): void {
    const done = Object.entries(n.secrets).filter(([id, x]) => (this.#entries.get(id) ?? null) === x).map(([id]) => id);
    const lockDone = n.lock !== null && n.lock === this.#locks[0];
    if (!done.length && !lockDone) return;
    this.#do(() => { for (const id of done) this.#news.delete(id); if (lockDone) { this.#newLock = false; this.#record = idOf(n.lock!); } });
  }
  /** What a sync that ends had not handed on yet, or everything if nobody knows what that was. It is told to the next one */
  again(ids: string[] | null, lockToo: boolean): void {
    const more = (ids ?? [...this.#entries.keys()]).filter((id) => !this.#news.has(id));
    if (this.#locks.length && (more.length || (lockToo && !this.#newLock))) this.#do(() => { for (const id of more) this.#news.add(id); this.#newLock ||= lockToo; });
  }
  /** Everything has to be told, such as to another database */
  tellAll(): void { if (this.#locks.length) this.#do(() => { for (const id of this.#entries.keys()) this.#news.add(id); this.#newLock = true; }); }

  /**
   * What the sync knows now, all of it. What was changed here and not told yet stays. What is only here goes there:
   * a password is never deleted because it is missing somewhere, only because somebody deleted it.
   */
  arrived(secrets: Record<string, Shut | null>, theirs: Lock | 'gone' | null): void {
    if (this.#state === 'newer' || this.#state === 'broken') return;
    const mine = this.#locks[0];
    const real = theirs && theirs !== 'gone' ? theirs : null;
    if (!mine && !real) return;
    const open = this.state === 'open';
    let shuts = false;
    const found = new Map<string, Shut | null>();
    for (const [id, x] of Object.entries(secrets)) if (!this.#news.has(id)) { const y = this.#entries.get(id); if (x ? !y || y.body !== x.body || y.by !== x.by || y.of !== x.of : y) found.set(id, x); }
    if (found.size && !this.#room()) for (const [id, x] of [...found]) { const y = this.#entries.get(id); const [then, old] = [x && this.#unlocked(id, x), y && this.#unlocked(id, y)]; if (y && !(then && (!old || holds(then, old))) && (!x || then || this.#prior.has(id))) found.delete(id); }
    const more = [...this.#entries.keys()].filter((id) => !(id in secrets) && !this.#news.has(id));
    const same = !real || !mine || idOf(real) === idOf(mine) ? null : real;
    const left = [...this.#entries.keys()].some((id) => found.get(id) !== null);
    const does = !mine ? 'take' : !same || (this.#record === idOf(same) && this.#locks.some((l) => !l.aside && idOf(l) === idOf(same))) ? 'none' : !open ? (idOf(mine) === this.#proved && instead(mine, same) ? 'refuse' : 'take') : this.#judge(mine, same, left);
    const gone = theirs === 'gone' && !left && ![...found.values()].some(Boolean);
    const newLock = theirs === null || (theirs === 'gone' && !gone) || does === 'refuse';
    const record = real ? idOf(real) : '';
    if (!found.size && !more.length && does === 'none' && (this.#newLock || !newLock) && this.#record === record && this.#gone === gone) return;
    this.#do(() => {
      for (const [id, x] of found) {
        const y = this.#entries.get(id);
        if (x) {
          // Until the new one could be opened, the one from before stays. Whoever has only the key of the sync could write anything there
          // It could also be a true one from long ago, or that of another entry. What the new one doesn't have any more is kept
          const [then, old] = [this.#unlocked(id, x), y && this.#unlocked(id, y)];
          const room = !y ? true : then ? !old || holds(then, old) || this.#keep(y) : this.#prior.has(id) ? this.#keep(y) : Boolean(this.#prior.set(id, y));
          if (!room) continue; // it stays as it is, until there is room again
          this.#entries.set(id, x);
          continue;
        }
        const p = this.#prior.get(id);
        if (!this.#keep(y!) || (p && !this.#keep(p))) continue;
        this.#entries.delete(id);
        this.#prior.delete(id);
      }
      for (const id of more) this.#news.add(id);
      this.#record = record;
      this.#gone = gone;
      this.#newLock = gone ? false : this.#newLock || newLock;
      if (real && does === 'take') {
        shuts = open && !this.#keys.has(byOf(real));
        this.#locks = [real, ...this.#locks];
        this.#newLock = false;
      } else if (real && does === 'beside') this.#locks = [mine!, real, ...this.#locks.slice(1)];
      this.#locks = this.#trimmed(this.#locks);
    });
    if (this.#state === 'none') { this.#state = 'locked'; this.#tell(); }
    if (shuts) this.lock(); else if (this.#state === 'open') this.#settle();
  }
  /**
   * Another lock came while the passwords are open. It counts if whoever made it had this key. If it has the name of this key and
   * wasn't made with it, somebody wants to shut out whoever owns this. Of any other nobody can say, until the password is typed.
   */
  #judge(mine: Lock, theirs: Lock, left: boolean): 'take' | 'refuse' | 'beside' {
    const news = theirs.vault === mine.vault && Object.entries(theirs.gave).some(([v, at]) => at > (mine.gave[v] ?? 0));
    if (sealed(theirs, byOf(mine), this.#keys.get(byOf(mine)))) return over(theirs, mine) ? 'take' : news && this.#keys.has(byOf(theirs)) ? 'beside' : 'refuse';
    if (instead(mine, theirs)) return 'refuse';
    const key = this.#keys.get(byOf(theirs));
    if (key) return !sealed(theirs, byOf(theirs), key) ? 'refuse' : theirs.vault !== mine.vault || over(theirs, mine) ? 'take' : news ? 'beside' : 'refuse';
    return left || theirs.vault === mine.vault ? 'beside' : 'take';
  }

  /**
   * This computer comes to a database that has some of these already, and nobody knows what happened since. What was changed
   * here stays beside what is there. What was deleted here comes back, because it may have been changed there.
   */
  apart(there: Record<string, Shut | null>): void {
    const both = [...this.#news].filter((id) => id in there);
    if (!both.length) return;
    this.#do(() => {
      for (const id of both) {
        const [mine, theirs] = [this.#entries.get(id), there[id]];
        this.#news.delete(id);
        if (!mine || (theirs && theirs.by === mine.by && theirs.body === mine.body)) continue;
        const next = newId();
        this.#entries.set(next, mine);
        this.#entries.delete(id);
        this.#news.add(next);
      }
    });
  }

  /** Whether that is the lock of other passwords than these */
  differs(l: Lock): boolean { return this.#locks.length > 0 && this.#locks[0]!.vault !== l.vault; }

  /** There is another Dockyard in the database, with passwords of its own. What is here goes along under its key */
  async adopt(theirs: Lock, text: string): Promise<void> {
    const mine = this.#ready();
    if (byOf(mine) === byOf(theirs) || mine.vault === theirs.vault) return;
    const key = await this.#try(theirs, text);
    if (!key) throw new VaultError('wrong', 'The passwords in the database have another password. Unlock them on the other computer, and change it there.');
    this.#still(mine);
    const keys = this.#ring(theirs, key);
    if (!sealed(theirs, byOf(theirs), key)) throw new VaultError('other', 'Somebody changed the lock of your passwords in the database. Unlock them on your other computer, which puts it right, and connect this one after that.');
    const whole = this.#whole(theirs, [theirs], new Map([...this.#keys, ...keys]));
    this.#do(() => { this.#counts(whole, this.#locks); [this.#next, this.#waits, this.#record, this.#newLock] = [null, null, idOf(theirs), whole !== theirs]; });
    for (const [by, k] of keys) this.#keys.set(by, k);
    this.#settle();
  }

  // ---------- a backup, and an end ----------

  /** As it is, locked. For a backup, which is locked once more */
  copy(): unknown { return this.#locks.length ? { locks: this.#locks, entries: Object.fromEntries(this.#entries) } : null; }
  /** What is in a backup comes beside what is here, and takes the place of nothing */
  restore(from: unknown): boolean {
    const x = rec(from);
    const locks = (Array.isArray(x.locks) ? x.locks : []).map(readMine).filter((l): l is Lock => l !== null);
    if (!locks.length || this.#state === 'newer') return false;
    // Each has another name from now on. Under the old one it would take the place of what the other computers have, which may be newer
    const all = Object.entries(rec(x.entries)).flatMap(([id, e]) => { const s = readShut(e); const here = this.#entries.get(id); return s && !(here && here.by === s.by && here.body === s.body) ? [[id, s] as const] : []; });
    const names = new Map(all.map(([id]) => [id, newId()]));
    const known = new Set(this.#locks.map(byOf));
    this.#do(() => {
      const none = !this.#locks.length;
      this.#newLock ||= none;
      this.#locks = [...this.#locks, ...locks.filter((l) => !known.has(byOf(l))).map((l): Lock => (none ? l : { ...l, aside: true }))];
      this.#entries = new Map([...this.#entries, ...all.map(([id, s]) => [names.get(id)!, { ...s, ...(s.of ? { of: names.get(s.of) ?? s.of } : {}) }] as const)]);
      for (const id of names.values()) this.#news.add(id);
    });
    if (this.#state === 'none' || this.#state === 'broken') { this.#state = 'locked'; this.#tell(); }
    this.#settle();
    return true;
  }

  // ---------- deleted elsewhere ----------

  /** What was deleted on other computers in the last month */
  get deleted(): number { return this.#state === 'open' ? [...this.#stash.values()].filter((y) => this.#unlocked('', y.x)).length : 0; }
  /** So many of them at once, or all, that somebody is asked whether that was right */
  get lost(): number {
    const since = this.#now() - DAY;
    return this.#gone || [...this.#stash.values()].filter((y) => y.at > since).length >= MANY ? this.deleted : 0;
  }
  /** They were not meant to go. They come back here, and go to the others too */
  bringBack(): void {
    const l = this.#ready();
    const key = this.#keys.get(byOf(l))!;
    this.#do(() => {
      for (const { x } of this.#stash.values()) { const s = this.#unlocked('', x); if (s) { const id = newId(); delete s.other; this.#entries.set(id, this.#shut({ ...s, id }, l, key)); this.#news.add(id); } }
      this.#stash.clear();
      this.#newLock ||= this.#gone;
      this.#gone = false;
    });
    this.#settle();
  }
  /** They were */
  letGo(): void { if (this.#gone && !this.#entries.size) this.wipe(); else this.#do(() => { this.#stash.clear(); }); }

  /** All of it, from this computer. The files from before go too: whoever says that wants them gone */
  wipe(): void {
    this.lock();
    const l = this.#locks[0];
    if (l) try { writeSafely(this.#graves, `${JSON.stringify([...new Set([...this.#buried(), l.vault, ...Object.keys(l.gave)])].slice(-100))}\n`, true); } catch { /* the disk is full */ }
    [this.#locks, this.#next, this.#waits, this.#entries, this.#used, this.#news, this.#newLock, this.#never, this.#salt, this.#spared, this.#state] = [[], null, null, new Map(), {}, new Set(), false, new Set(), '', null, 'none'];
    [this.#proved, this.#record, this.#gone, this.#prior, this.#stash] = ['', '', false, new Map(), new Map()];
    const dir = path.dirname(this.#file);
    for (const f of fs.readdirSync(dir)) if (f.startsWith('passwords.json')) fs.rmSync(path.join(dir, f), { force: true });
    this.#tell();
  }
}
