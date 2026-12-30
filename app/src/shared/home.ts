// Home: what every workspace has besides its apps

import { bool, cleanName, id, list, num, oneOf, rec, str, within } from './read.ts';

export interface Task { id: string; text: string; done: boolean }
/** A note of the person's own. What sites send are notifications. */
export interface Jot { id: string; text: string; at: number }

export const HOME_PARTS = { clock: 'Clock', greeting: 'Greeting', aim: 'What matters most today', timer: 'Pomodoro', tasks: 'Tasks', quote: 'Quote' } as const;
export type HomePart = keyof typeof HOME_PARTS;

export interface Home {
  /** Shown when the workspace opens, before its apps */
  first: boolean;
  tasks: Task[];
  /** The one thing for a day. The next day it is gone. */
  aim: { text: string; day: string; done: boolean };
  show: Record<HomePart, boolean>;
  /** How often "another photo" was asked for */
  skip: number;
}

export const PHOTO_FROM = ['dockyard', 'online', 'mine', 'none'] as const;
export type PhotoFrom = (typeof PHOTO_FROM)[number];

/** The same in every workspace */
export interface Me {
  /** For the greeting */
  name: string;
  h24: boolean;
  photos: PhotoFrom;
  /** Quotes of one's own, one on a line. Without any, Dockyard has some. */
  quotes: string;
}

export const LIMIT = { tasks: 300, task: 300, jots: 300, jot: 40_000, aim: 140, quotes: 8000, photos: 24 };

export const newHome = (): Home => ({ first: false, tasks: [], aim: { text: '', day: '', done: false }, show: { clock: true, greeting: true, aim: true, timer: true, tasks: true, quote: true }, skip: 0 });
export const newMe = (): Me => ({ name: '', h24: true, photos: 'dockyard', quotes: '' });

const line = (v: unknown, max: number) => cleanName(str(v, ''), '', max);

/** Takes what is good of a change, or of a file, and keeps the rest as it was */
export function readHome(raw: unknown, was: Home): Home {
  const h = rec(raw);
  const aim = rec(h.aim);
  const show = rec(h.show);
  return {
    first: bool(h.first, was.first),
    tasks: Array.isArray(h.tasks) ? h.tasks.slice(0, LIMIT.tasks).map(rec).map((t) => ({ id: id(t.id), text: line(t.text, LIMIT.task), done: bool(t.done, false) })).filter((t) => t.text) : was.tasks,
    aim: 'aim' in h ? { text: line(aim.text, LIMIT.aim), day: /^\d{4}-\d\d-\d\d$/.test(str(aim.day, '')) ? (aim.day as string) : '', done: bool(aim.done, false) } : was.aim,
    show: Object.fromEntries((Object.keys(HOME_PARTS) as HomePart[]).map((k) => [k, bool(show[k], was.show[k])])) as Home['show'],
    skip: Math.round(within(h.skip, 0, 1e6, was.skip)),
  };
}

export function readMe(raw: unknown, was: Me): Me {
  const m = rec(raw);
  return { name: 'name' in m ? line(m.name, 40) : was.name, h24: bool(m.h24, was.h24), photos: oneOf(m.photos, PHOTO_FROM, was.photos), quotes: str(m.quotes, was.quotes).slice(0, LIMIT.quotes) };
}

export const readJots = (raw: unknown): Jot[] => list(raw).slice(0, LIMIT.jots).map(rec).map((j) => ({ id: id(j.id), text: str(j.text, '').slice(0, LIMIT.jot), at: num(j.at, 0) })).filter((j) => j.text.trim());

// ---------- what a day brings ----------

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Which of so many it is on a day. Every workspace has its own, and the next day is always another one. */
export function ofDay(seed: string, day: string, count: number, skip = 0): number {
  if (count < 1) return 0;
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return (n + Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000) + skip) % count;
}

export function greeting(hour: number): string {
  return hour < 4 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** "Text — who" on each line */
export function ownQuotes(text: string): [string, string][] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = /^(.*\S)\s+(?:—|–|--?)\s+(\S.*)$/.exec(l);
    return m ? [m[1]!, m[2]!] : [l, ''];
  });
}
