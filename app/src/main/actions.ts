import fs from 'node:fs';
import path from 'node:path';
import { app as electron, clipboard, ClipboardItem, dialog, Menu, shell } from 'electron';
import { happens, keepEv, readEv } from '../shared/events.ts';
import * as m from '../shared/model.ts';
import { GAMES, small } from '../shared/games/index.ts';
import { readHome, readJots, readMe } from '../shared/home.ts';
import { FEEDBACK, feedback, LINKS } from '../shared/about.ts';
import type { Group } from '../shared/sync/groups.ts';
import type { Rates } from '../shared/calc/units.ts';
import { iconOf } from '../shared/icons.ts';
import { isArt, isColor, newId } from '../shared/read.ts';
import { isWall, wallOf } from '../shared/remind.ts';
import { formatOf, showsOf } from '../shared/data.ts';
import { placeFrom } from '../shared/weather.ts';
import { addressFrom, hostOf, onTheWeb, samePage, sameSite } from '../shared/web.ts';
import type { Layout, Part } from '../shared/view.ts';
import { sourceOf } from './source.ts';
import { readShared, share } from '../shared/share.ts';
import { seal, SHORTEST, unseal } from './backup.ts';
import { describe, pack, unpack } from './inside.ts';
import { LEAST } from '../shared/lock.ts';
import { isMail } from '../shared/mail.ts';
import { keyFile, keyLetter, keyOfWhat } from '../shared/recovery.ts';
import { readRecovery } from './sync/crypto.ts';
import { MailTrouble } from './mail.ts';
import { search } from '../shared/search.ts';
import { goalOf } from '../shared/tabs.ts';
import { siteName } from '../shared/secrets.ts';
import { bothTexts, followed } from '../shared/sync/records.ts';
import { fill } from './fill.ts';
import { fileOf, freeName, partition, prepare } from './page.ts';
import { isProgram } from '../shared/loads.ts';
import type { LinkAnswer } from './links.ts';
import type { Dockyard } from './dockyard.ts';
import type { ProfileWindow } from './window.ts';

/** Everything that Dockyard's page can ask for. Each one only reaches the profile of its own window. */
/** Copies a secret, and takes it out of the clipboard again if it is still there after a while */
function copyBriefly(text: string): void {
  clipboard.writeText(text);
  setTimeout(async () => { if ((await clipboard.readText()) === text) clipboard.clear(); }, 60_000);
}

/** A recovery key as it was shown, and nothing else: what comes from the page goes into a file or an email */
function codeOf(text: unknown): string {
  const code = String(text).trim();
  if (code.length > 60 || !readRecovery(code)) throw new Error('That isn’t a recovery key.');
  return code;
}

