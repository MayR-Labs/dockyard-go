import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { clipboard, ipcMain, Menu, type MenuItemConstructorOptions, powerMonitor, type WebContents, type WebFrameMain } from 'electron';
import { type Listed, offered, type Secret, siteName, siteOf } from '../../shared/secrets.ts';
import type { SignPlace, Signed, SignWish } from '../../shared/sign.ts';
import type { PassAsk, PassView } from '../../shared/view.ts';
import type { Dockyard } from '../dockyard.ts';
import { isPrivate, popupsOf } from '../page.ts';
import { newRecovery, readRecovery } from '../sync/crypto.ts';
import { bring, type Brought, takeOut } from './bring.ts';
import { characters, sentence } from './make.ts';
import { Vault, VaultError } from './vault.ts';

// Between the vault and everything else: the windows, the pages, the clipboard and the computer going to sleep.
// A page gets one password, after a click, and only if its address is exactly the one that it was saved at.

const need = createRequire(path.join(import.meta.dirname, 'main.mjs'));
const MINUTE = 60_000;
/** How long a password waits for an answer, and the second step for its page */
const WAITS = 2 * MINUTE;
/** The tests can't wait for half a minute */
const COPIED = Number(process.env.DOCKYARD_TEST_COPIED) || 30_000;

/** Somebody signed in, and is asked whether to keep that */
interface Ask { app: string; site: string; login: string; user: string; password: string; shown: boolean; until: number; /** Dockyard made it, and has kept it under this name already */ made: string | null }

