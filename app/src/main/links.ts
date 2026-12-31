// Links that other apps send to Dockyard, while it is the browser of the computer: which profile, workspace and identity

import { linksIn, readLinks, ruleOf, withRule, type LinkRule } from '../shared/links.ts';
import * as m from '../shared/model.ts';
import { isPage, isSearch } from '../shared/tabs.ts';
import type { LinkAsk, LinksView } from '../shared/view.ts';
import { hostOf, sameSite, siteOf } from '../shared/web.ts';
import type { Dockyard } from './dockyard.ts';

export interface LinkAnswer { profile?: unknown; workspace?: unknown; login?: unknown; other?: unknown; secret?: unknown; /** Also for the next ones of this site */ keep?: unknown }
/** So many can wait for an answer. An app that opens more has gone wild */
const MOST = 20;

export class Links {
  readonly #to: Dockyard;
  /** They wait for somebody to say where */
  #asked: { id: string; url: string }[] = [];
  /** They wait until their profile is unlocked */
  #held: { rule: LinkRule; url: string; secret: boolean }[] = [];
  /** The window that asks */
  #at = '';

  constructor(to: Dockyard) { this.#to = to; }
  get #all() { return this.#to.state.links; }

  /** What the program was started with, or a second one of it. Says whether there was a link */
  from(args: readonly string[]): boolean { const all = linksIn(args); for (const url of all) this.arrive(url); return all.length > 0; }

  arrive(url: string): void {
    if (!isPage(url)) return;
    const { state, browsers, tabs } = this.#to;
    // A Dockyard without tabs has no place for it
    if (!tabs.on) return browsers.others.length ? browsers.outside(url, browsers.has(this.#all.other) ? this.#all.other : browsers.others[0]!.id) : this.#show()?.tell('toast', { text: 'Browser tabs are turned off', detail: 'Turn them on under the three dots, Top bar and tools' });
    const rule = ruleOf(this.#all.sites, url);
    if (rule?.other && browsers.has(rule.other)) return browsers.outside(url, rule.other);
    if (rule && !rule.other && m.profileOf(state, rule.profile)) return this.#open(rule, url);
    const [only] = state.profiles;
    const last = this.#to.front()?.profile ?? state.windows[0] ?? only!.id;
    if (this.#all.how === 'last' || (state.profiles.length === 1 && only!.workspaces.length === 1 && !only!.identities.length)) return this.#open({ profile: last, workspace: '', login: '', other: '' }, url);
    if (this.#asked.length < MOST) this.#asked.push({ id: m.newId(), url });
    this.#show();
    this.#to.changed();
  }

  /** The window that can ask: the one in front, if it isn't locked */
  get #where(): string | null {
    const open = [...this.#to.windows.values()].filter((w) => !this.#to.locks.is(w.profile));
    const front = this.#to.front();
    return (open.find((w) => w.profile === this.#at) ?? open.find((w) => w === front) ?? open[0])?.profile ?? null;
  }
  #show() {
    const front = this.#to.front()?.profile;
    if (front && !this.#to.locks.is(front)) this.#at = front;
    return this.#to.openProfile(this.#where ?? front ?? this.#to.state.windows[0] ?? this.#to.state.profiles[0]!.id);
  }

  #open(rule: LinkRule, url: string, secret = false): void {
    const p = m.profileOf(this.#to.state, rule.profile);
    if (!p) return;
    this.#to.openProfile(p.id);
    if (this.#to.locks.is(p.id)) {
      if (this.#held.length < MOST) this.#held.push({ rule, url, secret });
      return this.#to.changed();
    }
    const w = m.workspaceOf(p, rule.workspace || undefined);
    this.#to.tabs.open(p.id, w.id, url, { secret, ...(!secret && rule.login && this.#to.tabs.fits(p, rule.login) ? { login: rule.login } : {}) });
  }
  /** How many wait for this profile */
  waits(profile: string): number { return this.#held.filter((x) => x.rule.profile === profile).length; }
  unlocked(profile: string): void {
    const mine = this.#held.filter((x) => x.rule.profile === profile);
    this.#held = this.#held.filter((x) => !mine.includes(x));
    for (const x of mine) this.#open(x.rule, x.url, x.secret);
  }

  answer(id: string, a: LinkAnswer): void {
    const it = this.#asked.find((x) => x.id === id);
    if (!it) return;
    const text = (x: unknown) => (typeof x === 'string' ? x : '');
    const rule: LinkRule = { profile: '', workspace: '', login: '', other: text(a.other) };
    if (rule.other ? !this.#to.browsers.has(rule.other) : !m.profileOf(this.#to.state, text(a.profile))) throw new Error('That isn’t there any more');
    if (!rule.other) Object.assign(rule, { profile: a.profile, workspace: text(a.workspace), login: text(a.login) });
    this.drop(id);
    if (a.keep === true && a.secret !== true) this.#all.sites = withRule(this.#all.sites, it.url, rule);
    this.#to.changed(true);
    if (rule.other) this.#to.browsers.outside(it.url, rule.other);
    else this.#open(rule, it.url, a.secret === true);
  }
  drop(id: string): void { this.#asked = this.#asked.filter((x) => x.id !== id); this.#to.changed(); }

  change(raw: unknown): void {
    const was = this.#all.safe;
    this.#to.state.links = readLinks({ ...(raw as object), sites: undefined }, this.#all);
    if (was !== this.#all.safe) this.#to.danger.apply();
    this.#to.changed(true);
  }
  forget(site: string): void { const { [site]: _, ...rest } = this.#all.sites; this.#all.sites = rest; this.#to.changed(true); }

  // ---------- what a window shows ----------

  /** The question, in the one window that asks it */
  ask(profile: string): LinkAsk | null {
    const [it] = this.#asked;
    if (!it || this.#where !== profile) return null;
    const { state, locks, danger } = this.#to;
    const places = state.profiles.map((p): LinkAsk['places'][number] => {
      if (locks.is(p.id)) return { profile: p.id, workspace: '', login: '', workspaces: [], logins: [] };
      const w = m.workspaceOf(p);
      const same = isSearch(it.url) ? [] : [...w.apps, ...m.appsOf(p)].filter((a) => sameSite(a.url, it.url));
      const usual = m.usualLogin(p, w);
      const app = same.find((a) => a.login === usual) ?? same[0];
      const place = p.workspaces.find((x) => app && x.apps.includes(app)) ?? w;
      const own = same.filter((a, i) => !m.isIdentity(p, a.login) && same.findIndex((b) => b.login === a.login) === i);
      return { profile: p.id, workspace: place.id, login: app?.login ?? m.usualLogin(p, place), known: app !== undefined, workspaces: p.workspaces.map((x) => ({ id: x.id, name: x.name, login: m.usualLogin(p, x) })),
        logins: [{ id: m.mainLogin(p.id), name: p.name, color: this.#to.colorOf(p), art: p.art }, ...p.identities.map((x) => ({ id: x.id, name: x.name, color: x.color, art: x.art })), ...own.map((a) => ({ id: a.login, name: a.name + (a.label ? `, ${a.label}` : ''), color: a.color, art: null }))] };
    });
    const mine = places.find((x) => x.profile === profile)!;
    return { id: it.id, url: it.url, host: hostOf(it.url), site: siteOf(it.url), danger: danger.hit(it.url) !== null, more: this.#asked.length - 1, places, first: (mine.known ? mine : places.find((x) => x.known) ?? mine).profile };
  }

  view(shut: boolean): LinksView {
    const { state, browsers, danger, locks } = this.#to;
    const { how, other, safe, sites } = this.#all;
    const where = (r: LinkRule): string | null => {
      if (r.other) return browsers.others.find((x) => x.id === r.other)?.name ?? null;
      const p = m.profileOf(state, r.profile);
      if (!p) return null;
      if (locks.is(p.id)) return p.name;
      const w = p.workspaces.find((x) => x.id === r.workspace);
      const who = p.identities.find((x) => x.id === r.login)?.name ?? m.appsOf(p).find((a) => a.login === r.login && !m.isIdentity(p, r.login))?.name;
      return [p.name, w?.name, who && `as ${who}`].filter(Boolean).join(', ');
    };
    return { how, other, safe, able: browsers.able, is: browsers.is, others: browsers.others, list: danger.view(), sites: shut ? [] : Object.entries(sites).map(([site, r]) => ({ site, where: where(r) ?? 'It is gone, so Dockyard asks again' })).reverse() };
  }
}
