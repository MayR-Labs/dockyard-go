// What ⌘K understands by itself, without an AI: a sum, a conversion, the time elsewhere, an alarm, an event, a note and a question

import { Wrong, neat, work } from './calc/sum.ts';
import { convert, KINDS, type Kind, type Rates, unitsOf } from './calc/units.ts';
import { lengthFrom } from './count.ts';
import { DAYS, remindFrom } from './remind.ts';
import { findZones } from './zones.ts';

export type Quick =
  | { is: 'sum'; text: string; value: number }
  | { is: 'unit'; n: number; from: string; to: string; value: number }
  | { is: 'money'; n: number; from: string; to: string }
  | { is: 'time'; zone: string }
  | { is: 'alarm'; hour: number; minute: number; days: number[]; name: string }
  | { is: 'event'; text: string; day: string; time: string }
  | { is: 'note'; text: string }
  | { is: 'ask'; text: string };

// ---------- sums ----------

function sum(text: string): Quick | null {
  if (!/\d/.test(text) || text.length > 200) return null;
  // A day, a number of a phone or a version isn't a sum
  if (/^[\d.,\s]+$/.test(text) || /^\d{1,4}([-/.])\d{1,2}\1\d{1,4}$/.test(text) || /^\+?[\d\s()]*-?[\d\s()-]{7,}$/.test(text) && !/\d\s+-\s+\d/.test(text)) return null;
  const plain = text.replace(/=\s*$/, '').replace(/([\d.,]+)\s*%\s*(?:of|off)\s+([\d.,]+)/i, (all, p: string, of: string) => (/off/i.test(all) ? `(${of}*(1-${p}/100))` : `(${p}/100*${of})`)).replace(/(\d)\s*x\s*(?=\d)/gi, '$1*');
  if (!/[-+*/×÷^%!√(]/.test(plain) || /[a-z]{2,}/i.test(plain.replace(/\b(?:sqrt|cbrt|sin|cos|tan|log|ln|abs|round|floor|ceil|pi|mod)\b/gi, ''))) return null;
  try { const value = work(plain, { degrees: true, ans: 0, memory: 0 }); return Number.isFinite(value) ? { is: 'sum', text, value } : null; } catch (e) { if (e instanceof Wrong) return null; throw e; }
}

// ---------- conversions ----------

/** Words that the names and the signs don't have */
const MORE: Record<string, string> = {
  metre: 'm', meter: 'm', kilometre: 'km', kilometer: 'km', centimetre: 'cm', centimeter: 'cm', millimetre: 'mm', millimeter: 'mm', inch: 'in', foot: 'ft', mile: 'mi', yard: 'yd', kilo: 'kg', gram: 'g', gramme: 'g', lbs: 'lb', pound: 'lb', ounce: 'oz', stone: 'st', tonne: 't', ton: 't',
  centigrade: 'c', litre: 'l', liter: 'l', millilitre: 'ml', milliliter: 'ml', gallon: 'gal', cup: 'cup', pint: 'pt', teaspoon: 'tsp', tablespoon: 'tbsp', acre: 'ac', hectare: 'ha', sqm: 'm2', sqft: 'ft2', 'square foot': 'ft2', 'square metre': 'm2', 'square meter': 'm2', 'sq ft': 'ft2', 'sq m': 'm2',
  kph: 'kmh', 'km/hr': 'kmh', sec: 's', hr: 'h', hour: 'h', minute: 'min', second: 's', day: 'd', week: 'wk', month: 'mo', year: 'y', yr: 'y', calorie: 'cal', watt: 'w', kilowatt: 'kw',
};
let names: Map<string, [Kind, string][]> | null = null;
function unitNames(): Map<string, [Kind, string][]> {
  if (names) return names;
  names = new Map();
  const put = (word: string, k: Kind, id: string) => { const w = word.toLowerCase(); const all = names!.get(w) ?? []; if (!all.some(([a, b]) => a === k && b === id)) names!.set(w, [...all, [k, id]]); };
  for (const k of Object.keys(KINDS) as Kind[]) for (const [id, [name, sign]] of Object.entries(unitsOf(k))) {
    const whole = name.split(',')[0]!;
    for (const w of [id, sign, sign.replace('²', '2').replace('³', '3'), whole, whole.replace(/s$/, '')]) put(w, k, id);
    if (/litres|metres/i.test(whole)) for (const w of [whole.replace(/tre/i, 'ter'), whole.replace(/tres/i, 'ter')]) put(w, k, id);
  }
  for (const [word, id] of Object.entries(MORE)) for (const k of Object.keys(KINDS) as Kind[]) if (Object.hasOwn(unitsOf(k), id)) for (const w of [word, `${word}s`, word.replace(/foot$/, 'feet')]) put(w, k, id);
  return names;
}
const SIGNS: Record<string, string> = { $: 'USD', '€': 'EUR', '£': 'GBP', '₦': 'NGN', '¥': 'JPY', '₹': 'INR', '₵': 'GHS', '₩': 'KRW', '₺': 'TRY', dollar: 'USD', euro: 'EUR', pound: 'GBP', sterling: 'GBP', quid: 'GBP', naira: 'NGN', yen: 'JPY', yuan: 'CNY', rupee: 'INR', rand: 'ZAR', cedi: 'GHS', franc: 'CHF', shilling: 'KES', won: 'KRW', real: 'BRL', dirham: 'AED' };
const moneyOf = (x: string): string | null => SIGNS[x] ?? SIGNS[x.replace(/s$/, '')] ?? (/^[a-z]{3}$/.test(x) ? x.toUpperCase() : null);
const numberOf = (t: string): number => Number(/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replaceAll(',', '') : t.replace(',', '.'));

function conversion(text: string): Quick | null {
  const m = /^(?:convert\s+|what is\s+|how (?:many|much) is\s+)?([$€£₦¥₹₵₩₺])?\s*(-?\d[\d.,]*)\s*(?:([^\d\s].*?)\s+)?(?:in|to|into|as|=)\s+([^\d].*?)\s*\??$/i.exec(text);
  if (!m) return null;
  const n = numberOf(m[2]!);
  const [a, b] = [(m[1] ?? m[3] ?? '').toLowerCase().trim(), m[4]!.toLowerCase().trim()];
  if (!Number.isFinite(n) || !a) return null;
  const all = unitNames();
  for (const [k, from] of all.get(a) ?? []) for (const [k2, to] of all.get(b) ?? []) if (k === k2 && from !== to) return { is: 'unit', n, from: unitsOf(k)[from]![1], to: unitsOf(k)[to]![1], value: convert(n, k, from, to) };
  const [x, y] = [moneyOf(a), moneyOf(b)];
  return x && y && x !== y ? { is: 'money', n, from: x, to: y } : null;
}
/** Null for a currency that there is no rate of */
export const exchanged = (q: { n: number; from: string; to: string }, r: Rates | null): number | null => { const [a, b] = [r?.of[q.from], r?.of[q.to]]; return a && b ? (q.n / a) * b : null; };
/** As much as somebody reads at once */
export const shortNumber = (n: number): string => {
  const whole = Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-4) ? null : Number(n.toPrecision(Math.abs(n) >= 1e6 ? 12 : 7));
  return whole === null ? neat(n, 7) : whole.toLocaleString('en', { maximumFractionDigits: 6 });
};

