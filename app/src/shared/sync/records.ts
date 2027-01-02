// What Dockyard remembers, cut into small records that computers can share, and put together again.
//
// Every profile, workspace, app, task and note is a record, and every field of it has the moment at
// which it was last changed. When two computers changed different fields, both changes stay. When they
// changed the same one, the later change wins, except in the text of a note: there both stay.
//
// What changed on this computer is found by comparing it with how it was after the last sync, and not
// with the records. So what this Dockyard leaves out, because it is too much or too new for it, is
// never taken for something that the person deleted.

import type { Cloud } from '../cloud.ts';
import type { Doc } from '../docs.ts';
import { type Home, type Jot, type Me, newMe } from '../home.ts';
import { type Look, mainLogin, type Mine, type Profile, readState, type Saved, type SavedApp, type Workspace } from '../model.ts';
import { MONEY_KINDS, type MoneyKind } from '../money.ts';
import { KINDS, type ShopKind } from '../shop.ts';
import { cleanName, newId, num, rec, str } from '../read.ts';
import type { Days } from '../timer.ts';
import { words } from './order.ts';

export type Value = unknown;
export type Fields = Record<string, Value>;
/** Everything as fields, by kind and id: `task:ab12cd` */
export type Flat = Record<string, Fields>;
/** The moment of a change. Moments of all computers sort as text, and none are the same */
export type Stamp = string;
export interface Rec { f: Record<string, [Value, Stamp]>; /** When it was deleted. It stays, without its fields, so that the other computers hear of it */ gone?: Stamp }
export type Records = Record<string, Rec>;

// ---------- moments ----------

