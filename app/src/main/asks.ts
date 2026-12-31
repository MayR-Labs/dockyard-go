// What pages ask of the person: words for a prompt, where they are, and whether they may do something

import type { WebContents } from 'electron';
import { answerKey, isWhat, MAY, originOf, readAnswers, said, type Said } from '../shared/allow.ts';
import * as m from '../shared/model.ts';
import { newId } from '../shared/read.ts';
import type { AllowedView, SiteAsk } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import type { Dockyard } from './dockyard.ts';
import { Here } from './here.ts';
import { openerOf } from './page.ts';

interface Open { profile: string; wc: WebContents; ask: SiteAsk; done: (x: string | null) => void }
/** Where somebody is, as a site is told. `engine`: the browser may find out by itself */
export type Where = { lat: number; lon: number; near: number } | 'no' | 'none' | 'engine';
/** A town, and not a street. In metres */
const NEAR = 10_000;
const LONG = 5000;

export class Asks {
  readonly #to: Dockyard;
  readonly #open: Open[] = [];
  /** How often a page asked for words since it was loaded. One that doesn't stop can be told to */
  readonly #times = new WeakMap<WebContents, number>();
  readonly #quiet = new WeakSet<WebContents>();
  readonly #heard = new WeakSet<WebContents>();

  readonly here = new Here();

