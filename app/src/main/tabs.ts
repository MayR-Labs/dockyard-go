// Browser tabs. Each is in a workspace, under its apps, and is run as an app that nobody added

import type { WebContents } from 'electron';
import { linkName } from '../shared/home.ts';
import * as m from '../shared/model.ts';
import { isPage, isSearch, MOST_TABS, readBrowse, type SavedTab, searchFor } from '../shared/tabs.ts';
import type { AppView, TabView } from '../shared/view.ts';
import { sameSite } from '../shared/web.ts';
import type { Dockyard } from './dockyard.ts';
import { History } from './history.ts';
import { clearLogin, openerOf, popupsOf } from './page.ts';

interface Tab {
  profile: string;
  workspace: string;
  at: number;
  /** Nothing of it is kept anywhere */
  secret: boolean;
  /** The page that it was opened from. That comes back when it closes */
  from: string | null;
  /** Only a look at a link, over the page that it was on. It is in no list, and goes when somebody turns to something else */
  peek: boolean;
  app: m.SavedApp;
}
/** Where a link that is clicked on a page goes */
export interface Place { profile: string; workspace: string; login: string; secret: boolean; from: string | null; address: string }
interface How { login?: string; secret?: boolean; behind?: boolean; from?: string | null; name?: string; peek?: boolean }

const DAY = 86_400_000;

