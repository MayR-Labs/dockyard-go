// Accounts that contacts and calendars are kept the same with. They speak CardDAV and CalDAV, which most of them do

import { idFrom } from './contacts.ts';
import { id, list, num, oneOf, rec, str } from './read.ts';

export interface Provider { name: string; /** What to type as the name */ user: string; /** Where somebody makes a password that is only for programs */ page: string; steps: string[]; /** Empty is typed by the person */ url: (user: string) => string }
export const PROVIDERS = {
  google: { name: 'Google', user: 'Your Gmail address', page: 'https://myaccount.google.com/apppasswords', steps: ['Turn on 2-Step Verification in your Google account, if it isn’t yet.', 'Make an app password, and call it Dockyard.'], url: (u) => `https://www.googleapis.com/carddav/v1/principals/${encodeURIComponent(u)}/lists/default/` },
  icloud: { name: 'iCloud', user: 'The email of your Apple Account', page: 'https://account.apple.com/account/manage', steps: ['Open Sign-In and Security, and there App-Specific Passwords.', 'Make one, and call it Dockyard.'], url: () => 'https://contacts.icloud.com/' },
  fastmail: { name: 'Fastmail', user: 'Your Fastmail address', page: 'https://app.fastmail.com/settings/security/devicekeys', steps: ['Make an app password that may use Contacts.'], url: () => 'https://carddav.fastmail.com/' },
  yahoo: { name: 'Yahoo', user: 'Your Yahoo address', page: 'https://login.yahoo.com/account/security', steps: ['Generate an app password there, and call it Dockyard.'], url: () => 'https://carddav.address.yahoo.com/' },
  zoho: { name: 'Zoho', user: 'Your Zoho address', page: 'https://accounts.zoho.com/home#security/app_password', steps: ['Make an application-specific password.'], url: () => 'https://contacts.zoho.com/' },
  nextcloud: { name: 'Nextcloud', user: 'Your name there', page: '', steps: ['In Nextcloud, open Settings, then Security, and make an app password.'], url: () => '' },
  other: { name: 'Another one', user: 'Name or email', page: '', steps: ['It has to speak CardDAV. Its help pages say so, and give an address.'], url: () => '' },
} as const satisfies Record<string, Provider>;
/** Those whose calendars can be written. Google wants another way to sign in for that, and Outlook doesn’t speak it at all */
export const CALENDARS: Partial<Record<keyof typeof PROVIDERS, Provider>> = {
  icloud: { ...PROVIDERS.icloud, url: () => 'https://caldav.icloud.com/' },
  fastmail: { ...PROVIDERS.fastmail, steps: ['Make an app password that may use Calendars.'], url: () => 'https://caldav.fastmail.com/' },
  yahoo: { ...PROVIDERS.yahoo, url: () => 'https://caldav.calendar.yahoo.com/' },
  zoho: { ...PROVIDERS.zoho, url: () => 'https://calendar.zoho.com/' },
  nextcloud: PROVIDERS.nextcloud,
  other: { ...PROVIDERS.other, steps: ['It has to speak CalDAV. Its help pages say so, and give an address.'] },
};
export type ProviderKind = keyof typeof PROVIDERS;
export const KINDS = Object.keys(PROVIDERS) as ProviderKind[];

export interface Account {
  id: string; kind: ProviderKind; user: string; secret: string; /** Where its contacts are */ book: string;
  /** Changes go both ways, or only from there to here */ way: 'both' | 'in';
  /** When it last worked */ at: number; error: string;
  /** Of a calendar: what it is called there, and its colour */ name?: string; color?: string;
}
/** Many would be deleted at once. That may be a mistake, so somebody has to say yes */
export interface Doubt { where: 'here' | 'there'; n: number }
export type AccountView = Omit<Account, 'secret' | 'book' | 'name'> & { name: string; count: number; busy: boolean; doubt: Doubt | null };
/** The same on every computer, so that each knows which contacts belong to it */
export const accountId = (book: string, user: string): string => idFrom(`${book.replace(/\/+$/, '')} ${user.trim().toLowerCase()}`);
export const readAccount = (raw: unknown): Account => { const a = rec(raw); return { id: id(a.id), kind: oneOf(a.kind, KINDS, 'other'), user: str(a.user, '').trim().slice(0, 300), secret: str(a.secret, '').slice(0, 1000), book: str(a.book, '').slice(0, 2000), way: oneOf(a.way, ['both', 'in'] as const, 'both'), at: num(a.at, 0), error: str(a.error, '').slice(0, 500), ...(typeof a.name === 'string' ? { name: a.name.slice(0, 100) } : {}), ...(typeof a.color === 'string' && /^#[\da-f]{6}$/i.test(a.color) ? { color: a.color } : {}) }; };
export const readAccounts = (raw: unknown, most = 10): Account[] => list(raw).map(readAccount).filter((a) => a.user && a.secret && a.book).slice(0, most);
export const nameOfAccount = (a: Pick<Account, 'kind' | 'user' | 'name'> & { book?: string }): string => a.name || (a.kind === 'other' ? (URL.parse(a.book ?? '')?.host ?? 'Account') : PROVIDERS[a.kind].name);
/** Colours that are easy to tell apart, in light and in dark */
export const CAL_COLORS = ['#3b82d6', '#d9534f', '#2f9e6e', '#c77b0a', '#8b5cd6', '#0f9aa8', '#d6498f', '#6b8e23', '#b5542b', '#5b6ee1', '#a3478f', '#4f7a8c'] as const;
/** One by chance, and not one that another calendar has already */
export const freshColor = (used: readonly (string | undefined)[], dice: () => number = Math.random): string => { const free = CAL_COLORS.filter((c) => !used.includes(c)); const from = free.length ? free : CAL_COLORS; return from[Math.floor(dice() * from.length)]!; };
/** How a linked calendar is shown. Without words of theirs it is called as its site, and its colour is the same on every computer */
export interface CalLook { name: string; color: string }
const LINK_ID = (url: string) => idFrom(`link ${url}`);
export const readLooks = (raw: unknown): Record<string, CalLook> => Object.fromEntries(Object.entries(rec(raw)).slice(0, 40).flatMap(([k, x]) => { const r = rec(x); return /^[a-z0-9]{4,40}$/.test(k) && typeof r.color === 'string' && /^#[\da-f]{6}$/i.test(r.color) ? [[k, { name: str(r.name, '').trim().slice(0, 60), color: r.color }]] : []; }));
export function lookOfLink(looks: Record<string, CalLook>, url: string): CalLook {
  const at = LINK_ID(url);
  const x = looks[at];
  const n = [...at].reduce((m, c) => (m * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { name: x?.name || (URL.parse(url)?.hostname.replace(/^(www|calendar|outlook)\./, '') ?? 'A link'), color: x?.color ?? CAL_COLORS[n % CAL_COLORS.length]! };
}
/** With another name or colour for one of them. Of links that are gone nothing is kept */
export const withLook = (looks: Record<string, CalLook>, urls: readonly string[], url: string, x: CalLook): Record<string, CalLook> => readLooks({ ...Object.fromEntries(urls.map(LINK_ID).flatMap((k) => (looks[k] ? [[k, looks[k]]] : []))), [LINK_ID(url)]: x });
/** What somebody typed as an address */
export const addressOf = (x: string): string => { const t = x.trim(); return !t || /^[a-z]+:\/\//i.test(t) ? t : `${/^(localhost|127\.|10\.|192\.168\.)/.test(t) ? 'http' : 'https'}://${t}`; };