/** Goes on from the latest moment that it heard of, so a clock that is wrong can't put a change before the one it was made after */
export class Clock {
  #ms = 0;
  #n = 0;
  readonly #who: string;
  readonly #now: () => number;
  constructor(who: string, last: Stamp = '', now: () => number = Date.now) {
    this.#who = who;
    this.#now = now;
    this.heard(last);
  }
  next(): Stamp {
    const now = this.#now();
    if (now > this.#ms) [this.#ms, this.#n] = [now, 0];
    else if (++this.#n >= 36 ** 3) [this.#ms, this.#n] = [this.#ms + 1, 0];
    return this.last;
  }
  heard(s: Stamp): void {
    const m = /^([0-9a-z]{9})([0-9a-z]{3})/.exec(s);
    if (!m) return;
    const [ms, n] = [Number.parseInt(m[1]!, 36), Number.parseInt(m[2]!, 36)];
    if (ms > this.#ms || (ms === this.#ms && n > this.#n)) [this.#ms, this.#n] = [ms, n];
  }
  get last(): Stamp { return `${this.#ms.toString(36).padStart(9, '0')}${this.#n.toString(36).padStart(3, '0')}${this.#who}`; }
}

// ---------- merging ----------

const latest = (r: Rec): Stamp => Object.values(r.f).reduce((m, [, t]) => (t > m ? t : m), '');
/** Something that was changed after it was deleted is there again */
export const alive = (r: Rec | undefined): r is Rec => Boolean(r && (!r.gone || latest(r) > r.gone));

/** The same on every computer, in whichever order the changes arrive */
export function merge(a: Rec, b: Rec): Rec {
  const f = { ...a.f };
  for (const [k, x] of Object.entries(b.f)) if (!f[k] || x[1] > f[k][1]) f[k] = x;
  const gone = [a.gone, b.gone].filter((x) => x !== undefined).sort().at(-1);
  const both: Rec = gone === undefined ? { f } : { f, gone };
  return alive(both) ? both : { f: {}, gone: gone! };
}
export const same = (a: Value, b: Value): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
export const sameRec = (a: Rec, b: Rec): boolean => a.gone === b.gone && Object.keys(a.f).length === Object.keys(b.f).length && Object.entries(a.f).every(([k, [, t]]) => b.f[k]?.[1] === t);

/**
 * A list that a window changed while something else changed it too. `seen` is what the window had before.
 * `both` says what has to stay of the other one if the same thing was changed at both ends
 */
export function followed<T extends { id: string }>(seen: T[] | undefined, mine: T[], now: T[], both: (there: T, mine: T, before: T) => T[] = () => []): T[] {
  if (!seen) return mine;
  const was = new Map(seen.map((x) => [x.id, x]));
  const is = new Map(now.map((x) => [x.id, x]));
  const kept = mine.flatMap((x) => {
    const [before, there] = [was.get(x.id), is.get(x.id)];
    if (!before) return [x]; // new here
    if (!there) return same(before, x) ? [] : [x]; // deleted elsewhere, unless it was changed here
    return same(before, x) ? [there] : [x, ...(same(before, there) ? [] : both(there, x, before))];
  });
  const has = new Set(mine.map((x) => x.id));
  // New elsewhere: behind the one that it came after
  now.forEach((x, i) => {
    if (has.has(x.id) || was.has(x.id)) return;
    const j = i ? kept.findIndex((y) => y.id === now[i - 1]!.id) : -1;
    kept.splice(j + 1, 0, x);
  });
  return kept;
}

/** A note that was written on at both ends stays twice. Nothing that somebody wrote is lost */
export const bothTexts = (there: Jot, mine: Jot, before: Jot): Jot[] => (there.text === before.text || mine.text === before.text || there.text === mine.text ? [] : [{ ...there, id: newId(), title: otherTitle(there.title, there.text, 'other version') }]);
const otherTitle = (title: string, text: string, from: string) => `${(title.trim() || text.trim().split('\n')[0]!.slice(0, 60)).slice(0, 80)} (${from})`;

// ---------- from the state to records ----------

/** Of how the window is laid out. A computer may keep its own */
const LAYOUT = ['list', 'hidden', 'names', 'icon', 'width', 'tabsAt', 'tabNames', 'tabIcon', 'tabWidth', 'bar', 'count', 'pins', 'tidy'] as const satisfies readonly (keyof Look)[];
const THEME = ['mode', 'color', 'blend', 'tint'] as const satisfies readonly (keyof Look)[];
const ME = ['name', 'sounds', 'h24', 'photos', 'quotes', 'place', 'fahrenheit', 'calendars', 'looks', 'clock', 'mantra', 'seasons', 'engines'] as const satisfies readonly (keyof Me)[];
const APP = ['name', 'label', 'url', 'color', 'login', 'sleep', 'notify', 'sound', 'away', 'art'] as const satisfies readonly (keyof SavedApp)[];
const MINE = ['name', 'url', 'category', 'color', 'art'] as const satisfies readonly (keyof Mine)[];
const DOC = ['title', 'text', 'at', 'style'] as const satisfies readonly (keyof Doc)[];
const JOT = ['title', 'text', 'at'] as const satisfies readonly (keyof Jot)[];
/** What is in a business, what somebody has for themself, the people they know and their calendar, with what each is called among the records */
const SHOPS = [['bills', 'bill'], ['brands', 'brand'], ['clients', 'client'], ['goods', 'good'], ['moves', 'move'], ['pays', 'pay'], ['costs', 'cost'],
  ['purses', 'purse'], ['entries', 'entry'], ['plans', 'plan'], ['limits', 'limit'], ['goals', 'goal'], ['puts', 'put'], ['contacts', 'contact'], ['events', 'event'], ['files', 'file'], ['folders', 'folder'], ['shares', 'share'], ['pages', 'page']] as const satisfies readonly (readonly [ShopKind | MoneyKind | 'contacts' | 'events' | keyof Cloud, string])[];
const pick = (from: object, keys: readonly string[], as = ''): Fields => Object.fromEntries(keys.map((k) => [as + k, (from as Fields)[k]]));

/** What came with 0.10, and how it is until somebody changes it. That is no news to other computers, and what they say about it is new here after an update */
export const NEWER: Record<string, Fields> = {
  profile: { 'look.tidy': true, 'look.tabsAt': null, 'look.tabNames': null, 'look.tabIcon': null, 'look.tabWidth': null },
  workspace: { 'show.mantra': true, 'show.progress': false, 'show.count': true },
  bill: { client: '', sale: false, mailed: null },
  brand: { currency: '' },
  me: { looks: {}, clock: newMe().clock as unknown as Value, mantra: '', seasons: newMe().seasons as unknown as Value, engines: [] },
};

export interface How {
  /** This computer, for what belongs to it alone, such as the minutes of focus that were spent here */
  device: string;
  /** Its layout is its own, and isn't shared */
  ownLayout: boolean;
  /** The minutes that were spent at the other computers. They are in the state too */
  others: Days;
}
/** What is here, as if it had come from another computer */
export const asRecords = (all: Flat): Records => Object.fromEntries(Object.entries(all).map(([key, f]) => [key, { f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, [v, '0'] as [Value, Stamp]])) }]));

