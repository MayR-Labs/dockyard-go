// The lock of a profile. It is one for the screen: it keeps people out who sit at this computer, and doesn't
// lock the files on the disk. docs/lock.md says so too

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { powerMonitor } from 'electron';
import { isPin, LEAST, type Lock, LOCK_AFTER, waitAfter } from '../shared/lock.ts';
import * as m from '../shared/model.ts';
import type { LockView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { popupsOf } from './page.ts';
import { newRecovery, readRecovery } from './sync/crypto.ts';

const made = (text: string, salt: string) => new Promise<string>((done, no) => scrypt(text.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 2 ** 20 }, (e, k) => (e ? no(e) : done(k.toString('hex')))));
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** A recovery key is the same however it was typed. Null if it can't be one */
const tidied = (text: string): string | null => readRecovery(text)?.toString('hex') ?? null;

export class Locks {
  readonly #to: Dockyard;
  /** Those that are open now. All others that have a lock are locked, so also after a start */
  readonly #open = new Map<string, number>();
  /** One guess after the other, or the wait could be gone around */
  #turn: Promise<unknown> = Promise.resolve();

  constructor(to: Dockyard) {
    this.#to = to;
    for (const what of ['suspend', 'lock-screen'] as const) powerMonitor.on(what as 'suspend', () => { for (const id of [...this.#open.keys()]) this.shut(id); });
  }

  #of(id: string): Lock | undefined { return this.#to.state.locks[id]; }
  has(id: string): boolean { return this.#of(id) !== undefined; }
  /** Whether it is locked now */
  is(id: string): boolean { return this.has(id) && !this.#open.has(id); }
  /** The first other profile that is locked. What has everything in it, such as a backup, has to wait for it */
  other(than: string): string | null { return this.#to.state.profiles.find((p) => p.id !== than && this.is(p.id))?.name ?? null; }
  view(id: string): LockView { const l = this.#of(id); return { on: Boolean(l), locked: this.is(id), pin: l?.pin ?? false, minutes: l?.minutes ?? 15, until: l?.until ?? 0, waits: this.#to.links.waits(id) }; }

  async set(id: string, text: string, minutes: number): Promise<{ recovery: string }> {
    if (text.length < LEAST) throw new Error(`At least ${LEAST} digits or letters.`);
    const [salt, code] = [randomBytes(16).toString('hex'), newRecovery()];
    const lock: Lock = { salt, hash: await made(text, salt), recovery: await made(tidied(code)!, salt), pin: isPin(text), minutes: LOCK_AFTER.includes(minutes as never) ? minutes : 15, wrong: 0, until: 0 };
    this.#to.state.locks = { ...this.#to.state.locks, [id]: lock };
    this.#open.set(id, Date.now());
    this.#to.changed(true);
    return { recovery: code };
  }
  minutes(id: string, n: number): void { const l = this.#of(id); if (l && LOCK_AFTER.includes(n as never)) { l.minutes = n; this.used(id); this.#to.changed(true); } }

  /** Whether that is the PIN, or the recovery key. Each wrong guess counts, also after a start */
  #is(id: string, text: string): Promise<'yes' | 'recovery'> {
    const next = this.#turn.then(async () => {
      const l = this.#of(id);
      if (!l) throw new Error('This profile has no lock.');
      const left = Math.ceil((l.until - Date.now()) / 1000);
      if (left > 0) throw new Error(`Too many wrong guesses. Try again in ${left < 90 ? `${left} seconds` : `${Math.ceil(left / 60)} minutes`}.`);
      const code = tidied(text);
      const right = same(await made(text, l.salt), l.hash) ? 'yes' : code && same(await made(code, l.salt), l.recovery) ? 'recovery' : null;
      if (right) { l.wrong = 0; l.until = 0; this.#to.store.save(); return right; }
      l.wrong++;
      const wait = waitAfter(l.wrong);
      l.until = wait && Date.now() + wait * 1000;
      this.#to.changed(true);
      this.#to.store.flush();
      throw new Error(`That isn’t the ${l.pin ? 'PIN' : 'password'}.`);
    });
    this.#turn = next.catch(() => {});
    return next;
  }
  async unlock(id: string, text: string): Promise<'yes' | 'recovery'> {
    const how = await this.#is(id, text);
    this.#open.set(id, Date.now());
    // Whoever needed the recovery key doesn't know the PIN. They can make another one now
    if (how === 'recovery') this.#drop(id);
    this.#sight(id, true);
    return how;
  }
  async off(id: string, text: string): Promise<true> { await this.#is(id, text); this.#drop(id); this.#to.changed(true); return true; }
  #drop(id: string): void { const { [id]: _, ...rest } = this.#to.state.locks; this.#to.state.locks = rest; this.#open.delete(id); }

  /** Locks it now */
  shut(id: string): void {
    if (!this.has(id) || !this.#open.delete(id)) return;
    this.#to.recorder.hold('The profile was locked', id);
    this.#sight(id, false);
  }
  #sight(id: string, open: boolean): void {
    const p = m.profileOf(this.#to.state, id);
    if (!p) return;
    // The windows that its pages opened are out of sight too
    for (const login of new Set([...m.appsOf(p).map((a) => a.login), ...[...this.#to.reads.of(id), ...this.#to.tabs.of(id)].flatMap((x) => this.#to.find(x)?.app.login ?? [])])) for (const w of popupsOf(login)) { if (open) w.showInactive(); else w.hide(); }
    if (!open) {
      this.#to.rooms.leave((wc) => { const page = this.#to.pageOf(wc); return Boolean(page) && this.#to.windowOf(page!.id)?.profile === id; });
      this.#to.shots.forget(id);
      for (const [x, page] of this.#to.pages) if (this.#to.find(x)?.profile.id === id && page.contents.isDevToolsOpened()) page.contents.closeDevTools();
    }
    this.#to.windows.get(id)?.locked();
    this.#to.changed(true);
    if (open) this.#to.links.unlocked(id);
  }

  used(id: string): void { if (this.#open.has(id)) this.#open.set(id, Date.now()); }
  /** From time to time: locks what nobody used for as long as they chose */
  look(minute: number): void {
    const touched = Date.now() - powerMonitor.getSystemIdleTime() * 1000;
    for (const [id, at] of [...this.#open]) {
      const l = this.#of(id);
      if (!l) { this.#open.delete(id); continue; }
      const last = this.#to.windows.get(id)?.focused ? Math.max(at, touched) : at;
      if (last > at) this.#open.set(id, last);
      if (l.minutes && Date.now() - last >= l.minutes * minute) this.shut(id);
    }
  }
  /** After profiles went */
  tidy(): void { for (const id of Object.keys(this.#to.state.locks)) if (!m.profileOf(this.#to.state, id)) this.#drop(id); }
}

