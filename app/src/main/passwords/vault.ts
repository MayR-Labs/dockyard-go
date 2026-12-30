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
  salt: string;
  kdf: Kdf;
  key: string;
  recovery: string;
  /** The keys from before, locked with this one. A computer that was away may still have something under them */
  older: string;
  /** The number that the key of the sync had then. If that is higher now, the sync got a new key and this didn't */
  sync: number;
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
const byOf = (l: { vault: string; epoch: number }) => `${l.vault}.${l.epoch}`;
const place = (vault: string) => `passwords-${vault}`; // so that a lock of the sync never fits here, nor the other way round
const about = (by: string, what: string) => `dockyard-secret|${by}|${what}`;
/** Two of these are the same to a person */
const printed = (s: Secret) => JSON.stringify([s.site, s.login, s.user, s.password, s.note]);
const b64 = (b: Buffer) => b.toString('base64');
const raw = (s: string) => Buffer.from(s, 'base64');

export function readLock(x: unknown): Lock | null {
  const l = rec(x);
  const k = rec(l.kdf);
  if (!/^[0-9a-f]{24}$/.test(str(l.vault, '')) || !str(l.salt, '') || !str(l.key, '') || !str(l.recovery, '') || k.name !== 'scrypt') return null;
  return { vault: str(l.vault, ''), epoch: Math.max(1, num(l.epoch, 1)), salt: str(l.salt, ''), kdf: { name: 'scrypt', N: num(k.N, 0), r: num(k.r, 0), p: num(k.p, 0) }, key: str(l.key, ''), recovery: str(l.recovery, ''), older: str(l.older, ''), sync: num(l.sync, 0), at: num(l.at, 0) };
}
export function readShut(x: unknown): Shut | null {
  const s = rec(x);
  if (!/^[0-9a-f]{24}\.\d+$/.test(str(s.by, '')) || !str(s.body, '')) return null;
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
  /** Sites that aren't asked about, each only as a print that says nothing by itself */
  #never = new Set<string>();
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
    if (this.#read(text)) { try { writeSafely(spare, text); } catch { /* the one that counts is there */ } return; }
    if (this.#state === 'newer') return;
    // It stays as it is under another name, so that somebody can still look into it
    try { fs.copyFileSync(this.#file, `${this.#file}.broken-${this.#now()}`); } catch { /* the disk is full */ }
    try { if (this.#read(fs.readFileSync(spare, 'utf8'))) return; } catch { /* there is none */ }
    this.#state = 'broken';
  }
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
      this.#never = new Set((Array.isArray(all.never) ? all.never : []).filter((x): x is string => typeof x === 'string'));
      this.#rest = restOf(num(all.rest, this.#rest / 60_000));
      this.#state = 'locked';
      return true;
    } catch { return false; }
  }
  /** Written at once: a password that somebody has just saved must not wait for anything */
  #write(): void {
    writeSafely(this.#file, `${JSON.stringify({ version: 1, locks: this.#locks, entries: Object.fromEntries(this.#entries), used: this.#used, news: [...this.#news], newLock: this.#newLock, never: [...this.#never], rest: this.#rest / 60_000 })}\n`);
  }
  /** Does something, and if it can't be written to the disk it wasn't done */
  #do<T>(f: () => T): T {
    const was = { locks: this.#locks, entries: new Map(this.#entries), used: { ...this.#used }, news: new Set(this.#news), newLock: this.#newLock, never: new Set(this.#never), rest: this.#rest };
    try {
      const x = f();
      this.#write();
      this.#tell();
      return x;
    } catch (e) {
      this.#locks = was.locks;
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

  get state(): VaultState { return this.#state; }
  get count(): number { return this.#entries.size; }
  /** The number that the key of the sync had when this was locked last */
  get sync(): number { return this.#locks[0]?.sync ?? 0; }
  /** Entries under a key from before that nobody has given yet */
  get left(): number { return this.#state === 'open' ? [...this.#entries.values()].filter((x) => !this.#keys.has(x.by)).length : 0; }

  #good(password: string): void { if (password.length < LEAST) throw new VaultError('short', `Use at least ${LEAST} characters. A few words are easy to remember and hard to guess.`); }
  async #locked(key: Buffer, password: string, code: string, vault: string, epoch: number, older: string, sync: number): Promise<Lock> {
    const w = await wrap(key, password, place(vault), epoch);
    return { vault, epoch, salt: b64(w.salt), kdf: w.kdf, key: b64(w.key), recovery: b64(wrapRecovery(key, code, place(vault), epoch)), older, sync, at: this.#now() };
  }

  /** The first time. `code` is the recovery key, which is shown once and kept nowhere */
  async make(password: string, code: string, sync = 0): Promise<void> {
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#good(password);
    const key = newKey();
    const l = await this.#locked(key, password, code, randomBytes(12).toString('hex'), 1, '', sync);
    if (this.#state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    this.#do(() => { this.#locks = [l]; this.#newLock = true; });
    this.#opened(l, key);
  }

  async #try(l: Lock, text: string): Promise<Buffer | null> {
    if (readRecovery(text)) { try { return unwrapRecovery(raw(l.recovery), text, place(l.vault), l.epoch); } catch { /* a password may look like one */ } }
    try {
      return await unwrap({ salt: raw(l.salt), kdf: l.kdf, key: raw(l.key) }, text, place(l.vault), l.epoch);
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
    const key = await this.#try(l, text);
    if (!key) {
      for (const old of this.#locks.slice(1)) if (await this.#try(old, text)) throw new VaultError('before', 'That was the password before. It was changed on another computer.');
      throw new VaultError('wrong', readRecovery(text) ? 'That recovery key doesn’t open it.' : 'That isn’t the password.');
    }
    if (this.#locks[0] !== l) return this.unlock(text); // another one came while this was worked out
    this.#opened(l, key);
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
  #open(id: string): Secret | null {
    const x = this.#entries.get(id);
    const key = x && this.#keys.get(x.by);
    if (!x || !key) return null;
    try {
      const s = readSecret(JSON.parse(unpadded(open(derive(key, 'entries'), raw(x.body), about(x.by, 'entry'))).toString('utf8')));
      return s && { ...s, id, ...(x.of ? { other: true } : {}) };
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

  #print(site: string): string { return createHash('sha256').update(`${this.#locks.at(-1)?.vault ?? ''}|${site}`).digest('base64').slice(0, 22); }
  isNever(site: string): boolean { return this.#never.has(this.#print(site)); }
  never(site: string, yes: boolean): void { if (this.#locks.length) this.#do(() => { if (yes) this.#never.add(this.#print(site)); else this.#never.delete(this.#print(site)); }); }
  get nevers(): number { return this.#never.size; }
  forgetNevers(): void { this.#do(() => { this.#never = new Set(); }); }

  // ---------- other keys ----------

  /** Another password for the same key */
  async password(password: string, sync?: number): Promise<void> {
    this.#good(password);
    const l = this.#ready();
    const w = await wrap(this.#keys.get(byOf(l))!, password, place(l.vault), l.epoch);
    this.#still(l);
    this.#do(() => { this.#locks = [{ ...l, salt: b64(w.salt), kdf: w.kdf, key: b64(w.key), sync: sync ?? l.sync, at: this.#now() }, ...this.#locks.slice(1)]; this.#newLock = true; });
  }
  /** The recovery key from before is no good any more */
  recovery(code: string): void {
    const l = this.#ready();
    this.#do(() => { this.#locks = [{ ...l, recovery: b64(wrapRecovery(this.#keys.get(byOf(l))!, code, place(l.vault), l.epoch)), at: this.#now() }, ...this.#locks.slice(1)]; this.#newLock = true; });
  }
  #still(l: Lock): void { if (this.#state !== 'open' || this.#locks[0] !== l) throw new VaultError('locked', 'It was locked meanwhile. Unlock your passwords and try it again.'); }
  /** For a computer that was lost: another key, and every entry again under it */
  async renew(password: string, code: string, sync: number): Promise<void> {
    this.#good(password);
    const l = this.#ready();
    const [key, epoch] = [newKey(), l.epoch + 1];
    const by = byOf({ vault: l.vault, epoch });
    // Whoever has the new key may have the old ones: with them it opens what a computer that is away now locks until then
    const older = b64(lock(derive(key, 'older'), Buffer.from(JSON.stringify(Object.fromEntries([...this.#keys].filter(([k]) => k.startsWith(`${l.vault}.`)).map(([k, v]) => [k, b64(v)])))), about(by, 'older')));
    const next = await this.#locked(key, password, code, l.vault, epoch, older, sync);
    this.#still(l);
    this.#do(() => { this.#locks = [next, ...this.#locks]; this.#newLock = true; });
    this.#keys.set(by, key);
    this.#settle();
  }
  /** Puts everything whose key is known under the one that counts, and forgets locks that nothing needs any more */
  #settle(): void {
    const l = this.#locks[0];
    const key = l && this.#keys.get(byOf(l));
    if (this.#state !== 'open' || !key) return;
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
    // Somebody deleted all of it, on another computer
    if (theirs === 'gone') { if (!entries.size) { this.wipe(); return; } theirs = null; }
    let [locks, newLock] = [this.#locks, this.#newLock];
    let shuts = false;
    if (theirs && !(mine && byOf(mine) === byOf(theirs) && (mine.at >= theirs.at))) {
      const ahead = !mine || mine.vault !== theirs.vault || theirs.epoch >= mine.epoch;
      if (!ahead) newLock = true; // it is one from before. This one counts
      else {
        shuts = Boolean(mine) && !this.#keys.has(byOf(theirs));
        locks = [theirs, ...this.#locks.filter((l) => byOf(l) !== byOf(theirs))];
        newLock = false;
      }
    } else if (!theirs) newLock = true;
    const same = locks === this.#locks && newLock === this.#newLock && news.size === this.#news.size && entries.size === this.#entries.size && [...entries].every(([id, x]) => { const y = this.#entries.get(id); return y && y.body === x.body && y.by === x.by && y.of === x.of; });
    if (same) return;
    const open = this.#state === 'open';
    this.#do(() => { this.#locks = locks; this.#newLock = newLock; this.#entries = entries; this.#news = news; });
    if (this.#state === 'none') { this.#state = 'locked'; this.#tell(); }
    if (open && shuts) this.lock();
    else if (open) this.#settle();
  }

  /** This computer comes to a database that has some of these already. What was changed here stays beside what is there */
  apart(there: Set<string>): void {
    const both = [...this.#news].filter((id) => there.has(id) && this.#entries.has(id));
    if (both.length) this.#do(() => { for (const id of both) { const next = newId(); this.#entries.set(next, this.#entries.get(id)!); this.#entries.delete(id); this.#news.delete(id); this.#news.add(next); } });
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
    this.#do(() => { this.#locks = [theirs, ...this.#locks]; this.#newLock = false; });
    this.#keys.set(byOf(theirs), key);
    this.#settle();
  }

  // ---------- a backup, and an end ----------

  /** As it is, locked. For a backup, which is locked once more */
  copy(): unknown { return this.#locks.length ? { locks: this.#locks, entries: Object.fromEntries(this.#entries) } : null; }
  /** What is in a backup comes back. What is here is kept in a file beside it */
  restore(from: unknown): boolean {
    const x = rec(from);
    const locks = (Array.isArray(x.locks) ? x.locks : []).map(readLock).filter((l): l is Lock => l !== null);
    if (!locks.length) return false;
    this.lock();
    this.#keep('before-restore');
    // Each has another name from now on. Under the old one it would take the place of what the other computers have, which may be newer
    const names = new Map(Object.keys(rec(x.entries)).map((id) => [id, newId()]));
    const entries = new Map(Object.entries(rec(x.entries)).flatMap(([id, e]) => { const s = readShut(e); return s ? [[names.get(id)!, { ...s, ...(s.of ? { of: names.get(s.of) ?? s.of } : {}) }] as const] : []; }));
    this.#do(() => { this.#locks = locks; this.#entries = entries; this.#used = {}; this.#news = new Set(entries.keys()); this.#newLock = true; this.#never = new Set(); });
    this.#state = 'locked';
    this.#tell();
    return true;
  }
  #keep(why: string): void { if (fs.existsSync(this.#file)) fs.copyFileSync(this.#file, `${this.#file}.${why}-${this.#now()}`); }
  /** All of it, from this computer. The file from before goes too: whoever says that wants them gone */
  wipe(): string[] {
    const ids = [...this.#entries.keys()];
    this.lock();
    [this.#locks, this.#entries, this.#used, this.#news, this.#newLock, this.#never, this.#state] = [[], new Map(), {}, new Set(), false, new Set(), 'none'];
    const dir = path.dirname(this.#file);
    for (const f of fs.readdirSync(dir)) if (f.startsWith('passwords.json')) fs.rmSync(path.join(dir, f), { force: true });
    this.#tell();
    return ids;
  }
}
