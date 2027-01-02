import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { powerMonitor, safeStorage } from 'electron';
import { alive, readRec, worthKeeping } from '../../shared/sync/records.ts';
import { type Keys, readKeys } from '../../shared/cloud.ts';
import { type Group, isGroup } from '../../shared/sync/groups.ts';
import { Pace } from '../../shared/sync/pace.ts';
import { type Kept, newKept, readKept, Replica } from '../../shared/sync/replica.ts';
import { cleanName, list, num, rec, str } from '../../shared/read.ts';
import type { SyncDevice, SyncLook, SyncState, SyncThere, SyncView } from '../../shared/view.ts';
import type { Dockyard } from '../dockyard.ts';
import { SHORTEST } from '../backup.ts';
import { allGone, fromRecords, toChanges } from '../passwords/carry.ts';
import { VaultError } from '../passwords/vault.ts';
import { writeSafely } from '../store.ts';
import { type Carried, Carrier } from './carried.ts';
import { type Address, certificateOf, explain, isCertificate, readAddress, type Trust, Trouble } from './address.ts';
import { Box, derive, KDF, lock, newKey, newRecovery, open, padded, readHint, readRecovery, tells, unpadded, unwrap, unwrapRecovery, wrap, wrapRecovery, WrongKey } from './crypto.ts';
import { FORMAT, KeyChanged, MOVED, type Row, type Shelf, signAt, trailed, type Vault, within } from './db/shelf.ts';
import { carryOver, noteIn } from './migrate.ts';

/** What this computer needs to get in. It is only in a file that no other user of the computer can read */
interface Secret {
  url: string;
  trust: Trust | null;
  vault: string;
  epoch: number;
  /** Null when it has to be asked for: always after a start, if they want that, or because there is a new one */
  key: string | null;
  ask: boolean;
  hint: string;
  recovery: boolean;
  /** It is on the list of computers. If it isn't any more, somebody took it off */
  listed: boolean;
  last: number;
  /** Only for telling whether something with a password in it is still the same */
  salt: string;
  /** Where it was before it moved, until that is cleared, and who hasn’t come along yet */
  old: { url: string; trust: Trust | null; waits: { id: string; name: string }[] } | null;
}
/** Somebody at the door: they gave an address, and what is behind it was looked at */
/** Which password and which recovery key open that row. It says nothing about them */
const rowOf = (v: Pick<Vault, 'salt' | 'recovery'>): string => createHash('sha256').update(v.salt).update('|').update(v.recovery ?? '').digest('base64').slice(0, 22);

interface Door { url: string; address: Address; trust: Trust | null; vault: Vault | null; key: Buffer | null; replica: Replica | null; /** What was typed, for the passwords that are there too */ text: string; /** That was the recovery key */ recovery: boolean }

const MINUTE = Number(process.env.DOCKYARD_TEST_MINUTE) || 60_000;
const SOON = Math.max(40, MINUTE / 15);
/** After it didn't work, it waits longer and longer */
const AGAIN = [0.5, 1, 3, 10, 20].map((n) => n * MINUTE);
/** The record that has the keys of the storage */
const STORAGE = 'storage:main';
/** What a database that was left says: where it went, for those who have the key */
const NOTE = 'moved:main';
const readTrust = (x: unknown): Trust | null => { const t = rec(x); return typeof t.pem === 'string' ? { pem: t.pem, print: str(t.print, ''), exact: t.exact === true } : null; };
const DRIVERS = { postgres: 'postgres.cjs', mysql: 'mysql.cjs', mongo: 'mongo.cjs' } as const;
const need = createRequire(path.join(import.meta.dirname, 'main.mjs'));
/** Each driver is large, and is read only when there is such a database */
const connect = (a: Address, trust: Trust | null): Promise<Shelf> => {
  const shelf = (need(`./db/${DRIVERS[a.kind]}`) as { open(a: Address, t: Trust | null): Promise<Shelf> }).open(a, trust);
  let late = false;
  void shelf.then((s) => (late ? s.close() : undefined)).catch(() => {});
  return within(45_000, shelf).catch((e: unknown) => { late = true; throw e; });
};

const usualName = () => cleanName(os.hostname().replace(/\.(local|lan|home)$/i, '').replaceAll('-', ' '), 'This computer');

