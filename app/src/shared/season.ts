// The days that Home can be dressed for. Each has a fixed date, or one that can be worked out

import { bool, list, rec } from './read.ts';
import { dayOf } from './home.ts';

/** What is seen: how it moves, and which drawings it is made of */
export type Drift = 'snow' | 'fireworks' | 'rise' | 'fall' | 'fly' | 'glow';
export type Shape = 'flake' | 'dot' | 'heart' | 'petal' | 'flower' | 'egg' | 'cog' | 'dove' | 'leaf' | 'bat' | 'pumpkin' | 'lantern' | 'moon' | 'star' | 'flame';
export interface Season {
  name: string;
  /** In place of “Good morning” */
  says: string;
  about: string;
  drift: Drift;
  shapes: readonly Shape[];
  colors: readonly string[];
  /** The first and the last day that it is on, for a year. Some come twice in one */
  days: (year: number) => (readonly [Date, Date])[];
}

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const fixed = (m: number, d: number, m2 = m, d2 = d) => (y: number) => [[at(y, m, d), at(y, m2, d2)] as const];

/** Easter Sunday of the western churches, after Meeus, Jones and Butcher */
export function easter(y: number): Date {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return at(y, Math.floor(n / 31), (n % 31) + 1);
}

/** The days of a year on which a day of another calendar falls. The computer knows those calendars */
const found = new Map<string, Date[]>();
function falls(calendar: string, month: number, day: number, y: number): Date[] {
  const key = `${calendar} ${month} ${day} ${y}`;
  const there = found.get(key);
  if (there) return there;
  const f = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, { month: 'numeric', day: 'numeric' });
  const all: Date[] = [];
  for (let d = at(y, 1, 1); d.getFullYear() === y; d = at(y, 1, 1 + Math.round((d.getTime() - at(y, 1, 1).getTime()) / 86_400_000) + 1)) {
    const p = Object.fromEntries(f.formatToParts(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)).map((x) => [x.type, x.value]));
    if (p.month === String(month) && p.day === String(day)) all.push(d);
  }
  found.set(key, all);
  return all;
}
/** The first day of the Chinese year hangs on the minute of a new moon. In these years that is so close to midnight that the computer is a day out */
const MOONS: Record<number, Date> = { 2027: at(2027, 2, 6), 2030: at(2030, 2, 3) };
const for_ = (from: Date, days: number) => [from, at(from.getFullYear(), from.getMonth() + 1, from.getDate() + days - 1)] as const;
const before = (d: Date, days: number) => at(d.getFullYear(), d.getMonth() + 1, d.getDate() - days);
/** Kislev is not always the same month, because a leap year has one more. It is found by its name */
function hanukkah(y: number): Date[] {
  const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { month: 'long', day: 'numeric' });
  for (let n = 2; n <= 62; n++) {
    const p = Object.fromEntries(f.formatToParts(new Date(y, 10, n, 12)).map((x) => [x.type, x.value]));
    if (p.month === 'Kislev' && p.day === '25') return [at(y, 11, n - 1)]; // it begins on the evening before
  }
  return [];
}

