// Files of calendars (.ics), and what accounts that speak CalDAV send. What isn't known here, such as who
// is invited, stays in the text as it was when an event is changed

import { clockOf, lasts, readWhen, type When, ZONES } from './calendar.ts';
import { between, type Ev, later, momentIn, readEv, type Swap, wallAt, wallFrom } from './events.ts';
import { plusDays, type Wall } from './remind.ts';

/** A part between BEGIN and END: its lines, and the parts in it, in their order */
export interface Part { name: string; in: (string | Part)[] }
const isPart = (x: string | Part): x is Part => typeof x !== 'string';

export function readParts(text: string): Part[] {
  const top: Part = { name: '', in: [] };
  const on = [top];
  for (const line of text.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').split(/\r\n|\n|\r/)) {
    const m = /^(BEGIN|END):\s*([\w-]+)\s*$/i.exec(line);
    if (!m) { if (line) on.at(-1)!.in.push(line); continue; }
    if (m[1]!.toUpperCase() === 'BEGIN') { const p: Part = { name: m[2]!.toUpperCase(), in: [] }; on.at(-1)!.in.push(p); if (on.length < 20) on.push(p); } else if (on.length > 1 && on.at(-1)!.name === m[2]!.toUpperCase()) on.pop();
  }
  return top.in.filter(isPart);
}
/** No line is longer than 75 bytes */
function folded(line: string): string {
  const out: string[] = [];
  let now = '';
  let n = 0;
  for (const c of line) { const b = Buffer_(c); if (n + b > 74) { out.push(now); now = ' '; n = 1; } now += c; n += b; }
  return [...out, now].join('\r\n');
}
const Buffer_ = (c: string) => { const p = c.codePointAt(0)!; return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
export const writeParts = (all: Part[]): string => all.map((p) => `BEGIN:${p.name}\r\n${p.in.map((x) => (isPart(x) ? writeParts([x]) : `${folded(x)}\r\n`)).join('')}END:${p.name}\r\n`).join('');

interface Line { name: string; params: Record<string, string>; value: string }
function readLine(line: string): Line | null {
  const m = /^(?:[\w-]+\.)?([\w-]+)((?:;[^=:;]+=(?:"[^"]*"|[^:;"]*)(?:,(?:"[^"]*"|[^:;",]*))*)*):(.*)$/s.exec(line);
  return m ? { name: m[1]!.toUpperCase(), params: Object.fromEntries([...m[2]!.matchAll(/;([^=]+)=(?:"([^"]*)"|([^;]*))/g)].map((p) => [p[1]!.toUpperCase(), p[2] ?? p[3] ?? ''])), value: m[3]! } : null;
}
const nameOf = (line: string) => /^(?:[\w-]+\.)?([\w-]+)[;:]/.exec(line)?.[1]?.toUpperCase() ?? '';
const plain = (v: string) => v.replace(/\\([nN,;\\])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));
const safe = (v: string) => v.replace(/\r\n?/g, '\n').replace(/[\\,;]/g, '\\$&').replace(/\n/g, '\\n');
const one = (v: string) => plain(v).replace(/\s+/g, ' ').trim();

const zoneOf = (w: When): string => { if (w.all || !w.zone) return ''; const z = ZONES[w.zone] ?? w.zone.replace(/^\/(?:[^/]+\/)+(?=[A-Z][a-z]+\/)/, ''); return clockOf(z) ? z : ''; };
const lineOf = (p: Part, name: string): Line | null => { const l = p.in.find((x) => !isPart(x) && nameOf(x) === name); return l ? readLine(l as string) : null; };
const whenOf = (l: Line | null): When | null => (l ? readWhen(l.value, l.params) : null);
/** What the wall in the zone of the event shows then */
const inZone = (w: When, zone: string, all: boolean): Wall => { const wall = wallFrom(w.wall); if (all) return `${wall.slice(0, 10)}T00:00`; const own = zoneOf(w) || (w.zone ? 'UTC' : ''); return own === zone || !own ? wall : wallAt(momentIn(wall, own), zone); };

function mindOf(p: Part): number | null {
  for (const a of p.in) {
    if (!isPart(a) || a.name !== 'VALARM') continue;
    const t = lineOf(a, 'TRIGGER');
    if (!t || t.params.RELATED === 'END' || t.params.VALUE === 'DATE-TIME' || !/^[-+]?P/.test(t.value)) continue;
    const ms = lasts(t.value.replace(/^-/, ''));
    return Math.round((t.value.startsWith('-') ? ms : -ms) / 60_000) || 0;
  }
  return null;
}
interface Read { title: string; where: string; note: string; from: Wall; to: Wall; all: boolean; zone: string }
function readOne(p: Part, like?: Ev): Read | null {
  const start = whenOf(lineOf(p, 'DTSTART'));
  if (!start) return null;
  const all = like?.all ?? start.all;
  // A time in UTC is shown in no zone of its own, so it is kept as one
  const zone = like ? like.zone : all ? '' : zoneOf(start) || (start.zone ? 'UTC' : '');
  const from = inZone(start, zone, all);
  const end = whenOf(lineOf(p, 'DTEND'));
  const long = lineOf(p, 'DURATION');
  let to = end ? inZone(end, zone, all) : long ? later(from, lasts(long.value) / 60_000) : all ? plusDays(from, 1) : from;
  if (all) to = to > from ? plusDays(to, -1) : from;
  const word = (n: string) => lineOf(p, n)?.value ?? '';
  return { title: one(word('SUMMARY')), where: one(word('LOCATION')), note: plain(word('DESCRIPTION')).trim(), from, to: to < from ? from : to, all, zone };
}

/** The events of a file, each with its other times. `id` says what one is called here, by what it is called there */
export function fromIcs(text: string, id: (uid: string, n: number) => string): Ev[] {
  const events = readParts(text).filter((p) => p.name === 'VCALENDAR').flatMap((c) => c.in.filter((x): x is Part => isPart(x) && x.name === 'VEVENT'));
  const by = new Map<string, Part[]>();
  events.forEach((p, i) => { const uid = lineOf(p, 'UID')?.value.trim() || `none ${i}`; by.set(uid, [...(by.get(uid) ?? []), p]); });
  return [...by].flatMap(([uid, parts], n): Ev[] => {
    const own = uid.startsWith('none ') ? '' : uid;
    // An invitation to one time of many comes without the others
    const main = parts.find((p) => !lineOf(p, 'RECURRENCE-ID')) ?? parts[0]!;
    const r = readOne(main);
    if (!r || lineOf(main, 'STATUS')?.value === 'CANCELLED') return [];
    const rule = lineOf(main, 'RECURRENCE-ID') ? '' : (lineOf(main, 'RRULE')?.value ?? '');
    const e = readEv({ ...r, id: id(own || `${r.title} ${r.from}`, n), uid: own, title: r.title || 'Busy', color: '', rule, mind: mindOf(main), guests: main.in.filter((x) => !isPart(x) && nameOf(x) === 'ATTENDEE').length, at: Date.now() });
    if (!e) return [];
    if (!e.rule) return [e];
    e.not = main.in.flatMap((x) => { const l = !isPart(x) && nameOf(x) === 'EXDATE' ? readLine(x) : null; return l ? l.value.split(',').flatMap((v) => { const w = readWhen(v, l.params); return w ? [inZone(w, e.zone, e.all)] : []; }) : []; });
    e.swaps = parts.filter((p) => p !== main).flatMap((p): Swap[] => {
      const w = whenOf(lineOf(p, 'RECURRENCE-ID'));
      if (!w) return [];
      const of = inZone(w, e.zone, e.all);
      if (lineOf(p, 'STATUS')?.value === 'CANCELLED') return [{ of, off: true }];
      const x = readOne(p, e);
      return x ? [{ of, title: x.title || 'Busy', where: x.where, note: x.note, from: x.from, to: x.to }] : [];
    });
    return [readEv(e)!];
  });
}

// ---------- and back ----------

const digits = (w: Wall) => `${w.replace(/[-:]/g, '')}00`;
const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
function timed(name: string, w: Wall, all: boolean, zone: string): string {
  return all ? `${name};VALUE=DATE:${w.slice(0, 10).replaceAll('-', '')}` : zone === 'UTC' ? `${name}:${digits(w)}Z` : zone ? `${name};TZID=${zone}:${digits(w)}` : `${name}:${digits(w)}`;
}
const alarm = (e: Ev): Part[] => (e.mind === null ? [] : [{ name: 'VALARM', in: ['ACTION:DISPLAY', `DESCRIPTION:${safe(e.title)}`, `TRIGGER:${e.mind === 0 ? 'PT0S' : `${e.mind < 0 ? '' : '-'}PT${Math.abs(e.mind)}M`}`] }]);
const KNOWN = ['SUMMARY', 'LOCATION', 'DESCRIPTION', 'DTSTART', 'DTEND', 'DURATION', 'RRULE', 'EXDATE', 'DTSTAMP', 'LAST-MODIFIED', 'SEQUENCE', 'RECURRENCE-ID'];

/** The lines of one event that are known here. What was there and is the same now stays as it was written */
function dress(p: Part, e: Ev, s: Swap | null, now: number): Part {
  const was = readOne(p, { ...e });
  const long = between(e.from, e.to);
  const from = s ? (s.from ?? s.of) : e.from;
  const to = s ? (s.to ?? later(from, long)) : e.to;
  const [title, where, note] = [s?.title ?? e.title, s?.where ?? e.where, s?.note ?? e.note];
  const rich = p.in.filter((x) => !isPart(x) || x.name !== 'VALARM');
  const alarms = p.in.filter((x): x is Part => isPart(x) && x.name === 'VALARM');
  const kept = rich.filter((x) => isPart(x) || !KNOWN.includes(nameOf(x)));
  const old = (name: string) => rich.filter((x): x is string => !isPart(x) && nameOf(x) === name);
  const same = (name: string, value: string, is: string): string[] => (was && value === is && old(name).length ? old(name) : value ? [`${name}:${safe(value)}`] : []);
  const n = Number(lineOf(p, 'SEQUENCE')?.value ?? 0) || 0;
  const main: string[] = [
    `DTSTAMP:${stamp(now)}`, `LAST-MODIFIED:${stamp(now)}`, `SEQUENCE:${n + (was ? 1 : 0)}`, ...(s ? [timed('RECURRENCE-ID', s.of, e.all, e.zone)] : []),
    ...same('SUMMARY', title, was?.title ?? ''), ...same('LOCATION', where, was?.where ?? ''), ...same('DESCRIPTION', note, was?.note ?? ''),
    timed('DTSTART', from, e.all, e.zone), timed('DTEND', e.all ? plusDays(to, 1) : to, e.all, e.zone), ...(!s && e.rule ? [`RRULE:${e.rule}`] : []), ...(!s ? e.not.map((w) => timed('EXDATE', w, e.all, e.zone)) : []),
  ];
  return { name: 'VEVENT', in: [...kept.filter((x) => !isPart(x)), ...main, ...kept.filter(isPart), ...(was && mindOf(p) === e.mind ? alarms : alarm(e))] };
}

/** The changes of a clock in a zone, written out for the years that matter, so that programs without a list of zones know them too */
export function zonePart(zone: string, year: number): Part {
  const off = (t: number) => Math.round((Date.parse(`${wallAt(t, zone)}Z`) - Math.floor(t / 60_000) * 60_000) / 60_000);
  const sign = (m: number) => `${m < 0 ? '-' : '+'}${String(Math.floor(Math.abs(m) / 60)).padStart(2, '0')}${String(Math.abs(m) % 60).padStart(2, '0')}`;
  const [a, b] = [Date.UTC(year - 1, 0, 1), Date.UTC(year + 11, 0, 1)];
  const at: { t: number; from: number; to: number }[] = [];
  const DAY = 86_400_000;
  let last = off(a);
  for (let t = a; t < b; t += DAY * 7) {
    const next = off(t + DAY * 7);
    if (next === last) continue;
    let [lo, hi] = [t, t + DAY * 7];
    while (hi - lo > 60_000) { const mid = Math.floor((lo + hi) / 120_000) * 60_000; if (off(mid) === last) lo = mid; else hi = mid; }
    at.push({ t: hi, from: last, to: next });
    last = next;
  }
  const low = Math.min(off(a), ...at.map((x) => x.to));
  const first: Part = { name: 'STANDARD', in: [`DTSTART:${year - 1}0101T000000`, `TZOFFSETFROM:${sign(off(a))}`, `TZOFFSETTO:${sign(off(a))}`] };
  const parts = at.map((x): Part => ({ name: x.to > low ? 'DAYLIGHT' : 'STANDARD', in: [`DTSTART:${digits(new Date(x.t + x.from * 60_000).toISOString().slice(0, 16))}`, `TZOFFSETFROM:${sign(x.from)}`, `TZOFFSETTO:${sign(x.to)}`] }));
  return { name: 'VTIMEZONE', in: [`TZID:${zone}`, first, ...parts] };
}

const KIT = ['VERSION:2.0', 'PRODID:-//MLabs//Dockyard//EN', 'CALSCALE:GREGORIAN'];
const parts = (e: Ev, now: number, uid: string): Part[] => {
  const blank = (): Part => ({ name: 'VEVENT', in: [`UID:${uid}`] });
  return [dress(blank(), e, null, now), ...e.swaps.filter((s) => !s.off).map((s) => dress(blank(), e, s, now))];
};
/** Times that are off are left out as others are */
const offs = (e: Ev): Ev => ({ ...e, not: [...new Set([...e.not, ...e.swaps.filter((s) => s.off).map((s) => s.of)])].sort() });
export const uidOf = (e: Ev): string => e.uid || `dockyard-${e.id}`;
export function toIcs(all: Ev[], now = Date.now()): string {
  const zones = new Map<string, number>();
  for (const e of all) if (e.zone && e.zone !== 'UTC') zones.set(e.zone, Math.min(zones.get(e.zone) ?? 9999, Number(e.from.slice(0, 4))));
  return writeParts([{ name: 'VCALENDAR', in: [...KIT, ...[...zones].map(([z, y]) => zonePart(z, y)), ...all.flatMap((e) => parts(offs(e), now, uidOf(e)))] }]);
}
/** The same file with what was changed here. Who is invited, and all else that Dockyard doesn't show, stays */
export function patchIcs(text: string, e_: Ev, now = Date.now()): string {
  const e = offs(e_);
  const cal = readParts(text).find((p) => p.name === 'VCALENDAR');
  if (!cal) return toIcs([e], now);
  const old = cal.in.filter((x): x is Part => isPart(x) && x.name === 'VEVENT');
  const main = old.find((p) => !lineOf(p, 'RECURRENCE-ID')) ?? { name: 'VEVENT', in: [`UID:${uidOf(e)}`] };
  const ofOld = new Map(old.filter((p) => p !== main).flatMap((p) => { const w = whenOf(lineOf(p, 'RECURRENCE-ID')); return w ? [[inZone(w, e.zone, e.all), p] as const] : []; }));
  const base = main.in.filter((x) => !isPart(x) && !['RRULE', 'EXDATE', 'RDATE'].includes(nameOf(x)));
  const has = cal.in.some((x) => isPart(x) && x.name === 'VTIMEZONE' && lineOf(x, 'TZID')?.value === e.zone);
  return writeParts([{ name: 'VCALENDAR', in: [
    ...cal.in.filter((x) => !isPart(x) || x.name !== 'VEVENT'), ...(e.zone && e.zone !== 'UTC' && !has ? [zonePart(e.zone, Number(e.from.slice(0, 4)))] : []),
    dress(main, e, null, now), ...e.swaps.filter((s) => !s.off).map((s) => dress(ofOld.get(s.of) ?? { name: 'VEVENT', in: base }, e, s, now)),
  ] }]);
}
