// A workspace in a file, for somebody else. What is in it is what they need to have the
// same apps, and nothing of the person: no logins, tasks, notes or notifications.

import { addressFrom } from './web.ts';
import type { Emblem, Notify, Workspace } from './model.ts';
import { readEmblem, SLEEPS } from './model.ts';
import { art, bool, cleanName, color, list, num, oneOf, rec, str } from './read.ts';

export interface SharedApp { name: string; label: string; url: string; color: string; art: string | null; /** Apps with the same number share a login */ login: number; sleep: number; notify: Notify; away: boolean }
export interface SharedWorkspace { name: string; emblem: Emblem | null; apps: SharedApp[] }
export const MOST = 60;

/** An address without the name and the password that some have in front */
const bare = (address: string): string => {
  const u = new URL(address);
  u.username = u.password = '';
  return u.href;
};

export function share(w: Workspace, without: readonly string[] = []): string {
  const logins: string[] = [];
  const number = (login: string) => (logins.includes(login) ? logins.indexOf(login) : logins.push(login) - 1);
  const apps = w.apps.filter((a) => !without.includes(a.id)).slice(0, MOST).map((a): SharedApp => ({ name: a.name, label: a.label, url: bare(a.url), color: a.color, art: a.art, login: number(a.login), sleep: a.sleep, notify: a.notify, away: a.away }));
  return `${JSON.stringify({ dockyard: 'workspace', version: 1, name: w.name, ...(w.emblem ? { emblem: w.emblem } : {}), apps }, null, 1)}\n`;
}

/** Null if it isn't a workspace of Dockyard's. Who made it may be anybody, so nothing in it is taken for granted. */
export function readShared(text: string): SharedWorkspace | null {
  let from: Record<string, unknown>;
  try { from = rec(JSON.parse(text)); } catch { return null; }
  if (from.dockyard !== 'workspace' || num(from.version, 1) > 1) return null;
  const apps = list(from.apps).slice(0, MOST).map(rec).flatMap((a, i): SharedApp[] => {
    const url = /^https?:\/\//i.test(str(a.url, '')) ? addressFrom(str(a.url, '')) : null;
    if (!url) return [];
    return [{ name: cleanName(str(a.name, ''), 'App'), label: cleanName(str(a.label, ''), ''), url: bare(url), color: color(a.color), art: art(a.art), login: Number.isInteger(a.login) ? (a.login as number) : -1 - i, sleep: oneOf(a.sleep, SLEEPS, 15), notify: oneOf(a.notify, ['on', 'badge', 'off'], 'on'), away: bool(a.away, false) }];
  });
  return apps.length ? { name: cleanName(str(from.name, ''), 'Shared workspace'), emblem: readEmblem(from.emblem), apps } : null;
}