export function actions(to: Dockyard, w: ProfileWindow) {
  const s = () => to.state;
  /** They got a new recovery key now, so nobody asks about it for a while */
  const given = async <T>(x: Promise<T>): Promise<T> => { const y = await x; to.drawer.made(); return y; };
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
  /** One of several answers, or null if they would rather not */
  const which = async (message: string, detail: string, buttons: string[]): Promise<number | null> => {
    const { response } = await dialog.showMessageBox(w.win, { type: 'question', message, detail, buttons: [...buttons, 'Cancel'], defaultId: 0, cancelId: buttons.length });
    return response < buttons.length ? response : null;
  };
  /** An identity of this profile, or a new one with that name. Null is for a new one */
  const who = (login: unknown, name: unknown): string => {
    if (login === null) return m.addIdentity(p(), String(name ?? '')).id;
    if (!m.isIdentity(p(), login)) throw new Error('There is no such identity in this profile');
    return login;
  };
  const nameOf = (login: string) => (login === m.mainLogin(w.profile) ? p().name : (p().identities.find((x) => x.id === login)?.name ?? ''));
  const called = (a: m.SavedApp) => a.name + (a.label ? `, ${a.label}` : '');
  const count = (n: number) => (n === 1 ? '1 app' : `${n} apps`);
  /** What has all profiles in it has to wait for those that are locked */
  const allOpen = () => { const name = to.locks.other(w.profile); if (name) throw new Error(`${name} is locked. Unlock it first, because this has every profile in it.`); };
  const answer = async <T>(f: () => T | Promise<T>): Promise<T | { error: string; code: string }> => { try { return await f(); } catch (e) { return { error: e instanceof Error ? e.message : 'That didn’t work.', code: 'other' }; } };
  const tab = (id: unknown): string => { const x = own(id).app.id; if (!to.tabs.has(x)) throw new Error('That isn’t a tab'); return x; };
  const wipePasswords = async () => {
    const n = to.keeper.vault.count;
    if (!(await sure(`Delete ${n === 1 ? 'the one password' : `all ${n} passwords`}?`, `They can’t be brought back.${to.sync.on ? ' They are deleted on your other computers too.' : ''} Your accounts on those sites aren’t touched.`, 'Delete all passwords'))) return false;
    to.keeper.wipe();
    return true;
  };

  type Adding = m.NewApp & { /** The name of a new identity for it */ fresh?: string };
  const as = ({ fresh, ...from }: Adding): m.NewApp => (typeof fresh === 'string' ? { ...from, login: who(null, fresh) } : from);

  return {
    ready: () => w.ready(),
    layout: (l: Layout) => w.layout(l),
    focusPage: () => w.focusPage(),
    behind: (near: unknown) => w.behind(near),

    // ---------- going somewhere ----------
    openApp(id: string) {
      const at = own(id);
      const now = m.workspaceOf(p());
      const was = m.active(now);
      if (was && was !== id) w.before = was;
      to.tabs.endPeek(w.profile);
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
      to.tabs.endPeek(w.profile);
      if (p().workspaces.some((x) => x.id === id)) p().open = id;
      done();
    },
    split(id: string) {
      const at = own(id);
      to.tabs.endPeek(w.profile);
      p().open = at.workspace.id;
      m.splitWith(at.workspace, id);
      done();
    },
    closeSide(side: number) {
      m.closeSide(m.workspaceOf(p()), Number(side));
      done();
    },
    /** The others of the split go, and the one that was used last stays */
    onlySide() {
      m.onlySide(m.workspaceOf(p()));
      done();
    },
    side(side: number) {
      const x = m.workspaceOf(p());
      if (m.shown(x)[side]) x.side = side;
      to.changed(true);
    },
    ratio(n: number, of?: 'low') {
      m.setRatio(m.workspaceOf(p()), Number(n), of === 'low' ? 'low' : 'ratio');
      to.changed(true);
    },

    // ---------- apps ----------
    addApp(from: Adding) {
      const url = addressFrom(String(from.url));
      if (!url) throw new Error('That is not a web address');
      const x = m.workspaceOf(p());
      const a = m.addApp(p(), x, { ...as(from), url, color: /^#[0-9a-f]{6}$/i.test(from.color) ? from.color : '#26323a' });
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
    changeApp(id: string, to_: Partial<Pick<m.SavedApp, 'name' | 'label' | 'sleep' | 'notify' | 'sound' | 'away' | 'art'>> & { css?: unknown; cssOff?: unknown }) {
      const a = own(id).app;
      if (to_.name !== undefined) a.name = m.cleanName(String(to_.name), a.name);
      if (to_.label !== undefined) a.label = m.cleanName(String(to_.label), '');
      if (m.SLEEPS.includes(to_.sleep as never)) a.sleep = to_.sleep!;
      if (['on', 'badge', 'off'].includes(to_.notify as string)) a.notify = to_.notify!;
      if (typeof to_.away === 'boolean') a.away = to_.away;
      if (to_.art === null || isArt(to_.art)) a.art = to_.art;
      if (to_.css !== undefined || to_.cssOff !== undefined) {
        const next = m.readCss({ css: to_.css ?? a.css, cssOff: to_.cssOff ?? a.cssOff });
        delete a.css;
        delete a.cssOff;
        Object.assign(a, next);
      }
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
      const others = m.loginUsers(s(), app.login).filter((a) => a.id !== id);
      let leave = false;
      if (m.isIdentity(p(), app.login)) {
        const same = others.some((a) => sameSite(a.url, app.url));
        const said = await which(`Remove ${called(app)}?`, `You stay signed in there as ${nameOf(app.login)}${same ? ', and so do the other apps of that site' : ', so you can add it again without signing in'}.`, same ? ['Remove'] : ['Remove', 'Remove and sign out']);
        if (said === null) return false;
        leave = said === 1;
      } else if (!(await sure(`Remove ${called(app)}?`, others.length ? 'Another app uses the same login, so that stays signed in.' : 'You are signed out of it on this computer. The account itself is not touched.', others.length ? 'Remove' : 'Sign out and remove'))) return false;
      to.sleep(id);
      const free = m.removeApp(s(), id);
      done();
      await to.drop(free ? [free] : [], [id]);
      if (leave) await to.leaveSite(app.login, app.url);
      return true;
    },
    /** Of the site, and not of whatever else the identity is signed in to */
    async signOut(id: string) {
      const { app } = own(id);
      const all = m.loginUsers(s(), app.login).filter((a) => a.id !== id);
      const named = m.isIdentity(p(), app.login);
      const others = (named ? all.filter((a) => sameSite(a.url, app.url)) : all).map(called);
      const too = others.length ? ` ${others.length === 1 ? 'This one is' : 'These are'} signed out too: ${others.join('; ')}.` : '';
      if (!(await sure(`Sign out of ${called(app)}?`, named ? `What ${hostOf(app.url)} kept on this computer for ${nameOf(app.login)} is deleted.${too} Other sites stay signed in, also an account of theirs that you signed in with.` : `Everything the site kept on this computer is deleted.${too}`, 'Sign out'))) return false;
      await (named ? to.leaveSite(app.login, app.url) : to.signOut(app.login));
      return true;
    },

    // ---------- identities ----------
    addIdentity(name: string, look: Partial<m.Identity> = {}) {
      const made = m.addIdentity(p(), String(name ?? ''), undefined, look);
      to.changed(true);
      return made.id;
    },
    /** The main one is the profile itself */
    changeIdentity(id: string, x: Partial<m.Identity>) {
      const it = id === m.mainLogin(w.profile) ? p() : p().identities.find((y) => y.id === id);
      if (!it) return;
      if (x.name !== undefined) it.name = m.cleanName(String(x.name), it.name);
      if (x.art === null || isArt(x.art)) it.art = x.art;
      if ('color' in it && isColor(x.color)) it.color = x.color;
      to.changed(true);
    },
    async removeIdentity(id: string) {
      const it = p().identities.find((y) => y.id === id);
      if (!it) return false;
      const n = m.loginUsers(s(), id).length;
      if (!(await sure(`Delete the identity ${it.name}?`, `It is signed out everywhere on this computer.${n ? ` Its ${count(n)} ${n === 1 ? 'stays and goes' : 'stay and go'} on as ${p().name}.` : ''} Your accounts aren’t touched.`, 'Delete identity'))) return false;
      for (const a of m.loginUsers(s(), id)) to.sleep(a.id);
      m.removeIdentity(p(), id);
      done();
      await to.drop([id], []);
      return true;
    },
    async leaveIdentity(id: string) {
      if (!m.isIdentity(p(), id)) return false;
      if (!(await sure(`Sign ${nameOf(id)} out of everything?`, `All that sites kept for this identity on this computer is deleted, also for the pages of tabs. ${m.loginUsers(s(), id).length ? 'Its apps stay, and ask you to sign in again.' : ''}`, 'Sign out everywhere'))) return false;
      await to.signOut(id);
      return true;
    },
    /** Gives an app another identity. With null it is a new one with that name */
    async appAs(id: string, login: string | null, name = '') {
      const { app } = own(id);
      if (to.isApart(id)) throw new Error('That isn’t an app');
      const alone = !m.isIdentity(p(), app.login);
      if (login === null && alone) {
        // What it has already gets a name, and nothing is lost
        m.addIdentity(p(), String(name) || app.label || app.name, app.login);
        to.changed(true);
        return true;
      }
      if (login !== null) who(login, '');
      if (login !== null && alone && m.loginUsers(s(), app.login).length === 1) {
        const there = m.loginUsers(s(), login).some((a) => sameSite(a.url, app.url));
        if (!(await sure(`Use ${called(app)} as ${nameOf(login)}?`, there ? `It then has the account that ${nameOf(login)} has on that site, and the login that is only its own is deleted. If this is another account, make it an identity instead.` : `Most sites stay signed in. Some, such as WhatsApp, ask you to sign in again. The login that is only its own is deleted.`, 'Use it'))) return false;
      }
      await to.become([id], who(login, String(name) || app.label || app.name));
      return true;
    },
    /** The identity that a workspace gives to what is new in it */
    async workspaceAs(id: string, login: string | null, name = '') {
      const x = place(id);
      if (login !== null) who(login, '');
      const now = login ?? m.usualLogin(p(), x);
      const others = x.apps.filter((a) => login === null || a.login !== now);
      const said = others.length ? await which(`Switch the apps in ${x.name} too?`, `${count(others.length)} there ${others.length === 1 ? 'has' : 'have'} another identity. Switched, ${others.length === 1 ? 'it is' : 'they are'} signed in to whatever the new one is signed in to.`, ['Switch them too', 'Only new apps']) : 1;
      if (said === null) return false;
      const next = who(login, String(name) || x.name);
      x.identity = next === m.mainLogin(w.profile) ? null : next;
      to.changed(true);
      if (said === 0) await to.become(others.map((a) => a.id), next);
      return true;
    },
    /** Puts the logins from before 0.10 where they belong: the main identity, or one of their own if there are two accounts */
    async sortLogins() {
      const { move, name } = m.sorted(p());
      if (!move.length && !name.length) return false;
      const detail = [move.length ? `${move.map(called).join('; ')}: ${move.length === 1 ? 'goes' : 'go'} to ${p().name}, and ${move.length === 1 ? 'shares' : 'share'} one login. Most sites stay signed in. Some, such as WhatsApp, ask you to sign in again.` : '', name.length ? `${name.map(called).join('; ')}: ${name.length === 1 ? 'is a second account, so it becomes an identity and stays' : 'are second accounts, so each becomes an identity and stays'} signed in.` : ''].filter(Boolean).join('\n\n');
      if (!(await sure('Let your apps share one login?', detail, 'Sort them out'))) return false;
      for (const a of name) m.addIdentity(p(), a.label || a.name, a.login);
      m.asked(s(), w.profile);
      await to.become(move.map((a) => a.id), m.mainLogin(w.profile));
      w.tell('toast', { text: 'Your apps are sorted out', detail: 'You find them under Identities' });
      return true;
    },
    sortLater() { m.asked(s(), w.profile); to.changed(true); },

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
    /** The page of ours where people tell us something, in their browser */
    tellUs(at: string) {
      const what = FEEDBACK.find((x) => x === at);
      if (what) to.browsers.outside(feedback(what, electron.getVersion(), process.platform));
    },
    /** Opens a form on GitHub that is filled in already. The person reads it, and sends it or not. */
    suggest(what: { name: string; url: string; category: string }) {
      const url = addressFrom(String(what.url));
      if (!url || !onTheWeb(url)) return false;
      const { origin, pathname } = new URL(url); // not what comes after: it may say who they are
      const name = m.cleanName(String(what.name), 'App');
      const q = new URLSearchParams({ template: 'new-app.yml', title: `New app: ${name}`, name, url: origin + pathname, category: m.cleanName(String(what.category), '') });
      to.browsers.outside(`${LINKS.issues}/new?${q}`);
      return true;
    },

    // ---------- small windows over the apps ----------
    float: (id: unknown, wish?: object) => w.floats.open(id, wish),
    sink: (id: unknown) => w.floats.end(id),

    // ---------- sleep ----------
    wake: (id: string) => void to.wake(own(id).app.id),
    sleep: (id: string) => to.doze(own(id).app.id),
    /** Without a window it goes on, and with the computer it starts */
    /** The video of that page in a small window on top, or back */
    async pip(id: string) {
      const x = page(own(id).app.id);
      if (x && !(await x.pip())) w.tell('toast', { text: 'There is no video to take out', detail: 'Play it first. Some sites don’t allow it' });
    },
    loads: () => to.downloads.list(w.profile),
    async load(how: unknown, id: unknown) {
      const x = to.downloads.one(w.profile, String(id));
      if (x && how === 'open' && isProgram(x.file) && !(await sure(`Open ${x.name}?`, `It can run as a program and do anything on this computer. It came from ${x.site || 'a site'}.`, 'Open it'))) return;
      if (x && how === 'trash' && !(await sure(`Delete ${x.name}?`, 'The file goes to the bin of this computer.', 'Delete'))) return;
      await to.downloads.act(w.profile, how, String(id), (login) => prepare(to, login));
    },
    /** Where downloads go. Without a word it asks, and null is the usual place */
    async folder(usual?: null) {
      if (usual !== null) {
        const { filePaths: [dir] } = await dialog.showOpenDialog(w.win, { title: 'Where downloads go', defaultPath: electron.getPath('downloads'), properties: ['openDirectory', 'createDirectory'], buttonLabel: 'Choose' });
        if (!dir) return;
        s().folder = dir;
      } else s().folder = null;
      const at = to.downloads.apply();
      if (s().folder && at !== s().folder) { s().folder = null; w.tell('toast', { text: 'Dockyard can’t write in that folder', detail: 'Downloads go to the usual one' }); }
      to.changed(true);
    },
    askWhere(on: unknown) { s().askWhere = on === true; to.changed(true); },
    askQuit(on: boolean) { s().askQuit = on === true; to.changed(true); },
    goOn: (on: boolean) => to.setBehind(on === true),
    startup(on: boolean) {
      if (!to.startup.set(on === true)) w.tell('toast', { text: 'The system didn’t allow it', detail: process.platform === 'darwin' ? 'Look in System Settings, General, Login Items' : 'Nothing was changed' });
      to.changed();
    },
    /** Whether an app that sleeps wakes as soon as somebody turns to it */
    wakes(on: boolean) {
      s().wakes = on === true;
      done();
    },
    sleepIdle: () => to.sleepIdle(w.profile),
    sleepAll(workspace: string) {
      const busy = to.sleepAll(place(workspace));
      if (busy) w.tell('toast', { text: busy === 1 ? 'One app stays awake' : `${busy} apps stay awake`, detail: 'In a call, with sound or a small video, or downloading' });
    },

    // ---------- the page ----------
    back: (id: string) => page(id)?.contents.navigationHistory.goBack(),
    forward: (id: string) => page(id)?.contents.navigationHistory.goForward(),
    reload(id: string, whole = false) {
      const x = page(id);
      if (!x) return void to.wake(id);
      x.again(whole);
    },
    /** There may be internet again: what couldn't be loaded without it is tried once more */
    online() {
      for (const id of [...m.appsOf(p()).map((a) => a.id), ...to.reads.of(w.profile), ...to.tabs.of(w.profile)]) { const x = to.pages.get(id); if (x?.offline && !x.loading) x.again(); }
    },
    stop: (id: string) => page(id)?.contents.stop(),
    home: (id: string) => void page(id)?.contents.loadURL(own(id).app.url).catch(() => {}),
    outside: (id: string) => to.browsers.outside(page(id)?.address ?? to.placeOf(own(id).app)),
    /** From the warning about a dangerous site */
    leaveDanger(id: string) { const { id: x } = own(id).app; if (page(x)?.leave() === false) { if (to.tabs.has(x)) to.tabs.close(x); else to.sleep(x); } },
    dareDanger: (id: string) => page(id)?.dare(),
    copyAddress(id: string) {
      clipboard.writeText(page(id)?.address ?? to.placeOf(own(id).app));
      w.tell('toast', { text: 'Address copied' });
    },
    find(id: string, text: string, forward = true, next = false) {
      if (text) page(id)?.contents.findInPage(String(text), { forward, findNext: !next });
      else page(id)?.contents.stopFindInPage('clearSelection');
    },
    // ---------- browser tabs ----------
    /** An address, or words to search for. With `at` it goes there in that tab, and else in a new one */
    go(text: string, how: { at?: string; secret?: boolean } = {}) {
      const url = goalOf(String(text).slice(0, 4000), s().browse.engine, s().me.engines);
      if (!url || !to.tabs.on) return null;
      if (how.at && !how.secret) { const id = tab(how.at); to.tabs.go(id, url); to.tabs.show(id); return id; }
      return to.tabs.open(w.profile, m.workspaceOf(p()).id, url, { secret: how.secret === true });
    },
    showTab: (id: string) => to.tabs.show(tab(id)),
    closeTab: (id: string) => to.tabs.close(tab(id)),
    keepPeek: () => to.tabs.keepPeek(w.profile),
    endPeek: () => to.tabs.endPeek(w.profile),
    /** All but one, or all, of the workspace that is open */
    closeTabs(but: string | null = null) { for (const id of to.tabs.of(w.profile, m.workspaceOf(p()).id)) if (id !== but) to.tabs.close(id); },
    reopenTab() { if (!to.tabs.again(w.profile)) w.tell('toast', { text: 'There is no closed tab to bring back' }); },
    keepTab(id: string, from: Adding) {
      const url = addressFrom(String(from.url));
      if (!url) throw new Error('That is not a web address');
      const { workspace } = own(tab(id));
      const made = to.tabs.keep(id, { ...as(from), url, color: /^#[0-9a-f]{6}$/i.test(from.color) ? from.color : '#26323a' });
      if (made) { m.openApp(workspace, made); done(); }
      return made;
    },
    tabAs: (id: string, login: string | null) => to.tabs.as(tab(id), login === null ? null : String(login)),
    browse: (x: unknown) => to.tabs.change(x),
    // ---------- what sites may do ----------
    allowed: () => to.asks.all(w.profile),
    allow: (login: unknown, site: unknown, what: unknown, yes: unknown) => to.asks.set(w.profile, String(login), String(site), String(what), typeof yes === 'boolean' ? yes : null),
    forgetAllowed: (site: unknown) => to.asks.forget(w.profile, typeof site === 'string' ? site : null),
    whereState: () => to.asks.here.state(),
    whereSettings: () => void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices'),
    answerSite: (id: unknown, text: unknown, quiet: unknown) => to.asks.answer(w.profile, String(id), text, quiet === true),
    // ---------- the browser of the computer ----------
    openLink: (id: unknown, how: unknown) => to.links.answer(String(id), (how ?? {}) as LinkAnswer),
    dropLink: (id: unknown) => to.links.drop(String(id)),
    links: (x: unknown) => to.links.change(x ?? {}),
    forgetSite: (site: unknown) => to.links.forget(String(site)),
    lookBrowser: () => to.browsers.look(),
    async beBrowser() { try { await to.browsers.become(); } catch { w.tell('toast', { text: 'That didn’t work', detail: 'Choose Dockyard in the settings of your computer, under default apps' }); } },
    freshDanger: () => to.danger.fresh(),
    visits: (text: string) => to.tabs.history.suggest(w.profile, String(text)).map(({ url, title }) => ({ url, title })),
    forgetVisit: (url: string) => to.tabs.history.forget(w.profile, String(url)),
    clearVisits: async () => {
      if (!(await sure('Forget the pages that you were on?', 'Dockyard no longer suggests them. Your tabs stay open, and so do your logins.', 'Forget them'))) return false;
      to.tabs.history.clear(w.profile);
      return true;
    },
    /** Everything that is written in this profile, for ⌘K */
    search: (text: string) => search({ profile: p(), docs: s().docs, contacts: s().contacts, events: s().events, notes: to.notes.filter((n) => m.appsOf(p()).some((a) => a.id === n.app)), visits: to.tabs.history.of(w.profile), off: s().off }, String(text).slice(0, 200)),

    // ---------- the lock ----------
    lock: () => to.locks.shut(w.profile),
    unlock: (text: string) => answer(async () => {
      const how = await to.locks.unlock(w.profile, String(text).slice(0, 200));
      if (how === 'recovery') w.tell('toast', { text: 'The lock is off', detail: 'Make another PIN under Profiles, Manage profiles' });
      return how;
    }),
    setLock: (text: string, minutes: number, now = '') => answer(async () => { if (String(text).length < LEAST) throw new Error(`At least ${LEAST} digits or letters.`); if (to.locks.has(w.profile)) await to.locks.off(w.profile, String(now)); return to.locks.set(w.profile, String(text).slice(0, 200), Number(minutes)); }),
    lockMinutes: (n: number) => to.locks.minutes(w.profile, Number(n)),
    endLock: (text: string) => answer(() => to.locks.off(w.profile, String(text).slice(0, 200))),

    // ---------- to read later ----------
    readLater(id: string) {
      if (s().off.includes('later')) return w.tell('toast', { text: 'Read later: turned off', detail: 'Turn it on again in Settings, Look, Top bar and tools' });
      const at = own(id);
      const x = page(id);
      if (x && !x.failed) to.reads.add(w, at.workspace, x.contents.getURL(), x.contents.getTitle());
      else to.reads.add(w, at.workspace, x?.address ?? to.placeOf(at.app), at.app.name);
    },
    addLater: (id: string, address: string) => to.reads.add(w, place(id), String(address)),
    /** Opens it in a tab, and tells which */
    read: (workspace: string, task: string) => to.reads.open(w.profile, place(workspace).id, String(task)),
    readDone(id: string, done: boolean) { own(id); to.reads.done(id, done === true); },
    closeRead(id: string) { own(id); if (to.reads.has(id)) to.sleep(id); },
    clearSearches: async () => {
      if (!(await sure('Clear what searches kept?', 'Searches have a login of their own, so that they aren’t tied to your accounts. Its cookies and storage are deleted on this computer. Your tabs, your apps and your identities stay.', 'Clear'))) return false;
      await to.reads.clear(w.profile);
      return true;
    },
    source: (id: string, how: string) => { const x = page(id); if (!x || x.failed) throw new Error('The page isn’t open'); return sourceOf(x.contents, how === 'now'); },

    // ---------- pictures of a page, and developer mode ----------
    async shot(id: string, whole: boolean) {
      const x = page(id);
      if (!x || x.failed) throw new Error('The page isn’t open');
      const { app } = own(id);
      return to.shots.take(w.profile, x, app.label ? `${app.name}, ${app.label}` : app.name, Boolean(whole));
    },
    record: (id: string | null) => { if (!to.state.off.includes('record')) to.recorder.open(typeof id === 'string' && !to.locks.is(w.profile) && own(id) ? id : null); },
    copyShot: (part: Part | null) => to.shots.copy(w.profile, part),
    readShot: (part: Part | null) => to.rooms.picture(to.shots.png(w.profile, part), 'words'),
    saveShot: (part: Part | null) => to.shots.save(w.profile, part),
    forgetShot: () => to.shots.forget(w.profile),
    news(on: boolean) { s().news = Boolean(on); to.changed(true); void to.news.ask(); },
    askNews: () => to.news.ask(true),
    update: () => void to.news.get(),
    updateNow: () => to.news.restart(),
    dev(on: boolean) {
      s().dev = Boolean(on);
      const line = Menu.getApplicationMenu()?.getMenuItemById('dev');
      if (line) line.checked = s().dev;
      if (!s().dev) for (const x of to.pages.values()) { x.contents.closeDevTools(); to.dev.end(x.contents); }
      to.changed(true);
    },
    inspect(id: string) {
      const x = page(id)?.contents;
      if (!x) return;
      if (!s().dev) this.dev(true);
      if (x.isDevToolsOpened()) x.closeDevTools();
      else x.openDevTools(page(id)!.sized ? { mode: 'detach' } : undefined); // docked, they would take room from a phone
    },
    /** What the page is to believe: see shared/devlook.ts */
    async devLook(id: string, x: unknown) {
      const p = page(id);
      if (p && s().dev) await to.dev.set(p.contents, x);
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

    // ---------- the tools that are screens ----------
    /** `fresh`: another one, beside those that are open */
    openTool(room: string, fresh = false) {
      const r = m.ROOMS.find((x) => x === room);
      if (r) { if (fresh) to.rooms.open(r); else to.rooms.go(r); }
    },
    showTool: (id: string) => to.rooms.show(String(id)),
    closeTool: (id: string) => to.rooms.close(String(id)),
    toolApart: (id: string) => to.rooms.apart(String(id)),
    toolBack: (id: string) => to.rooms.back(String(id)),
    board: () => to.rooms.open('draw'),
    docs: (id?: string) => (id ? to.rooms.doc(String(id)) : to.rooms.open('docs')),
    person: (id: string) => to.rooms.person(String(id)),
    // ---------- ads ----------
    ads(x: { on?: unknown; trackers?: unknown }) {
      const { ads } = s();
      if (typeof x.on === 'boolean') ads.on = x.on;
      if (typeof x.trackers === 'boolean') ads.trackers = x.trackers;
      to.ads.apply();
      to.changed(true);
    },
    /** Whether they are blocked in one app */
    adsFor(id: string, block: boolean) {
      own(id);
      const { ads } = s();
      ads.except = block ? ads.except.filter((x) => x !== id) : [...new Set([...ads.except, id])];
      to.changed(true);
      page(id)?.contents.reload();
    },
    adsFresh: () => to.ads.fresh(),
    /** Of the page that is in front, or of any other */
    seo(id?: string) {
      const x = id ? page(id) : null;
      const url = id ? x?.contents.getURL() || own(id).app.url : ''; // one that is only just loading has no address yet
      to.rooms.open('seo', { look: x && /^https?:/.test(url) ? { url, app: own(id!).app.name, partition: partition(own(id!).app.login) } : null });
    },
    preview(id?: string) {
      const url = id ? page(id)?.contents.getURL() || own(id).app.url : '';
      to.rooms.open('preview', { look: /^https?:/.test(url) ? { url, app: '', partition: '' } : null });
    },
    /** The form that was clicked last, or the only one there is */
    fill(id: string) { const x = page(id); if (x) void fill(to, x.contents, x.contents.focusedFrame, true); },
    /** On paper, or as a PDF. It opens with a picture of how it will be */
    print(id: string) {
      const x = page(id);
      if (!x || x.failed) return w.tell('toast', { text: 'The page isn’t open', detail: 'Wait until it is there, then print it' });
      to.rooms.open('print', { paper: { from: x.contents, name: x.contents.getTitle() || own(id).app.name } });
    },
    /** The icon of an app as a picture that can be put into another one. Without an app it is Dockyard's own */
    iconData(id: string | null) {
      const file = (name: string, type: string) => `data:image/${type};base64,${fs.readFileSync(path.join(import.meta.dirname, name)).toString('base64')}`;
      if (id === null) return file('icon.png', 'png');
      const { app } = own(id);
      const ours = iconOf(app.name, app.url);
      return app.art ?? (ours ? file(`icons/${ours}.webp`, 'webp') : to.icons.get(app.id));
    },
    copyText: (text: string) => clipboard.writeText(String(text).slice(0, 5_000_000)),
    copyPicture: (png: Uint8Array) => clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]),
    /** Something that a tool made, in the Downloads */
    async keepFile(name: string, kind: string, data: string | Uint8Array) {
      if (!['png', 'svg', 'csv', 'html', 'json', 'md', 'pdf', 'txt'].includes(kind) || !(typeof data === 'string' || data instanceof Uint8Array) || data.length > 100_000_000) throw new Error('That can’t be saved');
      const file = freeName(electron.getPath('downloads'), `${m.cleanName(String(name), 'Dockyard', 100)}.${kind}`);
      await fs.promises.writeFile(file, data);
      return file;
    },
    /** How a tool was left */
    kit: (tool: string) => s().kit[String(tool)] ?? null,
    saveKit(tool: string, what: unknown) {
      if (!/^[a-z]{2,12}$/.test(tool) || !small(what)) return;
      s().kit[tool] = what;
      to.store.save();
    },
    /** A page that Dockyard shows as a tree has a search of its own */
    findHere(id: string) {
      const x = page(id);
      if (!x?.viewing) return false;
      x.contents.focus();
      x.contents.send('page:find');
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
    /** With an identity, or null and the name of a new one */
    addWorkspace(name: string, login: string | null = m.mainLogin(w.profile), fresh = '', emblem: unknown = null) {
      const x = m.newWorkspace(m.cleanName(String(name ?? ''), 'New workspace'));
      const as_ = who(login, String(fresh) || x.name);
      x.identity = as_ === m.mainLogin(w.profile) ? null : as_;
      x.emblem = m.readEmblem(emblem);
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
    /** Null takes its icon away */
    workspaceIcon(id: string, emblem: unknown) {
      const x = p().workspaces.find((y) => y.id === id);
      if (x) x.emblem = m.readEmblem(emblem);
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
      if (x.apps.length && !(await sure(`Delete ${x.name}?`, `Its ${count(x.apps.length)} ${x.apps.length === 1 ? 'goes' : 'go'} with it. Your identities stay signed in where they are.`, 'Delete workspace'))) return false;
      const apps = x.apps.map((a) => a.id);
      for (const a of [...apps, ...to.tabs.of(w.profile, id)]) to.sleep(a);
      const free = m.removeWorkspace(s(), p(), id);
      to.tabs.tidy();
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
      x.emblem = from.emblem;
      p().workspaces.push(x);
      const main = m.mainLogin(w.profile);
      const logins = new Map<number, string>();
      for (const a of from.apps) {
        // Twice the same page means two accounts, and the second one is somebody else
        const twice = from.apps.some((b) => b.login !== a.login && logins.get(b.login) === main && samePage(a.url, b.url));
        const login = logins.get(a.login) ?? (twice && p().identities.length < m.MOST_IDENTITIES ? m.addIdentity(p(), a.label || a.name).id : main);
        const made = m.addApp(p(), x, { name: a.name, label: a.label, url: a.url, color: a.color, art: a.art, login });
        logins.set(a.login, login);
        Object.assign(made, { sleep: a.sleep, notify: a.notify, away: a.away });
      }
      x.open = x.apps[0]!.id;
      p().open = x.id;
      done();
    },
    async backup(password: string, logins: boolean, passwords = false) {
      if (String(password).length < SHORTEST) throw new Error('That password is too short');
      allOpen();
      const all = await seal(await pack(to, logins === true, passwords === true), String(password));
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
    // ---------- the one that makes itself ----------
    weeklyFolder: () => to.weekly.folder(w),
    weeklyStart: (password: string, logins: boolean, passwords: boolean) => answer(async () => {
      if (!w.folder) throw new Error('Choose a folder first.');
      allOpen();
      return to.weekly.start(w.folder, String(password), logins === true, passwords === true);
    }),
    weeklyNow: () => to.weekly.run(),
    weeklyStop: async () => { if (!(await sure('Stop the weekly backup?', 'The files that are there already stay, and open with their password.', 'Stop it'))) return false; to.weekly.stop(); return true; },
    weeklyChange: (x: { logins?: unknown; passwords?: unknown }) => to.weekly.change(x ?? {}),
    weeklyShow() { const f = to.weekly.last; if (f) shell.showItemInFolder(f); },
    weeklyLater: (never: boolean) => to.weekly.answered(never === true),
    restore() {
      const b = w.backup;
      if (!b) throw new Error('There is no backup open');
      const shut = to.locks.other(w.profile);
      if (shut) return { error: `${shut} is locked. Unlock it first, because a backup replaces every profile.` };
      // This window goes too, so it gets its answer first
      setImmediate(() => void to.restore(b).catch((e: unknown) => dialog.showErrorBox('The backup could not be brought back', process.env.DOCKYARD_TEST_SAYS && e instanceof Error ? e.stack ?? e.message : e instanceof Error ? e.message : String(e))));
      return true;
    },

    // ---------- profiles ----------
    openProfile: (id: string) => void to.openProfile(id),
    /** In a window of its own, from its name to its first apps */
    newProfile: () => to.fresh.open(),
    /** With no more than a name */
    addProfile(name: string) {
      const x = m.newProfile(m.cleanName(String(name ?? ''), 'New profile'), m.freeColor(s()));
      s().profiles.push(x);
      to.openProfile(x.id);
    },
    /** Its picture, or null for the first letter of its name */
    faceOf(id: string, art: string | null) {
      const x = to.locks.is(id) ? undefined : m.profileOf(s(), id);
      if (x && (art === null || isArt(art))) x.art = art;
      to.changed(true);
    },
    renameProfile(id: string, name: string) {
      const x = to.locks.is(id) ? undefined : m.profileOf(s(), id);
      if (x) x.name = m.cleanName(String(name), x.name);
      to.changed(true);
    },
    async removeProfile(id: string) {
      const x = m.profileOf(s(), id);
      if (!x || s().profiles.length === 1) return false;
      if (to.locks.is(id)) { w.tell('toast', { text: `${x.name} is locked`, detail: 'Unlock it in its window first' }); return false; }
      const apps = m.appsOf(x).map((a) => a.id);
      if (!(await sure(`Delete the profile ${x.name}?`, `${apps.length ? `Its ${count(apps.length)} go with it, and you are signed out of them on this computer.` : 'It has no apps.'}`, 'Delete profile'))) return false;
      for (const a of apps) to.sleep(a);
      const open = to.windows.get(id);
      const free = m.removeProfile(s(), id);
      if (to.windows.size === (open ? 1 : 0)) to.openProfile(s().profiles[0]!.id);
      open?.win.destroy();
      to.tabs.history.clear(id);
      to.downloads.forget(id);
      to.tabs.tidy();
      to.locks.tidy();
      to.changed(true);
      await to.drop(free, apps);
      return true;
    },
    /** A tool of the bar was used, so it stays there */
    used(pin: string) { if (Object.hasOwn(m.PINS, pin)) to.used(p(), pin as m.Pin); },
    /** What left the bar by itself goes back there */
    pinBack(pins: unknown) {
      const all = m.readLook({ pins }, p().look).pins.filter((x) => !p().look.pins.includes(x));
      for (const x of all) to.used(p(), x);
      p().look = { ...p().look, pins: [...p().look.pins, ...all] };
      to.changed(true);
    },
    look(change: Partial<m.Look>) {
      const had = p().look.pins;
      p().look = m.readLook(change, p().look);
      for (const x of p().look.pins) if (!had.includes(x)) to.used(p(), x);
      to.changed(true);
    },

    // ---------- Home and notes ----------
    // The window asks for these when it shows them, and keeps them itself while it does
    homeOf(id: string) {
      return { home: place(id).home, me: s().me };
    },
    /** `was` are the tasks that the window had before. Others may have come from another computer since */
    saveHome(id: string, change: unknown, was?: unknown) {
      const x = place(id);
      const next = readHome(change, x.home);
      if (next.tasks !== x.home.tasks && Array.isArray(was)) next.tasks = followed(readHome({ tasks: was }, x.home).tasks, next.tasks, x.home.tasks);
      const had = new Set(x.home.tasks.filter((t) => t.due).map((t) => t.id));
      const first = !s().behind && !s().kit.offered && next.tasks.some((t) => t.due && !t.done && !had.has(t.id));
      if (first) s().kit.offered = { behind: true };
      x.home = next;
      to.changed(true);
      to.reminders.look();
      to.rooms.timed();
      // Once: a reminder comes only while Dockyard runs
      return first ? 'offer' : null;
    },
    /** Done, or put off */
    due: (how: unknown, id: unknown) => to.reminders.act(how, String(id)),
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
    places: (q: string) => { const at = placeFrom(String(q)); return at ? [at] : to.online.places(String(q)); },
    async rates() {
      const old = s().kit.rates as Rates | undefined;
      const now = await to.online.rates(old?.of?.USD === 1 ? old : null);
      if (now && now !== old) { s().kit.rates = now; to.store.save(); }
      return now;
    },
    weather: () => { const { place: at } = s().me; return at && to.online.weather(at); },
    /** What is on, for Home: from the calendar, and from the links */
    events: async (from: number, until: number, again?: boolean) => {
      const own = s().off.includes('calendar') ? [] : s().events.flatMap((e) => happens(e, Number(from), Number(until))).map(({ mind: _, color: _1, ...h }) => h);
      const { all, bad } = await to.online.events(s().me.calendars, Number(from), Number(until), Boolean(again));
      return { all: [...own, ...all].sort((a, b) => a.from - b.from), bad };
    },
    /** Opens the calendar on a day, or at an event, or to write a new one */
    diary: (day: unknown, id?: unknown) => to.rooms.day(Number(day) || Date.now(), id === undefined ? null : String(id)),
    myPhotos: () => to.photos.small(),
    addPhoto: (data: string) => to.photos.add(data),
    removePhoto: (name: string) => to.photos.remove(String(name)),
    jotsOf: (id: string) => place(id).jots,
    /** `was` is what the window had before, as with the tasks */
    saveJots(id: string, all: unknown, was?: unknown) {
      const x = place(id);
      x.jots = followed(Array.isArray(was) ? readJots(was) : undefined, readJots(all), x.jots, bothTexts);
      to.store.save();
    },

    // ---------- Pomodoro and focus ----------
    pomodoro: () => ({ rules: s().pomodoro, days: s().days }),
    rules: (change: unknown) => to.timer.rules(change),
    timer(what: string) {
      if (what === 'toggle' || what === 'skip' || what === 'stop') to.timer[what]();
    },
    /** The plain timer */
    count(what: string, ms?: number, name?: string) {
      if (what === 'start') to.counter.start(Number(ms), String(name ?? ''));
      else if (what === 'more') to.counter.more(Number(ms));
      else if (what === 'toggle' || what === 'again' || what === 'stop') to.counter[what]();
    },
    watch: (what: unknown) => to.clock.watch(what),
    alarm: (how: unknown, what: unknown) => to.clock.alarm(how, what),
    focus: (on: boolean) => to.timer.focus(Boolean(on)),

    // ---------- games ----------
    games: () => s().games,
    saveGame(id: string, what: unknown) {
      if (!GAMES.includes(id as never) || !small(what)) return;
      s().games[id] = what;
      to.store.save();
    },

    // ---------- sync ----------
    syncLook: (url: string, trusted: string | null = null) => to.sync.answer(() => to.sync.look(String(url), trusted && String(trusted))),
    syncMake: (password: string, hint: string, computer: string) => to.sync.answer(() => { allOpen(); return given(to.sync.make(String(password), String(hint), String(computer))); }),
    syncEnter: (text: string) => to.sync.answer(() => to.sync.enter(String(text))),
    /** This window may go, so it gets its answer first */
    syncJoin: (how: string, computer: string, ownLayout: boolean) => to.sync.answer(async () => {
      allOpen();
      await to.sync.ready();
      setImmediate(() => { try { to.sync.join(how === 'replace' ? 'replace' : 'join', String(computer), ownLayout === true); } catch (e) { dialog.showErrorBox('It could not be connected', e instanceof Error ? e.message : String(e)); } });
      return true;
    }),
    syncState: () => to.sync.view(),
    /** How many there are here of each group that can go along */
    syncCounts: () => {
      const x = s();
      const spaces = x.profiles.flatMap((p) => p.workspaces);
      const of = (...all: readonly unknown[][]) => all.reduce((n, a) => n + a.length, 0);
      const own = (group: Group) => to.carried.filter((c) => c.group === group).reduce((n, c) => n + Object.keys(c.all()).length, 0);
      return {
        tasks: spaces.reduce((n, w) => n + w.home.tasks.length, 0), notes: spaces.reduce((n, w) => n + w.jots.length, 0), docs: x.docs.length, calendar: x.events.length, contacts: x.contacts.length, accounts: own('accounts'),
        business: of(x.bills, x.brands, x.clients, x.goods, x.moves, x.pays, x.costs), money: of(x.purses, x.entries, x.plans, x.limits, x.goals, x.puts), pass: to.keeper.vault.count, mail: own('mail'), ai: own('ai'), signs: x.signs.length,
      } satisfies Record<Group, number>;
    },
    syncGoes: (group: unknown, on: unknown) => to.sync.answer(async () => { await to.sync.goes(group, on === true); return true; }),
    syncNow: () => to.sync.run(),
    syncDevices: () => to.sync.devices(),
    syncRemoveDevice: (id: string) => to.sync.answer(async () => {
      const d = to.sync.devices().find((x) => x.id === id);
      if (!d || d.here || !(await sure(`Take ${d.name} off the list?`, 'It stops syncing, and needs your password to connect again. What is on it stays there. If you lost it, use “I lost a computer” instead: that makes a new key.', 'Take it off'))) return false;
      await to.sync.removeDevice(id);
      return true;
    }),
    syncPassword: (password: string, hint: string) => to.sync.answer(async () => { await to.sync.password(String(password), String(hint)); return true; }),
    syncRecovery: () => to.sync.answer(() => given(to.sync.recovery())),
    syncRenew: (password: string, hint: string) => to.sync.answer(() => given(to.sync.renew(String(password), String(hint)))),
    syncUnlock: (text: string) => to.sync.answer(async () => { await to.sync.unlock(String(text)); return true; }),
    syncAgain: () => to.sync.answer(async () => { await to.sync.again(); return true; }),
    syncMove: (url: string, trusted: string | null = null) => to.sync.answer(() => to.sync.move(String(url), trusted && String(trusted))),
    syncMigrate: (password: string, next: { password?: unknown; hint?: unknown } | null = null) => to.sync.answer(async () => {
      const x = await to.sync.migrate(String(password), next && { password: String(next.password ?? ''), hint: String(next.hint ?? '') });
      if (x.recovery) to.drawer.made();
      return x;
    }),
    syncFollow: () => to.sync.answer(async () => { await to.sync.follow(); return true; }),
    syncClearOld: () => to.sync.answer(async () => {
      const left = to.sync.waits;
      const who = left.length > 1 ? `${left.slice(0, -1).join(', ')} and ${left.at(-1)} haven’t` : `${left[0]} hasn’t`;
      if (!(await sure('Clear the old database?', `${left.length ? `${who} moved yet. What isn’t sent yet stays on that computer, but somebody has to type the new address there. ` : ''}Only what Dockyard keeps there is deleted. The new database has all of it.`, 'Clear it'))) return false;
      await to.sync.clearOld();
      return true;
    }),
    syncKeepOld: () => to.sync.keepOld(),
    syncChange: (x: { computer?: string; ownLayout?: boolean; ask?: boolean }) => to.sync.change(x ?? {}),
    mailTest: (raw: unknown, address: unknown) => to.mail.answer(() => to.mail.test(raw, address)),
    mailKeep: (raw: unknown) => to.mail.answer(() => { to.mail.keep(raw); to.changed(); return true; }),
    mailForget: (id: string) => to.mail.answer(() => { to.mail.forget(String(id)); to.changed(); return true; }),
    aiLook: (raw: unknown) => to.ai.answer(() => to.ai.look(raw)),
    aiKeep: (raw: unknown) => to.ai.answer(() => { to.ai.keep(raw); return true; }),
    aiPick: (maker: unknown) => to.ai.pick(maker),
    aiForget: (maker: unknown) => to.ai.forget(maker),
    aiLimit: (raw: unknown) => to.ai.limit(raw),
    aiMark: (raw: unknown) => to.ai.mark(raw),
    aiQuiet: (host: unknown, on: unknown) => to.ai.quiet(String(host), on === true),
    /** For the field that somebody was in when they opened ⌘K */
    aiHere: (id: string, wish: unknown) => { const p = page(id); if (p) to.desk.here(p.contents, wish); },
    aiFocus: () => w.ui.webContents.focus(),
    /** From words in ⌘K, after they were looked at */
    newEvent(raw: unknown): string | null {
      const x = raw as { text?: unknown; day?: unknown; time?: unknown; minutes?: unknown } | null;
      const from = `${String(x?.day)}T${typeof x?.time === 'string' ? x.time : '00:00'}`;
      if (!isWall(from)) return null;
      const all = typeof x?.time !== 'string';
      const end = new Date(new Date(from).getTime() + (Number(x?.minutes) || 60) * 60_000);
      const e = readEv({ id: newId(), title: String(x?.text ?? '').slice(0, 200), from, to: all ? from : wallOf(end), all, at: Date.now() });
      if (!e) return null;
      s().events = keepEv(s().events, e);
      to.changed(true);
      to.rooms.arrived();
      return e.id;
    },
    syncLeave: (wipe: boolean) => to.sync.answer(async () => {
      if (!(await (wipe === true ? sure('Delete your Dockyard from the database?', 'It can’t be brought back from there. Every computer keeps what it has now, and they no longer sync.', 'Delete it') : sure('Stop syncing on this computer?', 'Everything stays on this computer and in your database. You can connect again with the address and your password.', 'Stop syncing')))) return false;
      await to.sync.leave(wipe === true);
      return true;
    }),
    syncCopyAddress: () => to.sync.url && copyBriefly(to.sync.url),
    copySecret: (text: string) => copyBriefly(String(text)),
    saveRecovery(text: string, what?: string) {
      const code = codeOf(text);
      const f = keyFile(code, keyOfWhat(what), p().name, new Date());
      const file = freeName(electron.getPath('downloads'), f.name);
      fs.writeFileSync(file, f.text, { mode: 0o600 });
      w.tell('toast', { text: `${path.basename(file)} is in your Downloads`, detail: 'Click to show it', file });
    },
    /** To themselves, from an address that they set up. Only now: later Dockyard doesn't have it any more */
    mailRecovery: (text: string, what: string, from: unknown, address: unknown) => to.mail.answer(() => {
      const code = codeOf(text);
      if (!isMail(address)) throw new MailTrouble('That isn’t an email address.');
      return to.mail.send(from, { to: [address], ...keyLetter(code, keyOfWhat(what), p().name, new Date()) }, []);
    }),
    aiSide: (on: unknown) => { s().aiSide = on === true; to.changed(true); },
    /** Which page the small window of the AI is about. It is the one in front */
    aiAbout: (id: unknown) => w.floats.about(typeof id === 'string' ? id.slice(0, 60) : null),
    // An answer goes along when the AI is moved to the side, or back. It is never written down
    aiTalk: (x: unknown) => { w.moved = x; },
    aiTalked: () => { const x = w.moved; w.moved = null; return x ?? null; },
    keyAnswer: (how: unknown) => to.drawer.answered(how),
    keyAsks: (on: unknown) => to.drawer.asks(on === true),

    // ---------- passwords ----------
    passList: () => to.keeper.answer(() => to.keeper.list()),
    passOne: (id: string) => to.keeper.answer(() => to.keeper.one(String(id))),
    passCopy: (id: string, what: string, old = -1) => to.keeper.answer(() => { to.keeper.copy(String(id), what === 'user' ? 'user' : 'password', Number(old)); return true; }),
    passAdd: (x: { site?: unknown; login?: unknown; user?: unknown; password?: unknown; note?: unknown }) => to.keeper.answer(() => to.keeper.vault.add({ site: addressFrom(String(x.site ?? '')) ?? '', login: String(x.login ?? ''), user: String(x.user ?? '').trim(), password: String(x.password ?? ''), note: String(x.note ?? '') })),
    passChange: (id: string, x: Record<string, unknown>) => to.keeper.answer(() => {
      const text = (k: string) => (typeof x[k] === 'string' ? { [k]: k === 'site' ? (addressFrom(x[k]) ?? '') : x[k] } : {});
      to.keeper.vault.change(String(id), { ...text('site'), ...text('login'), ...text('user'), ...text('password'), ...text('note') });
      return true;
    }),
    passRemove: (id: string) => to.keeper.answer(async () => {
      const x = to.keeper.one(String(id));
      if (!(await sure(`Delete the password for ${siteName(x.site)}?`, `${x.user ? `It belongs to ${x.user}. ` : ''}Your account there isn’t touched.${to.sync.on ? ' It is deleted on your other computers too.' : ''}`, 'Delete it'))) return false;
      to.keeper.vault.remove(String(id));
      return true;
    }),
    passMade: (kind: string, length = 20) => to.keeper.made(kind === 'words' ? 'words' : 'characters', Math.round(Number(length)) || 20),
    passMake: (password: string, hint = '') => to.keeper.answer(() => given(to.keeper.make(String(password), String(hint)))),
    passUnlock: (text: string) => to.keeper.answer(() => to.keeper.unlock(String(text))),
    passUnlockOld: (text: string) => to.keeper.answer(async () => { if (!(await to.keeper.vault.unlockOld(String(text)))) throw new Error('None of them opens with that.'); return true; }),
    passLock: () => to.keeper.vault.lock(),
    passState: () => to.keeper.view(),
    passPassword: (password: string, hint = '') => to.keeper.answer(() => to.keeper.password(String(password), String(hint))),
    passRecovery: () => to.keeper.answer(() => given(to.keeper.recovery())),
    passRenew: (password: string) => to.keeper.answer(() => given(to.keeper.renew(String(password)))),
    passMinutes: (n: number) => to.keeper.vault.minutesTo(Number(n)),
    passNevers: () => to.keeper.vault.forgetNevers(),
    /** Fills the page that is in front, or shows what there is to choose from */
    passKey: (id: string) => to.keeper.key(own(id).app.id),
    passFill: (id: string, one: string) => to.keeper.answer(async () => { const p = page(id); if (p && !p.gone) await to.keeper.fill(p.contents, String(one)); return true; }),
    passAnswer: (id: string, yes: string, user?: string) => to.keeper.answer(() => to.keeper.answered(own(id).app.id, yes === 'save' ? 'save' : yes === 'never' ? 'never' : 'no', user)),
    passRead: (text: string, file = '') => to.keeper.answer(() => { const x = to.keeper.read(String(text).slice(0, 20_000_000), String(file)); if (!x) throw new Error('There are no passwords in that file. It has to be a CSV file from a browser or a password manager.'); return x; }),
    /** The file has all of them in the open, so it should go. Only that very file, and only after a yes */
    passBring: () => to.keeper.answer(async () => {
      const { n, path: file, text, only } = to.keeper.bringIn();
      const same = async () => path.isAbsolute(file) && (await fs.promises.readFile(file, 'utf8').catch(() => null))?.replace(/^\uFEFF/, '') === text.replace(/^\uFEFF/, '');
      const gone = (await same()) && (await sure('Delete the file that they came from?', `Everybody who gets it can read all the passwords in it. It is deleted at once, and doesn’t go to the bin.${only ? `\n\nIt still has ${only}. Those are only in the file.` : ''}\n\n${file}`, 'Delete the file')) && (await same()) && (await fs.promises.rm(file).then(() => true, () => false));
      return { n, gone };
    }),
    passTake: (password: string) => to.keeper.answer(() => to.keeper.takeOut(String(password), freeName(electron.getPath('downloads'), 'Dockyard passwords.csv'))),
    passWipe: (password: string) => to.keeper.answer(async () => {
      if (!(await to.keeper.vault.is(String(password)))) throw new Error('That isn’t the password.');
      return wipePasswords();
    }),
    /** Somebody forgot the password and has no recovery key. There is nothing else that they could do */
    passForget: () => to.keeper.answer(wipePasswords),
    passLost: async (back: boolean) => to.keeper.answer(async () => {
      if (back) to.keeper.vault.bringBack();
      else if (await sure(`Delete ${to.keeper.vault.deleted} passwords here too?`, 'They were deleted on another computer. After this they can’t be brought back.', 'Delete them')) to.keeper.vault.letGo();
      return true;
    }),
    /** The names of the logins, to say which one a password belongs to */
    passLogins: () => s().profiles.flatMap((x) => {
      const many = s().profiles.length > 1;
      const own = new Map(m.ownLogins(x).map((a) => [a.login, { login: a.login, name: called(a) }]));
      return [{ login: m.mainLogin(x.id), name: x.name }, ...x.identities.map((y) => ({ login: y.id, name: many ? `${y.name}, ${x.name}` : y.name })), ...own.values()];
    }),

    // ---------- the rest ----------
    /** Several at once, such as a group of them */
    tools(ids: unknown, on: boolean) { if (Array.isArray(ids)) for (const id of ids.slice(0, 60)) if (m.isTool(id)) this.tool(id, on === true); },
    toolsFirst() { if (!s().welcomed && s().off.length === 0) this.tools(Object.keys(m.TOOLS).filter((t) => !m.FIRST_TOOLS.includes(t as m.Tool)), false); },
    tool(id: string, on: boolean) {
      if (!m.isTool(id)) return;
      const had = m.offOf(s().off);
      s().off = on ? s().off.filter((x) => x !== id) : [...new Set([...s().off, id])];
      // The clock is there again with its parts, and a part brings the clock with it
      if (on && id === 'clock' && m.offOf(s().off).includes('clock')) s().off = s().off.filter((x) => x !== 'timer' && x !== 'count');
      if (on && (id === 'timer' || id === 'count')) s().off = [...new Set([...s().off.filter((x) => x !== 'clock'), ...had.filter((x) => x !== id && x !== 'clock' && (x === 'timer' || x === 'count'))])];
      if (id === 'ads') to.ads.apply();
      if (id === 'tabs' && !on) to.tabs.end();
      if ((id === 'count' || id === 'clock') && !on) to.counter.stop();
      if ((id === 'timer' || id === 'clock') && !on) { to.timer.stop(); to.timer.focus(false); }
      to.changed(true);
    },
    welcomed() {
      s().welcomed = true;
      to.changed(true);
    },
    /** `now`: without a question, for the tests */
    quit: (now?: string) => (now === 'now' ? electron.quit() : void to.leave.quit()),
    versions: () => ({ electron: process.versions.electron, chrome: process.versions.chrome }),
    dnd(on: boolean) {
      s().dnd = Boolean(on);
      to.changed(true);
    },
    clearNotes() {
      to.notes = to.notes.filter((n) => !to.mine(p(), n.app));
      to.changed();
    },
    pdf(file?: string) {
      if (file === undefined || (/\.pdf$/i.test(file) && to.downloads.holds(file))) to.rooms.open('pdf', file ? { file } : {});
    },
    /** The PDF or the picture that a page shows, in its tool. It is a copy: nothing goes back to the site */
    async editFile(id: string) {
      const x = page(own(id).app.id);
      const what = x?.shows;
      if (!x || !what || s().off.includes(what)) return;
      try {
        const file = await fileOf(x.contents);
        if (showsOf(file.type) !== what) throw new Error('The site sent something else');
        if (what === 'pdf') to.rooms.open('pdf', { data: { name: file.name, data: file.data } });
        else to.rooms.picture(file);
      } catch (e) {
        console.error(e);
        w.tell('toast', { text: `The ${what === 'pdf' ? 'PDF' : 'picture'} couldn’t be opened there`, detail: 'Download it, and open that one' });
      }
    },
    /** A file of data, from the Downloads. Any other is chosen in the window itself */
    data(file?: string) {
      if (file === undefined || (formatOf(String(file)) && to.downloads.holds(file))) to.rooms.open('data', file ? { file } : {});
    },
    // ---------- their storage ----------
    storageConnect: (raw: unknown) => answer(async () => { allOpen(); await to.files.connect(raw); return true; }),
    storageSite: (raw: unknown) => answer(async () => { allOpen(); await to.files.site(raw); return true; }),
    storageLeave: () => answer(async () => {
      allOpen();
      if (!(await sure('Disconnect the storage?', 'On your other computers too. The files stay in the storage, and the list of them stays here. Connect the same bucket again and they open as before.', 'Disconnect'))) return false;
      to.files.leave();
      return true;
    }),
    storageRoom: (bytes: unknown) => to.files.cloud.most(Number(bytes) || 0),
    attach: (of: unknown) => answer(() => to.files.attach(of, [])),
    unattach: (id: unknown) => to.files.bin([String(id)], true),
    storedFile: (id?: unknown) => (typeof id === 'string' ? to.files.show({ file: id }) : to.rooms.go('files')),
    linkFile: (file: string) => answer(async () => { if (!to.downloads.holds(file)) throw new Error('It isn’t there any more.'); await to.files.share({ path: path.resolve(String(file)) }, 'week'); return true; }),
    showFile(file: string) {
      if (to.downloads.holds(file)) shell.showItemInFolder(path.resolve(String(file)));
    },
  };
}
export type Actions = ReturnType<typeof actions>;
