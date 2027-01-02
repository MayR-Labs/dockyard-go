// Links that come from other apps, once Dockyard is the browser of the computer. Where each one opens is up to the person

import { bool, isId, oneOf, rec, str } from './read.ts';
import { isPage } from './tabs.ts';
import { siteOf } from './web.ts';

/** Where the links of a site open: in a profile, or in another browser. Without a login it is the usual one there */
export interface LinkRule { profile: string; workspace: string; login: string; other: string }
/** All of this belongs to this computer */
export interface Links {
  /** What happens with a link that has no rule */
  how: 'ask' | 'last';
  /** What was chosen for a site, such as github.com */
  sites: Record<string, LinkRule>;
  /** The browser for what Dockyard doesn't open, while Dockyard is the one of the system. Empty: the first that is there */
  other: string;
  /** Whether to warn before a site that is known to steal */
  safe: boolean;
}
export const USUAL_LINKS: Links = { how: 'ask', sites: {}, other: '', safe: true };
/** The oldest goes when there are more */
export const MOST_RULES = 500;

function readRule(raw: unknown): LinkRule | null {
  const r = rec(raw);
  const other = str(r.other, '').slice(0, 2000);
  if (other) return { profile: '', workspace: '', login: '', other };
  return isId(r.profile) ? { profile: r.profile, workspace: isId(r.workspace) ? r.workspace : '', login: isId(r.login) ? r.login : '', other: '' } : null;
}
export function readLinks(raw: unknown, was: Links = USUAL_LINKS): Links {
  const l = rec(raw);
  const sites = l.sites === undefined ? was.sites : Object.fromEntries(Object.entries(rec(l.sites)).flatMap(([site, x]) => { const r = readRule(x); return r && site.length < 256 && site !== '__proto__' ? [[site, r]] : []; }).slice(-MOST_RULES));
  return { how: oneOf(l.how, ['ask', 'last'], was.how), sites, other: str(l.other, was.other).slice(0, 2000), safe: bool(l.safe, was.safe) };
}

/** With one more. The last one is at the end, so that the oldest go first */
export function withRule(all: Links['sites'], url: string, rule: LinkRule): Links['sites'] {
  const { [siteOf(url)]: _, ...rest } = all;
  return Object.fromEntries([...Object.entries(rest), [siteOf(url), rule] as const].slice(-MOST_RULES));
}
export const ruleOf = (all: Links['sites'], url: string): LinkRule | undefined => (Object.hasOwn(all, siteOf(url)) ? all[siteOf(url)] : undefined);

/** The pages among what a program was started with. Everything else there is not for Dockyard's tabs */
export const linksIn = (args: readonly string[]): string[] => args.filter(isPage).slice(0, 20);

// ---------- other browsers ----------

export interface Other { id: string; name: string }

/** What `reg query …\StartMenuInternet /s` says: each browser, and the program that it is */
export function browsersInRegistry(text: string): Other[] {
  const names = new Map<string, string>();
  const programs = new Map<string, string>();
  let key = '';
  for (const line of text.split(/\r?\n/)) {
    if (/^HKEY_/.test(line)) { key = line.trim(); continue; }
    // The first value of a key has no name. What is said in its place is in the language of the system, in brackets
    const value = /^\s+\(.+?\)\s+REG_(?:EXPAND_)?SZ\s+(.*\S)/.exec(line)?.[1];
    const at = /\\StartMenuInternet\\([^\\]+)(\\shell\\open\\command)?$/i.exec(key);
    if (!value || !at) continue;
    if (at[2]) programs.set(at[1]!, /^"([^"]+)"/.exec(value)?.[1] ?? value);
    else names.set(at[1]!, value);
  }
  return [...programs].map(([k, id]) => ({ id, name: names.get(k) ?? k }));
}
/** A `.desktop` file of Linux: the name of a program that opens web addresses, or null */
export function browserInEntry(text: string): string | null {
  const main = /\[Desktop Entry\]([^]*?)(?=\n\[|$)/.exec(text)?.[1] ?? '';
  const get = (k: string) => new RegExp(`^${k}\\s*=\\s*(.*)$`, 'm').exec(main)?.[1]?.trim() ?? '';
  if (!get('MimeType').split(';').includes('x-scheme-handler/https') || /^true$/i.test(get('NoDisplay')) || /^true$/i.test(get('Hidden'))) return null;
  return get('Name') || null;
}

/** An address as one reads it, with the site apart. Letters that only look like others stay as the computer writes them */
export function leadsTo(url: string): { before: string; host: string; after: string } | null {
  const u = URL.parse(url);
  if (!u) return null;
  if (!/^https?:$/.test(u.protocol)) return { before: '', host: '', after: url.slice(0, 300) };
  let after = url.slice(url.indexOf(u.host) + u.host.length);
  // Only what is whole and can be seen. A hidden letter could turn the line around
  try { const t = decodeURI(after); if (!/[\p{C}\p{Z}\u200b-\u200f\u2028-\u202e\u2066-\u2069]/u.test(t)) after = t; } catch { /* it stays as it is */ }
  return { before: u.protocol === 'http:' ? 'http://' : '', host: u.host, after: after === '/' ? '' : after.slice(0, 600) };
}