export class Tabs {
  readonly #to: Dockyard;
  readonly #all = new Map<string, Tab>();
  readonly history: History;
  /** Those that were closed, the last one at the end. For as long as Dockyard runs */
  #closed: { profile: string; workspace: string; url: string; name: string; login: string }[] = [];
  /** Which private login is in use. After its last tab there is another one */
  #n = 1;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.history = new History(dir, () => this.on && to.state.browse.history);
  }
  get on(): boolean { return !this.#to.state.off.includes('tabs'); }

  /** Those that were open when Dockyard ended. They sleep until somebody looks */
  load(): void {
    for (const p of this.#to.state.profiles) for (const w of p.workspaces) for (const t of this.#to.state.tabs[w.id] ?? []) this.#all.set(t.id, { profile: p.id, workspace: w.id, at: t.at, secret: false, from: null, peek: false, app: asApp(t.id, t.name, t.url, t.login || this.#pick(p, w, t.url)) });
    this.old();
  }
  #write(): void {
    const all: Record<string, SavedTab[]> = {};
    for (const [id, t] of this.#all) if (!t.secret && !t.peek) (all[t.workspace] ??= []).push({ id, url: t.app.url, name: t.app.name, login: t.app.login, at: t.at });
    this.#to.state.tabs = all;
    this.#to.changed(true);
  }

  has(id: string): boolean { return this.#all.has(id); }
  secret(id: string): boolean { return this.#all.get(id)?.secret ?? false; }
  find(id: string): { profile: m.Profile; workspace: m.Workspace; app: m.SavedApp } | null {
    const t = this.#all.get(id);
    const profile = t && m.profileOf(this.#to.state, t.profile);
    return profile ? { profile, workspace: m.workspaceOf(profile, t.workspace), app: t.app } : null;
  }
  of(profile: string, workspace?: string): string[] { return [...this.#all].filter(([, t]) => !t.peek && t.profile === profile && (!workspace || t.workspace === workspace)).map(([id]) => id); }
  using(login: string): string[] { return [...this.#all].filter(([, t]) => t.app.login === login).map(([id]) => id); }

  // ---------- which login ----------

  #private(profile: string): string { return `private:${profile}:${this.#n}`; }
  /** Whether it can still be used here */
  fits(p: m.Profile, login: string): boolean { return m.isIdentity(p, login) || login === m.searchLogin(p.id) || m.appsOf(p).some((a) => a.login === login); }
  /**
   * The one of an app of the same site, if there is one, and else the identity that somebody is at that moment.
   * `near` is the page that the link was on: of two accounts, that one goes on
   */
  #pick(p: m.Profile, w: m.Workspace, url: string, near?: { login: string; address: string }): string {
    if (isSearch(url)) return m.searchLogin(p.id);
    if (near?.login === m.searchLogin(p.id)) near = undefined;
    if (near && sameSite(near.address, url)) return near.login;
    const now = near && m.isIdentity(p, near.login) ? near.login : m.usualLogin(p, w);
    const same = [...w.apps, ...m.appsOf(p)].filter((a) => sameSite(a.url, url));
    return (same.find((a) => a.login === now) ?? same[0])?.login ?? now;
  }

  // ---------- opening ----------

  /** Where links of this page open. Null: they are for the browser */
  place(wc: WebContents): Place | null {
    const at = this.on ? this.placeOf(wc) : null;
    return at && (this.has(at.from ?? '') || this.#to.state.browse.links === 'here') ? at : null;
  }
  placeOf(wc: WebContents): Place | null {
    // A window that a page opened goes with that page
    const page = this.#to.pageOf(openerOf(wc)) ?? [...this.#to.pages.values()].find((p) => !p.gone && p.contents.session === wc.session);
    const at = page && this.#to.find(page.id);
    return at ? { profile: at.profile.id, workspace: at.workspace.id, login: at.app.login, secret: this.secret(page.id), from: page.id, address: page.address } : null;
  }
  follow(at: Place, url: string, behind = false, secret = at.secret): string | null {
    const p = m.profileOf(this.#to.state, at.profile);
    const w = p?.workspaces.find((x) => x.id === at.workspace);
    if (!p || !w) return null;
    return this.open(at.profile, at.workspace, url, { behind, secret, from: at.from, ...(secret ? {} : { login: this.#pick(p, w, url, at) }) });
  }
  /** Opens a link over the page that it is on. There is one at a time */
  peek(at: Place, url: string): void {
    const p = m.profileOf(this.#to.state, at.profile);
    const w = p?.workspaces.find((x) => x.id === at.workspace);
    if (!p || !w || !this.on || !isPage(url) || p.open !== w.id) return;
    const was = this.peekOf(p.id);
    this.open(p.id, w.id, url, { peek: true, behind: true, secret: at.secret, from: was && at.from === was ? this.#all.get(was)!.from : at.from, ...(at.secret ? {} : { login: this.#pick(p, w, url, at) }) });
    if (was) this.close(was);
    this.#to.changed();
  }
  peekOf(profile: string): string | null { return [...this.#all].findLast(([, t]) => t.peek && t.profile === profile)?.[0] ?? null; }
  endPeek(profile: string): void { const id = this.peekOf(profile); if (id) this.close(id); }
  /** It becomes a tab, as it is */
  keepPeek(profile: string): void {
    const id = this.peekOf(profile);
    if (!id) return;
    this.#all.get(id)!.peek = false;
    this.show(id);
  }
  search(wc: WebContents, text: string): void {
    const at = this.placeOf(wc);
    if (at) this.follow(at, searchFor(text.slice(0, 1000), this.#to.state.browse.engine, this.#to.state.me.engines));
  }

  open(profile: string, workspace: string, url: string, how: How = {}): string | null {
    const id = this.#add(profile, workspace, url, how);
    if (!id) return null;
    if (!this.#to.wake(id)) { this.#all.delete(id); this.#write(); return null; }
    if (!how.behind) this.show(id);
    return id;
  }
  /** The page is there already: another one of the same site made it, and the two may talk */
  adopt(at: Place, url: string, wc: WebContents | undefined, behind: boolean): WebContents {
    const id = this.#add(at.profile, at.workspace, /^https?:/.test(url) ? url : at.address, { login: at.login, secret: at.secret, from: at.from })!;
    const page = this.#to.wake(id, wc);
    if (!page) throw new Error('There is no window for it');
    if (!behind) this.show(id);
    return page.contents;
  }
  #add(profile: string, workspace: string, url: string, how: How): string | null {
    const p = m.profileOf(this.#to.state, profile);
    const w = p?.workspaces.find((x) => x.id === workspace);
    if (!p || !w || !isPage(url)) return null;
    const there = this.of(profile, workspace);
    if (there.length >= MOST_TABS) { const oldest = there.filter((x) => !this.#to.inView(x)).sort((a, b) => this.#all.get(a)!.at - this.#all.get(b)!.at)[0]; if (oldest) this.close(oldest); }
    const id = `t${m.newId()}`;
    this.#all.set(id, { profile, workspace, at: Date.now(), secret: how.secret === true, from: how.from ?? null, peek: how.peek === true, app: asApp(id, m.cleanName(how.name ?? '', linkName(url), 200), url, how.secret ? this.#private(profile) : (how.login ?? this.#pick(p, w, url))) });
    this.#write();
    return id;
  }

  /** Puts it in front, in its window */
  show(id: string): void {
    const t = this.#all.get(id);
    const at = this.find(id);
    if (!t || !at) return;
    this.endPeek(t.profile);
    at.profile.open = at.workspace.id;
    t.at = Date.now();
    this.#to.wake(id);
    this.#write();
    this.#to.windowOf(id)?.tell('show', id);
  }
  /** Goes to another address in the same tab. If that belongs to another login, the tab gets it */
  go(id: string, url: string): void {
    const t = this.#all.get(id);
    const at = this.find(id);
    if (!t || !at || !isPage(url)) return;
    const login = t.secret ? t.app.login : this.#pick(at.profile, at.workspace, url);
    if (login !== t.app.login) return this.#anew(id, url, login);
    const page = this.#to.wake(id);
    page?.contents.loadURL(url).catch(() => {});
  }
  /** From a page of results to what was found: that is another site, and may be one that has a login here. Says whether it did */
  leaves(id: string, from: string, url: string): boolean {
    const t = this.#all.get(id);
    const at = this.find(id);
    if (!t || !at || t.secret || !isSearch(from) || !isPage(url) || sameSite(from, url)) return false;
    const login = this.#pick(at.profile, at.workspace, url);
    if (login === t.app.login) return false;
    this.open(t.profile, t.workspace, url, { login, from: id });
    return true;
  }
  /** The same page as somebody else */
  as(id: string, login: string | null): void {
    const t = this.#all.get(id);
    if (!t || t.secret) return;
    const next = login ?? m.mainLogin(t.profile);
    if (!this.fits(m.profileOf(this.#to.state, t.profile)!, next)) return;
    if (next !== t.app.login) this.#anew(id, t.app.url, next);
  }
  #anew(id: string, url: string, login: string): void {
    const t = this.#all.get(id)!;
    this.#to.sleep(id);
    t.app = { ...t.app, url, login };
    this.#to.wake(id);
    this.#write();
  }

  // ---------- while it is open ----------

  /** It is at another address now */
  moved(id: string, url: string): void {
    const t = this.#all.get(id);
    if (!t || !isPage(url) || url === t.app.url) { if (t && !t.secret && isPage(url)) this.history.visit(t.profile, url); return; }
    t.app.url = url;
    t.at = Date.now();
    if (!t.secret) this.history.visit(t.profile, url);
    this.#write();
  }
  titled(id: string, title: string, url: string): void {
    const t = this.#all.get(id);
    const name = m.cleanName(title, '', 200);
    if (!t || !name) return;
    if (!t.secret) this.history.titled(t.profile, url, name);
    if (name === t.app.name) return;
    t.app.name = name;
    this.#write();
  }
  /** Somebody looks at it */
  seen(id: string): void {
    const t = this.#all.get(id);
    if (!t || Date.now() - t.at < 60_000) return;
    t.at = Date.now();
    this.#write();
  }

  // ---------- closing ----------

  close(id: string): void {
    const t = this.#all.get(id);
    if (!t) return;
    if (!t.secret && !t.peek) this.#closed = [...this.#closed, { profile: t.profile, workspace: t.workspace, url: t.app.url, name: t.app.name, login: t.app.login }].slice(-25);
    const front = this.#to.inView(id);
    this.#to.sleep(id);
    this.#all.delete(id);
    this.#to.icons.forget(id);
    this.#write();
    if (t.secret && !this.using(t.app.login).length) this.#wipe(t.app.login);
    if (front && !t.peek && t.from && this.has(t.from)) this.show(t.from);
  }
  /** Nothing of the private ones stays, and the next one starts anew */
  #wipe(login: string): void {
    this.#n++;
    for (const w of popupsOf(login)) w.destroy();
    this.#to.forgetAnswers(login);
    void clearLogin(login);
  }
  /** The window of a profile closes. Its tabs stay for the next time, but not the private ones */
  left(profile: string): void { this.endPeek(profile); for (const id of this.of(profile)) if (this.secret(id)) this.close(id); else this.#to.sleep(id); }
  /** Brings back the one that was closed last */
  again(profile: string): boolean {
    const i = this.#closed.findLastIndex((c) => c.profile === profile);
    const [c] = i < 0 ? [] : this.#closed.splice(i, 1);
    const p = m.profileOf(this.#to.state, profile);
    if (!c || !p) return false;
    // Its login may be gone by now
    const login = this.fits(p, c.login) ? { login: c.login } : {};
    return this.open(profile, m.workspaceOf(p, c.workspace).id, c.url, { name: c.name, ...login }) !== null;
  }
  /** Those that nobody looked at for so long */
  old(): void {
    const { days } = this.#to.state.browse;
    if (!days) return;
    for (const [id, t] of [...this.#all]) if (Date.now() - t.at > days * DAY && !this.#to.inView(id) && !this.#to.pages.get(id)?.busy) this.close(id);
  }
  /** After workspaces, profiles or logins went */
  tidy(): void {
    const { state } = this.#to;
    let some = false;
    for (const [id, t] of [...this.#all]) {
      const p = m.profileOf(state, t.profile);
      const w = p?.workspaces.find((x) => x.id === t.workspace);
      if (!p || !w) {
        some = true;
        const page = this.#to.pages.get(id);
        if (p) this.#to.sleep(id);
        else if (page) { this.#to.pages.delete(id); page.close(); } // its window goes too
        this.#all.delete(id);
        this.#to.icons.forget(id);
        if (t.secret && !this.using(t.app.login).length) this.#wipe(t.app.login);
      } else if (!t.secret && !this.fits(p, t.app.login)) {
        some = true;
        this.#to.sleep(id);
        t.app = { ...t.app, login: this.#pick(p, w, t.app.url) };
      }
    }
    this.#closed = this.#closed.filter((c) => m.profileOf(state, c.profile));
    if (some) this.#write();
  }
  /** The tool is turned off */
  end(): void { for (const id of [...this.#all.keys()]) this.close(id); }

  // ---------- the rest ----------

  change(raw: unknown): void { this.#to.state.browse = readBrowse(raw, this.#to.state.browse); this.old(); this.#to.changed(true); }

  /** Makes an app of a tab. It keeps the identity of the tab, unless another one was chosen, so that somebody who signed in there stays signed in */
  keep(id: string, from: m.NewApp): string | null {
    const t = this.#all.get(id);
    const at = this.find(id);
    if (!t || !at || t.secret) return null;
    const made = m.addApp(at.profile, at.workspace, { ...from, login: from.login ?? (t.app.login === m.searchLogin(t.profile) ? m.usualLogin(at.profile, at.workspace) : t.app.login) });
    this.close(id);
    return made.id;
  }

  viewPeek(workspace: string, app: (a: m.SavedApp) => AppView): TabView | null {
    const t = [...this.#all.values()].findLast((x) => x.peek && x.workspace === workspace);
    return t ? { ...app(t.app), secret: t.secret } : null;
  }
  view(workspace: string, app: (a: m.SavedApp) => AppView): TabView[] {
    return [...this.#all].filter(([, t]) => t.workspace === workspace && !t.peek).map(([, t]) => ({ ...app(t.app), secret: t.secret }));
  }
}

const asApp = (id: string, name: string, url: string, login: string): m.SavedApp => ({ id, name, label: '', url, color: '#26323a', login, sleep: 15, notify: 'off', sound: true, zoom: 0, away: false, art: null });
