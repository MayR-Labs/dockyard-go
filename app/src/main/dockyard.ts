import fs from 'node:fs';
import path from 'node:path';
import { app as electron, dialog, Menu, nativeImage, nativeTheme, Notification, net, type WebContents, safeStorage } from 'electron';
import * as m from '../shared/model.ts';
import { type Dress, dressOf } from '../shared/pull.ts';
import { palette } from '../shared/theme.ts';
import { Mail } from './mail.ts';
import { Ai } from './ai.ts';
import { Desk } from './desk.ts';
import { Nearing } from './diary.ts';
import { Diary, People } from './people.ts';
import { moneyOf } from '../shared/money.ts';
import { shopOf } from '../shared/shop.ts';
import { Fresh } from './fresh.ts';
import { dayNumber, hereToday, idles, tidied } from '../shared/bar.ts';
import type { AppView, Note, Toast, View } from '../shared/view.ts';
import { hostOf, placeIn, sameSite } from '../shared/web.ts';
import { PHASES, type Rules } from '../shared/timer.ts';
import { Icons } from './icons.ts';
import { Online } from './online.ts';
import { Rooms } from './pdf.ts';
import { Photos } from './photos.ts';
import { Shots } from './shots.ts';
import { bringCookies, carry, forgetSite, type Inside } from './inside.ts';
import { Ads } from './ads.ts';
import { Asks } from './asks.ts';
import { Browsers } from './browsers.ts';
import { Dev } from './dev.ts';
import { Danger } from './danger.ts';
import { Links } from './links.ts';
import { News } from './news.ts';
import { Keeper } from './passwords/keeper.ts';
import { clearLogin, isPrivate, Page, partition, popupsOf } from './page.ts';
import { Locks } from './locks.ts';
import { Reads } from './reads.ts';
import type { Store } from './store.ts';
import type { Carried } from './sync/carried.ts';
import { Sync } from './sync/engine.ts';
import { Tabs } from './tabs.ts';
import { Clock } from './clocktool.ts';
import { Reminders } from './reminders.ts';
import { Counter } from './count.ts';
import { Downloads } from './downloads.ts';
import { Bell } from './bell.ts';
import { Startup } from './startup.ts';
import { Leave } from './leave.ts';
import { Timer } from './timer.ts';
import { Files } from './files.ts';
import { Recorder } from './recorder.ts';
import { Tray } from './tray.ts';
import { Weekly } from './weekly.ts';
import { Drawer } from './drawer.ts';
import { ProfileWindow } from './window.ts';

/** A minute. The tests have shorter ones. */
const MINUTE = Number(process.env.DOCKYARD_TEST_MINUTE) || 60_000;

/** Without a window, Dockyard ends. A Mac keeps it. The tests can be as the others on a Mac too */
export const ENDS = process.platform !== 'darwin' || Boolean(process.env.DOCKYARD_TEST_ENDS);

/** Everything that is running: the windows, the pages that are awake, and what they said */
export class Dockyard {
  readonly windows = new Map<string, ProfileWindow>();
  readonly pages = new Map<string, Page>();
  readonly downloads: Downloads;
  readonly icons: Icons;
  readonly photos: Photos;
  readonly online = new Online();
  /** The tools that are pages of their own */
  readonly rooms: Rooms;
  readonly recorder: Recorder;
  readonly files: Files;
  readonly timer: Timer;
  readonly counter: Counter;
  readonly clock: Clock;
  readonly reminders: Reminders;
  readonly leave = new Leave(this);
  readonly tray = new Tray(this);
  readonly startup = new Startup();
  readonly #bell = new Bell();
  readonly shots = new Shots();
  readonly dev = new Dev(() => this.changed());
  readonly sync: Sync;
  readonly store: Store;
  readonly dir: string;
  readonly ads: Ads;
  readonly news: News;
  readonly browsers: Browsers;
  readonly danger: Danger;
  readonly links = new Links(this);
  readonly keeper: Keeper;
  readonly reads = new Reads(this);
  readonly tabs: Tabs;
  readonly asks = new Asks(this);
  readonly locks: Locks;
  readonly weekly: Weekly;
  readonly drawer: Drawer;
  readonly mail: Mail;
  /** The AI that the person has set up, if any */
  readonly ai: Ai;
  readonly desk: Desk;
  readonly people: People;
  readonly diary: Diary;
  readonly carried: readonly Carried[];
  readonly nearing: Nearing;
  notes: Note[] = [];
  readonly #shown = new Map<string, Notification>();
  readonly #calls = new Set<number>();
  readonly #asking = new Map<string, Promise<boolean>>();
  #drawing: NodeJS.Immediate | null = null;
  quitting = false;
  readonly fresh = new Fresh(this);
  /** Something keeps it open after all */
  stay(): void { this.quitting = false; this.rooms.sure = false; this.news.stay(); }
  /** Everything is being replaced by what is in a backup */
  restoring = false;

