// What time it is elsewhere. The computer knows every zone and when its clocks change; this only asks it in the right way

import { list, rec, str } from './read.ts';

/** Names that changed, or that nobody would look for */
const NAMES: Record<string, string> = { Calcutta: 'Kolkata', Saigon: 'Ho Chi Minh City', Katmandu: 'Kathmandu', Kiev: 'Kyiv', Rangoon: 'Yangon', Asmera: 'Asmara', Godthab: 'Nuuk', Faeroe: 'Faroe Islands', Ho_Chi_Minh: 'Ho Chi Minh City', Port_of_Spain: 'Port of Spain', Dar_es_Salaam: 'Dar es Salaam' };
/** Countries and large cities that share the clock of another one */
const ALSO: Record<string, string> = {
  'Africa/Lagos': 'Nigeria Abuja Kano Ibadan Port Harcourt Benin City West Africa WAT', 'Africa/Accra': 'Ghana Kumasi', 'Africa/Abidjan': 'Ivory Coast Côte d’Ivoire Senegal', 'Africa/Nairobi': 'Kenya East Africa EAT Mombasa', 'Africa/Kampala': 'Uganda', 'Africa/Kigali': 'Rwanda', 'Africa/Addis_Ababa': 'Ethiopia', 'Africa/Dar_es_Salaam': 'Tanzania', 'Africa/Johannesburg': 'South Africa Cape Town Durban Pretoria SAST', 'Africa/Cairo': 'Egypt', 'Africa/Casablanca': 'Morocco Rabat', 'Africa/Douala': 'Cameroon Yaoundé', 'Africa/Harare': 'Zimbabwe', 'Africa/Lusaka': 'Zambia',
  'Europe/London': 'United Kingdom UK England Scotland Wales Britain Manchester Birmingham GMT BST', 'Europe/Dublin': 'Ireland', 'Europe/Paris': 'France CET', 'Europe/Berlin': 'Germany Munich Hamburg Frankfurt CET', 'Europe/Madrid': 'Spain Barcelona', 'Europe/Rome': 'Italy Milan', 'Europe/Amsterdam': 'Netherlands Holland', 'Europe/Brussels': 'Belgium', 'Europe/Zurich': 'Switzerland Geneva', 'Europe/Vienna': 'Austria', 'Europe/Lisbon': 'Portugal', 'Europe/Stockholm': 'Sweden', 'Europe/Oslo': 'Norway', 'Europe/Copenhagen': 'Denmark', 'Europe/Helsinki': 'Finland', 'Europe/Warsaw': 'Poland', 'Europe/Kiev': 'Ukraine Kyiv', 'Europe/Istanbul': 'Turkey Ankara', 'Europe/Athens': 'Greece', 'Europe/Moscow': 'Russia',
  'America/New_York': 'USA United States Eastern EST EDT ET Boston Miami Washington Atlanta Philadelphia', 'America/Chicago': 'USA Central CST CDT Houston Dallas Austin Texas', 'America/Denver': 'USA Mountain MST MDT', 'America/Los_Angeles': 'USA Pacific PST PDT PT San Francisco Seattle California Las Vegas San Diego', 'America/Phoenix': 'Arizona', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawaii', 'America/Toronto': 'Canada Ottawa Montreal', 'America/Vancouver': 'Canada British Columbia', 'America/Mexico_City': 'Mexico', 'America/Sao_Paulo': 'Brazil Rio de Janeiro', 'America/Buenos_Aires': 'Argentina', 'America/Bogota': 'Colombia', 'America/Santiago': 'Chile', 'America/Lima': 'Peru', 'America/Jamaica': 'Kingston',
  'Asia/Dubai': 'United Arab Emirates UAE Abu Dhabi', 'Asia/Riyadh': 'Saudi Arabia Jeddah', 'Asia/Qatar': 'Doha', 'Asia/Jerusalem': 'Israel Tel Aviv', 'Asia/Tehran': 'Iran', 'Asia/Karachi': 'Pakistan Lahore Islamabad', 'Asia/Calcutta': 'India Kolkata Mumbai Delhi Bangalore Bengaluru Chennai Hyderabad IST', 'Asia/Dhaka': 'Bangladesh', 'Asia/Colombo': 'Sri Lanka', 'Asia/Bangkok': 'Thailand', 'Asia/Saigon': 'Vietnam Hanoi', 'Asia/Jakarta': 'Indonesia', 'Asia/Singapore': 'Singapore', 'Asia/Kuala_Lumpur': 'Malaysia', 'Asia/Manila': 'Philippines', 'Asia/Hong_Kong': 'Hong Kong HKT', 'Asia/Shanghai': 'China Beijing Shenzhen Guangzhou', 'Asia/Taipei': 'Taiwan', 'Asia/Seoul': 'South Korea', 'Asia/Tokyo': 'Japan Osaka JST',
  'Australia/Sydney': 'Australia Canberra AEST AEDT', 'Australia/Melbourne': 'Australia', 'Australia/Brisbane': 'Australia Queensland', 'Australia/Perth': 'Western Australia', 'Pacific/Auckland': 'New Zealand Wellington', UTC: 'GMT Zulu universal',
};
const formats = new Map<string, Intl.DateTimeFormat>();
const formatOf = (zone: string) => { let f = formats.get(zone); if (!f) formats.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })); return f; };
export const isZone = (z: unknown): z is string => { if (typeof z !== 'string' || z.length > 60) return false; try { formatOf(z); return true; } catch { return false; } };
export const zones = (): string[] => ['UTC', ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'UTC')];