// ---------- the rest ----------

function elsewhere(text: string): Quick | null {
  const m = /^(?:what(?:’|')?s?\s+(?:is\s+)?(?:the\s+)?time(?:\s+is\s+it)?\s+(?:in|at)|time\s+(?:in|at)|clock\s+in)\s+(.{2,40}?)\??$/i.exec(text) ?? /^(.{2,40}?)\s+time$/i.exec(text);
  const zone = m && findZones(m[1]!, undefined, 1)[0];
  return zone ? { is: 'time', zone } : null;
}

const DAY = /\b(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday|s|rs)?s?\b/gi;
/** “alarm 7:30 on weekdays”, “wake me at 6”. An alarm is by the clock, so 6 is in the morning */
function alarm(text: string, at: Date): Quick | null {
  const m = /^(?:(?:set\s+)?(?:an?\s+)?alarm(?:\s+clock)?|wake\s+me(?:\s+up)?)\b[:,]?\s*(.*)$/i.exec(text);
  if (!m) return null;
  let rest = ` ${m[1]} `;
  const days = new Set<number>();
  const take = (r: RegExp, f: (m: RegExpExecArray) => void) => { const x = r.exec(rest); if (x) { rest = rest.replace(x[0], ' '); f(x); } };
  const some = (...all: number[]) => all.forEach((d) => days.add(d));
  take(/\b(?:on\s+|every\s+)?(?:weekdays?|working\s+days?)\b/i, () => some(1, 2, 3, 4, 5));
  take(/\b(?:on\s+|at\s+|every\s+)?weekends?\b/i, () => some(0, 6));
  take(/\b(?:every\s*day|daily|every\s+morning)\b/i, () => some(0, 1, 2, 3, 4, 5, 6));
  rest = rest.replace(DAY, (_, d: string) => { days.add(DAYS.findIndex((x) => x.startsWith(d.toLowerCase()))); return ' '; });
  const tomorrow = /\btomorrow\b/i.test(rest);
  let time: [number, number] | null = null;
  take(/\bin\s+([\w.½ ]+?)\s*$/i, (x) => { const ms = lengthFrom(x[1]!); if (ms) { const d = new Date(at.getTime() + ms); time = [d.getHours(), d.getMinutes()]; } });
  if (!time) take(/(?:\bat\s+|\bfor\s+|\bby\s+)?\b(\d{1,2})(?:[:.](\d\d))?\s*(?:([ap])\.?m\b\.?)?/i, (x) => {
    const [h, min, half] = [Number(x[1]), Number(x[2] ?? 0), x[3]?.toLowerCase()];
    if (min > 59 || h > 23 || (half && (h < 1 || h > 12))) return;
    time = [half ? (h % 12) + (half === 'p' ? 12 : 0) : h, min];
  });
  if (!time) return null;
  const [hour, minute] = time as [number, number];
  // An alarm rings at the next time its clock shows that. Another day would need a date, which a reminder has
  if (tomorrow && hour * 60 + minute > at.getHours() * 60 + at.getMinutes()) return null;
  const name = rest.replace(/\btomorrow\b/gi, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:(?:and|on|at|for|to|called|every|,)\s+)+|(?:\s*(?:and|on|at|for|to|every|,))+$/gi, '').replace(/^(?:and|on|at|for|to|every|,)$/i, '');
  return { is: 'alarm', hour, minute, days: [...days].sort(), name: name.slice(0, 80) };
}

function event(text: string, at: Date): Quick | null {
  const m = /^(?:(?:new|add|make|create)\s+(?:an?\s+)?)?(event|meeting|appointment)\b[:,]?\s+(.+)$/i.exec(text);
  if (!m) return null;
  const r = remindFrom(m[2]!, at);
  if (!r || r.when.rep) return null;
  const what = r.text.replace(/\s+/g, ' ').trim();
  const title = m[1]!.toLowerCase() === 'event' ? what : `${m[1]} ${what}`;
  return { is: 'event', text: title.charAt(0).toUpperCase() + title.slice(1), day: r.when.due.slice(0, 10), time: r.when.due.slice(11) };
}

/** What it is, if it is one of these. The first that fits */
export function quickFrom(raw: string, at: Date): Quick | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length < 3 || text.length > 2000) return null;
  const note = /^(?:note|write down|jot down)[:,]?\s+(.+)$/i.exec(text);
  if (note) return { is: 'note', text: raw.trim().replace(/^(?:note|write down|jot down)[:,]?\s+/i, '') };
  const ask = /^(?:ask(?:\s+ai)?|ai)[:,]?\s+(.{2,})$/i.exec(text);
  if (ask) return { is: 'ask', text: ask[1]! };
  return alarm(text, at) ?? event(text, at) ?? elsewhere(text) ?? conversion(text) ?? sum(text) ?? (/^.{8,}\?$/.test(text) && text.includes(' ') ? { is: 'ask', text } : null);
}
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const alarmSays = (q: { hour: number; minute: number; days: number[] }, h24: boolean): string => {
  const two = (n: number) => String(n).padStart(2, '0');
  const time = h24 ? `${two(q.hour)}:${two(q.minute)}` : `${q.hour % 12 || 12}:${two(q.minute)} ${q.hour < 12 ? 'AM' : 'PM'}`;
  const d = q.days.join('');
  return `${time}${!d ? '' : d === '0123456' ? ', every day' : d === '12345' ? ', on weekdays' : d === '06' ? ', at weekends' : `, ${q.days.map((x) => SHORT[x]).join(', ')}`}`;
};