  constructor(to: Dockyard) { this.#to = to; }

  view(profile: string): SiteAsk | null { return this.#open.find((x) => x.profile === profile)?.ask ?? null; }
  answer(profile: string, id: string, text: unknown, quiet: boolean): void {
    const x = this.#open.find((o) => o.profile === profile && o.ask.id === id);
    if (!x) return;
    if (quiet) this.#quiet.add(x.wc);
    x.done(typeof text === 'string' ? text : null);
  }
  /** The page is gone, or another one is in its place */
  gone(wc: WebContents): void { for (const x of [...this.#open]) if (x.wc === wc) x.done(null); }

  /** Puts a question in the window of the page, and waits */
  #put(wc: WebContents, what: Omit<SiteAsk, 'id' | 'host'>): Promise<string | null> {
    const page = this.#to.pageOf(wc) ?? this.#to.pageOf(openerOf(wc));
    const at = page && this.#to.find(page.id);
    const w = page && this.#to.windowOf(page.id);
    // A page that nobody looks at gets no answer, as if it was closed
    if (!at || !w || this.#to.locks.is(at.profile.id) || !this.#to.inView(page.id)) return Promise.resolve(null);
    this.#hear(wc);
    return new Promise((yes) => {
      const x: Open = { profile: at.profile.id, wc, ask: { ...what, id: newId(), host: hostOf(wc.getURL()) }, done: (text) => {
        const i = this.#open.indexOf(x);
        if (i < 0) return;
        this.#open.splice(i, 1);
        this.#to.changed();
        // A window that the page opened was in front
        if (page.contents !== wc && !wc.isDestroyed()) wc.focus();
        yes(text);
      } };
      this.#open.push(x);
      if (page.contents !== wc) w.win.focus();
      this.#to.changed();
    });
  }
  #hear(wc: WebContents): void {
    if (this.#heard.has(wc)) return;
    this.#heard.add(wc);
    wc.once('destroyed', () => this.gone(wc));
    wc.on('did-navigate', () => { this.#times.delete(wc); this.#quiet.delete(wc); this.gone(wc); });
  }

  /** window.prompt, which the engine doesn't have */
  async words(wc: WebContents, message: unknown, value: unknown): Promise<string | null> {
    if (this.#quiet.has(wc)) return null;
    const n = (this.#times.get(wc) ?? 0) + 1;
    this.#times.set(wc, n);
    return this.#put(wc, { kind: 'words', message: String(message ?? '').slice(0, LONG), value: String(value ?? '').slice(0, LONG), often: n > 2 });
  }

  /** The town for sites, or else the one of the weather */
  get #town() { return this.#to.state.browse.town ?? this.#to.state.me.place; }

  /**
   * Where somebody is, once they allowed it. A Mac is asked itself, because the engine never asks it. Elsewhere the engine
   * finds out, and `again` is when it couldn't. A town is there for those who would rather say only that, and for when nothing else works.
   */
  async where(wc: WebContents, again = false): Promise<Where> {
    const at = this.#to.tabs.placeOf(wc);
    const site = originOf(wc.getURL());
    if (!at || !site) return 'no';
    const mac = process.platform === 'darwin';
    const here = this.#to.state.browse.where === 'here';
    const town = this.#town;
    if (!(await this.#to.ask(wc, [answerKey(at.login, site, 'geolocation')], `${hostOf(site)} wants to ${MAY.geolocation[1]}`, here ? `It is told where this ${mac ? 'Mac' : 'computer'} is.` : town ? `It is told the town that you chose: ${town.name}.` : 'If you allow it, you choose the town that it is told.'))) return 'no';
    let why = '';
    if (here && !mac && !again) return 'engine';
    if (here && mac) {
      const x = await this.here.find();
      if (x.is === 'yes') return { lat: x.lat, lon: x.lon, near: x.near };
      why = x.is;
    } else if (here) why = 'lost';
    if (!this.#town) await this.#put(wc, { kind: 'place', message: why, value: '', often: false });
    const p = this.#town;
    return p ? { lat: p.lat, lon: p.lon, near: NEAR } : 'none';
  }

  /** What was answered to the page. An app may notify from the start, and has a setting for that */
  said(wc: WebContents, what: string): Said {
    const at = this.#to.tabs.placeOf(wc);
    const site = originOf(wc.getURL());
    if (!at?.from || !site || !isWhat(what)) return 'denied';
    if (what === 'notifications' && !this.#to.tabs.has(at.from)) return this.#to.isApart(at.from) ? 'denied' : 'granted';
    return said(this.#to.answers(at.login)[answerKey(at.login, site, what)]);
  }
  async notify(wc: WebContents): Promise<Said> {
    const now = this.said(wc, 'notifications');
    const at = this.#to.tabs.placeOf(wc);
    if (now !== 'prompt' || !at) return now;
    const site = originOf(wc.getURL());
    await this.#to.ask(wc, [answerKey(at.login, site, 'notifications')], `${hostOf(site)} wants to ${MAY.notifications[1]}`, 'They come while its tab is open.');
    return this.said(wc, 'notifications');
  }

  // ---------- all of them ----------

  #mine(profile: string, login: string): boolean {
    const p = m.profileOf(this.#to.state, profile);
    return Boolean(p) && (this.#to.tabs.fits(p!, login) || this.#to.tabs.using(login).some((id) => this.#to.tabs.find(id)?.profile.id === profile));
  }
  #books(profile: string): Record<string, boolean>[] {
    const secret = this.#to.tabs.of(profile).find((id) => this.#to.tabs.secret(id));
    return [this.#to.state.allowed, ...(secret ? [this.#to.answers(this.#to.tabs.find(secret)!.app.login)] : [])];
  }
  all(profile: string): AllowedView[] {
    const p = m.profileOf(this.#to.state, profile);
    if (!p) return [];
    const who = (login: string) => {
      if (login === m.mainLogin(p.id)) return p.name;
      if (login === m.searchLogin(p.id)) return 'Searches';
      const app = m.appsOf(p).find((a) => a.login === login);
      return p.identities.find((x) => x.id === login)?.name ?? (app ? app.name + (app.label ? `, ${app.label}` : '') : 'Private');
    };
    return this.#books(profile).flatMap((book) => readAnswers(book, (login) => this.#mine(profile, login))).map((x) => ({ ...x, who: who(x.login) })).sort((a, b) => hostOf(a.site).localeCompare(hostOf(b.site)) || a.who.localeCompare(b.who));
  }
  /** Null is to be asked again */
  set(profile: string, login: string, site: string, what: string, yes: boolean | null): void {
    if (originOf(site) !== site || !isWhat(what) || !this.#mine(profile, login)) return;
    const book = this.#to.answers(login);
    const key = answerKey(login, site, what);
    if (yes === null) delete book[key];
    else book[key] = yes;
    this.#to.changed(true);
  }
  /** Of one site, or of all of them */
  forget(profile: string, site: string | null): void {
    for (const x of this.all(profile)) if (!site || x.site === site) delete this.#to.answers(x.login)[answerKey(x.login, x.site, x.what)];
    this.#to.changed(true);
  }
}