export interface Clock { year: number; month: number; day: number; hour: number; minute: number }
export function clockAt(zone: string, ms: number): Clock {
  const p = Object.fromEntries(formatOf(zone).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { year: p.year!, month: p.month!, day: p.day!, hour: p.hour!, minute: p.minute! };
}
const asUtc = (c: Clock) => Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute);
/** Minutes that a zone is ahead of UTC at that moment */
export const offsetAt = (zone: string, ms: number): number => (asUtc(clockAt(zone, ms)) - Math.floor(ms / 60_000) * 60_000) / 60_000;
/** The moment at which the clock there shows this. A time that is skipped when clocks go forward is the one an hour later */
export function momentOf(c: Clock, zone: string): number {
  const at = asUtc(c);
  const [before, after] = [at - offsetAt(zone, at - 86_400_000) * 60_000, at - offsetAt(zone, at + 86_400_000) * 60_000];
  const right = [before, after].filter((ms) => asUtc(clockAt(zone, ms)) === at);
  return right.length ? Math.min(...right) : before;
}
/** How many days ahead of the first zone the other one is: -1, 0 or 1 */
export const daysApart = (from: Clock, to: Clock): number => Math.round((Date.UTC(to.year, to.month - 1, to.day) - Date.UTC(from.year, from.month - 1, from.day)) / 86_400_000);

export const placeOf = (zone: string): string => { const last = zone.split('/').at(-1)!; return NAMES[last] ?? last.replaceAll('_', ' '); };
export function offsetText(minutes: number): string {
  const n = Math.abs(minutes);
  return n === 0 ? 'UTC' : `UTC${minutes < 0 ? '−' : '+'}${Math.floor(n / 60)}${n % 60 ? `:${String(n % 60).padStart(2, '0')}` : ''}`;
}
/** Beside another place: “5 hours behind” */
export function apartText(minutes: number): string {
  if (!minutes) return 'the same time';
  const n = Math.abs(minutes) / 60;
  return `${n === 0.5 ? 'half an hour' : `${Number.isInteger(n) ? n : String(n).replace(/\.5$/, '½').replace(/\.25$/, '¼').replace(/\.75$/, '¾')} hour${n === 1 ? '' : 's'}`} ${minutes < 0 ? 'behind' : 'ahead'}`;
}
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[_/]/g, ' ');
export function findZones(text: string, all = zones(), most = 8): string[] {
  const q = plain(text).trim();
  if (!q) return [];
  const rank = (z: string): number => {
    const [name, also] = [plain(placeOf(z)), plain(ALSO[z] ?? '')];
    return name === q ? 0 : name.startsWith(q) ? 1 : ` ${also}`.includes(` ${q}`) ? 2 : ` ${name}`.includes(` ${q}`) ? 3 : plain(z).includes(q) ? 4 : 9;
  };
  return all.map((z) => [rank(z), z] as const).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || placeOf(a[1]).localeCompare(placeOf(b[1]))).slice(0, most).map(([, z]) => z);
}

/** How the converter was left */
export interface ConvertKept { pane: 'units' | 'zones'; kind: string; pairs: Record<string, [string, string]>; zones: string[]; h24: boolean }
export function readConvert(raw: unknown, here: string): ConvertKept {
  const r = rec(raw);
  const kept = [...new Set(list(r.zones).filter(isZone))].slice(0, 12);
  return {
    pane: r.pane === 'zones' ? 'zones' : 'units', kind: str(r.kind, 'money'), h24: r.h24 === true,
    pairs: Object.fromEntries(Object.entries(rec(r.pairs)).filter((x): x is [string, [string, string]] => Array.isArray(x[1]) && x[1].length === 2 && x[1].every((y) => typeof y === 'string'))),
    zones: kept.length ? kept : [...new Set([isZone(here) ? here : 'UTC', 'Europe/London', 'America/New_York', 'Asia/Dubai'])],
  };
}
