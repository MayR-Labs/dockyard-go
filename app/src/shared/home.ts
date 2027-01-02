// Home: what every workspace has besides its apps

import { type OwnEngine, readEngines } from './engines.ts';
import { type CalLook, readLooks } from './accounts.ts';
import { calendarFrom } from './calendar.ts';
import { type Clock, newClock, readClock } from './clock.ts';
import { bool, cleanName, id, list, num, oneOf, rec, str, within } from './read.ts';
import { type Every, readWhen, type Wall } from './remind.ts';
import { newSeasons, readSeasons, type Seasons } from './season.ts';
import { type Place, readPlace } from './weather.ts';
import { addressFrom, decoded, hostOf } from './web.ts';

export interface Task { id: string; text: string; done: boolean; /** A page to read later. Reading it is the task */ url?: string; /** When it is due, by the clock on the wall */ due?: Wall; rep?: Every; /** Put off until then */ again?: Wall; /** It comes through do not disturb and focus mode */ through?: true }
/** A note of the person's own. What sites send are notifications. */
export interface Jot { id: string; title: string; text: string; at: number }

export const HOME_PARTS = { clock: 'Clock', greeting: 'Greeting', mantra: 'Mantra', aim: 'What matters most today', progress: 'How much of the day, week, month and year is over', timer: 'Pomodoro', count: 'Timer', tasks: 'Tasks', jots: 'Notes', quote: 'Quote', weather: 'Weather', calendar: 'Calendar' } as const;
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
  /** They were asked for it, and may have said no */
  asked: boolean;
  /** Whether games make a sound */
  sounds: boolean;
  h24: boolean;
  photos: PhotoFrom;
  /** Quotes of one's own, one on a line. Without any, Dockyard has some. */
  quotes: string;
  /** Where the weather is asked for. Null until they choose one, and then nothing is asked */
  place: Place | null;
  fahrenheit: boolean;
  /** The private links of their calendars */
  calendars: string[];
  /** What they call those, and the colour of each */
  looks: Record<string, CalLook>;
  /** How the time and the date look */
  clock: Clock;
  /** Words to live by, one on a line. With several, each day has another one */
  mantra: string;
  /** The holidays that Home is dressed for */
  seasons: Seasons;
  /** Where else they search, and the word for each */
  engines: OwnEngine[];
}

export const LIMIT = { tasks: 300, task: 300, url: 2000, jots: 300, jot: 40_000, title: 120, aim: 140, quotes: 8000, mantra: 1000, photos: 24, calendars: 8 };

export const newHome = (): Home => ({ first: false, tasks: [], aim: { text: '', day: '', done: false }, show: { clock: true, greeting: true, mantra: true, aim: true, progress: false, timer: true, count: true, tasks: true, jots: true, quote: true, weather: true, calendar: true }, skip: 0 });
export const newMe = (): Me => ({ name: '', asked: false, sounds: true, h24: true, photos: 'dockyard', quotes: '', place: null, fahrenheit: false, calendars: [], looks: {}, clock: newClock(), mantra: '', seasons: newSeasons(), engines: [] });

const line = (v: unknown, max: number) => cleanName(str(v, ''), '', max);

/** The address of a page to read later, if it is one */
export const linkFrom = (v: unknown): string | null => { const url = typeof v === 'string' && v.length <= LIMIT.url ? addressFrom(v) : null; return url && url.length <= LIMIT.url ? url : null; };
/** An address that was written as one. A task called package.json is only a task */
export const linkIn = (text: string): string | null => (/^(https?:\/\/|www\.)/i.test(text.trim()) ? linkFrom(text) : null);
/** What a page is called until its title is known */
export const linkName = (url: string): string => { const u = URL.parse(url); return u ? `${hostOf(url)}${decoded(u.pathname).replace(/\/$/, '')}`.slice(0, 120) : url; };
/** With a page to read at the end of what is still to do. Null if it is there already, or there is no room */
export function withLink(tasks: Task[], made: Task & { url: string }): Task[] | null {
  if (tasks.length >= LIMIT.tasks || tasks.some((t) => t.url === made.url && !t.done)) return null;
  return withTask(tasks, made);
}
/** The finished ones are at the end */
export const withTask = (tasks: Task[], made: Task): Task[] => { const at = tasks.findIndex((t) => t.done); return at < 0 ? [...tasks, made] : tasks.toSpliced(at, 0, made); };

const withUrl = (url: string | null) => (url ? { url } : {});

/** Takes what is good of a change, or of a file, and keeps the rest as it was */
export function readHome(raw: unknown, was: Home): Home {
  const h = rec(raw);
  const aim = rec(h.aim);
  const show = rec(h.show);
  return {
    first: bool(h.first, was.first),
    tasks: Array.isArray(h.tasks) ? h.tasks.slice(0, LIMIT.tasks).map(rec).map((t) => ({ id: id(t.id), text: line(t.text, LIMIT.task), done: bool(t.done, false), ...withUrl(linkFrom(t.url)), ...readWhen(t) })).filter((t) => t.text) : was.tasks,
    aim: 'aim' in h ? { text: line(aim.text, LIMIT.aim), day: /^\d{4}-\d\d-\d\d$/.test(str(aim.day, '')) ? (aim.day as string) : '', done: bool(aim.done, false) } : was.aim,
    show: Object.fromEntries((Object.keys(HOME_PARTS) as HomePart[]).map((k) => [k, bool(show[k], was.show[k])])) as Home['show'],
    skip: Math.round(within(h.skip, 0, 1e6, was.skip)),
  };
}

export function readMe(raw: unknown, was: Me): Me {
  const m = rec(raw);
  return { name: 'name' in m ? line(m.name, 40) : was.name, asked: bool(m.asked, was.asked), sounds: bool(m.sounds, was.sounds), h24: bool(m.h24, was.h24), photos: oneOf(m.photos, PHOTO_FROM, was.photos), quotes: str(m.quotes, was.quotes).slice(0, LIMIT.quotes),
    place: 'place' in m ? readPlace(m.place) : was.place, fahrenheit: bool(m.fahrenheit, was.fahrenheit),
    calendars: Array.isArray(m.calendars) ? [...new Set(m.calendars.flatMap((c) => calendarFrom(str(c, '')) ?? []))].slice(0, LIMIT.calendars) : was.calendars,
    looks: 'looks' in m ? readLooks(m.looks) : was.looks, clock: readClock(m.clock, was.clock), mantra: str(m.mantra, was.mantra).slice(0, LIMIT.mantra), seasons: readSeasons(m.seasons, was.seasons), engines: 'engines' in m ? readEngines(m.engines) : was.engines };
}

export const readJots = (raw: unknown): Jot[] => list(raw).slice(0, LIMIT.jots).map(rec).map((j) => ({ id: id(j.id), title: str(j.title, '').slice(0, LIMIT.title), text: str(j.text, '').slice(0, LIMIT.jot), at: num(j.at, 0) })).filter((j) => j.title.trim() || j.text.trim());

/** What a note is called in a list: its title, or how it begins */
export const jotName = (j: Pick<Jot, 'title' | 'text'>): string => j.title.trim() || j.text.trim().split('\n')[0]!.slice(0, 80) || 'New note';
/** And what comes after that */
export const jotRest = (j: Pick<Jot, 'title' | 'text'>): string => { const all = j.text.trim().split('\n').map((l) => l.trim()).filter(Boolean); return (j.title.trim() ? all : all.slice(1)).join(' ').slice(0, 140); };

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
