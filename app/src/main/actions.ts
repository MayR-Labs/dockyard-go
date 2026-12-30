import fs from 'node:fs';
import path from 'node:path';
import { app as electron, clipboard, dialog, Menu, shell } from 'electron';
import * as m from '../shared/model.ts';
import { GAMES, small } from '../shared/games/index.ts';
import { readHome, readJots, readMe } from '../shared/home.ts';
import { LINKS } from '../shared/about.ts';
import { isArt } from '../shared/read.ts';
import { addressFrom, hostOf, onTheWeb } from '../shared/web.ts';
import type { Layout, Part } from '../shared/view.ts';
import { readShared, share } from '../shared/share.ts';
import { seal, SHORTEST, unseal } from './backup.ts';
import { describe, pack, unpack } from './inside.ts';
import { freeName } from './page.ts';
import type { Dockyard } from './dockyard.ts';
import type { ProfileWindow } from './window.ts';

/** Everything that Dockyard's page can ask for. Each one only reaches the profile of its own window. */
export function actions(to: Dockyard, w: ProfileWindow) {
  const s = () => to.state;
  const p = () => m.profileOf(s(), w.profile)!;
  const own = (id: unknown) => {
    const at = to.find(String(id));
    if (!at || at.profile.id !== w.profile) throw new Error('There is no such app in this profile');
    return at;
  };
  const done = () => {
    to.wakeShown(w.profile);
    to.changed(true);
  };
  const place = (id: unknown) => {
    const x = p().workspaces.find((y) => y.id === id);
    if (!x) throw new Error('There is no such workspace in this profile');
    return x;
  };
  const page = (id: unknown) => to.pages.get(own(id).app.id);
  const sure = async (message: string, detail: string, yes: string) =>
    (await dialog.showMessageBox(w.win, { type: 'warning', message, detail, buttons: [yes, 'Cancel'], defaultId: 1, cancelId: 1 })).response === 0;
  const count = (n: number) => (n === 1 ? '1 app' : `${n} apps`);

  return {
    ready: () => w.ready(),
    layout: (l: Layout) => w.layout(l),
    focusPage: () => w.focusPage(),
    behind: () => w.behind(),

    // ---------- going somewhere ----------
    openApp(id: string) {
      const at = own(id);
      const now = m.workspaceOf(p());
      const was = now.side === 1 && now.second ? now.second : now.open;
      if (was && was !== id) w.before = was;
      p().open = at.workspace.id;
      m.openApp(at.workspace, id);
      to.notes = to.notes.filter((n) => n.app !== id);
      done();
    },
    /** Back and forth between two apps */
    lastApp() {
      if (w.before && to.find(w.before)?.profile.id === w.profile) this.openApp(w.before);
    },
    openWorkspace(id: string) {
      if (p().workspaces.some((x) => x.id === id)) p().open = id;
      done();
    },
    split(id: string) {
      const at = own(id);
      p().open = at.workspace.id;
      m.splitWith(at.workspace, id);
      done();
    },
    closeSide(side: number) {
      m.closeSide(m.workspaceOf(p()), side === 1 ? 1 : 0);
      done();
    },
    side(side: number) {
      const x = m.workspaceOf(p());
      if (x.second) x.side = side === 1 ? 1 : 0;
      to.changed(true);
    },
    ratio(n: number) {
      m.setRatio(m.workspaceOf(p()), Number(n));
      to.changed(true);
    },

    // ---------- apps ----------
    addApp(from: m.NewApp) {
      const url = addressFrom(String(from.url));
      if (!url) throw new Error('That is not a web address');
      const x = m.workspaceOf(p());
      const a = m.addApp(p(), x, { ...from, url, color: /^#[0-9a-f]{6}$/i.test(from.color) ? from.color : '#26323a' });
      m.openApp(x, a.id);
      done();
      return a.id;
    },
    addStack(all: m.NewApp[]) {
      const x = m.workspaceOf(p());
      const made = all.slice(0, 12).flatMap((from) => {
        const url = addressFrom(String(from.url));
        return url ? [m.addApp(p(), x, { ...from, url })] : [];
      });
      if (made[0]) m.openApp(x, made[0].id);
      done();
    },
    changeApp(id: string, to_: Partial<Pick<m.SavedApp, 'name' | 'label' | 'sleep' | 'notify' | 'sound' | 'away' | 'art'>>) {
      const a = own(id).app;
      if (to_.name !== undefined) a.name = m.cleanName(String(to_.name), a.name);
      if (to_.label !== undefined) a.label = m.cleanName(String(to_.label), '');
      if (m.SLEEPS.includes(to_.sleep as never)) a.sleep = to_.sleep!;
      if (['on', 'badge', 'off'].includes(to_.notify as string)) a.notify = to_.notify!;
      if (typeof to_.away === 'boolean') a.away = to_.away;
      if (to_.art === null || isArt(to_.art)) a.art = to_.art;
      if (typeof to_.sound === 'boolean') {
        a.sound = to_.sound;
        page(id)?.contents.setAudioMuted(!a.sound);
      }
      to.changed(true);
    },
    moveApp(id: string, workspace: string, index?: number) {
      own(id);
      m.moveApp(p(), id, workspace, index);
      done();
    },
    async removeApp(id: string) {
      const { app } = own(id);
      const alone = m.loginUsers(s(), app.login).length === 1;
      if (!(await sure(`Remove ${app.name}${app.label ? `, ${app.label}` : ''}?`, alone ? 'You are signed out of it on this computer. The account itself is not touched.' : 'Another app uses the same login, so that stays signed in.', alone ? 'Sign out and remove' : 'Remove'))) return false;
      to.sleep(id);
      const free = m.removeApp(s(), id);
      done();
      await to.drop(free ? [free] : [], [id]);
      return true;
    },
    async signOut(id: string) {
      const { app } = own(id);
      const users = m.loginUsers(s(), app.login);
      const others = users.filter((a) => a.id !== id).map((a) => a.name + (a.label ? `, ${a.label}` : ''));
      if (!(await sure(`Sign out of ${app.name}${app.label ? `, ${app.label}` : ''}?`, `Everything the site kept on this computer is deleted.${others.length ? ` These use the same login and are signed out too: ${others.join('; ')}.` : ''}`, 'Sign out'))) return false;
      await to.signOut(app.login);
      return true;
    },

    /** Keeps an app of the person's own in the catalogue. The apps that were added from it stay as they are. */
    saveMine(what: Partial<m.Mine>) {
      const url = addressFrom(String(what.url));
      if (!url) throw new Error('That is not a web address');
      const [made] = m.readMine([{ ...what, url }]);
      const all = s().mine;
      const at = all.findIndex((x) => x.id === made!.id);
      if (at >= 0) all[at] = made!;
      else if (all.length < m.MAX_MINE) all.push(made!);
      to.changed(true);
      return made;
    },
    removeMine(id: string) {
      s().mine = s().mine.filter((x) => x.id !== id);
      to.changed(true);
    },
    /** Opens a form on GitHub that is filled in already. The person reads it, and sends it or not. */
    suggest(what: { name: string; url: string; category: string }) {
      const url = addressFrom(String(what.url));
      if (!url || !onTheWeb(url)) return false;
      const { origin, pathname } = new URL(url); // not what comes after: it may say who they are
      const name = m.cleanName(String(what.name), 'App');
      const q = new URLSearchParams({ template: 'new-app.yml', title: `New app: ${name}`, name, url: origin + pathname, category: m.cleanName(String(what.category), '') });
      void shell.openExternal(`${LINKS.issues}/new?${q}`);
      return true;
    },

    // ---------- sleep ----------
    wake: (id: string) => void to.wake(own(id).app.id),
    sleep: (id: string) => to.sleep(own(id).app.id),
    sleepIdle: () => to.sleepIdle(w.profile),

    // ---------- the page ----------
    back: (id: string) => page(id)?.contents.navigationHistory.goBack(),
    forward: (id: string) => page(id)?.contents.navigationHistory.goForward(),
    reload(id: string, whole = false) {
      const x = page(id);
      if (!x) return void to.wake(id);
      x.failed = null;
      if (x.contents.isCrashed() || !x.contents.getURL()) void x.contents.loadURL(x.address).catch(() => {});
      else if (whole) x.contents.reloadIgnoringCache();
      else x.contents.reload();
      to.changed();
    },
    stop: (id: string) => page(id)?.contents.stop(),
    home: (id: string) => void page(id)?.contents.loadURL(own(id).app.url).catch(() => {}),
    outside: (id: string) => void shell.openExternal(page(id)?.address ?? own(id).app.url),
    copyAddress(id: string) {
      clipboard.writeText(page(id)?.address ?? own(id).app.url);
      w.tell('toast', { text: 'Address copied' });
    },
    find(id: string, text: string, forward = true, next = false) {
      if (text) page(id)?.contents.findInPage(String(text), { forward, findNext: !next });
      else page(id)?.contents.stopFindInPage('clearSelection');
    },
    // ---------- pictures of a page, and developer mode ----------
    async shot(id: string, whole: boolean) {
      const x = page(id);
      if (!x || x.failed) throw new Error('The page isn’t open');
      const { app } = own(id);
      return to.shots.take(w.profile, x, app.label ? `${app.name}, ${app.label}` : app.name, Boolean(whole));
    },
    copyShot: (part: Part | null) => to.shots.copy(w.profile, part),
    saveShot: (part: Part | null) => to.shots.save(w.profile, part),
    forgetShot: () => to.shots.forget(w.profile),
    dev(on: boolean) {
      s().dev = Boolean(on);
      const line = Menu.getApplicationMenu()?.getMenuItemById('dev');
      if (line) line.checked = s().dev;
      if (!s().dev) for (const x of to.pages.values()) x.contents.closeDevTools();
      to.changed(true);
    },
    inspect(id: string) {
      const x = page(id)?.contents;
      if (!x) return;
      if (!s().dev) this.dev(true);
      if (x.isDevToolsOpened()) x.closeDevTools();
      else x.openDevTools(page(id)!.sized ? { mode: 'detach' } : undefined); // docked, they would take room from a phone
    },
    async clearSite(id: string) {
      const x = page(id);
      const origin = URL.parse(x?.address ?? '')?.origin;
      if (!x || !origin?.startsWith('http')) return false;
      if (!(await sure(`Clear what ${hostOf(origin)} keeps?`, 'Its cookies, storage and cache on this computer are deleted for this login, and you are signed out there. Then the page loads again.', 'Clear'))) return false;
      await x.contents.session.clearData({ origins: [origin] });
      x.contents.reloadIgnoringCache();
      return true;
    },

    endFind: (id: string) => page(id)?.contents.stopFindInPage('keepSelection'),
    zoom(id: string, by: number) {
      const a = own(id).app;
      a.zoom = by === 0 ? 0 : Math.max(-5, Math.min(7, a.zoom + Math.sign(by) * 0.5));
      page(id)?.contents.setZoomLevel(a.zoom);
      to.changed(true);
    },

    // ---------- workspaces ----------
    addWorkspace(name: string) {
      const x = m.newWorkspace(m.cleanName(String(name ?? ''), 'New workspace'));
      p().workspaces.push(x);
      p().open = x.id;
      done();
      return x.id;
    },
    renameWorkspace(id: string, name: string) {
      const x = p().workspaces.find((y) => y.id === id);
      if (x) x.name = m.cleanName(String(name), x.name);
      to.changed(true);
    },
    moveWorkspace(id: string, by: number) {
      m.moveWorkspace(p(), id, Math.sign(by));
      to.changed(true);
    },
    placeWorkspace(id: string, index: number) {
      if (Number.isInteger(index)) m.placeWorkspace(p(), id, index);
      to.changed(true);
    },
    async removeWorkspace(id: string) {
      const x = p().workspaces.find((y) => y.id === id);
      if (!x || p().workspaces.length === 1) return false;
      if (x.apps.length && !(await sure(`Delete ${x.name}?`, `Its ${count(x.apps.length)} go with it, and you are signed out of them on this computer.`, 'Delete workspace'))) return false;
      const apps = x.apps.map((a) => a.id);
      for (const a of apps) to.sleep(a);
      const free = m.removeWorkspace(s(), p(), id);
      done();
      await to.drop(free, apps);
      return true;
    },

    // ---------- for somebody else, and for another computer ----------
    share(id: string, without: string[]) {
      const x = place(id);
      const file = freeName(electron.getPath('downloads'), `${x.name}.dockyard.json`);
      fs.writeFileSync(file, share(x, Array.isArray(without) ? without : []));
      return file;
    },
    addShared(text: string) {
      const from = readShared(String(text));
      if (!from) throw new Error('That is not a workspace');
      const x = m.newWorkspace(from.name);
      p().workspaces.push(x);
      const logins = new Map<number, string>();
      for (const a of from.apps) {
        const made = m.addApp(p(), x, { name: a.name, label: a.label, url: a.url, color: a.color, art: a.art, ...(logins.has(a.login) ? { login: logins.get(a.login)! } : {}) });
        logins.set(a.login, made.login);
        Object.assign(made, { sleep: a.sleep, notify: a.notify, away: a.away });
      }
      x.open = x.apps[0]!.id;
      p().open = x.id;
      done();
    },
    async backup(password: string, logins: boolean) {
      if (String(password).length < SHORTEST) throw new Error('That password is too short');
      const all = await seal(await pack(to, logins === true), String(password));
      const now = new Date();
      const two = (n: number) => String(n).padStart(2, '0');
      const file = freeName(electron.getPath('downloads'), `Dockyard ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.dockyard-backup`);
      fs.writeFileSync(file, all, { mode: 0o600 });
      return file;
    },
    async openBackup(file: Uint8Array, password: string) {
      try {
        const b = unpack(await unseal(file, String(password)));
        w.backup = b;
        return describe(b);
      } catch (e) {
        return { error: e instanceof Error ? e.message : 'That file couldn’t be read.' };
      }
    },
    forgetBackup() { w.backup = null; },
    restore() {
      const b = w.backup;
      if (!b) throw new Error('There is no backup open');
      // This window goes too, so it gets its answer first
      setImmediate(() => void to.restore(b).catch((e: unknown) => dialog.showErrorBox('The backup could not be brought back', e instanceof Error ? e.message : String(e))));
    },

    // ---------- profiles ----------
    openProfile: (id: string) => void to.openProfile(id),
    addProfile(name: string) {
      const x = m.newProfile(m.cleanName(String(name ?? ''), 'New profile'), m.freeColor(s()));
      s().profiles.push(x);
      to.openProfile(x.id);
    },
    renameProfile(id: string, name: string) {
      const x = m.profileOf(s(), id);
      if (x) x.name = m.cleanName(String(name), x.name);
      to.changed(true);
    },
    async removeProfile(id: string) {
      const x = m.profileOf(s(), id);
      if (!x || s().profiles.length === 1) return false;
      const apps = m.appsOf(x).map((a) => a.id);
      if (!(await sure(`Delete the profile ${x.name}?`, `${apps.length ? `Its ${count(apps.length)} go with it, and you are signed out of them on this computer.` : 'It has no apps.'}`, 'Delete profile'))) return false;
      for (const a of apps) to.sleep(a);
      const open = to.windows.get(id);
      const free = m.removeProfile(s(), id);
      if (to.windows.size === (open ? 1 : 0)) to.openProfile(s().profiles[0]!.id);
      open?.win.destroy();
      to.changed(true);
      await to.drop(free, apps);
      return true;
    },
    look(change: Partial<m.Look>) {
      p().look = m.readLook(change, p().look);
      to.changed(true);
    },

    // ---------- Home and notes ----------
    // The window asks for these when it shows them, and keeps them itself while it does
    homeOf: (id: string) => ({ home: place(id).home, me: s().me }),
    saveHome(id: string, change: unknown) {
      const x = place(id);
      x.home = readHome(change, x.home);
      to.changed(true);
    },
    me: () => s().me,
    saveMe(change: unknown) {
      s().me = readMe(change, s().me);
      to.store.save();
    },
    async photo(id: string) {
      const x = place(id);
      const from = s().me.photos;
      return from === 'none' ? null : to.photos.of(from, x.id, x.home.skip);
    },
    places: (q: string) => to.online.places(String(q)),
    weather: () => { const { place: at } = s().me; return at && to.online.weather(at); },
    events: (from: number, until: number, again?: boolean) => to.online.events(s().me.calendars, Number(from), Number(until), Boolean(again)),
    myPhotos: () => to.photos.small(),
    addPhoto: (data: string) => to.photos.add(data),
    removePhoto: (name: string) => to.photos.remove(String(name)),
    jotsOf: (id: string) => place(id).jots,
    saveJots(id: string, all: unknown) {
      place(id).jots = readJots(all);
      to.store.save();
    },

    // ---------- Pomodoro and focus ----------
    pomodoro: () => ({ rules: s().pomodoro, days: s().days }),
    rules: (change: unknown) => to.timer.rules(change),
    timer(what: string) {
      if (what === 'toggle' || what === 'skip' || what === 'stop') to.timer[what]();
    },
    focus: (on: boolean) => to.timer.focus(Boolean(on)),

    // ---------- games ----------
    games: () => s().games,
    saveGame(id: string, what: unknown) {
      if (!GAMES.includes(id as never) || !small(what)) return;
      s().games[id] = what;
      to.store.save();
    },

    // ---------- the rest ----------
    tool(id: string, on: boolean) {
      if (!m.isTool(id)) return;
      s().off = on ? s().off.filter((x) => x !== id) : [...new Set([...s().off, id])];
      if (id === 'timer' && !on) { to.timer.stop(); to.timer.focus(false); }
      to.changed(true);
    },
    welcomed() {
      s().welcomed = true;
      to.changed(true);
    },
    quit: () => electron.quit(),
    versions: () => ({ electron: process.versions.electron, chrome: process.versions.chrome }),
    dnd(on: boolean) {
      s().dnd = Boolean(on);
      to.changed(true);
    },
    clearNotes() {
      const mine = new Set(m.appsOf(p()).map((a) => a.id));
      to.notes = to.notes.filter((n) => !mine.has(n.app));
      to.changed();
    },
    pdf(file?: string) {
      if (file === undefined || (/\.pdf$/i.test(file) && path.dirname(file) === electron.getPath('downloads'))) to.pdfs.open(file ?? null);
    },
    showFile(file: string) {
      const dir = electron.getPath('downloads');
      if (path.dirname(path.resolve(String(file))) === path.resolve(dir)) shell.showItemInFolder(path.resolve(String(file)));
    },
  };
}
export type Actions = ReturnType<typeof actions>;