export const SEASONS = {
  newyear: { name: 'New Year', says: 'Happy New Year', about: 'Fireworks, on 31 December and 1 January', drift: 'fireworks', shapes: ['dot'], colors: ['#ffd43b', '#ff6b9d', '#5ee7ff', '#ffffff', '#b197fc', '#ff922b'], days: (y) => [[at(y, 1, 1), at(y, 1, 1)], [at(y, 12, 31), at(y, 12, 31)]] },
  lunar: { name: 'Lunar New Year', says: 'Happy Lunar New Year', about: 'Lanterns that rise, for three days', drift: 'glow', shapes: ['lantern'], colors: ['#ff5a3c', '#ff8a2b', '#e03131'], days: (y) => (MOONS[y] ? [MOONS[y]] : falls('chinese', 1, 1, y)).map((d) => for_(d, 3)) },
  valentine: { name: 'Valentine’s Day', says: 'Happy Valentine’s Day', about: 'Hearts, on 14 February', drift: 'rise', shapes: ['heart'], colors: ['#ff4d6d', '#ff8fa3', '#ffc2d1', '#e5143f'], days: fixed(2, 14) },
  women: { name: 'Women’s Day', says: 'Happy Women’s Day', about: 'Flowers, on 8 March', drift: 'fall', shapes: ['flower', 'petal'], colors: ['#c77dff', '#ffd43b', '#f5e6ff', '#9d4edd'], days: fixed(3, 8) },
  friday: { name: 'Good Friday', says: 'A peaceful Good Friday', about: 'A few quiet petals and lights, on the Friday before Easter', drift: 'fall', shapes: ['petal', 'dot', 'dot'], colors: ['#dccbff', '#ffffff', '#ffffff'], days: (y) => [for_(before(easter(y), 2), 1)] },
  easter: { name: 'Easter', says: 'Happy Easter', about: 'Painted eggs and petals, on Easter Sunday and Monday', drift: 'fall', shapes: ['egg', 'petal', 'petal'], colors: ['#ffb3c6', '#a5e3c8', '#ffe08a', '#cdb4db', '#a8d4ff'], days: (y) => [for_(easter(y), 2)] },
  eid: { name: 'Eid', says: 'Eid Mubarak', about: 'Moons and stars, for three days at the end of Ramadan and at Eid al-Adha. Where you are it may be a day earlier or later', drift: 'glow', shapes: ['moon', 'star', 'star'], colors: ['#ffe08a', '#fff3bf', '#ffd43b'], days: (y) => [...falls('islamic-umalqura', 10, 1, y), ...falls('islamic-umalqura', 12, 10, y)].map((d) => for_(d, 3)) },
  earth: { name: 'Earth Day', says: 'Happy Earth Day', about: 'Green leaves, on 22 April', drift: 'fall', shapes: ['leaf'], colors: ['#51cf66', '#94d82d', '#2f9e44', '#a9e34b'], days: fixed(4, 22) },
  workers: { name: 'Workers’ Day', says: 'Happy Workers’ Day', about: 'Cogs and red carnations, on 1 May', drift: 'fall', shapes: ['cog', 'flower', 'cog'], colors: ['#ffb020', '#ff5a4f', '#c9d3e6', '#ffc94d', '#e5383b', '#9fb3d1'], days: fixed(5, 1) },
  halloween: { name: 'Halloween', says: 'Happy Halloween', about: 'Bats, pumpkins and dry leaves, on 30 and 31 October', drift: 'fly', shapes: ['bat', 'leaf', 'pumpkin', 'leaf'], colors: ['#ff922b', '#d9480f', '#f08c00'], days: fixed(10, 30, 10, 31) },
  hanukkah: { name: 'Hanukkah', says: 'Happy Hanukkah', about: 'Small flames, for its eight evenings', drift: 'glow', shapes: ['flame', 'star'], colors: ['#ffd43b', '#74c0fc', '#ffa94d'], days: (y) => hanukkah(y).map((d) => for_(d, 8)) },
  rights: { name: 'Human Rights Day', says: 'Happy Human Rights Day', about: 'White doves, on 10 December', drift: 'fly', shapes: ['dove'], colors: ['#ffffff', '#e3f2ff', '#cfe8ff'], days: fixed(12, 10) },
  christmas: { name: 'Christmas', says: 'Merry Christmas', about: 'Snow, from 18 to 26 December', drift: 'snow', shapes: ['flake', 'dot', 'dot'], colors: ['#ffffff', '#e7f1ff', '#d0e4ff'], days: fixed(12, 18, 12, 26) },
} as const satisfies Record<string, Season>;
export type SeasonId = keyof typeof SEASONS;
export const SEASON_IDS = Object.keys(SEASONS) as SeasonId[];
export const isSeason = (x: unknown): x is SeasonId => typeof x === 'string' && Object.hasOwn(SEASONS, x);

/** What somebody chose. Nothing is on until they do */
export interface Seasons { on: SeasonId[]; /** They were asked, and may have said no */ asked: boolean }
export const newSeasons = (): Seasons => ({ on: [], asked: false });
export function readSeasons(raw: unknown, was: Seasons): Seasons {
  const s = rec(raw);
  // Until 0.10 there were eleven, one of them for St Patrick. Whoever had them all has them all still
  const all = ['patrick', ...SEASON_IDS.filter((x) => !['friday', 'workers', 'rights'].includes(x))].every((x) => list(s.on).includes(x));
  return { on: all ? [...SEASON_IDS] : Array.isArray(s.on) ? SEASON_IDS.filter((x) => list(s.on).includes(x)) : was.on, asked: bool(s.asked, was.asked) };
}

const spans = (id: SeasonId, y: number): (readonly [Date, Date])[] => SEASONS[id].days(y) as (readonly [Date, Date])[];
/** The one that a day belongs to. Two may meet, such as Christmas and Hanukkah: the shorter one goes first */
export function seasonOf(d: Date, among: readonly SeasonId[] = SEASON_IDS): SeasonId | null {
  const day = dayOf(d);
  const long = (id: SeasonId) => { const [a, b] = spans(id, d.getFullYear())[0] ?? [d, d]; return b.getTime() - a.getTime(); };
  return among.filter((id) => spans(id, d.getFullYear()).some(([a, b]) => dayOf(a) <= day && day <= dayOf(b))).sort((x, y) => long(x) - long(y))[0] ?? null;
}
/** When it begins next, or the day on which it did if it is on */
export function nextDay(id: SeasonId, d: Date): Date | null {
  const day = dayOf(d);
  return [d.getFullYear(), d.getFullYear() + 1].flatMap((y) => spans(id, y)).sort((x, y) => x[0].getTime() - y[0].getTime()).find(([, b]) => dayOf(b) >= day)?.[0] ?? null;
}