export function flatten(s: Saved, before: Flat, how: How): Flat {
  const out: Flat = {};
  const lists = <T extends { id: string }>(kind: string, all: T[], fields: (x: T) => Fields) => {
    const order = words(all.map((x) => x.id), (id) => str(before[`${kind}:${id}`]?.order, '') || undefined);
    all.forEach((x, i) => { out[`${kind}:${x.id}`] = { ...fields(x), order: order[i] }; });
  };
  const usual = (kind: string, id: string, f: Fields): Fields => Object.fromEntries(Object.entries(f).filter(([k, v]) => !(k in (NEWER[kind] ?? {})) || before[`${kind}:${id}`]?.[k] !== undefined || JSON.stringify(v) !== JSON.stringify(NEWER[kind]![k])));
  // A Dockyard from before 0.10 knows nothing of these. What it left empty is no news, or it would undo what another computer chose
  const since = (key: string, name: string, value: Value): Fields => (value !== null || before[key]?.[name] !== undefined ? { [name]: value } : {});
  lists('profile', s.profiles, (p) => ({ name: p.name, ...since(`profile:${p.id}`, 'art', p.art), ...pick(p.look, THEME, 'look.'), ...(how.ownLayout ? {} : { ...usual('profile', p.id, pick(p.look, LAYOUT, 'look.')), ...pick(p.used, Object.keys(p.used), 'used.') }) }));
  for (const p of s.profiles) {
    lists('identity', p.identities, (x) => ({ profile: p.id, name: x.name, color: x.color, art: x.art }));
    lists('workspace', p.workspaces, (w) => ({ profile: p.id, name: w.name, ...since(`workspace:${w.id}`, 'identity', w.identity), ...since(`workspace:${w.id}`, 'emblem', w.emblem && { name: w.emblem.name, color: w.emblem.color }), first: w.home.first, aim: w.home.aim, skip: w.home.skip, ...usual('workspace', w.id, pick(w.home.show, Object.keys(w.home.show), 'show.')) }));
    for (const w of p.workspaces) {
      lists('app', w.apps, (a) => ({ workspace: w.id, ...pick(a, APP), ...since(`app:${a.id}`, 'css', a.css ?? null), ...since(`app:${a.id}`, 'cssOff', a.cssOff ?? null) }));
      lists('task', w.home.tasks, (t) => ({ workspace: w.id, text: t.text, done: t.done, ...(t.url ? { url: t.url } : {}), ...since(`task:${t.id}`, 'due', t.due ?? null), ...since(`task:${t.id}`, 'rep', t.rep ?? null), ...since(`task:${t.id}`, 'again', t.again ?? null), ...since(`task:${t.id}`, 'through', t.through ?? null) }));
      lists('jot', w.jots, (j) => ({ workspace: w.id, ...pick(j, JOT) }));
    }
  }
  lists('mine', s.mine, (x) => pick(x, MINE));
  lists('doc', s.docs, (d) => pick(d, DOC));
  for (const [list, kind] of SHOPS) for (const { id, ...x } of s[list]) out[`${kind}:${id}`] = usual(kind, id, { ...x });
  for (const x of s.signs) out[`sign:${x.id}`] = { name: x.name, at: x.at, safe: x.safe };
  for (const p of s.pics) out[`pic:${p.id}`] = { src: p.src, at: p.at };
  const me = usual('me', 'me', pick(s.me, ME));
  if (s.me.photos === 'mine') delete me.photos; // those pictures are only on this computer
  out['me:me'] = { ...me, off: [...s.off].sort(), ...pick(s.pomodoro, Object.keys(s.pomodoro), 'timer.') };
  out[`days:${how.device}`] = Object.fromEntries(Object.entries(s.days).flatMap(([d, n]) => { const own = n - (how.others[d] ?? 0); return own > 0 ? [[d, own]] : []; }));
  return out;
}