export class Sync {
  readonly #to: Dockyard;
  readonly #files: { kept: string; secret: string };
  /** What was known when it was disconnected here, for when it is connected to the same one again */
  readonly #was: string;
  #secret: Secret | null = null;
  #replica: Replica | null = null;
  #door: Door | null = null;
  #state: SyncState = 'off';
  #message = '';
  #devices: SyncDevice[] = [];
  /** Where it moved to, as its note says */
  #there: { url: string; trust: Trust | null } | null = null;
  #timer: NodeJS.Timeout | null = null;
  #work: Promise<void> | null = null;
  #failed = 0;
  readonly #pace = new Pace(MINUTE);
  /** The passwords haven't heard yet what the sync knows, such as after a start */
  #owed = true;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.#files = { kept: path.join(dir, 'sync.json'), secret: path.join(dir, 'sync-key.json') };
    this.#was = path.join(dir, 'sync-before.json');
  }

  // ---------- files ----------

  /** At the start, before any window is there */
  load(): void {
    const { store } = this.#to;
    try {
      const all = rec(JSON.parse(fs.readFileSync(this.#files.secret, 'utf8')));
      const s = rec(typeof all.locked === 'string' ? JSON.parse(safeStorage.decryptString(Buffer.from(all.locked, 'base64'))) : all);
      this.#secret = { url: str(s.url, ''), trust: readTrust(s.trust), vault: str(s.vault, ''), epoch: num(s.epoch, 1), key: s.ask === true ? null : str(s.key, '') || null, ask: s.ask === true, hint: str(s.hint, ''), recovery: s.recovery === true, listed: s.listed === true, last: num(s.last, 0), salt: str(s.salt, '') || randomBytes(18).toString('base64'), old: str(rec(s.old).url, '') ? { url: str(rec(s.old).url, ''), trust: readTrust(rec(s.old).trust), waits: list(rec(s.old).waits).map(rec).map((d) => ({ id: str(d.id, ''), name: str(d.name, '') })) } : null };
      this.#replica = new Replica(readKept(JSON.parse(fs.readFileSync(this.#files.kept, 'utf8'))));
    } catch (e) {
      const none = (e as NodeJS.ErrnoException).code === 'ENOENT';
      if (none && !this.#secret) { if (fs.existsSync(this.#files.kept)) this.#to.keeper.vault.again(null, true); return; }
      // Without what was known, it has to be connected again. Nothing is guessed, because a wrong guess could delete things
      if (!this.#secret) { this.#to.keeper.vault.again(null, true); this.#to.later(() => this.#say('The sync has to be connected again', 'Its file on this computer couldn’t be read')); return; }
      this.#replica = null;
    }
    if (!this.#replica) { this.#secret = null; this.#to.keeper.vault.again(null, true); return this.#to.later(() => this.#say('The sync has to be connected again', 'Its file on this computer couldn’t be read')); }
    if (store.state.mark < this.#replica.kept.mark) {
      store.state = this.#replica.recovered(store.state);
      this.#keep();
    }
    if (this.#replica.unknown) { this.#replica.collect(store.state); store.state = this.#replica.apply(store.state); this.#keep(); }
    this.#rest(this.#secret.key ? 'idle' : 'password', '');
    powerMonitor.on('resume', () => this.looked(true));
    // Whoever closes the lid may go on at another computer
    for (const what of ['suspend', 'lock-screen', 'shutdown'] as const) powerMonitor.on(what as 'suspend', () => void this.last());
    this.#soon(SOON / 4);
  }

  #writeSecret(): void {
    const s = this.#secret!;
    const text = JSON.stringify({ version: 1, ...s, key: s.ask ? null : s.key });
    // On a Mac the keychain would ask again after every update of Dockyard, and on Linux there may be none
    const locked = process.platform === 'win32' && safeStorage.isEncryptionAvailable();
    writeSafely(this.#files.secret, locked ? JSON.stringify({ version: 1, locked: safeStorage.encryptString(text).toString('base64') }) : text);
  }
  /** First the state, and then what is known of the database. That is never ahead of the state, so nothing looks deleted after a crash */
  #keep(): void {
    const { store } = this.#to;
    const k = this.#replica!.kept;
    k.mark = Math.max(k.mark, store.state.mark) + 1;
    store.state.mark = k.mark;
    store.flush();
    writeSafely(this.#files.kept, JSON.stringify({ version: 1, ...k }));
  }

  // ---------- when ----------

  /** Something was saved here. A new password doesn't wait for more, because it may be nowhere else */
  saved(dear = false): void {
    if (!this.#secret?.key || this.#work) return;
    if (dear) { const n = this.#to.keeper.vault.news(); if (n.lock || Object.keys(n.secrets).length) return this.#soon(SOON); }
    if (dear && this.#carriedOut()) return this.#soon(SOON);
    this.#pace.saved(Date.now());
    this.#plan();
  }
  /** Somebody is back at this computer, so what others did should be here */
  looked(now = false): void {
    if (!this.#secret?.key) return;
    if (this.#pace.back(Date.now()) || now) this.#soon(0, true); else this.#plan();
  }
  /** Another program is in front now */
  left(): void {
    if ([...this.#to.windows.values()].some((w) => w.focused)) return;
    this.#pace.left(Date.now());
    this.#plan();
  }

  #forced = true;
  #soon(ms: number, look = false): void {
    this.#forced ||= look;
    if (this.#timer) clearTimeout(this.#timer);
    this.#hurry = true;
    this.#timer = setTimeout(() => { this.#timer = null; this.#hurry = false; void this.run(this.#forced); }, ms);
    this.#timer.unref?.();
  }
  /** The timer is for something that was asked for, or for another try. What can wait doesn't move it */
  #hurry = false;
  #plan(): void {
    if (this.#hurry || this.#work) return;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    const next = this.#pace.next(Date.now());
    if (!next) return;
    this.#timer = setTimeout(() => { this.#timer = null; void this.run(next.look); }, next.at - Date.now());
    this.#timer.unref?.();
  }

  /** One round. With nothing to send and nobody asking, the database is left asleep */
  run(look = true): Promise<void> {
    if (!this.#secret?.key || !this.#replica || ['password', 'removed', 'older', 'newer', 'gone', 'moved'].includes(this.#state)) return Promise.resolve();
    this.#work ??= this.#round(look).finally(() => { this.#work = null; this.#plan(); });
    return this.#work;
  }
  /** What changes the key or the database itself. No round may be under way then, because it would go on with the old key */
  async #alone<T>(f: () => Promise<T>): Promise<T> {
    while (this.#work) await this.#work;
    const all = f();
    const quiet: Promise<void> = all.then(() => {}, () => {}).finally(() => { if (this.#work === quiet) this.#work = null; });
    this.#work = quiet;
    await quiet;
    return all;
  }
  async #round(look: boolean): Promise<void> {
    const r = this.#replica!;
    try {
      const mine = r.collect(this.#to.state);
      if (this.#secretsOut() || mine) this.#keep();
      const more = this.#carriedOut();
      if (!look && !r.waiting && !more) { this.#pace.nothing(); return; }
      this.#forced = false;
      this.#rest('working', '');
      const news = await this.#through((shelf) => this.#exchange(shelf));
      this.#failed = 0;
      this.#pace.met(Date.now(), news, this.#devices.filter((d) => !d.here).map((d) => d.seen));
      this.#secret!.last = Date.now();
      this.#writeSecret();
      this.#rest('idle', this.#message);
      if (this.#secretsOut() || this.#carriedOut()) this.#soon(SOON);
      else if (r.collect(this.#to.state) || r.waiting) this.#pace.saved(Date.now());
    } catch (e) {
      if (e instanceof Paused) { this.#rest(e.state, e.message); return; }
      const t = this.#explained(e);
      this.#rest(t.code === 'offline' ? 'offline' : 'problem', t.message);
      this.#soon(AGAIN[Math.min(this.#failed++, AGAIN.length - 1)]!, look);
    }
  }
  /** Before Dockyard ends, or the computer sleeps. What was done in the last moments should be there for the next computer */
  async last(): Promise<void> {
    if (this.#state !== 'idle' && this.#state !== 'working') return;
    if (this.#timer) clearTimeout(this.#timer);
    [this.#timer, this.#hurry] = [null, false];
    const all = async () => { while (this.#work) await this.#work; await this.run(false); };
    await within(5000, all()).catch(() => {});
  }

  async #through<T>(f: (s: Shelf) => Promise<T>): Promise<T> {
    const s = this.#secret!;
    const shelf = await connect(readAddress(s.url), s.trust);
    try {
      return await f(shelf);
    } finally {
      await shelf.close().catch(() => {});
    }
  }

  // ---------- one round ----------

  /** The one row, if it still is ours */
  async #ours(shelf: Shelf): Promise<Vault> {
    const s = this.#secret!;
    const v = await shelf.look();
    if (!v || v.vault !== s.vault) throw new Paused('gone', v ? 'There is another Dockyard in that database now.' : 'The Dockyard in that database was deleted. Everything on this computer is still here.');
    if (v.format === MOVED) throw await this.#away(shelf, v);
    if (v.format > FORMAT) throw new Paused('newer', 'Another computer has a newer Dockyard. Update this one, and it goes on.');
    const k = this.#replica!.kept;
    // First of all: a key that isn't used any more, such as because a computer was lost, must never come back
    if (v.epoch < s.epoch) throw new Paused('older', BEFORE);
    if (v.epoch !== s.epoch) { this.#locked(); throw new Paused('password', 'The database has a new key. Type the new password to go on.'); }
    const sign = k.cursor && k.tag ? signAt(v, k.cursor) : k.tag;
    if (v.seq < k.cursor || (sign !== null && sign !== k.tag)) throw new Paused('older', 'The database was put back to an older time. What is on this computer is all still here.');
    if (sign === null) this.#replica!.whole(); // it was away for so long that this can't be told
    [s.hint, s.recovery, this.#row] = [v.hint, Boolean(v.recovery), rowOf(v)];
    this.#to.keeper.vault.decided(this.#row);
    return v;
  }
  /** It went to another database. Only who has the key can read where, and the note says it only if the key is still the same */
  async #away(shelf: Shelf, v: Vault): Promise<Paused> {
    const box = this.#box();
    const id = box.name(NOTE);
    const row = await noteIn(shelf, v, id);
    let is: Record<string, unknown> = {};
    if (row && v.epoch === this.#secret!.epoch + 1) try { is = rec(box.open(id, row.rev, row.body)); } catch { /* as if there were none */ }
    const url = str(is.url, '');
    let place = '';
    try { place = url && readAddress(url).host; } catch { /* as if there were none */ }
    this.#there = place ? { url, trust: readTrust(is.trust) } : null;
    return new Paused('moved', place ? `It is at ${place} now.` : 'It has a new password too. Give the address of the new database, and then type that password.');
  }
  #locked(): void { if (this.#secret) { this.#secret.key = null; this.#writeSecret(); } }

  #box(): Box { const s = this.#secret!; return new Box(Buffer.from(s.key!, 'base64'), s.vault, s.epoch); }

  /** Takes in what is new there. It says whether anything came */
  async #read(shelf: Shelf, box: Box, v: Vault): Promise<boolean> {
    const r = this.#replica!;
    const all = r.kept.cursor === 0;
    const rows = await shelf.since(r.kept.cursor);
    // Whatever was done here while the database answered comes first. Otherwise nobody would notice that both changed the same note
    const mine = r.collect(this.#to.state);
    const own = [this.#secretsOut(), this.#carriedOut()].some(Boolean);
    const news = this.#take(r, box, rows);
    if (all) r.missing();
    // The accounts come before what is in them. Otherwise one that was taken away elsewhere would be told that its events are deleted
    this.#carriedIn();
    this.#carriedOut(true);
    if (news || this.#owed) this.#secretsIn();
    if (news) this.#to.arrived(r.apply(this.#to.state));
    if (mine || own || news || rows.length || r.kept.cursor !== v.seq || !r.kept.tag) {
      [r.kept.cursor, r.kept.tag] = [v.seq, signAt(v, v.seq) ?? ''];
      this.#keep();
    }
    return news;
  }

  // The passwords have a file of their own, and are locked before they come here. That file is always written first,
  // and it knows what the sync hasn't heard of yet. So after a crash at any moment it is only said once more.

  /** What is new among the passwords here. It says whether there was anything */
  #secretsOut(): boolean {
    if (this.#replica!.kept.skip.includes('pass')) return false;
    const { vault } = this.#to.keeper;
    const n = vault.news();
    if (!n.lock && !Object.keys(n.secrets).length) return false;
    this.#replica!.put(toChanges(n));
    this.#keep();
    vault.told(n);
    return true;
  }
  #secretsIn(): void {
    this.#owed = true;
    if (this.#replica!.kept.skip.includes('pass')) { this.#owed = false; return; }
    const { secrets, lock } = fromRecords(this.#replica!.kept.records);
    this.#to.keeper.vault.arrived(secrets, lock);
    this.#owed = false;
    this.#secretsOut();
  }
  /** What changes the password, or connects, changes that of the passwords too. So they have to be open */
  /** The row as it was seen last */
  #row = '';
  /** The passwords don't have the password and the recovery key of the sync, such as after one was changed while it was off */
  get apart(): boolean { const { vault } = this.#to.keeper; return this.on && this.#row !== '' && (vault.row !== this.#row || vault.other); }
  #openToo(): boolean {
    const { state } = this.#to.keeper.vault;
    if (state === 'locked') throw new Trouble('other', 'Unlock your passwords first, under Passwords. They get the same password.');
    return state === 'open';
  }

  /** Takes in what is new there, and gives what is new here */
  /** It says whether anything came from another computer */
  async #exchange(shelf: Shelf): Promise<boolean> {
    let news = false;
    const r = this.#replica!;
    const box = this.#box();
    for (let left = 10; ; left--) {
      const v = await this.#ours(shelf);
      news = (await this.#read(shelf, box, v)) || news;
      const out = r.outgoing();
      if (!out.length) break;
      if (!left) throw new Trouble('offline', 'Other computers are writing a lot at the moment. Dockyard tries again by itself.');
      try {
        if (!(await shelf.put(v.epoch, out.map((x) => sealed(box, x.key, x.rec, x.rev + 1))))) continue;
      } catch (e) {
        if (e instanceof KeyChanged) continue; // it is looked at again, and that says what happened
        throw e;
      }
      r.sent(out);
      this.#keep();
      // And once more, to know the database as it is now. Otherwise nobody would notice if it were put back to right before this
    }
    await this.#computers(shelf, box);
    return news;
  }

  /** Opens what came, and says whether anything is different now */
  #take(r: Replica, box: Box, rows: Row[]): boolean {
    let news = false;
    let bad = 0;
    let names: Map<string, string> | null = null;
    for (const row of rows) {
      try {
        const raw = rec(box.open(row.id, row.rev, row.body));
        const x = readRec(raw);
        const key = str(raw.k, '');
        if (!x || box.name(key) !== row.id) throw new WrongKey();
        news = r.receive(key, x, row.rev) || news;
      } catch {
        // Somebody, or something, wrote into it. If it is known here, the good one goes back
        names ??= new Map(Object.keys(r.kept.records).map((k) => [box.name(k), k]));
        const key = names.get(row.id);
        if (key) r.spoiled(key, row.rev);
        else bad++;
      }
    }
    this.#message = bad ? `${bad === 1 ? 'One thing' : `${bad} things`} in the database can’t be read, and ${bad === 1 ? 'was' : 'were'} left out.` : '';
    return news;
  }

  async #computers(shelf: Shelf, box: Box): Promise<void> {
    const s = this.#secret!;
    const { device, computer } = this.#replica!.kept;
    const all = await shelf.devices();
    const me = all.find((d) => d.id === device);
    if (!me && s.listed) { this.#locked(); throw new Paused('removed', 'This computer was taken off the list from another one. Your things are still here. Type the password to connect it again.'); }
    this.#devices = all.flatMap((d) => {
      try {
        const x = rec(box.open(`device:${d.id}`, 0, d.body));
        return [{ id: d.id, name: cleanName(str(x.name, ''), 'A computer'), system: str(x.system, ''), seen: d.seen, here: d.id === device }];
      } catch { return []; }
    });
    const mine = this.#devices.find((d) => d.here);
    if (!mine || mine.name !== computer || Date.now() - mine.seen > 60_000) {
      await shelf.putDevice({ id: device, body: box.seal(`device:${device}`, 0, { name: computer, system: process.platform }), seen: Date.now() });
      const line = { id: device, name: computer, system: process.platform, seen: Date.now(), here: true };
      this.#devices = [line, ...this.#devices.filter((d) => !d.here)];
    }
    s.listed = true;
    if (s.old) s.old.waits = s.old.waits.filter((x) => !this.#devices.some((d) => d.id === x.id));
  }

  // ---------- what the window sees ----------

  #rest(state: SyncState, message: string): void {
    [this.#state, this.#message] = [state, message];
    this.#to.files?.cloud.looked();
    this.#to.changed();
  }
  #say(text: string, detail: string): void { this.#to.front()?.tell('toast', { text, detail }); }

  view(): SyncView {
    const s = this.#secret;
    if (!s || !this.#replica) return { state: 'off', message: '', last: 0, waiting: 0, computer: usualName(), ownLayout: false, skips: [], ask: false, recovery: false, hint: '', kind: null, place: '', there: '', old: null };
    const a = readAddress(s.url);
    const k = this.#replica.kept;
    return { state: this.#state, message: this.#message, last: s.last, waiting: this.#replica.waiting, computer: k.computer, ownLayout: k.ownLayout, skips: k.skip, ask: s.ask, recovery: s.recovery, hint: s.hint, kind: a.kind, place: a.host, there: this.#state === 'moved' && this.#there ? readAddress(this.#there.url).host : '', old: s.old && { place: readAddress(s.old.url).host, waits: s.old.waits.map((x) => x.name) } };
  }
  devices(): SyncDevice[] { return this.#devices; }
  get url(): string { return this.#secret?.url ?? ''; }
  get on(): boolean { return this.#secret !== null; }
  /** Its password is known here, so what is in it can be read */
  get open(): boolean { return Boolean(this.#secret?.key && this.#replica); }
  /** The same for all who are connected to this database, and for nobody else */
  get mine(): string { return createHash('sha256').update(`dockyard-bucket|${this.#secret?.vault ?? ''}`).digest('hex').slice(0, 12); }
  get epoch(): number { return this.#secret?.epoch ?? 0; }
  get hint(): string { return this.#secret?.hint ?? ''; }

  #explained(e: unknown, a?: Address): Trouble {
    if (e instanceof WrongKey) return new Trouble('login', e.message);
    if (e instanceof VaultError || e instanceof Paused) return new Trouble('other', e.message);
    if (e instanceof Trouble) return e;
    const at = a ?? this.#door?.address ?? (this.#secret ? readAddress(this.#secret.url) : null);
    return at ? explain(e, at) : new Trouble('other', (e as Error).message);
  }
  /** For the window: an answer, or what went wrong in words */
  async answer<T>(f: () => Promise<T>): Promise<T | { error: string; code: string }> {
    try {
      return await f();
    } catch (e) {
      const t = this.#explained(e);
      return { error: t.message, code: t.code };
    }
  }

  // ---------- connecting ----------

  /** What is behind an address. `trusted` is the certificate that the person has just agreed to */
  async look(url: string, trusted: string | null): Promise<SyncLook> {
    const address = readAddress(url);
    const before = this.#door;
    let trust = before?.address.host === address.host && before.trust && before.trust.print === trusted ? before.trust : null;
    this.#door = { url, address, trust, vault: null, key: null, replica: null, text: '', recovery: false };
    let shelf: Shelf;
    try {
      shelf = await connect(address, trust);
    } catch (e) {
      if (trust || !isCertificate(e)) throw explain(e, address);
      trust = await certificateOf(address).catch((x: unknown) => { throw explain(x, address); });
      this.#door.trust = trust;
      return { is: 'untrusted', print: trust.print, place: address.host };
    }
    try {
      const v = await shelf.look();
      this.#door.vault = v;
      if (v?.format === MOVED) return { is: 'moved' };
      if (v && v.format > FORMAT) return { is: 'newer' };
      return v ? { is: 'dockyard', hint: v.hint, recovery: Boolean(v.recovery), place: address.host } : { is: 'empty', place: address.host };
    } catch (e) {
      throw explain(e, address);
    } finally {
      await shelf.close().catch(() => {});
    }
  }

  #good(password: string, hint: string): void {
    if (password.length < SHORTEST) throw new Trouble('other', `Use at least ${SHORTEST} characters. A few words are easy to remember and hard to guess.`);
    if (tells(hint, password)) throw new Trouble('other', 'The hint gives the password away. Everyone who can open the database can read the hint.');
  }
  readonly #hint = readHint;

  /** The first computer. It gives back the recovery key, which is shown once and is nowhere else */
  async make(password: string, hint: string, computer: string): Promise<{ recovery: string }> {
    const d = this.#door;
    if (!d || d.vault) throw new Trouble('other', 'Give the address of the database first.');
    this.#good(password, this.#hint(hint));
    const passwords = this.#openToo();
    const [key, vault, recovery] = [newKey(), randomBytes(12).toString('hex'), newRecovery()];
    const w = await wrap(key, password, vault, 1);
    const v: Vault = { format: FORMAT, vault, epoch: 1, seq: 0, ...w, recovery: wrapRecovery(key, recovery, vault, 1), hint: this.#hint(hint), trail: '' };
    const shelf = await connect(d.address, d.trust);
    let done: (() => void) | null = null;
    try {
      if (await shelf.look()) throw new Trouble('other', 'Somebody was first: there is a Dockyard in that database now.');
      if (passwords) done = await this.#to.keeper.vault.ready({ password, hint: v.hint, code: recovery, sync: 1, row: rowOf(v), same: true });
      await shelf.create(v);
    } catch (e) {
      this.#to.keeper.vault.undecided();
      throw e;
    } finally {
      await shelf.close().catch(() => {});
    }
    this.#begin(d, v, key, new Replica(newKept(cleanName(computer, usualName()))));
    this.#counts(done);
    this.#to.keeper.vault.tellAll();
    this.#replica!.collect(this.#to.state);
    this.#keep();
    this.#writeSecret();
    void this.run();
    return { recovery };
  }
  /** The database has it, so the passwords have it too. If the disk is full just now, it was written down before, and opens them all the same */
  #counts(done: (() => void) | null): void { try { done?.(); } catch { /* as said */ } }

  async #opened(v: Vault, text: string): Promise<Buffer> {
    if (v.recovery && readRecovery(text)) { try { return unwrapRecovery(v.recovery, text, v.vault, v.epoch); } catch { /* a password may look like one */ } }
    try {
      return await unwrap(v, text, v.vault, v.epoch);
    } catch (e) {
      throw e instanceof WrongKey && e.message.includes('kind of key') ? e : new WrongKey(readRecovery(text) ? 'That recovery key doesn’t open it.' : 'That isn’t the password.');
    }
  }

  /** Another computer: opens what is there with the password or the recovery key, and says what it is */
  async enter(text: string): Promise<SyncThere> {
    const d = this.#door;
    if (!d?.vault) throw new Trouble('other', 'Give the address of the database first.');
    const shelf = await connect(d.address, d.trust);
    try {
      const v = await shelf.look();
      if (!v) throw new Trouble('other', 'There is no Dockyard in that database any more.');
      d.vault = v;
      d.key = await this.#opened(v, text);
      d.text = text;
      d.recovery = Boolean(v.recovery && readRecovery(text)) && !(await unwrap(v, text, v.vault, v.epoch).then((k) => { k.fill(0); return true; }, () => false));
      const r = new Replica(newKept(usualName()));
      this.#take(r, new Box(d.key, v.vault, v.epoch), await shelf.since(0));
      [r.kept.cursor, r.kept.tag] = [v.seq, signAt(v, v.seq) ?? ''];
      d.replica = r;
      const is = (kind: string) => Object.entries(r.kept.records).filter(([k, x]) => k.startsWith(`${kind}:`) && alive(x)).map(([, x]) => str(x.f.name?.[0], ''));
      const theirs = Object.values(fromRecords(r.kept.records).secrets).filter(Boolean).length;
      return { passwords: theirs, profiles: is('profile'), apps: is('app').length, notes: is('jot').length, here: worthKeeping(this.#to.state), computer: usualName() };
    } finally {
      await shelf.close().catch(() => {});
    }
  }

  /** The passwords of both become one before anything else, because that can go wrong. No password is ever thrown away, whatever was chosen */
  async ready(): Promise<void> {
    const d = this.#door;
    if (!d?.vault || !d.replica) throw new Trouble('other', 'Type the password first.');
    const { vault } = this.#to.keeper;
    if (vault.state !== 'open' && vault.state !== 'locked') return;
    const { lock } = fromRecords(d.replica.kept.records);
    if (lock && lock !== 'gone') { if (vault.differs(lock)) { this.#openToo(); await vault.adopt(lock, d.text); } return; }
    this.#openToo();
    if (d.recovery) throw new Trouble('other', 'Go back and type the password this time, not the recovery key. Your passwords here get the same one.');
    (await vault.ready({ password: d.text, hint: d.vault.hint, sync: d.vault.epoch }))();
  }

  /** And then becomes one with it: `join` keeps what is here too, `replace` doesn't */
  join(how: 'join' | 'replace', computer: string, ownLayout: boolean): void {
    const d = this.#door;
    if (!d?.vault || !d.key || !d.replica) throw new Trouble('other', 'Type the password first.');
    this.#to.store.copy('before-sync');
    const before = how === 'join' ? this.#before(d.vault.vault) : null;
    // A state that is older than that, such as a backup, says nothing about what was changed since
    const known = before && before.mark <= this.#to.state.mark ? new Replica(before) : null;
    const { vault } = this.#to.keeper;
    if (known) { const n = vault.news(); known.put(toChanges(n)); vault.told(n); } else vault.apart(fromRecords(d.replica.kept.records).secrets);
    known?.rejoined(this.#to.state, d.replica.kept);
    this.#begin(d, d.vault, d.key, known ?? d.replica);
    const r = this.#replica!;
    r.kept.computer = cleanName(computer, usualName());
    r.kept.ownLayout = ownLayout;
    const next = known ? r.apply(this.#to.state) : how === 'join' ? r.joined(this.#to.state, before !== null) : r.replaced(this.#to.state);
    next.welcomed = true;
    // What was here makes way. An account must not take that for something to delete where it came from
    if (how === 'replace') { this.#to.people.anew(); this.#to.diary.anew(); }
    this.#to.arrived(next);
    this.#carriedIn();
    this.#carriedOut(true);
    this.#secretsIn();
    this.#keep();
    this.#writeSecret();
    void this.run();
  }

  #before(vault: string): Kept | null {
    try {
      const x = rec(JSON.parse(fs.readFileSync(this.#was, 'utf8')));
      return x.vault === vault ? readKept(x) : null;
    } catch { return null; }
  }

  #begin(d: Door, v: Vault, key: Buffer, r: Replica): void {
    this.#secret = { url: d.url, trust: d.trust, vault: v.vault, epoch: v.epoch, key: key.toString('base64'), ask: false, hint: v.hint, recovery: Boolean(v.recovery), listed: false, last: 0, salt: randomBytes(18).toString('base64'), old: null };
    this.#replica = r;
    fs.rmSync(this.#was, { force: true });
    this.#door = null;
    this.#failed = 0;
    this.#devices = [];
    this.#row = rowOf(v);
    this.#rest('idle', '');
  }

  // ---------- afterwards ----------

  /** After a start, or because the key is another one */
  async unlock(text: string): Promise<void> {
    const s = this.#secret;
    if (!s) return;
    await this.#alone(() => this.#through(async (shelf) => {
      const is = await shelf.look();
      if (!is || is.vault !== s.vault) throw new Trouble('other', 'That Dockyard isn’t in the database any more.');
      const v = is.format === MOVED ? { ...is, epoch: is.epoch - 1 } : is; // the key is the one from before it moved
      if (v.epoch < s.epoch) throw new Trouble('other', BEFORE);
      s.key = (await this.#opened(v, text)).toString('base64');
      s.epoch = v.epoch;
      s.listed = false;
    }));
    this.#writeSecret();
    this.#rest('idle', '');
    await this.run();
  }

  /** The database was put back to an older time. Everything there and here becomes one again, and the newest of each counts */
  async again(): Promise<void> {
    const [s, r] = [this.#secret, this.#replica];
    if (!s?.key || !r || this.#state !== 'older') return;
    await this.#alone(() => this.#through(async (shelf) => { if (((await shelf.look())?.epoch ?? s.epoch) < s.epoch) throw new Trouble('other', BEFORE); }));
    r.collect(this.#to.state);
    r.whole();
    s.listed = false; // it may be from before this computer was there
    this.#keep();
    this.#writeSecret();
    this.#rest('idle', '');
    await this.run();
  }

  /** The same database at another address, such as after its password was changed */
  async move(url: string, trusted: string | null): Promise<SyncLook> {
    const s = this.#secret!;
    const x = await this.look(url, trusted);
    if (x.is !== 'dockyard') return x;
    const d = this.#door!;
    if (d.vault!.vault !== s.vault) throw new Trouble('other', 'There is another Dockyard in that database. To use that one, disconnect this first.');
    [s.url, s.trust] = [d.url, d.trust];
    if (this.#state === 'moved') s.listed = false; // nobody put this computer on the list there yet
    [this.#door, this.#there] = [null, null];
    this.#writeSecret();
    if (['offline', 'problem', 'gone', 'moved'].includes(this.#state)) this.#rest(s.key ? 'idle' : 'password', '');
    void this.run();
    return x;
  }

  /**
   * To another database, which has to be empty: the one of the last `look`. The other computers find a note in the old one.
   * With a new password they don't read there where it went, because whoever knows the old one could read that too
   */
  async migrate(password: string, next: { password: string; hint: string } | null): Promise<{ recovery?: string; late?: string }> {
    const [d, s] = [this.#door, this.#secret!];
    if (!d) throw new Trouble('other', 'Give the address of the new database first.');
    if (next) { this.#good(next.password, this.#hint(next.hint)); this.#openToo(); }
    await this.is(password);
    await this.#alone(() => this.#through(async (from) => {
      const box = this.#box();
      const { device, computer } = this.#replica!.kept;
      const id = box.name(NOTE);
      let others: SyncDevice[] = [];
      await carryOver({
        from, into: () => connect(d.address, d.trust), again: () => connect(readAddress(s.url), s.trust),
        ready: async () => { await this.#exchange(from); others = this.#devices.filter((x) => !x.here); return this.#ours(from); },
        me: { id: device, body: box.seal(`device:${device}`, 0, { name: computer, system: process.platform }) },
        note: { id, rev: 1, body: box.seal(id, 1, next ? {} : { url: d.url, trust: d.trust }) },
      });
      s.old = { url: s.url, trust: s.trust, waits: others.map((x) => ({ id: x.id, name: x.name })) };
      [s.url, s.trust, this.#door] = [d.url, d.trust, null];
      this.#devices = this.#devices.filter((x) => x.here);
      this.#writeSecret();
    }));
    this.#rest('idle', '');
    // It is safe there by now, so a new key that didn't work out is no reason to go back
    let is: { recovery?: string; late?: string } = {};
    if (next) try { is = await this.renew(next.password, next.hint); } catch (e) { is = { late: this.#explained(e).message }; }
    void this.run();
    return is;
  }
  /** Another computer took it elsewhere, and this one goes there too */
  async follow(): Promise<void> {
    const [s, to] = [this.#secret, this.#there];
    if (!s || !to || this.#state !== 'moved') return;
    const a = readAddress(to.url);
    try {
      const shelf = await connect(a, to.trust);
      try {
        if ((await shelf.look())?.vault !== s.vault) throw new Trouble('other', 'It isn’t there. It may have moved once more, so ask for its address on the computer that moved it.');
      } finally { await shelf.close().catch(() => {}); }
    } catch (e) { throw explain(e, a); }
    [s.url, s.trust, s.listed, this.#there] = [to.url, to.trust, false, null];
    this.#writeSecret();
    this.#rest('idle', '');
    await this.run();
  }
  /** Takes Dockyard out of the database that it left. Nothing else is ever deleted there */
  async clearOld(): Promise<void> {
    const s = this.#secret;
    if (!s?.old) return;
    const a = readAddress(s.old.url);
    try {
      const shelf = await connect(a, s.old.trust);
      try {
        const v = await shelf.look();
        if (v && (v.vault !== s.vault || v.format !== MOVED)) throw new Trouble('other', 'There is something else in that database now, so nothing was deleted.');
        if (v) await shelf.destroy();
      } finally { await shelf.close().catch(() => {}); }
    } catch (e) { throw explain(e, a); }
    this.keepOld();
  }
  /** It stays there, and isn't spoken of any more */
  keepOld(): void { if (this.#secret) { this.#secret.old = null; this.#writeSecret(); this.#to.changed(); } }
  get waits(): string[] { return this.#secret?.old?.waits.map((x) => x.name) ?? []; }

  /** What locks the key is about to be another one. Somebody may have changed it on another computer just now, so everything is read first */
  async #fresh<T>(f: (shelf: Shelf, v: Vault, key: Buffer) => Promise<T>): Promise<T> {
    const s = this.#secret!;
    if (!s.key) throw new Trouble('other', 'Type the password of your sync first, under Sync.');
    return this.#alone(() => this.#through(async (shelf) => {
      await this.#exchange(shelf);
      return f(shelf, await this.#ours(shelf), Buffer.from(s.key!, 'base64'));
    }));
  }

  /** The database has it. The lock of the passwords goes there right away, so that nobody finds the one without the other. If that fails, the next round does it */
  async #told(shelf: Shelf, done: (() => void) | null): Promise<void> {
    this.#counts(done);
    this.#secretsOut();
    await this.#exchange(shelf).catch(() => {});
  }

  /** Whether that is the password of the sync. The passwords get the same one */
  is(password: string): Promise<void> {
    return this.#fresh(async (_, v) => {
      await unwrap(v, password, v.vault, v.epoch).then((k) => k.fill(0), (e: unknown) => { throw e instanceof WrongKey ? new WrongKey('That isn’t the password of your sync. Your passwords have the same one.') : e; });
    });
  }

  /** Only what locks the key is new. So every computer stays connected */
  async password(password: string, hint: string): Promise<void> {
    this.#good(password, this.#hint(hint));
    const passwords = this.#openToo();
    const s = this.#secret!;
    await this.#fresh(async (shelf, v, key) => {
      const w = await wrap(key, password, v.vault, v.epoch, KDF);
      const next = { ...w, recovery: v.recovery, hint: this.#hint(hint) };
      const done = passwords ? await this.#to.keeper.vault.ready({ password, hint: next.hint, sync: v.epoch, row: rowOf(next), same: !this.apart }) : null;
      await shelf.rewrap(v.epoch, next);
      s.hint = next.hint;
      await this.#told(shelf, done);
    });
    this.#writeSecret();
    this.#to.changed();
    void this.run(false);
  }
  /** The one from before is no good any more */
  async recovery(): Promise<{ recovery: string }> {
    const passwords = this.#openToo();
    const recovery = newRecovery();
    await this.recoveryTo(recovery, passwords ? (row) => this.#to.keeper.vault.ready({ code: recovery, row, same: !this.apart }) : null);
    return { recovery };
  }
  /** `ready` prepares the same for the passwords, right before the database hears of it */
  async recoveryTo(recovery: string, ready: ((row: string) => Promise<() => void>) | null): Promise<string> {
    const s = this.#secret!;
    const row = await this.#fresh(async (shelf, v, key) => {
      const next = { ...v, recovery: wrapRecovery(key, recovery, v.vault, v.epoch) };
      const done = ready ? await ready(rowOf(next)) : null;
      await shelf.rewrap(v.epoch, next);
      await this.#told(shelf, done);
      return rowOf(next);
    });
    s.recovery = true;
    this.#writeSecret();
    this.#to.changed();
    void this.run(false); // the lock of the passwords was changed while this was busy, and still has to go
    return row;
  }

  /**
   * For a computer that was lost: everything again under a new key. The others have to type the new password. It must not
   * wait for anything, so passwords that are locked keep their old key for now, and say so when they are open
   */
  async renew(password: string, hint: string): Promise<{ recovery: string }> {
    this.#good(password, this.#hint(hint));
    const { vault } = this.#to.keeper;
    const [s, r] = [this.#secret!, this.#replica!];
    if (!s.key) throw new Trouble('other', 'Type the password of your sync first.');
    const [key, recovery] = [newKey(), newRecovery()];
    const keys = this.storage();
    const carried = this.#carrier!.all();
    await this.#alone(() => this.#through(async (shelf) => {
      for (let left = 5; left; left--) {
        await this.#exchange(shelf);
        const v = await this.#ours(shelf);
        const epoch = v.epoch + 1;
        const w = await wrap(key, password, v.vault, epoch);
        const shut = wrapRecovery(key, recovery, v.vault, epoch);
        const row = rowOf({ salt: w.salt, recovery: shut });
        const done = vault.state === 'open' ? await vault.readyNew(password, recovery, epoch, row, this.#hint(hint)).catch(() => null) : null;
        if (await this.#read(shelf, this.#box(), v)) continue;
        const box = new Box(key, v.vault, epoch);
        const all = Object.entries(r.kept.records).map(([k, x]) => ({ key: k, rec: x, rev: r.kept.revs[k] ?? 0 }));
        const { device, computer } = r.kept;
        const next: Vault = { ...v, epoch, seq: v.seq + 1, ...w, recovery: shut, hint: this.#hint(hint), trail: trailed(v.trail) };
        if (!(await shelf.renew(next, v, all.map((x) => sealed(box, x.key, x.rec, x.rev + 1)), [{ id: device, body: box.seal(`device:${device}`, 0, { name: computer, system: process.platform }) }]))) continue;
        Object.assign(s, { key: key.toString('base64'), epoch, hint: next.hint, recovery: true } satisfies Partial<Secret>);
        this.#writeSecret();
        r.sent(all);
        [r.kept.cursor, r.kept.tag] = [next.seq, signAt(next, next.seq) ?? ''];
        this.#row = row;
        this.#keep();
        this.#counts(done);
        // They were locked with something made of the key before
        if (keys) this.setStorage(keys);
        this.#carrier!.again(carried);
        this.#keep();
        return;
      }
      throw new Trouble('offline', 'Other computers are writing at the moment. Try it again in a minute.');
    }));
    void this.run();
    return { recovery };
  }

  // ---------- the keys of the storage ----------

  // They are a record as every other, and inside it they are locked once more, with a key that is made of the one of the
  // sync and is for nothing else. So each connected computer has them, and nobody types them twice

  #keys: { shut: string; epoch: number; is: Keys | null } | null = null;
  #inner(): Buffer { return derive(Buffer.from(this.#secret!.key!, 'base64'), 'storage'); }
  /** Null if there are none, or if the password isn't typed yet */
  storage(): Keys | null {
    const r = this.#replica?.kept.records[STORAGE];
    const shut = alive(r) ? str(r.f.shut?.[0], '') : '';
    const s = this.#secret;
    if (!shut || !s?.key) return null;
    if (this.#keys?.shut !== shut || this.#keys.epoch !== s.epoch) {
      let is: Keys | null = null;
      try { is = readKeys(JSON.parse(unpadded(open(this.#inner(), Buffer.from(shut, 'base64'), `dockyard-storage|${s.vault}`)).toString('utf8'))); } catch { /* as if there were none */ }
      this.#keys = { shut, epoch: s.epoch, is };
    }
    return this.#keys.is;
  }
  setStorage(keys: Keys | null): void {
    const [r, s] = [this.#replica, this.#secret];
    if (!r || !s?.key) throw new Trouble('other', 'Type the password of your sync first.');
    r.put([{ key: STORAGE, set: keys ? { shut: lock(this.#inner(), padded(Buffer.from(JSON.stringify(keys))), `dockyard-storage|${s.vault}`).toString('base64') } : null }]);
    this.#keep();
    this.#soon(SOON);
    this.#to.files.cloud.looked();
  }
  // ---------- what has a password in it, and a file of its own ----------

  get #carrier(): Carrier | null {
    const [r, s] = [this.#replica, this.#secret];
    return r && s?.key ? new Carrier(r, this.#to.carried, derive(Buffer.from(s.key, 'base64'), 'carried'), s.vault, s.salt) : null;
  }
  #carriedOut(read = false): boolean { const is = this.#carrier?.out(read) ?? false; if (is) this.#keep(); return is; }
  #carriedIn(): void { if (this.#carrier?.in()) this.#keep(); }
  /** Somebody took one of them away here */
  forgot(kind: Carried['kind'], id: string): void { const r = this.#replica; if (!r) return; r.kept.dropped = [...new Set([...r.kept.dropped, `${kind}:${id}`])]; this.#keep(); this.saved(true); }

  /** Which groups this computer doesn't share */
  get skips(): Group[] { return this.#replica?.kept.skip ?? []; }
  async goes(group: unknown, on: boolean): Promise<void> {
    if (!isGroup(group) || !this.#replica || !this.#secret?.key) return;
    await this.#alone(async () => {
      const r = this.#replica!;
      const skip = on ? r.kept.skip.filter((g) => g !== group) : [...new Set([...r.kept.skip, group])];
      if (!on) { this.#secretsOut(); this.#carriedOut(); } // what was done until now still goes
      const next = r.choose(this.#to.state, skip);
      if (on) { this.#carriedIn(); this.#secretsIn(); }
      if (next !== this.#to.state) this.#to.arrived(next);
      this.#keep();
    });
    this.#to.changed();
    this.#soon(SOON, on);
  }

  /** Whether what is known here is the newest there is. Nothing is deleted for good before that */
  async sure(): Promise<boolean> { await this.run(true); return this.#state === 'idle' && Date.now() - (this.#secret?.last ?? 0) < 120_000; }

  async removeDevice(id: string): Promise<void> {
    if (id === this.#replica?.kept.device) return;
    await this.#alone(() => this.#through(async (shelf) => { await this.#ours(shelf); await shelf.removeDevice(id); }));
    this.#devices = this.#devices.filter((d) => d.id !== id);
    this.#to.changed();
    void this.run(false);
  }

  /** All passwords go, here and on every other computer. Without a sync, what is left of the one from before forgets them */
  noSecrets(): void {
    const r = this.#replica;
    if (r) { r.put(allGone(r.kept.records)); this.#keep(); return; }
    try {
      const all = rec(JSON.parse(fs.readFileSync(this.#was, 'utf8')));
      const not = (key: unknown) => !String(key).startsWith('secret');
      for (const k of ['records', 'revs', 'texts', 'base']) all[k] = Object.fromEntries(Object.entries(rec(all[k])).filter(([key]) => not(key)));
      all.dirty = (Array.isArray(all.dirty) ? all.dirty : []).filter(not);
      writeSafely(this.#was, JSON.stringify(all));
    } catch { /* there is none */ }
  }

  /** How this computer is part of it */
  change(x: { computer?: string; ownLayout?: boolean; ask?: boolean }): void {
    const [s, r] = [this.#secret, this.#replica];
    if (!s || !r) return;
    if (typeof x.computer === 'string') r.kept.computer = cleanName(x.computer, r.kept.computer);
    if (typeof x.ask === 'boolean') s.ask = x.ask;
    if (typeof x.ownLayout === 'boolean' && x.ownLayout !== r.kept.ownLayout) {
      r.collect(this.#to.state);
      r.kept.ownLayout = x.ownLayout;
      this.#to.arrived(r.apply(this.#to.state));
    }
    this.#keep();
    this.#writeSecret();
    this.#to.changed();
    this.#soon(SOON, true);
  }

  /** Everything stays on this computer. `wipe` takes it out of the database too, for all computers */
  async leave(wipe: boolean): Promise<void> {
    await this.#alone(async () => {
      const device = this.#replica?.kept.device;
      const go = this.#secret && this.#through(async (shelf) => { if (wipe) { await this.#oursOrNone(shelf); await shelf.destroy(); } else if (device) await shelf.removeDevice(device); });
      if (wipe) await go;
      else if (go) await within(6000, go).catch(() => {});
    });
    const [s, r] = [this.#secret, this.#replica];
    if (s && r && !wipe) {
      r.collect(this.#to.state);
      // The database never heard of these. If it is another one next time, or the state is an older one, they still have to be told
      const late = r.kept.dirty.filter((k) => k.startsWith('secret'));
      this.#to.keeper.vault.again(late.flatMap((k) => (k.startsWith('secret:') ? [k.slice(7)] : [])), late.some((k) => !k.startsWith('secret:')));
      writeSafely(this.#was, JSON.stringify({ ...r.kept, vault: s.vault }));
    }
    this.forget();
  }
  async #oursOrNone(shelf: Shelf): Promise<void> {
    const v = await shelf.look();
    if (v && v.vault !== this.#secret!.vault) throw new Trouble('other', 'There is another Dockyard in that database now, so nothing was deleted.');
  }
  forget(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    [this.#secret, this.#replica, this.#door, this.#devices, this.#row] = [null, null, null, [], ''];
    this.#to.keeper.vault.undecided();
    for (const f of Object.values(this.#files)) fs.rmSync(f, { force: true });
    this.#rest('off', '');
  }
}

const sealed = (box: Box, key: string, r: object, rev: number): Row => { const id = box.name(key); return { id, rev, body: box.seal(id, rev, { k: key, ...r }) }; };

const BEFORE = 'The database was put back to a time before its key was a new one. Whoever has the old key could read along, so Dockyard doesn’t use it. Stop syncing, connect again with the password from then, and lock everything again under “I lost a computer”.';

/** It goes no further until somebody does something */
class Paused extends Error {
  readonly state: SyncState;
  constructor(state: SyncState, message: string) { super(message); this.state = state; }
}
