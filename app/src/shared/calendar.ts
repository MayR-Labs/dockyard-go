// Reads the private link of a calendar (iCalendar, RFC 5545), which Google, Outlook, iCloud and
// others can give. Only what a small calendar shows: titles, times and what repeats.

export interface Happening { title: string; from: number; to: number; /** The whole day, or several */ all: boolean; where: string; /** One of Dockyard’s own, and which time of it */ id?: string; of?: string }

export interface Clocked { y: number; mo: number; d: number; h: number; mi: number; s: number }
export interface When { wall: Clocked; zone: string | null; all: boolean }
export interface Rule { freq: string; every: number; count: number; until: number | null; byDay: [number, number][]; byDate: number[]; byMonth: number[]; pos: number[]; first: number }
export interface Entry { uid: string; title: string; where: string; from: When; long: number; rule: Rule | null; not: Set<number>; of: number | null; off: boolean }

const DAY = 86_400_000;
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** Outlook has names of its own for the zones. These are the most used ones */
export const ZONES: Record<string, string> = {
  'W. Central Africa Standard Time': 'Africa/Lagos', 'South Africa Standard Time': 'Africa/Johannesburg', 'E. Africa Standard Time': 'Africa/Nairobi', 'Egypt Standard Time': 'Africa/Cairo', 'Morocco Standard Time': 'Africa/Casablanca',
  'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Africa/Accra', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'Central European Standard Time': 'Europe/Warsaw', 'Central Europe Standard Time': 'Europe/Budapest', 'E. Europe Standard Time': 'Europe/Chisinau', 'GTB Standard Time': 'Europe/Athens', 'FLE Standard Time': 'Europe/Helsinki', 'Turkey Standard Time': 'Europe/Istanbul', 'Russian Standard Time': 'Europe/Moscow',
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver', 'Pacific Standard Time': 'America/Los_Angeles', 'E. South America Standard Time': 'America/Sao_Paulo', 'Argentina Standard Time': 'America/Argentina/Buenos_Aires',
  'Arabian Standard Time': 'Asia/Dubai', 'Arab Standard Time': 'Asia/Riyadh', 'Pakistan Standard Time': 'Asia/Karachi', 'India Standard Time': 'Asia/Kolkata', 'SE Asia Standard Time': 'Asia/Bangkok', 'China Standard Time': 'Asia/Shanghai', 'Singapore Standard Time': 'Asia/Singapore', 'Tokyo Standard Time': 'Asia/Tokyo', 'Korea Standard Time': 'Asia/Seoul', 'AUS Eastern Standard Time': 'Australia/Sydney', 'New Zealand Standard Time': 'Pacific/Auckland', UTC: 'UTC',
};

const clocks = new Map<string, Intl.DateTimeFormat | null>();
export function clockOf(zone: string): Intl.DateTimeFormat | null {
  const known = clocks.get(zone);
  if (known !== undefined) return known;
  let made: Intl.DateTimeFormat | null = null;
  try { made = new Intl.DateTimeFormat('en-GB', { timeZone: ZONES[zone] ?? zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { /* not a zone that anybody knows: then the time of this computer */ }
  clocks.set(zone, made);
  return made;
}
const flat = (w: Clocked) => Date.UTC(w.y, w.mo, w.d, w.h, w.mi, w.s);
const wallOf = (t: number): Clocked => { const d = new Date(t); return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() }; };

/** The moment at which a clock on the wall in a zone shows this */
export function moment(w: Clocked, zone: string | null): number {
  const clock = zone === null ? null : clockOf(zone);
  if (!clock) return new Date(w.y, w.mo, w.d, w.h, w.mi, w.s).getTime();
  const want = flat(w);
  let t = want;
  // The offset depends on the moment, and the moment on the offset
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(clock.formatToParts(t).map((x) => [x.type, Number(x.value)]));
    t += want - Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  }
  return t;
}

export function readWhen(value: string, params: Record<string, string>): When | null {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const n = (i: number) => Number(m[i] ?? 0);
  return { wall: { y: n(1), mo: n(2) - 1, d: n(3), h: n(4), mi: n(5), s: n(6) }, zone: m[7] ? 'UTC' : params.TZID ?? null, all: m[4] === undefined };
}
const momentOf = (w: When) => moment(w.wall, w.zone);

export function readRule(value: string): Rule | null {
  const r = Object.fromEntries(value.split(';').map((x) => x.split('=') as [string, string]));
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.FREQ ?? '')) return null;
  const nums = (v?: string) => (v ? v.split(',').map(Number).filter(Number.isInteger) : []);
  const until = r.UNTIL ? readWhen(r.UNTIL, {}) : null;
  return {
    freq: r.FREQ!, every: Math.max(1, Number(r.INTERVAL) || 1), count: Number(r.COUNT) || 0,
    until: until ? (until.all ? momentOf(until) + DAY - 1 : momentOf(until)) : null,
    byDay: (r.BYDAY ?? '').split(',').flatMap((x): [number, number][] => { const m = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(x); return m ? [[Number(m[1] ?? 0), DAYS.indexOf(m[2]!)]] : []; }),
    byDate: nums(r.BYMONTHDAY), byMonth: nums(r.BYMONTH).map((x) => x - 1), pos: nums(r.BYSETPOS), first: Math.max(0, DAYS.indexOf(r.WKST ?? 'MO')),
  };
}