export interface Change { key: string; /** Null if it was deleted */ set: Fields | null }
/** What is different from how it was after the last sync */
export function changes(before: Flat, now: Flat): Change[] {
  const out: Change[] = [];
  for (const [key, f] of Object.entries(now)) {
    const was = before[key];
    const set = was ? Object.fromEntries(Object.entries(f).filter(([k, v]) => !same(v, was[k]))) : f;
    if (Object.keys(set).length) out.push({ key, set });
  }
  for (const key of Object.keys(before)) if (!now[key]) out.push({ key, set: null });
  return out;
}

/** Writes changes of this computer into the records, and says which records are different now */
export function record(all: Records, found: Change[], clock: Clock): string[] {
  return found.flatMap(({ key, set }) => {
    const r = all[key];
    if (!set) {
      if (!alive(r)) return [];
      all[key] = { f: {}, gone: clock.next() };
      return [key];
    }
    // The same change may have come from another computer already
    const news = Object.entries(set).filter(([k, v]) => !alive(r) || !r.f[k] || !same(r.f[k][0], v));
    if (!news.length) return [];
    const t = clock.next();
    all[key] = { ...(r ?? {}), f: { ...r?.f, ...Object.fromEntries(news.map(([k, v]) => [k, [v, t]] as const)) } };
    return [key];
  });
}

// ---------- and back ----------

export const othersDays = (all: Records, device: string): Days => {
  const out: Days = {};
  for (const [key, r] of Object.entries(all)) if (key.startsWith('days:') && key !== `days:${device}`) for (const [d, [n]] of Object.entries(r.f)) out[d] = (out[d] ?? 0) + Math.max(0, num(n, 0));
  return out;
};