  constructor(store: Store, dir: string) {
    this.store = store;
    this.dir = dir;
    store.trouble = () => this.front()?.tell('toast', { text: 'Your changes aren’t saved yet', detail: 'Is the disk full? Dockyard keeps trying' });
    this.ads = new Ads(this);
    this.browsers = new Browsers(this);
    this.danger = new Danger(this, dir);
    this.news = new News(this);
    this.photos = new Photos(dir);
    this.rooms = new Rooms(this);
    this.recorder = new Recorder(this);
    this.keeper = new Keeper(this, dir);
    this.sync = new Sync(this, dir);
    this.sync.load();
    store.onSave = () => this.sync.saved();
    this.timer = new Timer(this, 60_000 / MINUTE);
    this.counter = new Counter(this, 60_000 / MINUTE);
    this.clock = new Clock(this);
    this.reminders = new Reminders(this);
    this.nearing = new Nearing(this);
    this.icons = new Icons(dir, () => this.changed());
    this.locks = new Locks(this);
    this.tabs = new Tabs(this, dir);
    this.downloads = new Downloads(this, dir);
    this.downloads.apply();
    this.tabs.load();
    this.counter.load();
    this.clock.load();
    this.reminders.load();
    this.weekly = new Weekly(this, dir);
    this.drawer = new Drawer(this, dir);
    /** What has a password in it goes along with the sync too, but not through the state */
    const carry = (kind: Carried['kind']) => (gone?: string) => { if (gone === undefined) this.sync.saved(true); else this.sync.forgot(kind, gone); };
    this.mail = new Mail(dir, () => this.state, safeStorage, carry('sender'));
    this.ai = new Ai(dir, safeStorage, (url, how) => net.fetch(url, how), () => this.changed(), carry('mind'));
    this.desk = new Desk(this);
    this.files = new Files(this, dir);
    this.people = new People(dir, { all: () => this.state.contacts, set: (all) => { this.state.contacts = all; this.changed(true); this.rooms.arrived(); }, told: () => this.rooms.arrived(), kept: carry('book') }, safeStorage);
    this.diary = new Diary(dir, { all: () => this.state.events, set: (all) => { this.state.events = all; this.changed(true); this.rooms.arrived(); }, told: () => this.rooms.arrived(), kept: carry('diary') }, safeStorage);
    this.carried = [
      { kind: 'book', group: 'accounts', all: () => this.people.carried(), take: (id, x) => this.people.take(id, x) }, { kind: 'diary', group: 'accounts', all: () => this.diary.carried(), take: (id, x) => this.diary.take(id, x) },
      { kind: 'sender', group: 'mail', all: () => this.mail.carried(), take: (id, x) => { this.mail.take(id, x); this.changed(); } }, { kind: 'mind', group: 'ai', all: () => this.ai.carried(), take: (id, x) => this.ai.take(id, x) },
    ];
    setTimeout(() => { void this.people.all(); void this.diary.all(); }, 15_000).unref(); // not while everything else starts
    setInterval(() => void this.people.all(), 30 * 60_000).unref();
    setInterval(() => void this.diary.all(), 10 * 60_000).unref(); // others put something in a calendar more often
    nativeTheme.on('updated', () => this.changed());
    setInterval(() => this.#rest(), Math.max(50, MINUTE / 4)).unref();
  }

  get state(): m.Saved { return this.store.state; }

  /** An app, a page to read, or a tab */
  find(id: string) { return m.findApp(this.state, id) ?? this.reads.find(id) ?? this.tabs.find(id); }
  /** Whether it is in front by itself, in place of the apps */
  isApart(id: string): boolean { return this.reads.has(id) || this.tabs.has(id); }

  windowOf(id: string): ProfileWindow | undefined {
    const at = this.find(id);
    return at ? this.windows.get(at.profile.id) : undefined;
  }

  /** What comes out of the edge of a page when two fingers go to the side */
  dress(wc: WebContents): Dress {
    const page = this.pageOf(wc);
    const look = (page && this.find(page.id)?.profile.look) ?? this.state.profiles[0]!.look;
    return dressOf(this.state.browse.pull, palette(look, false).fill);
  }

  pageOf(wc: WebContents): Page | undefined {
    return [...this.pages.values()].find((p) => !p.gone && p.contents === wc);
  }

  /** Saves, if asked to, and draws the windows again. Several calls in a row are one. */
  changed(save = false): void {
    if (save) { this.files?.follow(); this.store.save(); }
    this.#drawing ??= setImmediate(() => {
      this.#drawing = null;
      if (this.quitting) return;
      for (const w of this.windows.values()) w.draw();
      for (const p of this.pages.values()) p.wear();
      this.tray.draw();
      this.#count();
    });
  }

  /** Once there is a window to say it in */
  later(f: () => void): void { setTimeout(f, 2500); }

  /** What came from another computer takes the place of what there is, while everything goes on running */
  arrived(next: m.Saved): void {
    const old = this.state;
    if (next === old) return;
    const at = (s: m.Saved) => new Map(s.profiles.flatMap((p) => m.appsOf(p).map((app) => [app.id, { app, profile: p.id }] as const)));
    const [before, after] = [at(old), at(next)];
    for (const [id, page] of [...this.pages]) {
      if (this.isApart(id)) continue; // it goes with its window, or its workspace
      const [was, is] = [before.get(id), after.get(id)];
      if (!is || is.profile !== was?.profile || is.app.login !== was.app.login) this.sleep(id);
      else if (is.app.sound !== was.app.sound) page.contents.setAudioMuted(!is.app.sound);
    }
    const used = m.loginsOf(next);
    // An app or an identity that was deleted at another computer is gone here too, but its login stays for a while
    for (const login of m.loginsOf(old)) if (!used.has(login)) next.resting[login] ??= Date.now();
    // Somebody gave an app one of the identities there, or two profiles became one. It stays signed in here too
    const moved = [...after].flatMap(([id, { app }]) => {
      const was = before.get(id);
      const named = old.profiles.some((p) => p.identities.some((x) => x.id === was?.app.login));
      return was && was.app.login !== app.login && !named && !used.has(was.app.login) ? [{ id, url: app.url, from: was.app.login, into: app.login }] : [];
    });
    for (const l of Object.keys(next.resting)) if (used.has(l)) delete next.resting[l];
    this.store.state = next;
    this.tabs.tidy();
    this.locks.tidy();
    if (this.quitting) return;
    this.notes = this.notes.filter((n) => after.has(n.app) || this.tabs.has(n.app));
    const gone = [...this.windows].filter(([id]) => !m.profileOf(next, id));
    // Another window comes first: without any, Dockyard would end on Windows and Linux
    if (gone.length && gone.length === this.windows.size) {
      const first = next.profiles[0]!;
      first.bounds ??= gone[0]?.[1].win.getNormalBounds();
      this.openProfile(first.id);
    }
    for (const [id, w] of gone) {
      for (const x of this.reads.of(id)) this.sleep(x);
      this.windows.delete(id);
      this.shots.forget(id);
      w.win.destroy();
    }
    if (this.windows.size) next.windows = [...this.windows.keys()];
    for (const id of this.#behind) if (!m.profileOf(next, id)) this.#behind.delete(id);
    for (const [id, w] of this.windows) {
      this.wakeShown(id);
      w.fresh();
    }
    if (moved.length) void this.#follow(moved, next);
    this.changed(true);
    if (JSON.stringify([old.docs, old.pics.length, shopOf(old), moneyOf(old), old.contacts, old.events]) !== JSON.stringify([next.docs, next.pics.length, shopOf(next), moneyOf(next), next.contacts, next.events])) this.rooms.arrived();
    if (JSON.stringify([old.files, old.folders, old.shares, old.pages]) !== JSON.stringify([next.files, next.folders, next.shares, next.pages])) this.rooms.stored();
    if (old.contacts !== next.contacts) this.people.changed(); // an account here may have to hear of it
    if (old.events !== next.events) this.diary.changed();
  }

  async #follow(moved: { id: string; url: string; from: string; into: string }[], next: m.Saved): Promise<void> {
    const taken = new Map<string, string[]>();
    const all = new Set(moved.map((x) => x.id));
    for (const { url, from, into } of moved) {
      const there = taken.get(into) ?? m.loginUsers(next, into).filter((a) => !all.has(a.id)).map((a) => a.url);
      await carry(from, into, url, there).catch(console.error);
      taken.set(into, [...there, url]);
    }
    for (const { id } of moved) this.pages.get(id)?.again();
  }

  // ---------- windows ----------

  openProfile(id: string): ProfileWindow | undefined {
    const profile = m.profileOf(this.state, id);
    if (!profile) return;
    const there = this.windows.get(id);
    if (there) {
      there.show();
      return there;
    }
    const w = new ProfileWindow(this, id);
    this.windows.set(id, w);
    this.#behind.delete(id);
    for (const a of m.appsOf(profile)) { const page = this.pages.get(a.id); if (page) w.attach(page); } // it went on without a window
    this.state.windows = [...this.windows.keys()];
    this.changed(true);
    this.wakeShown(id);
    // Then the ones that have to tell something, one after the other
    const rest = m.appsOf(profile).filter((a) => a.sleep === 0);
    rest.forEach((a, i) => setTimeout(() => {
      if (this.windows.get(id) === w && this.find(a.id)?.app.sleep === 0) this.wake(a.id);
    }, 1500 + i * 1200));
    return w;
  }

  closed(id: string, w: ProfileWindow): void {
    if (this.windows.get(id) !== w) return; // it made way for the ones of a backup
    this.shots.forget(id);
    this.windows.delete(id);
    const p = m.profileOf(this.state, id);
    const on = this.state.behind && !this.quitting && !this.restoring && this.windows.size === 0;
    if (p) for (const a of m.appsOf(p)) { if (on && a.sleep === 0) continue; this.sleep(a.id); this.#slept.delete(a.id); }
    for (const x of this.reads.of(id)) this.sleep(x);
    this.tabs.left(id);
    this.locks.shut(id);
    // The last one is remembered, so that there is something to open next time
    if (!this.quitting && this.windows.size > 0) this.state.windows = [...this.windows.keys()];
    this.changed(true);
    if (on && p) { this.goOn(id); this.#sayOnce(); }
  }

  /** Profiles without a window, whose apps that never sleep are awake all the same */
  readonly #behind = new Set<string>();
  goOn(id: string): void {
    const p = m.profileOf(this.state, id);
    if (!p || this.windows.has(id)) return;
    this.#behind.add(id);
    m.appsOf(p).filter((a) => a.sleep === 0 && !this.pages.has(a.id)).forEach((a, i) => setTimeout(() => { if (this.#behind.has(id) && this.find(a.id)?.app.sleep === 0) this.wake(a.id); }, 500 + i * 1200));
    this.changed();
  }
  setBehind(on: boolean): void { this.state.behind = on; this.changed(true); }
  #sayOnce(): void {
    if (this.state.kit.behind || !Notification.isSupported()) return;
    this.state.kit.behind = { said: true };
    this.store.save();
    const where = process.platform === 'darwin' ? 'Open it from the menu bar or the Dock.' : 'Open it from the tray, or start it again.';
    const n = new Notification({ title: 'Dockyard goes on without a window', body: `${where} You can turn this off in Settings, Apps.`, silent: true });
    n.on('click', () => this.again());
    n.show();
  }
  /** The window that somebody was at, or the one from before */
  again(): void {
    const w = this.front();
    if (w) w.show();
    else this.openProfile(this.state.windows[0] ?? this.state.profiles[0]!.id);
  }

  /** It rings in the window, or without one. A locked window hears nothing */
  ring(how: Rules): void {
    const w = this.front();
    if (w && !this.locks.is(w.profile)) w.tell('ring', how);
    else this.#bell.ring(how);
  }
  /** What makes a sound next */
  nextRing(): { name: string; at: number } | null {
    const [c, t] = [this.counter.view, this.timer.view];
    return [
      ...(c?.ends ? [{ name: c.name || 'Timer', at: c.ends }] : []),
      ...(t?.ends ? [{ name: PHASES[t.phase], at: t.ends }] : []),
      ...this.clock.next(), ...this.reminders.next(), ...this.nearing.next(),
    ].sort((a, b) => a.at - b.at)[0] ?? null;
  }

  front(): ProfileWindow | undefined {
    const all = [...this.windows.values()];
    return all.find((w) => w.focused) ?? all.sort((a, b) => b.lastFocus - a.lastFocus)[0];
  }

  // ---------- sleep ----------

  /** Apps that fell asleep, or were put to sleep, and not those that nobody opened yet. They stay so until somebody wakes them */
  readonly #slept = new Set<string>();

  wake(id: string, given?: WebContents): Page | undefined {
    if (this.restoring) return;
    const at = this.find(id);
    const w = this.windowOf(id);
    if (!at || (!w && !this.#behind.has(at.profile.id))) return;
    const there = this.pages.get(id);
    if (there) return there;
    this.#slept.delete(id);
    const page = new Page(this, at.app, this.placeOf(at.app), given);
    this.pages.set(id, page);
    w?.attach(page);
    this.changed();
    return page;
  }

  sleep(id: string): void {
    const page = this.pages.get(id);
    if (!page) return;
    this.pages.delete(id);
    this.asks.gone(page.contents); // it waits for an answer, and can't close before it has one
    this.windowOf(id)?.detach(page);
    this.reads.gone(id);
    this.#calls.delete(page.number);
    page.close();
    this.changed();
  }
  /** Where an app opens: where it was, or else at its start */
  placeOf(app: m.SavedApp): string { return placeIn(app.url, this.state.places[app.id] ?? '') ?? app.url; }
  /** An app went to another page. Only this computer knows */
  went(id: string, address: string): void {
    const app = m.findApp(this.state, id)?.app;
    const at = app && placeIn(app.url, address);
    if (!at || this.state.places[id] === at) return;
    this.state.places[id] = at;
    this.store.save();
  }
  /** It opens at its start again */
  forgetPlace(id: string): void { delete this.state.places[id]; }

  /** Puts an app to sleep that isn't needed now. When somebody turns to it, it says so and has a button, unless they want it to wake by itself */
  doze(id: string): void {
    if (this.pages.has(id) && !this.isApart(id)) this.#slept.add(id);
    this.sleep(id);
  }
  /** A page that closed itself. A tab goes with it, and an app is only asleep */
  vanished(id: string): void {
    const page = this.pages.get(id);
    if (page) page.gone = true;
    if (this.tabs.has(id)) this.tabs.close(id);
    else this.sleep(id);
  }

  /** Wakes what a profile shows now, but for what sleeps until somebody wakes it */
  wakeShown(profile: string): void {
    const p = m.profileOf(this.state, profile);
    if (!p) return;
    for (const id of m.shown(m.workspaceOf(p))) if (this.state.wakes || !this.#slept.has(id)) this.wake(id);
  }

  inView(id: string): boolean { return this.windowOf(id)?.shows(id) ?? false; }

  /** Puts pages to sleep that nobody looked at for as long as their app may stay awake */
  #rest(): void {
    this.#tidyBars();
    this.locks.look(MINUTE);
    this.tabs.old();
    for (const [id, page] of this.pages) {
      const app = this.find(id)?.app;
      if (!app) continue;
      if (this.inView(id)) this.tabs.seen(id);
      if (this.inView(id) || page.busy) page.hiddenSince = Date.now();
      else if (app.sleep > 0 && Date.now() - page.hiddenSince >= app.sleep * MINUTE) this.doze(id);
    }
  }

  /** A tool of the bar was used. Once a day is enough to know */
  used(p: m.Profile, pin: m.Pin): void {
    const today = dayNumber(new Date());
    // One button, so both are used
    const pins: m.Pin[] = pin === 'clock' || pin === 'timer' || pin === 'count' ? ['timer', 'count'] : [pin];
    if (pins.every((x) => p.used[x] === today)) return;
    for (const x of pins) p.used[x] = today;
    this.changed(true);
  }
  #today = 0;
  /** Once on each day that somebody is here, what nobody uses any more leaves the bar */
  #tidyBars(): void {
    const at = [...this.windows.values()].find((w) => w.focused);
    if (!at) return;
    const at_ = m.profileOf(this.state, at.profile);
    if (at_) { if (this.timer.view) this.used(at_, 'timer'); if (this.counter.view) this.used(at_, 'count'); if (this.timer.focusing) this.used(at_, 'focus'); for (const t of this.rooms.view(at.profile)) this.used(at_, m.pinOf(t.room)); }
    const today = dayNumber(new Date());
    if (this.#today === today) return;
    this.#today = today;
    this.state.here = hereToday(this.state.here, today);
    for (const p of this.state.profiles) {
      // One of the two may have been used before there was a clock
      if (p.used.timer && p.used.count) p.used.timer = p.used.count = Math.max(p.used.timer, p.used.count);
      const { pins, gone: all, used } = tidied(p.look.pins, p.used, this.state.here, today);
      p.used = used;
      const gone = m.barPins(all);
      if (!gone.length || !p.look.tidy) continue;
      p.look = { ...p.look, pins };
      this.windows.get(p.id)?.tell('toast', { text: `${gone.length === 1 ? m.PINS[gone[0]!] : `${gone.length} tools`} left the top bar`, detail: 'Not used for 10 days. Still under the three dots', pins: gone });
    }
    this.changed(true);
  }

  sleepIdle(profile: string): void {
    const p = m.profileOf(this.state, profile);
    if (!p) return;
    for (const a of m.workspaceOf(p).apps) if (!this.inView(a.id) && !this.pages.get(a.id)?.busy) this.doze(a.id);
  }

  /** All apps of a workspace, also one that is in sight. What would be interrupted stays awake, and how many those are is returned */
  sleepAll(w: m.Workspace): number {
    const awake = w.apps.filter((a) => this.pages.has(a.id));
    const busy = awake.filter((a) => this.pages.get(a.id)!.busy);
    for (const a of awake) if (!busy.includes(a)) this.doze(a.id);
    return busy.length;
  }

  downloading(wc: WebContents): boolean { return this.downloads.busy(wc); }

  /** A page with the camera or the microphone may be in a call, even a silent one */
  inCall(wc: WebContents): boolean { return this.#calls.has(wc.id); }

  focused(id: string): void {
    const at = this.find(id);
    if (!at) return;
    const w = at.workspace;
    const side = m.shown(w).indexOf(id);
    if (side >= 0 && w.side !== side) {
      w.side = side;
      this.changed(true);
    }
  }

  // ---------- notifications ----------

  notify(page: Page, n: number, wish: { title: string; body: string; tag: string; silent: boolean }): void {
    const at = this.find(page.id);
    const tab = this.tabs.has(page.id);
    if (!at || (tab ? this.asks.said(page.contents, 'notifications') !== 'granted' : at.app.notify !== 'on')) return;
    const text = (v: unknown, max: number) => String(v ?? '').slice(0, max);
    const title = text(wish.title, 200) || at.app.name;
    const body = text(wish.body, 500);
    const key = `${page.id} ${wish.tag ? `tag ${text(wish.tag, 200)}` : n}`;
    if (!this.tabs.secret(page.id)) this.notes = [{ id: key, app: page.id, title, text: body, at: Date.now() }, ...this.notes.filter((x) => x.id !== key)].slice(0, 50);
    this.changed();
    const tell = (what: string) => { if (!page.gone) page.contents.send('page:event', n, what); };
    if (this.state.dnd || this.timer.focusing || !Notification.isSupported()) return;
    const who = tab ? hostOf(page.address) : at.app.label ? `${at.app.name}, ${at.app.label}` : at.app.name;
    const mac = process.platform === 'darwin';
    // While the profile is locked, it only says that there is something
    const shut = this.locks.is(at.profile.id);
    const shown = new Notification({ ...(shut ? { title: at.profile.name, body: 'There is something new. Unlock it to see what.' } : { title, ...(mac ? { subtitle: who } : {}), body: mac ? body : `${body}${body ? '\n' : ''}${who}` }), silent: wish.silent || !at.app.sound });
    this.#shown.get(key)?.close();
    this.#shown.set(key, shown);
    this.#shown.set(`${page.id} ${n}`, shown);
    shown.on('show', () => tell('show'));
    shown.on('click', () => {
      this.reveal(page.id);
      if (!this.locks.is(at.profile.id)) tell('click');
    });
    const drop = () => { for (const [k, v] of this.#shown) if (v === shown) this.#shown.delete(k); };
    shown.on('close', () => { drop(); tell('close'); });
    shown.on('failed', () => { drop(); tell('error'); });
    shown.show();
  }

  /** Writes down now what is otherwise written in a moment, also the cookies */
  keep(): void {
    this.store.flush();
    this.tabs.history.flush();
    this.downloads.flush();
    for (const s of new Set([...this.pages.values()].map((p) => p.view.webContents.session))) void s.cookies.flushStore();
  }

  unnotify(page: Page, n: number): void { this.#shown.get(`${page.id} ${n}`)?.close(); }

  /** Shows an app, wherever it is */
  reveal(id: string): void {
    const at = this.find(id);
    if (!at) return;
    this.notes = this.notes.filter((n) => n.app !== id);
    if (this.tabs.has(id)) { this.openProfile(at.profile.id); this.tabs.show(id); return; }
    at.profile.open = at.workspace.id;
    m.openApp(at.workspace, id);
    this.openProfile(at.profile.id)?.tell('command', 'close');
    this.wake(id); // it has something to tell, so it is wanted awake
    this.wakeShown(at.profile.id);
    this.changed(true);
  }

  /** Whether it is an app or a tab of this profile */
  mine(p: m.Profile, id: string): boolean { return m.appsOf(p).some((a) => a.id === id) || this.tabs.of(p.id).includes(id); }

  /** Whether focus mode has put it out of sight */
  hides(app: m.SavedApp): boolean { return app.away && this.timer.focusing; }

  badgeOf(id: string): number {
    const app = this.find(id)?.app;
    return app && app.notify !== 'off' && !this.hides(app) ? (this.pages.get(id)?.badge ?? 0) : 0;
  }

  #lastCount = -1;
  #count(): void {
    const all = [...this.pages.keys()].reduce((n, id) => n + this.badgeOf(id), 0);
    if (all === this.#lastCount) return;
    this.#lastCount = all;
    if (process.platform === 'win32') {
      const dot = all ? nativeImage.createFromPath(path.join(import.meta.dirname, 'badge.png')) : null;
      for (const w of this.windows.values()) w.win.setOverlayIcon(dot, all ? `${all} new` : '');
    } else electron.setBadgeCount(all);
  }

  toast(wc: WebContents | undefined, t: Toast): void {
    const page = wc && this.pageOf(wc);
    ((page && this.windowOf(page.id)) ?? this.front())?.tell('toast', t);
  }

  // ---------- questions ----------

  /** What was answered to the sites of a login. Of private tabs it is only known while they are there */
  answers(login: string): Record<string, boolean> { return isPrivate(login) ? this.#hush : this.state.allowed; }
  readonly #hush: Record<string, boolean> = {};

  /** Asks once, and remembers. The same question while it is open is not asked twice. */
  async ask(wc: WebContents, keys: string[], message: string, detail?: string): Promise<boolean> {
    const book = this.answers(keys[0] ?? '');
    const known = keys.map((k) => book[k]);
    if (known.includes(false)) return false;
    const media = /camera|microphone/.test(keys.join());
    if (known.every((x) => x === true)) {
      if (media) this.#calls.add(wc.id);
      return true;
    }
    const all = keys.join('|');
    const open = this.#asking.get(all);
    if (open) return open;
    const page = this.pageOf(wc);
    const at = page && this.find(page.id);
    const win = page && this.windowOf(page.id)?.win;
    const options = { type: 'question' as const, message, detail: [detail, at && !this.isApart(at.app.id) ? `In ${at.app.name}${at.app.label ? `, ${at.app.label}` : ''}.` : '', 'You can change this in Settings, Browser, Site permissions.'].filter(Boolean).join('\n'), buttons: ['Allow', 'Block'], defaultId: 1, cancelId: 1 };
    const answer = (win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)).then(({ response }) => {
      const yes = response === 0;
      for (const k of keys) book[k] = yes;
      if (yes && media) this.#calls.add(wc.id);
      this.changed(true);
      return yes;
    }).finally(() => this.#asking.delete(all));
    this.#asking.set(all, answer);
    return answer;
  }

  /** Of a login, or only of one site under it */
  forgetAnswers(login: string, site?: string): void {
    const book = this.answers(login);
    for (const k of Object.keys(book)) if (k.startsWith(`${login} `) && (!site || sameSite(k.split(' ')[1] ?? '', site))) delete book[k];
  }

  // ---------- logins ----------

  /** Signs out of a login: closes its pages, forgets it, and opens again what was in view */
  async signOut(login: string): Promise<void> {
    const users = m.loginUsers(this.state, login).map((a) => a.id);
    for (const id of [...users, ...this.reads.using(login), ...this.tabs.using(login)]) { this.sleep(id); this.forgetPlace(id); }
    for (const w of popupsOf(login)) w.destroy();
    await clearLogin(login);
    this.forgetAnswers(login);
    for (const p of this.windows.keys()) this.wakeShown(p);
    this.changed(true);
  }

  /** Signs out of one site of a login. Whatever else is signed in under it stays */
  async leaveSite(login: string, url: string): Promise<void> {
    const here = (id: string) => { const app = this.find(id)?.app; return app && [app.url, this.pages.get(id)?.address ?? ''].some((x) => sameSite(x, url)); };
    const users = [...m.loginUsers(this.state, login).map((a) => a.id), ...this.reads.using(login), ...this.tabs.using(login)].filter(here);
    const known = users.flatMap((id) => [this.find(id)!.app.url, this.pages.get(id)?.address ?? '']);
    for (const id of users) { this.sleep(id); this.forgetPlace(id); }
    for (const w of popupsOf(login)) if (sameSite(w.webContents.getURL(), url)) w.destroy();
    await forgetSite(login, url, known);
    this.forgetAnswers(login, url);
    for (const p of this.windows.keys()) this.wakeShown(p);
    this.changed(true);
  }

  /**
   * Gives apps another identity. What only they had kept goes along as far as it can, and is then forgotten.
   * It is read while their pages are still open, and they change all at once
   */
  async become(ids: string[], login: string): Promise<void> {
    const all = ids.flatMap((id) => { const at = m.findApp(this.state, id); return at && at.app.login !== login ? [at] : []; });
    const going = new Set(all.map((x) => x.app));
    const taken = m.loginUsers(this.state, login).map((a) => a.url);
    for (const { profile, app } of all) {
      if (!m.isIdentity(profile, app.login) && m.loginUsers(this.state, app.login).every((a) => going.has(a))) await carry(app.login, login, app.url, taken).catch(console.error);
      taken.push(app.url);
    }
    const was = new Set<string>();
    for (const { app } of all) {
      if (!m.findApp(this.state, app.id)) continue; // it went in the meantime
      this.sleep(app.id);
      this.forgetPlace(app.id); // somebody else may not see that page
      was.add(app.login);
      app.login = login;
    }
    const used = m.loginsOf(this.state);
    await this.drop([...was].filter((l) => !used.has(l)), []);
    for (const p of this.windows.keys()) this.wakeShown(p);
    this.changed(true);
  }

  /** Forgets logins that no app has any more, now and on the disk at the next start */
  async drop(logins: string[], apps: string[]): Promise<void> {
    for (const id of apps) {
      this.forgetPlace(id);
      this.icons.forget(id);
      this.notes = this.notes.filter((n) => n.app !== id);
    }
    this.tabs.tidy();
    this.state.trash.push(...logins);
    this.changed(true);
    for (const l of logins) {
      for (const id of [...this.reads.using(l), ...this.tabs.using(l)]) this.sleep(id);
      for (const w of popupsOf(l)) w.destroy();
      this.forgetAnswers(l);
      await clearLogin(l);
    }
  }

  /** Puts everything of a backup in the place of what there is. Dockyard goes on running. */
  async restore(b: Inside): Promise<void> {
    if (this.restoring) return;
    this.restoring = true;
    // It is an old state, and the other computers shouldn't have to go back to it too
    const apart = this.sync.on;
    if (apart) await this.sync.leave(false);
    // Only now, because something may have come in until here
    const old = this.state;
    const apps = old.profiles.flatMap(m.appsOf);
    const logins = [...m.loginsOf(old)];
    const next = b.state;
    const used = m.loginsOf(next);
    try {
      this.timer.stop();
      for (const id of [...this.pages.keys()]) this.sleep(id);
      for (const l of logins) for (const w of popupsOf(l)) w.destroy();
      this.photos.bring(b.photos);
      for (const [login, all] of Object.entries(b.cookies)) if (used.has(login)) await bringCookies(login, all);
      next.trash = [...new Set([...old.trash, ...next.trash])].filter((l) => !used.has(l));
      next.resting = Object.fromEntries(Object.entries(old.resting).filter(([l]) => !used.has(l)));
      // A lock stays as it is here. What a backup says of tabs is of another time
      next.locks = old.locks;
      next.tabs = old.tabs;
      next.places = m.readPlaces(old.places, next.profiles);
      next.links = old.links;
      next.behind = old.behind;
      this.store.replace(next);
      this.tabs.tidy();
      this.locks.tidy();
      this.ads.apply();
      if (b.passwords) this.keeper.vault.restore(b.passwords);
      this.notes = [];
    } finally {
      this.restoring = false;
    }
    // The new windows come first: without any, Dockyard would end on Windows and Linux
    const before = [...this.windows];
    this.windows.clear();
    this.#behind.clear();
    for (const id of [...next.windows]) this.openProfile(id);
    for (const [id, w] of before) {
      this.shots.forget(id);
      w.win.destroy();
    }
    const line = Menu.getApplicationMenu()?.getMenuItemById('dev');
    if (line) line.checked = next.dev;
    this.front()?.show();
    this.front()?.tell('toast', { text: 'The backup is back', detail: apart ? 'The sync is off now. Connect it again when you like' : Object.keys(b.cookies).length ? 'Some apps may ask you to sign in again' : 'Sign in to an app when you open it' });
    const kept = new Set(next.profiles.flatMap(m.appsOf).map((a) => a.id));
    await this.drop(logins.filter((l) => !used.has(l)), apps.map((a) => a.id).filter((id) => !kept.has(id)));
  }

  // ---------- what a window shows ----------

  /** The colour of a profile, on a dot or a face */
  colorOf(p: m.Profile): string { return card(p.look).solid; }

  view(profile: string, fullScreen: boolean): View {
    const p = m.profileOf(this.state, profile)!;
    const app = (a: m.SavedApp): AppView => {
      const page = this.pages.get(a.id);
      const h = page && !page.gone ? page.contents.navigationHistory : null;
      return { ...a, icon: this.icons.get(a.id), awake: Boolean(page), loading: page?.loading ?? false, video: page?.video ?? 'none', failed: page?.failed ?? null, danger: page?.danger ? hostOf(page.danger) : null, offline: page?.offline ?? false, badge: this.badgeOf(a.id), address: page?.address ?? this.placeOf(a), shows: page?.shows && !this.state.off.includes(page.shows) ? page.shows : null, keys: this.keeper.keysOf(a.id), look: page && !page.gone && this.state.dev ? this.dev.of(page.contents) : null, back: h?.canGoBack() ?? false, forward: h?.canGoForward() ?? false };
    };
    const lock = this.locks.view(p.id);
    const off = m.offOf(this.state.off);
    const count = (apps: m.SavedApp[]) => apps.reduce((n, a) => n + this.badgeOf(a.id), 0);
    return {
      platform: process.platform, version: electron.getVersion(), fullScreen, dnd: this.state.dnd, focusing: this.timer.focusing, timer: this.timer.view, count: this.counter.view, clock: this.clock.view,
      dark: p.look.mode === 'dark' || (p.look.mode === 'system' && nativeTheme.shouldUseDarkColors),
      profile: { id: p.id, name: p.name, look: { ...p.look, pins: m.barPins(p.look.pins, off) }, art: p.art },
      identities: lock.locked ? [] : [{ id: m.mainLogin(p.id), name: p.name, color: card(p.look).solid, art: p.art, main: true }, ...p.identities.map((x) => ({ ...x, main: false }))],
      sort: !lock.locked && !m.wasAsked(this.state, p.id) && m.ownLogins(p).length > 0,
      workspaces: lock.locked ? [] : p.workspaces.map((w) => ({ id: w.id, name: w.name, emblem: w.emblem, identity: w.identity, apps: w.apps.map(app), tabs: this.tabs.view(w.id, (a) => app(a)), open: w.open, second: w.second, rest: w.rest, side: w.side, ratio: w.ratio, low: w.low, badge: count(w.apps), homeFirst: w.home.first })),
      reads: lock.locked ? [] : this.reads.view(p.id, app),
      tools: lock.locked ? [] : this.rooms.view(p.id), idle: p.look.tidy ? idles(m.barPins(p.look.pins), { ...p.used, clock: p.used.timer ?? p.used.count }, this.state.here) : {},
      peek: lock.locked ? null : this.tabs.viewPeek(m.workspaceOf(p).id, app),
      floats: lock.locked ? [] : (this.windows.get(profile)?.floats.view() ?? []),
      open: m.workspaceOf(p).id,
      profiles: this.state.profiles.map((x) => ({ id: x.id, name: x.name, art: x.art, ...card(x.look), locked: this.locks.is(x.id), workspaces: this.locks.is(x.id) ? [] : x.workspaces.map((w) => w.name), isOpen: this.windows.has(x.id), badge: count(m.appsOf(x)) })),
      notes: lock.locked ? [] : this.notes.filter((n) => this.mine(p, n.app)), due: lock.locked ? [] : [...this.nearing.view(), ...this.reminders.view(p)], diary: lock.locked ? 0 : this.nearing.stamp,
      mine: this.state.mine,
      aiSide: this.state.aiSide, dev: this.state.dev, off, welcomed: this.state.welcomed, sync: this.sync.view(), cloud: this.files.cloud.view(), attached: lock.locked ? {} : this.files.attached(['task', 'jot']), ads: this.ads.view(), pass: lock.locked ? { ...this.keeper.view(), asks: [] } : this.keeper.view(), news: this.news.view(), behind: this.state.behind, askQuit: this.state.askQuit, loads: lock.locked ? { on: 0, part: null, turn: 0 } : this.downloads.view(p.id), folder: { at: electron.getPath('downloads'), own: this.state.folder !== null, ask: this.state.askWhere }, startup: { on: this.startup.on, able: this.startup.able }, browse: this.state.browse, wakes: this.state.wakes, links: this.links.view(lock.locked), link: this.links.ask(p.id), ask: lock.locked ? null : this.asks.view(p.id), lock, weekly: this.weekly.view(), recovery: lock.locked ? { ask: null, never: false } : this.drawer.view(), engines: lock.locked ? [] : this.state.me.engines, ai: lock.locked ? { on: null, lines: [], cap: null, used: {}, month: '', told: false, mark: 'off', quiet: [] } : this.ai.view(), mail: lock.locked ? { senders: [], brands: [] } : this.mail.view(),
    };
  }
}

const card = (look: m.Look) => {
  const c = palette({ ...look, tint: true }, false);
  return { paint: c.paint, on: c.on, solid: c.fill };
};

/** Deletes the folders of logins that were given up. Only at the start, before anything opens them. */
export function emptyTrash(store: Store, dir: string): void {
  for (const [login, since] of Object.entries(store.state.resting)) {
    if (Date.now() - since < 30 * 86_400_000) continue;
    delete store.state.resting[login];
    store.state.trash.push(login);
  }
  const kept = store.state.trash.filter((login) => {
    try {
      fs.rmSync(path.join(dir, 'Partitions', partition(login).replace('persist:', '')), { recursive: true, force: true });
      return false;
    } catch {
      return true;
    }
  });
  if (kept.length === store.state.trash.length) return;
  store.state.trash = kept;
  store.save();
}