export class Keeper {
  readonly vault: Vault;
  readonly #to: Dockyard;
  #list: Listed[] | null = null;
  #sites = new Map<string, number>();
  readonly #asks = new Map<string, Ask>();
  /** The name of the first step, until the password comes on the next page */
  readonly #names = new Map<string, { site: string; user: string; at: number }>();
  /** Pages with a field for a password, as far as somebody was in it */
  readonly #doors = new Set<number>();
  readonly #steps = new Map<number, symbol>();
  #n = 0;
  readonly #answers = new Map<number, { frame: WebFrameMain; done: (x: unknown) => void }>();
  /** What is in a file, until somebody says yes to it. It is never written anywhere */
  #file: (Brought & { path: string; text: string }) | null = null;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.vault = new Vault(dir, () => { this.#list = null; if (this.vault.state !== 'open') this.#shut(); to.changed(); to.sync?.saved(); });
    for (const what of ['suspend', 'lock-screen', 'shutdown'] as const) powerMonitor.on(what as 'suspend', () => this.vault.lock());
    this.#listen();
  }

  get on(): boolean { return !this.#to.state.off.includes('pass'); }
  /** Whether anything is noticed at all. Not until somebody made a place for passwords */
  get keeps(): boolean { return this.on && (this.vault.state === 'open' || this.vault.state === 'locked'); }
  get #open(): boolean { return this.vault.state === 'open'; }

  /** The same, for what is drawn. Its time may be over just now */
  #all(): Listed[] { try { return this.#open ? this.list() : []; } catch { return []; } }
  #shut(): void {
    this.#list = null; this.#sites.clear(); this.#file = null; this.#steps.clear();
    for (const [app, a] of this.#asks) if (a.made) this.#asks.delete(app); // it is kept, and only its name was asked for
  }

  list(): Listed[] {
    if (!this.#list) {
      this.#list = this.vault.list();
      this.#sites = new Map();
      for (const x of this.#list) this.#sites.set(x.site, (this.#sites.get(x.site) ?? 0) + 1);
    }
    return this.#list;
  }

  view(): PassView {
    const v = this.vault;
    const sync = this.#to.sync;
    const apart = v.state !== 'none' && sync.apart;
    const stale = sync.on && v.state !== 'none' && v.sync > 0 && sync.epoch > v.sync;
    // From before the passwords had one of their own: the password is the same, so the hint of the sync is right too
    return { state: v.state, hint: v.hint || (sync.on && !apart && !stale ? sync.hint : ''), count: v.count, minutes: v.minutes, left: v.left, nevers: v.nevers, lost: v.lost, deleted: v.deleted, synced: sync.on, apart, stale, asks: [...this.#asks.values()].filter((a) => a.shown).map(({ app, site, user, made }): PassAsk => ({ app, site: siteName(site), user, made: made !== null, change: this.#all().some((x) => x.site === site && x.user === user && x.id !== made) })) };
  }
  /** For the bar above a page: how many there are for it, or null if it has nothing to do with passwords */
  keysOf(app: string): number | null {
    const page = this.#to.pages.get(app);
    if (!this.keeps || !page || page.gone) return null;
    const door = this.#doors.has(page.contents.id);
    if (!this.#open) return door ? 0 : null;
    this.#all();
    const n = this.#sites.get(siteOf(page.address) ?? '') ?? 0;
    return n || (door ? 0 : null);
  }

  /** For the window: an answer, or what went wrong in words */
  async answer<T>(f: () => T | Promise<T>): Promise<T | { error: string; code: string }> {
    try { return await f(); } catch (e) {
      if (e instanceof VaultError) return { error: e.message, code: e.code };
      return { error: e instanceof Error ? e.message : 'That didn’t work.', code: 'other' };
    }
  }

  // ---------- opening ----------

  /** The first time. With a sync, its password is this one too, and one recovery key opens both */
  async make(password: string, hint = ''): Promise<{ recovery: string }> {
    const { sync } = this.#to;
    if (this.vault.state !== 'none') throw new VaultError('other', 'There is a place for passwords already.');
    const code = newRecovery();
    let row = '';
    if (sync.on) {
      await sync.is(password);
      if (this.vault.state !== 'none') throw new VaultError('other', 'There are passwords on another computer of yours, and they have just come here. Unlock them with the same password.');
      row = await sync.recoveryTo(code, null);
    }
    await this.vault.make(password, code, sync.epoch, row, sync.on ? sync.hint : hint);
    return { recovery: code };
  }
  async unlock(text: string): Promise<true> {
    await this.vault.unlock(text).catch((e: unknown) => { throw e instanceof VaultError && e.code === 'wrong' && this.#to.sync.on && !readRecovery(text) ? new VaultError('wrong', 'That isn’t the password. If you changed it on another computer, type the new one.') : e; });
    return true;
  }

  /** Without a sync. With one, its password is changed there, and this one along with it */
  async password(password: string, hint = ''): Promise<true> { await this.vault.password(password, hint); return true; }
  async recovery(): Promise<{ recovery: string }> { const code = newRecovery(); await this.vault.recovery(code); return { recovery: code }; }
  /** The sync has a new key, and this didn't get one, because this was locked then or the Dockyard that did it was too old */
  async renew(password: string): Promise<{ recovery: string }> {
    const { sync } = this.#to;
    if (!this.#open) throw new VaultError('locked', 'Unlock your passwords first.');
    const code = newRecovery();
    if (sync.on) { await sync.is(password); await sync.recoveryTo(code, (row) => this.vault.readyNew(password, code, sync.epoch, row, sync.hint)); }
    else await this.vault.renew(password, code, 0, this.vault.hint);
    return { recovery: code };
  }
  // ---------- one entry ----------

  /** For the clipboard. It is taken out again, if it is still there */
  copy(id: string, what: 'user' | 'password', old = -1): void {
    const x = this.vault.get(id);
    this.vault.touch();
    const text = what === 'user' ? x.user : old >= 0 ? (x.before[old]?.password ?? '') : x.password;
    if (text) copyFor(text, what === 'user' ? 0 : COPIED);
  }
  one(id: string): Secret { this.vault.touch(); return this.vault.get(id); }
  made(kind: 'characters' | 'words', length = 20, most = 0): string {
    return (kind === 'words' ? sentence((need('./fake/faker.cjs') as { words(): string[] }).words(), most) : null) ?? characters(length, most);
  }

  // ---------- filling ----------

  /** The page of an app. A frame in it gets nothing, not even one of the same site: only in the page itself does this run apart from its scripts */
  #page(wc: WebContents): { site: string; frame: WebFrameMain } | null {
    const top = wc.isDestroyed() ? null : wc.mainFrame;
    const site = top && siteOf(top.url);
    if (!top || !site || top.origin !== site) return null; // an address can be shown while another page is there, or a sandbox
    return { site, frame: top };
  }
  /** It goes to this one document. If another one takes its place, it is lost on the way and nobody has it */
  #say(wc: WebContents, frame: WebFrameMain, wish: SignWish): Promise<unknown> {
    if (frame !== wc.mainFrame) return Promise.resolve(null);
    const n = ++this.#n;
    return new Promise((done) => {
      const end = (x: unknown) => { clearTimeout(late); this.#answers.delete(n); done(x); };
      const late = setTimeout(end, 1500, null);
      this.#answers.set(n, { frame, done: end });
      try { frame.send('page:sign', n, wish); } catch { end(null); }
    });
  }
  async #look(wc: WebContents): Promise<{ site: string; frame: WebFrameMain; is: SignPlace } | null> {
    const at = this.#page(wc);
    const x = at && ((await this.#say(wc, at.frame, { do: 'look' })) as Partial<SignPlace> | null);
    if (typeof x?.key !== 'string') return null;
    const is: SignPlace = { key: x.key, user: x.user === true, password: x.password === true, fresh: x.fresh === true, most: Number.isInteger(x.most) ? Number(x.most) : 0 };
    return is.password || is.fresh || is.user ? { ...at!, is } : null;
  }
  /** Only now, right before, is the address looked at that counts. Chromium says it, not the page */
  async #put(wc: WebContents, at: { site: string; frame: WebFrameMain; is: SignPlace }, what: { user?: string; password?: string; fresh?: string }): Promise<{ user: boolean; password: boolean; /** The page never said */ late?: boolean }> {
    if (wc.isDestroyed() || at.frame.detached || at.frame.origin !== at.site || wc.mainFrame.origin !== at.site) return { user: false, password: false };
    const x = (await this.#say(wc, at.frame, { do: 'put', key: at.is.key, site: at.site, ...what })) as { user?: unknown; password?: unknown } | null;
    return { user: x?.user === true, password: x?.password === true, ...(x ? {} : { late: true }) };
  }

  /** One entry, after a click on it */
  async fill(wc: WebContents, id: string): Promise<void> {
    const x = this.vault.get(id);
    this.vault.touch();
    const at = await this.#look(wc);
    if (!at) return this.#to.toast(wc, { text: 'There is nothing to sign in to here', detail: 'Click into the field for your name or password first' });
    if (at.site !== x.site) return this.#to.toast(wc, { text: `This page isn’t ${siteName(x.site)}`, detail: 'So Dockyard didn’t fill anything' });
    const did = await this.#put(wc, at, { ...(at.is.user ? { user: x.user } : {}), ...(at.is.password ? { password: x.password } : {}) });
    if (!did.user && !did.password) return this.#to.toast(wc, { text: 'It couldn’t be filled in here', detail: 'You can copy it from Passwords' });
    if (this.#open) this.vault.used(id);
    if (did.password) return;
    // Many ask for the name first, and for the password on the page after it. One click is for both
    const mine = Symbol(id);
    this.#steps.set(wc.id, mine);
    const end = Date.now() + WAITS;
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 400));
      if (wc.isDestroyed() || this.#steps.get(wc.id) !== mine || !this.#open) break;
      const next = await this.#look(wc);
      if (!next || next.site !== x.site) continue; // it is on its way. On another site it gets nothing
      if (!next.is.password || this.#steps.get(wc.id) !== mine) continue;
      const done = await this.#put(wc, next, { password: x.password });
      if (done.password) break;
    }
    if (this.#steps.get(wc.id) === mine) this.#steps.delete(wc.id);
  }

  /** A new password into the fields for one, and it is kept at once, so that it isn't lost if something goes wrong */
  async fresh(wc: WebContents, app: string, login: string, kind: 'characters' | 'words'): Promise<void> {
    const at = await this.#look(wc);
    if (!at?.is.fresh) return this.#to.toast(wc, { text: 'There is no field for a new password here' });
    const password = this.made(kind, 20, at.is.most);
    const typed = (await this.#say(wc, at.frame, { do: 'grab' })) as Partial<Signed> | null;
    const user = (typeof typed?.user === 'string' ? typed.user : '').slice(0, 300);
    const made = this.vault.add({ site: at.site, login, user, password });
    const did = await this.#put(wc, at, { fresh: password });
    if (!did.password && !did.late) { this.vault.remove(made); return this.#to.toast(wc, { text: 'It couldn’t be filled in here' }); }
    this.#asks.set(app, { app, site: at.site, login, user, password, shown: true, until: Date.now() + WAITS, made });
    this.#later(app);
    this.#to.changed();
  }

  /** The key above a page, and in the menu of its fields. It says `locked` if the password of Dockyard is needed first */
  async key(app: string): Promise<'locked' | 'none' | 'done'> {
    const at = this.#to.find(app);
    const page = this.#to.pages.get(app);
    if (!this.on || !at || !page || page.gone) return 'done';
    if (this.vault.state !== 'open') return this.vault.state === 'locked' ? 'locked' : 'none';
    const wc = page.contents;
    const items = await this.menu(wc, app, at.app.login);
    if (items.length === 1 && items[0]!.id === 'fill') { items[0]!.click!(undefined as never, undefined, undefined as never); return 'done'; }
    const all: MenuItemConstructorOptions = { label: 'All passwords', click: () => this.#to.windowOf(app)?.tell('command', 'pass') };
    const win = this.#to.windowOf(app)?.win;
    Menu.buildFromTemplate([...(items.length ? items : [{ label: `Nothing is kept for ${siteName(siteOf(page.address) ?? '') || 'this page'}`, enabled: false }]), { type: 'separator' }, all]).popup(win ? { window: win } : {});
    return 'done';
  }
  /** For the button on the right of the mouse, also in a window that a page opened to sign in */
  async menuOf(wc: WebContents): Promise<MenuItemConstructorOptions[]> { const w = this.#whose(wc); return w ? this.menu(wc, w.app, w.login) : []; }
  async menu(wc: WebContents, app: string, login: string): Promise<MenuItemConstructorOptions[]> {
    if (!this.keeps) return [];
    if (!this.#open) return [{ label: 'Unlock passwords', click: () => this.#to.windowOf(app)?.tell('command', 'pass') }];
    const at = this.#page(wc);
    const mine = offered(this.list(), at?.site ?? null, login);
    const place = await this.#look(wc);
    const safe = (f: Promise<void>) => void f.catch((e: unknown) => this.#to.toast(wc, { text: e instanceof Error ? e.message : 'That didn’t work' }));
    return [
      ...mine.slice(0, 20).map((x): MenuItemConstructorOptions => ({ id: 'fill', label: `Sign in as ${(x.user || 'the one without a name').replaceAll('&', '&&')}${x.login !== login && mine.some((y) => y.user === x.user && y !== x) ? ' (other login)' : ''}`, click: () => safe(this.fill(wc, x.id)) })),
      ...(place?.is.fresh ? [{ id: 'make', label: 'Fill in a new password', click: () => safe(this.fresh(wc, app, login, 'characters')) }, { id: 'make', label: 'Fill in five new words', click: () => safe(this.fresh(wc, app, login, 'words')) }] : []),
    ];
  }

  // ---------- noticing a sign-in ----------

  /** The same, if it may be asked whether to keep a password. Not in a private tab: nothing of that is kept */
  #asks_(wc: WebContents): { app: string; login: string } | null { const w = this.#whose(wc); return w && !isPrivate(w.login) ? w : null; }
  /** The app that a page, or a window that it opened, belongs to */
  #whose(wc: WebContents): { app: string; login: string } | null {
    const page = this.#to.pageOf(wc);
    if (page) { const a = this.#to.find(page.id)?.app; return a ? { app: a.id, login: a.login } : null; }
    for (const [id] of this.#to.pages) {
      const a = this.#to.find(id)?.app;
      if (a && this.#to.inView(id) && popupsOf(a.login).some((w) => w.webContents === wc)) return { app: id, login: a.login };
    }
    return null;
  }

  #listen(): void {
    ipcMain.on('page:signs', (e, n: number, x: unknown) => { const a = this.#answers.get(n); if (a && a.frame === e.senderFrame) a.done(x); });
    ipcMain.handle('page:keeps', (e) => this.keeps && e.senderFrame === e.sender.mainFrame && this.#asks_(e.sender) !== null);
    const from = (e: Electron.IpcMainEvent) => {
      const f = e.senderFrame;
      const site = f && f === e.sender.mainFrame ? siteOf(f.url) : null;
      const who = this.keeps && site && f!.origin === site ? this.#asks_(e.sender) : null;
      return who && site ? { ...who, site } : null;
    };
    const text = (x: unknown, most: number) => (typeof x === 'string' ? x.slice(0, most) : '');
    ipcMain.on('page:door', (e) => {
      if (!from(e) || this.#doors.has(e.sender.id)) return;
      const { id } = e.sender;
      this.#doors.add(id);
      const gone = () => { this.#doors.delete(id); this.#to.changed(); };
      e.sender.once('did-navigate', gone);
      e.sender.once('destroyed', gone);
      this.#to.changed();
    });
    ipcMain.on('page:named', (e, x: Partial<Signed> | null) => { const w = from(e); const user = text(x?.user, 300); if (w && user) this.#names.set(w.app, { site: w.site, user, at: Date.now() }); });
    ipcMain.on('page:signed', (e, x: Partial<Signed> | null) => {
      const w = from(e);
      const password = text(x?.password, 1000);
      if (!w || !password || this.vault.isNever(w.site)) return;
      const named = this.#names.get(w.app);
      const user = text(x?.user, 300) || (named && named.site === w.site && Date.now() - named.at < 5 * MINUTE ? named.user : '');
      const there = this.#asks.get(w.app);
      if (there?.shown && there.password === password && there.site === w.site) {
        there.until = Date.now() + WAITS;
        this.#later(w.app);
        if (user && !there.user) { there.user = user; if (there.made && this.#open) this.#named(there.made, user); this.#to.changed(); }
        return;
      }
      const ask: Ask = { ...w, user, password, shown: false, until: Date.now() + WAITS, made: null };
      this.#asks.set(w.app, ask);
      this.#later(w.app);
      void this.#watch(e.sender, ask);
    });
  }
  /** It worked if the field for the password is gone. If it is still there, the password was wrong and nobody is asked */
  async #watch(wc: WebContents, ask: Ask): Promise<void> {
    for (let gone = 0; gone < 2; ) {
      await new Promise((r) => setTimeout(r, 600));
      if (this.#asks.get(ask.app) !== ask) return;
      if (wc.isDestroyed()) break; // a window for signing in closes when it is done
      if (wc.isLoadingMainFrame()) { gone = 0; continue; }
      const at = this.#page(wc);
      const x = at ? ((await this.#say(wc, at.frame, { do: 'look' })) as Partial<SignPlace> | null) : null;
      if (at && !x) { gone = 0; continue; } // it is on its way to another page
      gone = x?.password || x?.fresh ? 0 : gone + 1;
    }
    if (this.#asks.get(ask.app) !== ask) return;
    if (this.#open && this.#known(ask)) { this.#drop(ask.app); return; }
    ask.shown = true;
    ask.until = Date.now() + WAITS;
    this.#later(ask.app);
    this.#to.changed();
  }
  #named(id: string, user: string): void { try { this.vault.change(id, { user }); } catch { /* it was deleted meanwhile */ } }
  #known(ask: Ask): boolean { return this.#all().some((x) => x.site === ask.site && (x.user === ask.user || !ask.user) && this.vault.get(x.id).password === ask.password); }
  #later(app: string): void {
    const ask = this.#asks.get(app);
    if (ask) setTimeout(() => { if (this.#asks.get(app) === ask && Date.now() >= ask.until) this.#drop(app); }, ask.until - Date.now() + 20).unref?.();
  }
  #drop(app: string): void { if (this.#asks.delete(app)) this.#to.changed(); }

  /** What somebody said to the question */
  answered(app: string, yes: 'save' | 'no' | 'never', user?: string): 'locked' | 'known' | 'done' {
    const ask = this.#asks.get(app);
    if (!ask) return 'done';
    if (yes !== 'save') {
      if (yes === 'never') this.vault.never(ask.site, true);
      if (ask.made && this.#open) this.vault.remove(ask.made);
      this.#drop(app);
      return 'done';
    }
    if (!this.#open) { ask.until = Date.now() + WAITS; this.#later(app); return 'locked'; }
    if (typeof user === 'string') ask.user = user.trim().slice(0, 300);
    if (!ask.made && this.#known(ask)) { this.#drop(app); return 'known'; }
    const same = offered(this.list(), ask.site, ask.login).filter((x) => x.user === ask.user && x.id !== ask.made);
    // Of two with the same name, the one of this login is meant
    const old = same.find((x) => x.login === ask.login) ?? (same.length === 1 ? same[0] : undefined);
    if (old) { this.vault.change(old.id, { password: ask.password }); if (ask.made) this.vault.remove(ask.made); }
    else if (ask.made) this.#named(ask.made, ask.user);
    else this.vault.add({ site: ask.site, login: ask.login, user: ask.user, password: ask.password });
    this.#drop(app);
    return 'done';
  }

  // ---------- from other places, and to them ----------

  read(text: string, file: string): { from: string; found: number; there: number; left: string[]; codes: number } | null {
    const b = bring(text);
    if (!b) return null;
    this.vault.touch();
    this.#file = { ...b, path: file, text };
    return { from: b.from, found: b.found.length, there: this.vault.count, left: b.left.slice(0, 50), codes: b.codes };
  }
  /** `login`: an app of the same site is the best guess for where it belongs */
  bringIn(): { n: number; path: string; text: string; /** What only the file has */ only: string } {
    const b = this.#file;
    if (!b) return { n: 0, path: '', text: '', only: '' };
    const logins = new Map<string, Set<string>>();
    for (const a of this.#to.state.profiles.flatMap((p) => p.workspaces.flatMap((w) => w.apps))) { const s = siteOf(a.url); if (s) logins.set(s, (logins.get(s) ?? new Set()).add(a.login)); }
    const n = this.vault.addAll(b.found.map((x) => { const l = logins.get(x.site); return { ...x, login: l?.size === 1 ? [...l][0]! : '' }; }));
    this.#file = null;
    const only = [b.left.length ? `${b.left.length} that Dockyard can’t use` : '', b.codes ? `${b.codes} with codes for a second step` : ''].filter(Boolean).join(', and ');
    return { n, path: b.path, text: b.text, only };
  }
  async takeOut(password: string, file: string): Promise<string> {
    if (!this.#open) throw new VaultError('locked', 'Unlock your passwords first.');
    if (!(await this.vault.is(password))) throw new VaultError('wrong', 'That isn’t the password.');
    const text = takeOut(this.list().map((x) => this.vault.get(x.id)));
    await fs.promises.writeFile(file, text, { mode: 0o600, flag: 'wx' });
    return file;
  }

  /** Whoever forgot the password can still begin anew. That gives nobody anything: the file could be deleted as well */
  wipe(): void {
    this.#to.sync.noSecrets();
    this.vault.wipe();
    this.#to.sync.saved();
  }

  /** The last chance to be clean */
  end(): Promise<void> | null { this.vault.lock(); this.#asks.clear(); this.#names.clear(); return copied ? clean() : null; }
}

let copied = '';
const clean = async (): Promise<void> => { const was = copied; copied = ''; if (was && (await clipboard.readText()) === was) await clipboard.clear(); };
let timer: NodeJS.Timeout | null = null;
function copyFor(text: string, ms: number): void {
  clipboard.writeText(text);
  if (timer) clearTimeout(timer);
  copied = ms ? text : '';
  if (ms) timer = setTimeout(() => void clean().catch(() => {}), ms);
}