const words = (v: string) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 200);
export function lasts(v: string): number {
  const m = /^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v);
  return m ? (Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0)) * DAY + (Number(m[3] ?? 0) * 3600 + Number(m[4] ?? 0) * 60 + Number(m[5] ?? 0)) * 1000 : 0;
}

function readEntries(text: string): Entry[] {
  const all: Entry[] = [];
  let at: (Partial<Entry> & { end?: When; exdates: When[]; of_?: When }) | null = null;
  let inside = 0; // an alarm in an event has lines of the same names
  for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (line === 'BEGIN:VEVENT') { at = { exdates: [] }; inside = 0; continue; }
    if (!at) continue;
    if (line.startsWith('BEGIN:')) { inside++; continue; }
    if (line === 'END:VEVENT') {
      if (at.from) {
        const from = momentOf(at.from);
        const end = at.end ? momentOf(at.end) - from : (at.long ?? 0) || (at.from.all ? DAY : 0);
        all.push({ uid: at.uid ?? '', title: at.title || 'Busy', where: at.where ?? '', from: at.from, long: Math.max(0, end), rule: at.rule ?? null, not: new Set(at.exdates.map(momentOf)), of: at.of_ ? momentOf(at.of_) : null, off: at.off ?? false });
      }
      at = null;
      continue;
    }
    if (line.startsWith('END:')) { inside--; continue; }
    if (inside) continue;
    const m = /^([A-Z-]+)((?:;[^=:;]+=(?:"[^"]*"|[^:;"]*))*):(.*)$/s.exec(line);
    if (!m) continue;
    const params = Object.fromEntries([...m[2]!.matchAll(/;([^=]+)=(?:"([^"]*)"|([^;]*))/g)].map((p) => [p[1]!.toUpperCase(), p[2] ?? p[3] ?? '']));
    const value = m[3]!;
    const when = () => readWhen(value, params);
    switch (m[1]) {
      case 'UID': at.uid = value; break;
      case 'SUMMARY': at.title = words(value); break;
      case 'LOCATION': at.where = words(value); break;
      case 'STATUS': at.off = value === 'CANCELLED'; break;
      case 'DTSTART': { const w = when(); if (w) at.from = w; break; }
      case 'DTEND': { const w = when(); if (w) at.end = w; break; }
      case 'DURATION': at.long = lasts(value); break;
      case 'RRULE': at.rule = readRule(value); break;
      case 'RECURRENCE-ID': { const w = when(); if (w) at.of_ = w; break; }
      case 'EXDATE': at.exdates.push(...value.split(',').flatMap((v) => readWhen(v, params) ?? [])); break;
    }
  }
  return all;
}

