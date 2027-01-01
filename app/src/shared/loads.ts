// What was downloaded: kept on this computer until somebody clears it

import { cleanName, list, num, oneOf, rec, str } from './read.ts';
import { hostOf } from './web.ts';

/** `lost` lost the connection and can go on. `failed` can only be tried again, and `stopped` was stopped by the person */
export const LOAD_STATES = ['going', 'paused', 'lost', 'done', 'failed', 'stopped'] as const;
export type LoadState = (typeof LOAD_STATES)[number];
export interface Load {
  id: string;
  profile: string;
  /** With which login it is tried again */
  login: string;
  name: string;
  file: string;
  /** Where it was asked for, and the site of the page that it came from */
  url: string;
  site: string;
  at: number;
  /** In bytes. 0 if the site didn't say */
  size: number;
  got: number;
  state: LoadState;
}
export const MOST_LOADS = 500;
export const isOver = (x: Pick<Load, 'state'>): boolean => x.state === 'done' || x.state === 'failed' || x.state === 'stopped';
/** A file that a page made by itself can't be asked for a second time */
export const canAgain = (x: Load): boolean => (x.state === 'failed' || x.state === 'stopped') && /^https?:/.test(x.url);

/** From the file. What still ran when Dockyard ended is not all there */
export function readLoads(raw: unknown): Load[] {
  return list(rec(raw).all).slice(0, MOST_LOADS).map(rec).flatMap((x) => {
    const [id, profile, file] = [str(x.id, ''), str(x.profile, ''), str(x.file, '')];
    if (!id || !profile) return [];
    const state = oneOf(x.state, LOAD_STATES, 'failed');
    return [{ id, profile, login: str(x.login, ''), name: cleanName(str(x.name, ''), 'Download', 255), file, url: str(x.url, '').slice(0, 8000), site: str(x.site, '').slice(0, 300), at: num(x.at, 0), size: Math.max(0, num(x.size, 0)), got: Math.max(0, num(x.got, 0)), state: isOver({ state }) ? state : 'failed' }];
  });
}
/** The newest ones are kept, and whatever still runs */
export const trimmed = (all: Load[]): Load[] => all.filter((x, i) => i < MOST_LOADS || !isOver(x));
export const siteOfLoad = (page: string, url: string): string => hostOf(/^https?:/.test(page) ? page : url) || '';

export function sizeText(n: number): string {
  if (n < 1000) return `${n} ${n === 1 ? 'byte' : 'bytes'}`;
  const [i, unit] = n < 999_500 ? [1e3, 'KB'] : n < 999_500_000 ? [1e6, 'MB'] : [1e9, 'GB'];
  const x = n / i;
  return `${x < 9.95 && unit !== 'KB' ? x.toFixed(1) : Math.round(x)} ${unit}`;
}
/** How long it still takes, or nothing if nobody can know */
export function leftText(got: number, size: number, speed: number): string {
  if (!size || !speed || got >= size) return '';
  const s = Math.ceil((size - got) / speed);
  return s < 60 ? `${s} s left` : s < 3600 ? `${Math.round(s / 60)} min left` : s < 360_000 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min left` : '';
}
/** All of them together, from 0 to 1. Null if one of them doesn’t say how large it is */
export function partOf(all: Pick<Load, 'got' | 'size' | 'state'>[]): number | null {
  const on = all.filter((x) => !isOver(x));
  return on.length && on.every((x) => x.size > 0) ? Math.min(1, on.reduce((n, x) => n + x.got, 0) / on.reduce((n, x) => n + x.size, 0)) : null;
}
/** It may run as a program once it is opened */
export const isProgram = (file: string): boolean => /\.(exe|msi|msix|bat|cmd|com|scr|ps1|vbs|js|jse|wsf|hta|lnk|reg|jar|app|dmg|pkg|command|terminal|workflow|sh|bash|run|appimage|deb|rpm|flatpakref|desktop|py|rb|pl|apk)$/i.test(file);
