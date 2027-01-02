// Browser tabs: pages that aren't apps. Apps stay, and tabs pass

import { type Pull, readPull, USUAL_PULL } from './pull.ts';
import { cleanName, isId, list, newId, num, oneOf, rec, str, bool } from './read.ts';
import { addressFrom, hostOf } from './web.ts';
import { type Place, readPlace } from './weather.ts';

/** Where a search goes. The words are put at the end */
export const ENGINES = {
  google: ['Google', 'https://www.google.com/search?q='],
  duckduckgo: ['DuckDuckGo', 'https://duckduckgo.com/?q='],
  bing: ['Bing', 'https://www.bing.com/search?q='],
  brave: ['Brave Search', 'https://search.brave.com/search?q='],
  ecosia: ['Ecosia', 'https://www.ecosia.org/search?q='],
  startpage: ['Startpage', 'https://www.startpage.com/sp/search?query='],
} as const satisfies Record<string, readonly [string, string]>;
export type Engine = keyof typeof ENGINES;

/** What is kept of a tab. `login` is the one it was opened with */
export interface SavedTab { id: string; url: string; name: string; login: string; /** When it was last looked at */ at: number }

/** How the tabs of this computer behave */
export interface Browse {
  /** Where a link of an app goes */
  links: 'here' | 'browser';
  engine: Engine;
  /** Days without a look before a tab closes by itself. 0 is never */
  days: 1 | 7 | 0;
  /** Whether the pages of tabs are remembered, for suggestions */
  history: boolean;
  /** Two fingers to the side go back and forward */
  swipe: boolean;
  /** Where a link leads is shown in the corner while the pointer is on it */
  hover: boolean;
  /** What comes out of the edge then */
  pull: Pull;
  /** What a site is told that may know where somebody is: where this computer is, or a town */
  where: 'here' | 'town';
  /** The town for that. Null: the one of the weather */
  town: Place | null;
}
export const USUAL_BROWSE: Browse = { links: 'here', engine: 'google', days: 1, history: true, swipe: true, hover: true, pull: USUAL_PULL, where: 'here', town: null };
export const DAYS = [1, 7, 0] as const;
/** In one workspace. More are too many to find anything in */
export const MOST_TABS = 30;
const LONGEST = 4000;

export function readBrowse(raw: unknown, was: Browse): Browse {
  const b = rec(raw);
  return { links: oneOf(b.links, ['here', 'browser'], was.links), engine: oneOf(b.engine, Object.keys(ENGINES) as Engine[], was.engine), days: oneOf(b.days, DAYS, was.days), history: bool(b.history, was.history), swipe: bool(b.swipe, was.swipe), hover: bool(b.hover, was.hover), pull: readPull(b.pull, was.pull), where: oneOf(b.where, ['here', 'town'], was.where), town: 'town' in b ? readPlace(b.town) : was.town };
}

export const isPage = (url: unknown): url is string => typeof url === 'string' && url.length <= LONGEST && /^https?:\/\/[^/]/i.test(url);

export function readTabs(raw: unknown): Record<string, SavedTab[]> {
  return Object.fromEntries(Object.entries(rec(raw)).filter(([id]) => isId(id)).map(([id, all]) => [id, list(all).map(rec).filter((t) => isPage(t.url)).slice(-MOST_TABS).map((t): SavedTab => ({ id: isId(t.id) ? t.id : `t${newId()}`, url: t.url as string, name: cleanName(str(t.name, ''), hostOf(t.url as string), 200), login: isId(t.login) ? t.login : '', at: num(t.at, 0) }))] as const).filter(([, all]) => all.length));
}

export const searchFor = (text: string, engine: Engine): string => ENGINES[engine][1] + encodeURIComponent(text.trim());
/** Whether an address is a page of results. What is found there belongs to other sites */
export function isSearch(url: string): boolean {
  const u = URL.parse(url);
  return Boolean(u) && Object.values(ENGINES).some(([, start]) => { const s = new URL(start); return u!.origin === s.origin && u!.pathname === s.pathname && u!.searchParams.has([...s.searchParams.keys()][0]!); });
}
/** What somebody typed, as somewhere to go: an address, or else a search. Null if it is nothing */
export const goalOf = (text: string, engine: Engine): string | null => (text.trim() ? (addressFrom(text) ?? searchFor(text, engine)) : null);

// ---------- where one was ----------

export interface Visit { url: string; title: string; at: number; /** How often */ n: number }
export const PAST = { most: 2000, days: 90 };

export const readVisits = (raw: unknown, now: number): Visit[] => list(raw).map(rec).filter((v) => isPage(v.url) && num(v.at, 0) > now - PAST.days * 86_400_000).slice(0, PAST.most).map((v) => ({ url: v.url as string, title: str(v.title, '').slice(0, 200), at: num(v.at, 0), n: Math.max(1, Math.trunc(num(v.n, 1))) }));

/** With one more visit. The last one comes first */
export function visited(all: Visit[], url: string, title: string, at: number): Visit[] {
  const was = all.find((v) => v.url === url);
  // Going on inside a page, or loading it again, isn't another visit
  const n = was ? was.n + (at - was.at > 60_000 ? 1 : 0) : 1;
  return [{ url, title: title || was?.title || '', at, n }, ...all.filter((v) => v !== was)].slice(0, PAST.most);
}

/** The pages that fit to what is typed: often, and not long ago */
export function suggested(all: Visit[], text: string, now: number, most = 6): Visit[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const bare = (url: string) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '');
  const score = (v: Visit) => {
    const start = bare(v.url).startsWith(words[0]!) ? 4 : ` ${v.title.toLowerCase()}`.includes(` ${words[0]}`) ? 2 : 0;
    return start + Math.log2(1 + v.n) - (now - v.at) / (14 * 86_400_000);
  };
  const found = all.filter((v) => { const t = `${bare(v.url)} ${v.title.toLowerCase()}`; return words.every((w) => t.includes(w)); });
  // The same page under two addresses, such as with something after it, is there once
  const names = new Set<string>();
  return found.toSorted((a, b) => score(b) - score(a)).filter((v) => { const k = `${hostOf(v.url)} ${v.title || v.url}`; return !names.has(k) && names.add(k); }).slice(0, most);
}
