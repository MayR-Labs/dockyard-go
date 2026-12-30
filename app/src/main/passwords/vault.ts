import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { newId, num, rec, str } from '../../shared/read.ts';
import { changed, isShort, type Listed, MOST, readSecret, type Secret, siteOf } from '../../shared/secrets.ts';
import { writeSafely } from '../store.ts';
import { derive, type Kdf, lock, newKey, open, padded, readRecovery, unpadded, unwrap, unwrapRecovery, wrap, wrapRecovery, WrongKey } from '../sync/crypto.ts';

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
  /** With a sync: the recovery key is still another one than that of the sync */
  own: boolean;
  at: number;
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
const newKid = () => randomBytes(8).toString('hex');
/** So many at once aren't deleted by hand. Somebody is asked before they are gone for good */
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
  if (!/^[0-9a-f]{24}$/.test(str(l.vault, '')) || !/^[0-9a-f]{16}$/.test(str(l.kid, '')) || !Number.isSafeInteger(num(l.epoch, 1)) || !Number.isSafeInteger(Math.round(num(l.at, 0))) || !str(l.salt, '') || !str(l.key, '') || !str(l.recovery, '') || k.name !== 'scrypt') return null;
  return { vault: str(l.vault, ''), epoch: Math.max(1, num(l.epoch, 1)), kid: str(l.kid, ''), salt: str(l.salt, ''), kdf: { name: 'scrypt', N: num(k.N, 0), r: num(k.r, 0), p: num(k.p, 0) }, key: str(l.key, ''), recovery: str(l.recovery, ''), older: str(l.older, ''), sync: num(l.sync, 0), own: l.own === true, at: num(l.at, 0) };
}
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
  /** What was deleted elsewhere, all at once. It has a file of its own until somebody says that this is right */
  #lost: { locks: Lock[]; entries: Record<string, Shut> } | null = null;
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
    this.#lost = this.#readLost();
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
      const locks = (Array.isArray(all.locks) ? all.locks : []).map(readLock);
      if (!locks.length || locks.some((l) => !l)) return false;
      const entries = Object.entries(rec(all.entries)).map(([id, x]) => [id, readShut(x)] as const);
      if (entries.some(([, x]) => !x)) return false;
      this.#locks = locks as Lock[];
      this.#entries = new Map(entries as [string, Shut][]);
      this.#used = Object.fromEntries(Object.entries(rec(all.used)).filter((e): e is [string, number] => typeof e[1] === 'number' && this.#entries.has(e[0])));
      this.#news = new Set((Array.isArray(all.news) ? all.news : []).filter((x): x is string => typeof x === 'string'));
      this.#newLock = all.newLock === true;
      this.#next = readLock(all.next);
      this.#salt = str(all.salt, '');
      this.#never = new Set((Array.isArray(all.never) ? all.never : []).filter((x): x is string => typeof x === 'string'));
      this.#rest = restOf(num(all.rest, this.#rest / 60_000));
      this.#state = 'locked';
      return true;
    } catch { return false; }
  }
  /** Written at once: a password that somebody has just saved must not wait for anything */
  #write(): void {
    const text = `${JSON.stringify({ version: 1, locks: this.#locks, next: this.#next, entries: Object.fromEntries(this.#entries), used: this.#used, news: [...this.#news], newLock: this.#newLock, salt: this.#salt, never: [...this.#never], rest: this.#rest / 60_000 })}\n`;
    writeSafely(this.#file, text, true);
    if (this.#spared !== this.#locks) this.#spare(text);
  }
  /** Does something, and if it can't be written to the disk it wasn't done */
  #do<T>(f: () => T): T {
    const was = { locks: this.#locks, next: this.#next, salt: this.#salt, entries: new Map(this.#entries), used: { ...this.#used }, news: new Set(this.#news), newLock: this.#newLock, never: new Set(this.#never), rest: this.#rest };
    try {
      const x = f();
      this.#write();
      this.#tell();
      return x;
    } catch (e) {
      this.#locks = was.locks;
      this.#next = was.next;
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
  /** With a sync, one recovery key should open both */
  get own(): boolean { return this.#locks[0]?.own ?? false; }
  /** Entries under a key from before that nobody has given yet */
  get left(): number { return this.#state === 'open' ? [...this.#entries.values()].filter((x) => !this.#keys.has(x.by)).length : 0; }

  #good(password: string): void { if (password.length < LEAST) throw new VaultError('short', `Use at least ${LEAST} characters. A few words are easy to remember and hard to guess.`); }
  async #locked(key: Buffer, password: string, code: string, n: Name, older: string, sync: number, after = 0): Promise<Lock> {
    const w = await wrap(key, password, place(n), n.epoch);
    return { vault: n.vault, epoch: n.epoch, kid: n.kid, salt: b64(w.salt), kdf: w.kdf, key: b64(w.key), recovery: b64(wrapRecovery(key, code, place(n), n.epoch)), older, sync, own: false, at: this.#after(after) };
  }
  /** Later than that one, also if the clock of the other computer is ahead */
  #after(at: number): number { return Math.max(this.#now(), at + 1); }

  /** The first time. `code` is the recovery key, which is shown once and kept nowhere */
  async make(password: string, code: string, sync = 0): Promise<void> {
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#good(password);
    const key = newKey();
    const l = await this.#locked(key, password, code, { vault: randomBytes(12).toString('hex'), epoch: 1, kid: newKid() }, '', sync);
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#do(() => { this.#locks = [l]; this.#newLock = true; });
    this.#opened(l, key);
  }

  async #try(l: Lock, text: string): Promise<Buffer | null> {
    if (readRecovery(text)) { try { return unwrapRecovery(raw(l.recovery), text, place(l), l.epoch); } catch { /* a password may look like one */ } }
    try {
      return await unwrap({ salt: raw(l.salt), kdf: l.kdf, key: raw(l.key) }, text, place(l), l.epoch);
    } catch (e) {
      if (e instanceof WrongKey) return null;
      throw e;
    }
  }
  /** With the password or the recovery key */
  async unlock(text: string): Promise<void> {
    const l = this.#locks[0];
    if (this.#state === 'open') return;
    if (this.#state !== 'locked' || !l) throw new VaultError('none', 'There are no passwords here.');
    const next = this.#next;
    let key = await this.#try(l, text);
    let by = l;
    if (!key && next) { key = await this.#try(next, text); by = next; }
    if (!key) {
      for (const old of this.#locks.slice(1)) { const k = await this.#try(old, text); k?.fill(0); if (k) throw new VaultError('before', 'That was the password before. It was changed on another computer.'); }
      throw new VaultError('wrong', readRecovery(text) ? 'That recovery key doesn’t open it.' : 'That isn’t the password.');
    }
    if (this.#locks[0] !== l || (by === next && this.#next !== next)) return this.unlock(text); // another one came while this was worked out
    if (by === next) this.#promote();
    this.#opened(by, key);
    // What is under a key that this one doesn't know may have the same password
    for (const old of this.#locks.slice(1)) if (!this.#keys.has(byOf(old))) { const k = await this.#try(old, text); if (k && this.#isOpen()) this.#keys.set(byOf(old), k); else k?.fill(0); }
    this.#settle();
  }
  /** For entries that are still under a password from before */
  async unlockOld(text: string): Promise<boolean> {
    if (this.#state !== 'open') throw new VaultError('locked', 'Unlock your passwords first.');
    let any = false;
    for (const old of this.#locks.slice(1)) {
      if (this.#keys.has(byOf(old))) continue;
      const k = await this.#try(old, text);
      if (k && this.#isOpen()) { this.#keys.set(byOf(old), k); any = true; }
    }
    this.#settle();
    return any;
  }
  /** Whether that is the password now. Asked again before something that can't be taken back, or that shows everything */
  async is(text: string): Promise<boolean> { const l = this.#locks[0]; const k = l ? await this.#try(l, text) : null; k?.fill(0); return k !== null; }

  #opened(l: Lock, key: Buffer): void {
    this.#forget();
    this.#keys.set(byOf(l), key);
    if (l.older) {
      try {
        const all = rec(JSON.parse(open(derive(key, 'older'), raw(l.older), about(byOf(l), 'older')).toString('utf8')));
        for (const [by, k] of Object.entries(all)) if (typeof k === 'string') this.#keys.set(by, raw(k));
      } catch { /* they were only for what is still under them */ }
    }
    this.#state = 'open';
    this.touch();
    this.#settle();
    this.#tell();
  }
  /** Asked again after anything that takes time */
  #isOpen(): boolean { return this.#state === 'open'; }
  #forget(): void { for (const k of this.#keys.values()) k.fill(0); this.#keys.clear(); }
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
  #open(id: string): Secret | null { const x = this.#entries.get(id); return x ? this.#unlocked(id, x) : null; }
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
  }

  list(): Listed[] {
    this.#ready();
    const all = [...this.#entries.keys()].flatMap((id) => this.#open(id) ?? []);
    const times = new Map<string, number>();
    for (const x of all) times.set(x.password, (times.get(x.password) ?? 0) + 1);
    return all.map((x) => ({ id: x.id, site: x.site, login: x.login, user: x.user, at: x.at, used: this.#used[x.id] ?? 0, note: x.note !== '', before: x.before.length, other: x.other === true, again: times.get(x.password)! - 1, short: isShort(x.password) }));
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
    this.#do(() => { this.#entries.delete(id); delete this.#used[id]; this.#news.add(id); });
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

  /** Another password for the same key */
  async password(password: string): Promise<void> { (await this.ready({ password }))(); }
  /** The recovery key from before is no good any more */
  async recovery(code: string): Promise<void> { (await this.ready({ code }))(); }
  /** For a computer that was lost: another key, and every entry again under it */
  async renew(password: string, code: string, sync: number): Promise<void> { (await this.readyNew(password, code, sync))(); }

  /**
   * The same key, locked in another way. It is made ready and written down before the sync hears of it. What comes back
   * makes it count, also if the vault has locked itself meanwhile.
   */
  async ready(to: { password?: string; code?: string; sync?: number; own?: boolean }): Promise<() => void> {
    if (to.password !== undefined) this.#good(to.password);
    const l = this.#ready();
    const w = to.password === undefined ? null : await wrap(this.#keys.get(byOf(l))!, to.password, place(l), l.epoch);
    this.#still(l);
    const key = this.#keys.get(byOf(l))!;
    return this.#stage({ ...l, ...(w ? { salt: b64(w.salt), kdf: w.kdf, key: b64(w.key) } : {}), ...(to.code === undefined ? {} : { recovery: b64(wrapRecovery(key, to.code, place(l), l.epoch)) }), sync: to.sync ?? l.sync, own: to.own ?? (to.code === undefined && l.own), at: this.#after(l.at) });
  }
  /** Another key */
  async readyNew(password: string, code: string, sync: number): Promise<() => void> {
    this.#good(password);
    const l = this.#ready();
    const [key, next] = await this.#another(l, new Map(this.#keys), password, code, sync);
    this.#still(l);
    return this.#stage(next, () => { if (this.#state === 'open') { this.#keys.set(byOf(next), key); this.#settle(); } else key.fill(0); });
  }
  /**
   * The lock that came last opens neither with the password nor with the recovery key, though the one before it does. It may be
   * a mistake, or somebody with the key of the sync who wants to shut out whoever owns this. So the one before gets a new key.
   */
  async readyBack(text: string, code: string, sync: number): Promise<() => void> {
    this.#good(text);
    const first = this.#locks[0];
    if (this.#state !== 'locked' || !first) throw new VaultError('other', 'They aren’t locked.');
    for (const old of this.#locks.slice(1)) {
      const was = await this.#try(old, text);
      if (!was) continue;
      const [key, next] = await this.#another(old, new Map([[byOf(old), was]]), text, code, sync);
      if (this.#state !== 'locked' || this.#locks[0] !== first) throw new VaultError('other', 'Something came from another computer. Try it again.');
      return this.#stage(next, () => this.#opened(next, key));
    }
    throw new VaultError('wrong', 'That isn’t the password from before either.');
  }
  async #another(l: Lock, keys: Map<string, Buffer>, password: string, code: string, sync: number): Promise<[Buffer, Lock]> {
    const key = newKey();
    const n: Name = { vault: l.vault, epoch: Math.max(...this.#locks.map((x) => x.epoch)) + 1, kid: newKid() };
    // Whoever has the new key may have the old ones: with them it opens what a computer that is away now locks until then
    const older = b64(lock(derive(key, 'older'), Buffer.from(JSON.stringify(Object.fromEntries([...keys].filter(([k]) => k.startsWith(`${l.vault}.`)).map(([k, v]) => [k, b64(v)])))), about(byOf(n), 'older')));
    return [key, await this.#locked(key, password, code, n, older, sync, Math.max(...this.#locks.map((x) => x.at)))];
  }
  #stage(next: Lock, then: () => void = () => {}): () => void {
    this.#do(() => { this.#next = next; });
    return () => { if (this.#next !== next) return; this.#promote(); then(); };
  }
  #promote(): void { const next = this.#next!; this.#do(() => { this.#locks = [next, ...this.#locks.filter((l) => byOf(l) !== byOf(next))]; this.#next = null; this.#newLock = true; }); }
  #still(l: Lock): void { if (this.state !== 'open' || this.#locks[0] !== l) throw new VaultError('locked', 'It was locked meanwhile. Unlock your passwords and try it again.'); }
  /** Puts everything whose key is known under the one that counts, and forgets locks that nothing needs any more */
  #settle(): void {
    const l = this.#locks[0];
    const key = l && this.#keys.get(byOf(l));
    if (this.#state !== 'open' || !key) return;
    this.#unlost();
    const now = byOf(l);
    const old = [...this.#entries].filter(([, x]) => x.by !== now && this.#keys.has(x.by));
    const twins = [...this.#entries].filter(([, x]) => x.of);
    const needed = (ls: Lock[]) => ls.filter((x, i) => i === 0 || [...this.#entries.values()].some((e) => e.by === byOf(x)));
    // The same one twice, such as after both computers brought in the same file. Every computer keeps the same one of them
    const [first, double] = [new Map<string, string>(), new Set<string>()];
    for (const id of [...this.#entries.keys()].sort()) { const x = this.#entries.get(id)!; const s = x.of ? null : this.#open(id); if (!s) continue; if (first.has(printed(s))) double.add(id); else first.set(printed(s), id); }
    if (!old.length && !twins.length && !double.size && needed(this.#locks).length === this.#locks.length) return;
    this.#do(() => {
      for (const [id, x] of old) { const s = this.#open(id); if (s) { delete s.other; this.#entries.set(id, { ...this.#shut(s, l, key), ...(x.of ? { of: x.of } : {}) }); this.#news.add(id); } }
      // The same change on two computers isn't two versions
      for (const [id, x] of twins) { const [a, b] = [this.#open(id), this.#open(x.of!)]; if (a && b && printed(a) === printed(b)) { this.#entries.delete(id); delete this.#used[id]; this.#news.add(id); } else if (a && !this.#entries.has(x.of!)) this.#put({ ...a, other: undefined }); }
      for (const id of double) if (this.#entries.has(id)) { this.#entries.delete(id); delete this.#used[id]; this.#news.add(id); }
      this.#locks = needed(this.#locks);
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
    this.#do(() => { for (const id of done) this.#news.delete(id); if (lockDone) this.#newLock = false; });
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
    if (!mine && (!theirs || theirs === 'gone')) return;
    const entries = new Map(this.#entries);
    const news = new Set(this.#news);
    for (const [id, x] of Object.entries(secrets)) if (!news.has(id)) { if (x) entries.set(id, x); else entries.delete(id); }
    for (const id of entries.keys()) if (!(id in secrets)) news.add(id);
    const gone = [...this.#entries].filter(([id]) => !entries.has(id));
    // Whoever has only the key of the sync can't read anything, and still could delete it all. So that isn't the end of it
    if (gone.length >= MANY || (gone.length && (theirs === 'gone' || (theirs && mine && theirs.vault !== mine.vault)))) this.#lose(gone);
    if (theirs === 'gone') { if (!entries.size) { this.#clear(true); return; } theirs = null; }
    let [locks, newLock, next] = [this.#locks, this.#newLock, this.#next];
    let shuts = false;
    if (theirs && !(mine && byOf(mine) === byOf(theirs) && (mine.at >= theirs.at))) {
      const ahead = !mine || mine.vault !== theirs.vault || theirs.epoch >= mine.epoch;
      if (!ahead) newLock = true; // it is one from before. This one counts
      else {
        shuts = Boolean(mine) && !this.#keys.has(byOf(theirs));
        next = null;
        locks = [theirs, ...this.#locks.filter((l) => byOf(l) !== byOf(theirs))];
        newLock = false;
      }
    } else if (!theirs || (mine && mine.at > theirs.at)) newLock = true;
    const same = locks === this.#locks && newLock === this.#newLock && news.size === this.#news.size && entries.size === this.#entries.size && [...entries].every(([id, x]) => { const y = this.#entries.get(id); return y && y.body === x.body && y.by === x.by && y.of === x.of; });
    if (same) return;
    const open = this.#state === 'open';
    this.#do(() => { this.#locks = locks; this.#next = next; this.#newLock = newLock; this.#entries = entries; this.#news = news; });
    if (this.#state === 'none') { this.#state = 'locked'; this.#tell(); }
    if (open && shuts) this.lock();
    else if (open) this.#settle();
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
  differs(l: Lock): boolean { return this.#locks.length > 0 && !this.#locks.some((x) => x.vault === l.vault); }

  /** There is another Dockyard in the database, with passwords of its own. What is here goes along under its key */
  async adopt(theirs: Lock, text: string): Promise<void> {
    const mine = this.#ready();
    if (byOf(mine) === byOf(theirs) || mine.vault === theirs.vault) return;
    const key = await this.#try(theirs, text);
    if (!key) throw new VaultError('wrong', 'The passwords in the database have another password. Unlock them on the other computer, and change it there.');
    this.#still(mine);
    this.#do(() => { this.#locks = [theirs, ...this.#locks]; this.#next = null; this.#newLock = false; });
    this.#keys.set(byOf(theirs), key);
    this.#settle();
  }

  // ---------- a backup, and an end ----------

  /** As it is, locked. For a backup, which is locked once more */
  copy(): unknown { return this.#locks.length ? { locks: this.#locks, entries: Object.fromEntries(this.#entries) } : null; }
  /** What is in a backup comes beside what is here, and takes the place of nothing */
  restore(from: unknown): boolean {
    const x = rec(from);
    const locks = (Array.isArray(x.locks) ? x.locks : []).map(readLock).filter((l): l is Lock => l !== null);
    if (!locks.length || this.#state === 'newer') return false;
    // Each has another name from now on. Under the old one it would take the place of what the other computers have, which may be newer
    const all = Object.entries(rec(x.entries)).flatMap(([id, e]) => { const s = readShut(e); const here = this.#entries.get(id); return s && !(here && here.by === s.by && here.body === s.body) ? [[id, s] as const] : []; });
    const names = new Map(all.map(([id]) => [id, newId()]));
    const known = new Set(this.#locks.map(byOf));
    this.#do(() => {
      this.#newLock ||= !this.#locks.length;
      this.#locks = [...this.#locks, ...locks.filter((l) => !known.has(byOf(l)))];
      this.#entries = new Map([...this.#entries, ...all.map(([id, s]) => [names.get(id)!, { ...s, ...(s.of ? { of: names.get(s.of) ?? s.of } : {}) }] as const)]);
      for (const id of names.values()) this.#news.add(id);
    });
    if (this.#state === 'none' || this.#state === 'broken') { this.#state = 'locked'; this.#tell(); }
    this.#settle();
    return true;
  }

  // ---------- deleted elsewhere ----------

  get #lostFile(): string { return `${this.#file}.lost`; }
  /** How many were deleted on another computer, all at once, and can still be had back. While it is locked, nobody knows which of them are here in any case */
  get lost(): number { return this.#lost && (this.#state === 'open' || this.#state === 'none') ? Object.keys(this.#lost.entries).length : 0; }
  #readLost(): { locks: Lock[]; entries: Record<string, Shut> } | null {
    try {
      const x = rec(JSON.parse(fs.readFileSync(this.#lostFile, 'utf8')));
      const locks = (Array.isArray(x.locks) ? x.locks : []).flatMap((l) => readLock(l) ?? []);
      const entries = Object.fromEntries(Object.entries(rec(x.entries)).flatMap(([id, e]) => { const s = readShut(e); return s ? [[id, s]] : []; }));
      return locks.length && Object.keys(entries).length ? { locks, entries } : null;
    } catch { return null; }
  }
  #lose(gone: [string, Shut][]): void {
    const was = this.#lost;
    const locks = [...new Map([...(was?.locks ?? []), ...this.#locks].map((l) => [byOf(l), l])).values()];
    this.#lost = { locks, entries: { ...was?.entries, ...Object.fromEntries(gone) } };
    writeSafely(this.#lostFile, JSON.stringify(this.#lost), true);
  }
  /** Those that are here under another name weren't lost, such as after both computers brought in the same file */
  #unlost(): void {
    if (!this.#lost) return;
    const here = new Set([...this.#entries.keys()].flatMap((id) => { const s = this.#open(id); return s ? [printed(s)] : []; }));
    const left = Object.entries(this.#lost.entries).filter(([, x]) => { const s = this.#unlocked('', x); return !s || !here.has(printed(s)); });
    if (left.length === Object.keys(this.#lost.entries).length) return;
    if (!left.length) return this.letGo();
    this.#lost = { ...this.#lost, entries: Object.fromEntries(left) };
    writeSafely(this.#lostFile, JSON.stringify(this.#lost), true);
  }
  /** They were not meant to go. They come back here, and go to the others too */
  bringBack(): void { if (this.#lost && this.restore(this.#lost)) this.letGo(); }
  /** They were */
  letGo(): void { this.#lost = null; fs.rmSync(this.#lostFile, { force: true }); this.#tell(); }

  /** All of it, from this computer. The files from before go too: whoever says that wants them gone */
  wipe(): void { this.#lost = null; this.#clear(false); }
  #clear(butLost: boolean): void {
    this.lock();
    [this.#locks, this.#next, this.#entries, this.#used, this.#news, this.#newLock, this.#never, this.#salt, this.#spared, this.#state] = [[], null, new Map(), {}, new Set(), false, new Set(), '', null, 'none'];
    const dir = path.dirname(this.#file);
    for (const f of fs.readdirSync(dir)) if (f.startsWith('passwords.json') && !(butLost && path.join(dir, f) === this.#lostFile)) fs.rmSync(path.join(dir, f), { force: true });
    this.#tell();
  }
}