/** The state that the records describe. What belongs to this computer alone, such as which app is open, stays as it was. */
export function compose(all: Records, old: Saved, how: How): Saved {
  const kinds = new Map<string, { id: string; f: Fields }[]>();
  for (const [key, r] of Object.entries(all)) {
    if (!alive(r)) continue;
    const i = key.indexOf(':');
    const kind = key.slice(0, i);
    kinds.set(kind, [...(kinds.get(kind) ?? []), { id: key.slice(i + 1), f: Object.fromEntries(Object.entries(r.f).map(([k, [v]]) => [k, v])) }]);
  }
  const of = (kind: string) => (kinds.get(kind) ?? []).sort((a, b) => { const [x, y] = [str(a.f.order, ''), str(b.f.order, '')]; return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : 1; });
  const under = (f: Fields, start: string) => Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith(start)).map(([k, v]) => [k.slice(start.length), v]));

  const profiles = of('profile');
  if (!profiles.length) return old; // there is always one
  const wasProfile = new Map(old.profiles.map((p) => [p.id, p]));
  const wasSpace = new Map(old.profiles.flatMap((p) => p.workspaces.map((w) => [w.id, w] as const)));
  const wasApp = new Map(old.profiles.flatMap((p) => p.workspaces.flatMap((w) => w.apps.map((a) => [a.id, a] as const))));

  const spaces = of('workspace');
  const home = new Set(profiles.map((p) => p.id));
  /** What is in a place that was deleted elsewhere goes to the first one, so nothing that somebody wrote is lost */
  const spacesOf = new Map(profiles.map((p) => [p.id, spaces.filter((w) => w.f.profile === p.id)]));
  for (const [id, own] of spacesOf) if (!own.length) own.push({ id: `m${id}`.slice(0, 32), f: { name: 'Main' } }); // the same on every computer
  const lost = spaces.filter((w) => !home.has(str(w.f.profile, '')));
  const known = new Set([...spacesOf.values()].flat().map((w) => w.id));
  const first = spacesOf.get(profiles[0]!.id)![0]!.id;
  const whole = new Set(lost.map((w) => w.id));
  const inside = (kind: string) => {
    const by = new Map<string, { id: string; f: Fields }[]>();
    for (const x of of(kind)) {
      const w = str(x.f.workspace, '');
      const to = known.has(w) || whole.has(w) ? w : first;
      by.set(to, [...(by.get(to) ?? []), x]);
    }
    return by;
  };
  const [apps, tasks, jots] = [inside('app'), inside('task'), inside('jot')];
  // A workspace of a deleted profile that still has something goes along too
  spacesOf.get(profiles[0]!.id)!.push(...lost.filter((w) => [apps, tasks, jots].some((x) => x.has(w.id))));

  const people = of('identity');
  const me = kinds.get('me')?.[0]?.f ?? {};
  const made = {
    ...old,
    profiles: profiles.map((p) => {
      const was: Profile | undefined = wasProfile.get(p.id);
      const look = under(p.f, 'look.');
      return {
        id: p.id, name: p.f.name, art: p.f.art, identities: people.filter((x) => x.f.profile === p.id).map((x) => ({ ...x.f, id: x.id })), open: was?.open, bounds: was?.bounds,
        used: { ...was?.used, ...(was && how.ownLayout ? {} : under(p.f, 'used.')) },
        look: { ...was?.look, ...look, ...(was && how.ownLayout ? pick(was.look, LAYOUT) : {}) },
        workspaces: spacesOf.get(p.id)!.map((w) => {
          const at: Workspace | undefined = wasSpace.get(w.id);
          return {
            id: w.id, name: w.f.name, emblem: w.f.emblem, identity: w.f.identity, open: at?.open, second: at?.second, rest: at?.rest, side: at?.side, ratio: at?.ratio, low: at?.low,
            apps: (apps.get(w.id) ?? []).map((a) => ({ ...a.f, id: a.id, zoom: wasApp.get(a.id)?.zoom ?? 0 })),
            home: { first: w.f.first, aim: w.f.aim ?? {}, skip: w.f.skip, show: under(w.f, 'show.'), tasks: (tasks.get(w.id) ?? []).map((t) => ({ ...t.f, id: t.id })) } satisfies Record<keyof Home, unknown>,
            jots: (jots.get(w.id) ?? []).map((j) => ({ ...j.f, id: j.id })),
          };
        }),
      };
    }),
    mine: of('mine').map((x) => ({ ...x.f, id: x.id })),
    docs: of('doc').map((x) => ({ ...x.f, id: x.id })),
    pics: of('pic').map((x) => ({ ...x.f, id: x.id })),
    ...Object.fromEntries(SHOPS.map(([list, kind]) => [list, of(kind).map((x) => ({ ...x.f, id: x.id }))])),
    signs: of('sign').map((x) => ({ ...x.f, id: x.id })),
    me: { ...old.me, ...Object.fromEntries(ME.filter((k) => k in me).map((k) => [k, me[k]])) },
    off: me.off ?? old.off,
    pomodoro: { ...old.pomodoro, ...under(me, 'timer.') },
    days: sum(old.days, how.others, othersDays(all, how.device)),
  };
  return readState(made);
}
function sum(now: Days, before: Days, after: Days): Days {
  const out: Days = {};
  for (const d of new Set([...Object.keys(now), ...Object.keys(after)])) out[d] = Math.max(0, (now[d] ?? 0) - (before[d] ?? 0)) + (after[d] ?? 0);
  return out;
}