/** Each day on which it is, as days since 1970, for one week, month or year of the rule */
function daysIn(r: Rule, start: Clocked, n: number): number[] {
  const first = Math.floor(flat({ ...start, h: 0, mi: 0, s: 0 }) / DAY);
  const weekday = (d: number) => (d + 4) % 7;
  const fits = (d: number) => !r.byMonth.length || r.byMonth.includes(new Date(d * DAY).getUTCMonth());
  let out: number[] = [];
  const month = (y: number, mo: number) => {
    const from = Date.UTC(y, mo, 1) / DAY;
    const size = Date.UTC(y, mo + 1, 1) / DAY - from;
    const all = Array.from({ length: size }, (_, i) => from + i);
    if (r.byDate.length) return all.filter((_, i) => r.byDate.includes(i + 1) || r.byDate.includes(i - size)).filter((d) => !r.byDay.length || r.byDay.some(([, w]) => w === weekday(d)));
    if (r.byDay.length) return all.filter((d, i) => r.byDay.some(([k, w]) => w === weekday(d) && (k === 0 || k === Math.floor(i / 7) + 1 || k === -(Math.floor((size - 1 - i) / 7) + 1))));
    return start.d <= size ? [from + start.d - 1] : [];
  };
  if (r.freq === 'DAILY') out = [first + n * r.every].filter((d) => !r.byDay.length || r.byDay.some(([, w]) => w === weekday(d)));
  else if (r.freq === 'WEEKLY') {
    const monday = first - ((weekday(first) - r.first + 7) % 7) + n * r.every * 7;
    const on = r.byDay.length ? r.byDay.map(([, w]) => w) : [weekday(first)];
    out = Array.from({ length: 7 }, (_, i) => monday + i).filter((d) => on.includes(weekday(d)));
  } else if (r.freq === 'MONTHLY') { const mo = start.mo + n * r.every; out = month(start.y + Math.floor(mo / 12), ((mo % 12) + 12) % 12); }
  else out = (r.byMonth.length ? r.byMonth : [start.mo]).flatMap((mo) => month(start.y + n * r.every, mo));
  out = out.filter(fits).sort((a, b) => a - b);
  return r.pos.length ? out.filter((_, i) => r.pos.includes(i + 1) || r.pos.includes(i - out.length)) : out;
}

const PERIOD: Record<string, number> = { DAILY: 1, WEEKLY: 7, MONTHLY: 28, YEARLY: 365 };

/** When it begins, each time between two moments */
export function starts(e: Pick<Entry, 'from' | 'long' | 'rule'>, from: number, to: number): number[] {
  const first = momentOf(e.from);
  if (!e.rule) return [first];
  const r = e.rule;
  const out: number[] = [];
  let count = 0;
  const longest = r.freq === 'MONTHLY' ? 31 : r.freq === 'YEARLY' ? 366 : PERIOD[r.freq]!;
  // Without a count, what lies long before can be left out
  let n = r.count ? 0 : Math.max(0, Math.floor((from - e.long - first) / DAY / longest / r.every) - 2);
  for (let left = 6000; left > 0; left--, n++) {
    for (const d of daysIn(r, e.from.wall, n)) {
      const day = wallOf(d * DAY);
      const t = moment({ ...e.from.wall, y: day.y, mo: day.mo, d: day.d }, e.from.zone);
      if (t < first) continue;
      if (r.until !== null && t > r.until) return out;
      if (r.count && ++count > r.count) return out;
      if (t >= to) return out;
      out.push(t);
    }
    if (first + n * r.every * PERIOD[r.freq]! * DAY > to + 366 * DAY * r.every) break; // a rule that never fits
  }
  return out;
}

/** What is in a calendar between two moments, the earliest first */
export function happenings(text: string, from: number, to: number): Happening[] {
  if (!/BEGIN:VCALENDAR/.test(text.slice(0, 2000))) throw new Error('Not a calendar');
  const all = readEntries(text);
  const moved = new Set(all.filter((e) => e.of !== null).map((e) => `${e.uid} ${e.of}`));
  return all.flatMap((e) => (e.off ? [] : starts(e, from, to).filter((t) => t < to && t + Math.max(e.long, 1) > from && !e.not.has(t) && (e.of !== null || !moved.has(`${e.uid} ${t}`))).map((t): Happening => ({ title: e.title, from: t, to: t + e.long, all: e.from.all, where: e.where }))))
    .sort((a, b) => a.from - b.from || a.title.localeCompare(b.title)).slice(0, 1000);
}

/** The address of a calendar, as it was pasted. `webcal:` is only another name for https */
export function calendarFrom(text: string): string | null {
  try {
    const u = new URL(text.trim().replace(/^webcals?:/i, 'https:'));
    return u.protocol === 'https:' && u.hostname.includes('.') && text.length < 2000 ? u.href : null;
  } catch {
    return null;
  }
}
