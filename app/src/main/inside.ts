import { type Cookie, app as electron, session } from 'electron';
import * as m from '../shared/model.ts';
import { list, rec, str } from '../shared/read.ts';
import type { BackupIs } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { siteOf } from '../shared/web.ts';
import { partition } from './page.ts';

/** What is in a backup */
export interface Inside { made: number; state: m.Saved; photos: Record<string, string>; /** By login, if the person wanted to stay signed in */ cookies: Record<string, Cookie[]>; /** As they are in their file: locked once more, with the password that they had then */ passwords: unknown }


export async function pack(to: Dockyard, logins: boolean, passwords: boolean): Promise<unknown> {
  // Tabs and locks are of this computer. A PIN that somebody forgot shouldn't come back with a backup either
  const { trash: _, mark: __, resting: ___, tabs: ____, locks: _____, links: ______, ...state } = to.state;
  const cookies: Record<string, Cookie[]> = {};
  if (logins) for (const l of m.loginsOf(to.state)) cookies[l] = await session.fromPartition(partition(l)).cookies.get({});
  return { version: 1, by: electron.getVersion(), made: Date.now(), state, photos: to.photos.all(), cookies, ...(passwords ? { passwords: to.keeper.vault.copy() } : {}) };
}

export function unpack(raw: unknown): Inside {
  const b = rec(raw);
  if (Number(b.version) > 1) throw new Error('This backup was made by a newer Dockyard. Update this one first.');
  const strings = Object.entries(rec(b.photos)).filter((e): e is [string, string] => typeof e[1] === 'string');
  const cookies = Object.entries(rec(b.cookies)).flatMap(([login, all]): [string, Cookie[]][] => (list(all).length ? [[login, list(all) as Cookie[]]] : []));
  return { made: Number(b.made) || Date.now(), state: { ...m.readState(b.state), mark: 0, resting: {} }, photos: Object.fromEntries(strings), cookies: Object.fromEntries(cookies), passwords: b.passwords ?? null };
}

export const describe = (b: Inside): BackupIs => ({
  made: b.made, photos: Object.keys(b.photos).length, logins: Object.keys(b.cookies).length > 0, passwords: Object.keys(rec(rec(b.passwords).entries)).length,
  profiles: b.state.profiles.map((p) => ({ name: p.name, workspaces: p.workspaces.length, apps: m.appsOf(p).length })),
});

/** The site that a cookie belongs to */
const siteOfCookie = (c: Cookie) => siteOf(`https://${(c.domain ?? '').replace(/^\./, '')}`);

/**
 * An app goes from a login that was only its own to one that has others in it. Its cookies go along, so that it mostly
 * stays signed in. Where somebody is signed in already, that stays: `taken` are the addresses of the apps that are there
 */
export async function carry(from: string, into: string, url: string, taken: string[]): Promise<void> {
  const there = new Set((await session.fromPartition(partition(into)).cookies.get({})).map(siteOfCookie));
  const full = new Set(taken.map(siteOf));
  const site = siteOf(url);
  const all = await session.fromPartition(partition(from)).cookies.get({});
  await bringCookies(into, all.filter((c) => { const s = siteOfCookie(c); return !full.has(s) && (s === site || !there.has(s)); }));
}

/** Forgets one site under a login, and nothing of the others. `also` are addresses of it that are known, for what isn't a cookie */
export async function forgetSite(login: string, url: string, also: string[]): Promise<void> {
  const s = session.fromPartition(partition(login));
  const site = siteOf(url);
  const mine = (await s.cookies.get({})).filter((c) => siteOfCookie(c) === site);
  const at = (c: Cookie) => `${c.secure ? 'https' : 'http'}://${(c.domain ?? '').replace(/^\./, '')}${c.path ?? '/'}`;
  const origins = new Set([url, ...also, ...mine.flatMap((c) => [at(c), at({ ...c, secure: true })])].flatMap((x) => (siteOf(x) === site ? [new URL(x).origin] : [])));
  await s.clearData({ origins: [...origins] });
  await Promise.all(mine.map((c) => s.cookies.remove(at(c), c.name).catch(() => {})));
  await s.cookies.flushStore();
}

/** One that Chromium doesn't take is left out: the site then asks to sign in again */
export async function bringCookies(login: string, all: Cookie[]): Promise<void> {
  const jar = session.fromPartition(partition(login)).cookies;
  await Promise.all(all.map((raw) => {
    const c = rec(raw) as unknown as Cookie;
    const domain = str(c.domain, '');
    const host = domain.replace(/^\./, '');
    if (!host || typeof c.name !== 'string') return;
    return jar.set({
      url: `${c.secure ? 'https' : 'http'}://${host}${str(c.path, '/')}`, name: c.name, value: str(c.value, ''), path: str(c.path, '/'),
      secure: Boolean(c.secure), httpOnly: Boolean(c.httpOnly), sameSite: c.sameSite ?? 'unspecified',
      ...(c.hostOnly ? {} : { domain }), ...(typeof c.expirationDate === 'number' ? { expirationDate: c.expirationDate } : {}),
    }).catch(() => {});
  }));
  await jar.flushStore();
}
