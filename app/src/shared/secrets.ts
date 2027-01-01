// What a kept password is, and which page may have it. Nothing here locks or keeps anything: that is in main/passwords.
import { newId, num, rec, str } from './read.ts';

export interface Secret {
  id: string;
  /** Scheme and host, such as `https://github.com`. Only a page of exactly this gets it */
  site: string;
  /** The login of Dockyard that it was saved in, so that Gmail for work offers the one for work */
  login: string;
  user: string;
  password: string;
  note: string;
  /** The last ones, newest first. A site may have refused the new one after it was saved */
  before: { password: string; at: number }[];
  at: number;
  /** It was changed on two computers at once, and this is the other one */
  other?: boolean;
}
/** What a list shows. The password itself is asked for one by one */
export interface Listed { id: string; site: string; login: string; user: string; at: number; used: number; note: boolean; before: number; other: boolean; /** The same password is used here too, or it is quickly guessed */ again: number; short: boolean }

export const MOST = { user: 300, password: 1000, note: 5000, before: 5, all: 5000 } as const;

/** The exact place that a password belongs to. Null for everything that isn't a website */
export function siteOf(url: string): string | null {
  const u = URL.parse(url);
  return u && (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname ? u.origin : null;
}
/** Read by people. What matters is told: that it isn't encrypted, and another port */
export const siteName = (site: string): string => site.replace(/^https:\/\/(www\.)?/, '');

export function readSecret(raw: unknown): Secret | null {
  const x = rec(raw);
  const site = siteOf(str(x.site, ''));
  const password = str(x.password, '');
  if (!site || !password || password.length > MOST.password) return null;
  return {
    id: str(x.id, '') || newId(), site, login: str(x.login, ''), user: str(x.user, '').slice(0, MOST.user), password, note: str(x.note, '').slice(0, MOST.note), at: num(x.at, 0),
    before: (Array.isArray(x.before) ? x.before : []).map(rec).flatMap((b) => (typeof b.password === 'string' && b.password ? [{ password: b.password.slice(0, MOST.password), at: num(b.at, 0) }] : [])).slice(0, MOST.before),
    ...(x.other === true ? { other: true } : {}),
  };
}

/** Another password goes in front of those before it. Nothing is forgotten at once */
export function changed(old: Secret, to: Partial<Pick<Secret, 'site' | 'login' | 'user' | 'password' | 'note'>>, now: number): Secret {
  const next = { ...old, ...to };
  if (to.password !== undefined && to.password !== old.password) next.before = [{ password: old.password, at: old.at }, ...old.before.filter((b) => b.password !== to.password)].slice(0, MOST.before);
  delete next.other;
  return { ...next, at: now };
}

/** What a page of this site may be offered: those of the same login first, and what was used last before the others */
export function offered<T extends { site: string; login: string; user: string; used: number; at: number }>(all: T[], site: string | null, login: string): T[] {
  if (!site) return [];
  return all.filter((x) => x.site === site).sort((a, b) => Number(b.login === login) - Number(a.login === login) || (b.used || b.at) - (a.used || a.at) || (a.user < b.user ? -1 : 1));
}

/** Guessed in little time: too short, or only one kind of character that isn't long */
export function isShort(p: string): boolean {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((x) => x.test(p)).length;
  return p.length < 10 || (kinds < 2 && p.length < 16) || new Set(p).size < 5;
}

export const STRENGTHS = ['Guessed at once', 'Easy to guess', 'Fair', 'Strong', 'Very strong'] as const;
/** What everybody tries first */
const FIRST = /^(pass(word|wort|e)?|qwert[yz]?|azerty|asdf|letmein|welcome|admin|iloveyou|monkey|dragon|football|secret|login|master|sunshine|princess|abc|123|dockyard)/i;
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const inRow = (x: string): boolean => x.length > 2 && (new Set(x).size === 1 || RUNS.some((r) => r.includes(x) || [...r].reverse().join('').includes(x)));
/** How long somebody would have to try, from 0 to 4. It is an estimate: words, years and rows of the keyboard count for less than they are long */
export function strengthOf(password: string): 0 | 1 | 2 | 3 | 4 {
  let bits = 0;
  const had = new Set<string>();
  for (const [x] of password.matchAll(/[A-Za-z]+|\d+|[^A-Za-z\d]/gu)) {
    const low = x.toLowerCase();
    const vowels = (low.match(/[aeiouy]/g) ?? []).length / x.length;
    if (had.has(low)) bits += 1;
    else if (inRow(low)) bits += 5;
    else if (/^\d/.test(x)) bits += /^(19|20)\d\d$/.test(x) ? 7 : x.length * 3.3;
    else if (!/^[a-z]/i.test(x)) bits += 4;
    else if (x.length > 3 && x.length < 13 && /^[A-Z]?[a-z]+$/.test(x) && vowels > 0.2 && vowels < 0.7) bits += Math.min(x.length * 4, 13.5) + (x === low ? 0 : 1); // it may be a word
    else bits += x.length * (/[a-z]/.test(x) && /[A-Z]/.test(x) ? 5.7 : x.length < 4 ? 5.2 : 4.7);
    had.add(low);
  }
  const is = bits < 25 ? 0 : bits < 40 ? 1 : bits < 55 ? 2 : bits < 75 ? 3 : 4;
  return is > 1 && (isShort(password) || (FIRST.test(password) && bits < 75)) ? 1 : is;
}
