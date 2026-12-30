// Pages to read later: each is a task with an address, and opens in a tab of its own that isn't an app

import type { WebContents } from 'electron';
import { linkFrom, linkName, type Task, withLink, withTask } from '../shared/home.ts';
import * as m from '../shared/model.ts';
import type { ReadView } from '../shared/view.ts';
import { hostOf, sameSite } from '../shared/web.ts';
import type { Dockyard } from './dockyard.ts';
import { clearLogin, popupsOf } from './page.ts';
import type { ProfileWindow } from './window.ts';

/** `app` is what the page is run as. It is in no workspace, and nothing of it is saved */
interface Read { profile: string; workspace: string; task: string; app: m.SavedApp }
/** More tabs than this are too many to find anything in, and each needs memory */
const MOST = 8;
/** Sites that no app belongs to have a login of their own, one for each profile */
export const readLogin = (profile: string) => `read${profile}`.slice(0, 32);

export class Reads {
  readonly #to: Dockyard;
  readonly #open = new Map<string, Read>();
  constructor(to: Dockyard) { this.#to = to; }

  has(id: string): boolean { return this.#open.has(id); }
  find(id: string): { profile: m.Profile; workspace: m.Workspace; app: m.SavedApp } | null {
    const r = this.#open.get(id);
    const profile = r && m.profileOf(this.#to.state, r.profile);
    return profile ? { profile, workspace: m.workspaceOf(profile, r.workspace), app: r.app } : null;
  }
  of(profile: string): string[] { return [...this.#open].filter(([, r]) => r.profile === profile).map(([id]) => id); }
  using(login: string): string[] { return [...this.#open].filter(([, r]) => r.app.login === login).map(([id]) => id); }
  /** The tab was closed */
  gone(id: string): void { if (this.#open.delete(id)) this.#to.icons.forget(id); }

  #task(r: Read): { home: m.Workspace['home']; task: Task } | null {
    const p = m.profileOf(this.#to.state, r.profile);
    for (const w of p?.workspaces ?? []) { const task = w.home.tasks.find((t) => t.id === r.task); if (task) return { home: w.home, task }; }
    return null;
  }

  /** From the menu of a page. It goes to the workspace that the page is in */
  keep(wc: WebContents, url: string, title: string): void {
    const page = this.#to.pageOf(wc);
    const at = page && this.#to.find(page.id);
    const w = page ? this.#to.windowOf(page.id) : this.#to.front(); // a window that a page opened has no app
    const p = at?.profile ?? (w && m.profileOf(this.#to.state, w.profile));
    if (w && p) this.add(w, at?.workspace ?? m.workspaceOf(p), url, title);
  }
  add(w: ProfileWindow, to: m.Workspace, address: string, title = ''): boolean {
    const url = linkFrom(address);
    if (!url) { w.tell('toast', { text: 'That can’t be read later', detail: 'It isn’t the address of a page' }); return false; }
    const made = { id: m.newId(), text: m.cleanName(title, linkName(url), 300), done: false, url };
    const next = withLink(to.home.tasks, made);
    if (!next) { w.tell('toast', to.home.tasks.some((t) => t.url === url && !t.done) ? { text: 'It is on your list already', detail: made.text } : { text: 'The list is full', detail: 'Clear what is done, then there is room' }); return false; }
    to.home.tasks = next;
    this.#to.changed(true);
    w.fresh();
    w.tell('toast', { text: 'Saved to read later', detail: made.text });
    return true;
  }

  /** Opens it in a tab, or says which one it is in already */
  open(profile: string, workspace: string, task: string): string | null {
    const p = m.profileOf(this.#to.state, profile);
    const w = p?.workspaces.find((x) => x.id === workspace);
    const t = w?.home.tasks.find((x) => x.id === task);
    if (!p || !w || !t?.url) return null;
    const id = `r${t.id}`;
    if (this.#open.has(id)) return id;
    const { url } = t;
    // Somebody who is signed in to a site can read it as they do there
    const same = [...w.apps, ...m.appsOf(p)].find((a) => sameSite(a.url, url));
    this.#open.set(id, { profile, workspace, task, app: { id, name: t.text, label: '', url, color: '#26323a', login: same?.login ?? readLogin(profile), sleep: 0, notify: 'off', sound: true, zoom: 0, away: false, art: null } });
    const all = this.of(profile);
    if (all.length > MOST) { const old = all.find((x) => x !== id && !this.#to.inView(x)); if (old) this.#to.sleep(old); }
    if (!this.#to.wake(id)) { this.gone(id); return null; }
    return id;
  }
  /** It was read, or it wasn't after all */
  done(id: string, done: boolean): void {
    const r = this.#open.get(id);
    const at = r && this.#task(r);
    if (!at) return;
    const rest = at.home.tasks.filter((t) => t !== at.task);
    at.home.tasks = done ? [...rest, { ...at.task, done }] : withTask(rest, { ...at.task, done });
    this.#to.changed(true);
    this.#to.windowOf(id)?.fresh();
  }
  /** What was only an address gets the name of the page */
  titled(id: string, title: string): void {
    const r = this.#open.get(id);
    const name = m.cleanName(title, '', 300);
    if (!r || !name || name === r.app.name) return;
    r.app.name = name;
    const at = this.#task(r);
    if (at?.task.url && at.task.text === linkName(at.task.url) && name !== hostOf(at.task.url)) {
      at.home.tasks = at.home.tasks.map((t) => (t === at.task ? { ...t, text: name } : t));
      this.#to.store.save();
      this.#to.windowOf(id)?.fresh();
    }
    this.#to.changed();
  }

  /** Forgets what sites kept that were only read */
  async clear(profile: string): Promise<void> {
    const login = readLogin(profile);
    for (const id of this.using(login)) this.#to.sleep(id);
    for (const w of popupsOf(login)) w.destroy();
    this.#to.forgetAnswers(login);
    await clearLogin(login);
    this.#to.changed(true);
  }

  view(profile: string, app: (a: m.SavedApp) => Omit<ReadView, 'task' | 'workspace' | 'done'>): ReadView[] {
    return this.of(profile).map((id) => { const r = this.#open.get(id)!; return { ...app(r.app), task: r.task, workspace: r.workspace, done: this.#task(r)?.task.done ?? true }; });
  }
}