// ---------- two Dockyards that become one ----------

/** Whether there is anything here that somebody would miss */
export const worthKeeping = (s: Saved): boolean => s.mine.length > 0 || s.docs.length > 0 || s.signs.length > 0 || s.contacts.length > 0 || s.events.length > 0 || s.files.length > 0 || [...KINDS, ...MONEY_KINDS].some((k) => s[k].length > 0) || s.profiles.some((p) => p.workspaces.some((w) => w.apps.length || w.home.tasks.length || w.jots.length));

/**
 * Gets what is here ready to go to a Dockyard that is there already: a profile of the same name becomes
 * one with it, a workspace whose name is taken says which computer it is from, and what is empty stays behind.
 */
export function joining(mine: Saved, there: Saved, computer: string): Saved {
  const s = structuredClone(mine);
  const low = (x: string) => x.trim().toLowerCase();
  s.profiles = s.profiles.flatMap((p) => {
    const same = there.profiles.find((x) => low(x.name) === low(p.name));
    const taken = new Set((same?.workspaces ?? []).map((w) => low(w.name)));
    const workspaces = p.workspaces.filter((w) => w.apps.length || w.home.tasks.length || w.jots.length).map((w) => (taken.has(low(w.name)) ? { ...w, name: cleanName(`${w.name}, ${computer}`, w.name) } : w));
    if (!workspaces.length) return [];
    if (!same) return [{ ...p, workspaces }];
    // Its main identity goes on as the one that is there. The others stay who they are
    for (const a of workspaces.flatMap((w) => w.apps)) if (a.login === mainLogin(p.id)) a.login = mainLogin(same.id);
    const names = new Set(same.identities.map((x) => low(x.name)));
    const identities = p.identities.map((x) => (names.has(low(x.name)) ? { ...x, name: cleanName(`${x.name}, ${computer}`, x.name) } : x));
    return [{ ...p, id: same.id, identities, workspaces }];
  });
  return s;
}

/** What somebody writes at length: a note, or a document. And a password. Nothing of it is lost when two computers were apart */
export const isWritten = (key: string): boolean => /^(jot|doc|secret):/.test(key);
/** Another one with the text that would have been lost */
export function twin(key: string, r: Rec, text: Value, from: string, clock: Clock): [string, Rec] {
  const t = clock.next();
  // It is locked, so nobody can say here whether it is the same. The vault does that when it is open
  if (key.startsWith('secret:')) return [`secret:${newId()}`, { f: { shut: [text, t], of: [key.slice(7), t] } }];
  const f = Object.fromEntries(Object.entries(r.f).map(([k, [v]]) => [k, [v, t] as [Value, Stamp]]));
  return [`${key.slice(0, 3)}:${newId()}`, { f: { ...f, text: [text, t], title: [otherTitle(str(r.f.title?.[0], ''), str(text, ''), from), t] } }];
}

/** Reads what came out of the database. It was written by a computer of the same person, but perhaps by a newer Dockyard */
export function readRec(raw: unknown): Rec | null {
  const r = rec(raw);
  const f = Object.entries(rec(r.f)).filter((e): e is [string, [Value, Stamp]] => Array.isArray(e[1]) && typeof e[1][1] === 'string');
  if (!f.length && typeof r.gone !== 'string') return null;
  return { f: Object.fromEntries(f), ...(typeof r.gone === 'string' ? { gone: r.gone } : {}) };
}
