// What developers look up on websites that then have their tokens: here it stays on the computer

const utf8 = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
export const bytesOf = (s: string): Bytes => utf8.encode(s) as Bytes;
export const hex = (b: Uint8Array | ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

// ---------- Base64 ----------
export function toBase64(b: Uint8Array, url = false): string {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  const out = btoa(s);
  return url ? out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : out;
}
/** Both kinds, with or without its end, and with line breaks in it */
export function fromBase64(text: string): Bytes | null {
  const s = text.replace(/\s+/g, '').replace(/^data:[^,]*;base64,/, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!/^[A-Za-z0-9+/]*$/.test(s) || s.length % 4 === 1) return null;
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
/** As text, or null if it isn't any */
export const textOf = (b: Uint8Array): string | null => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return null; } };

// ---------- tokens ----------
export interface Jwt { header: Record<string, unknown>; payload: unknown; signed: string; signature: Bytes; alg: string }
export function readJwt(text: string): Jwt | null {
  const t = text.trim().replace(/^Bearer\s+/i, '').split('.');
  if (t.length !== 3) return null;
  const part = (s: string): unknown => { const b = fromBase64(s); const x = b && textOf(b); if (x === null) return undefined; try { return JSON.parse(x); } catch { return undefined; } };
  const [header, payload, signature] = [part(t[0]!), part(t[1]!), fromBase64(t[2]!)];
  if (!header || typeof header !== 'object' || payload === undefined || !signature) return null;
  return { header: header as Record<string, unknown>, payload, signed: `${t[0]}.${t[1]}`, signature, alg: String((header as { alg?: unknown }).alg ?? '') };
}
const SHA: Record<string, string> = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' };
/** Whether a secret, or a public key in PEM, belongs to it. An answer in words if that can't be said */
export async function verifyJwt(j: Jwt, key: string): Promise<boolean | string> {
  const [, kind, size] = /^(HS|RS|PS|ES)(256|384|512)$/.exec(j.alg) ?? [];
  if (!kind || !size) return j.alg === 'none' ? 'It has no signature, so anybody can have written it.' : `Dockyard can’t check ${j.alg || 'one without a kind'}.`;
  const hash = SHA[size]!;
  const data = bytesOf(j.signed);
  if (kind === 'HS') return crypto.subtle.verify('HMAC', await crypto.subtle.importKey('raw', bytesOf(key), { name: 'HMAC', hash }, false, ['verify']), j.signature, data);
  const der = /-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/.exec(key);
  const raw = der && fromBase64(der[1]!);
  if (!raw) return `${j.alg} needs the public key, beginning with -----BEGIN PUBLIC KEY-----.`;
  const how = kind === 'ES' ? { name: 'ECDSA', namedCurve: { 256: 'P-256', 384: 'P-384', 512: 'P-521' }[size]! } : { name: kind === 'PS' ? 'RSA-PSS' : 'RSASSA-PKCS1-v1_5', hash };
  try { return await crypto.subtle.verify({ ...how, hash, saltLength: Number(size) / 8 }, await crypto.subtle.importKey('spki', raw, how, false, ['verify']), j.signature, data); } catch { return 'That key isn’t one for this kind of token.'; }
}

// ---------- hashes ----------
/** Only to compare with old lists of files. It protects nothing any more, so browsers don't have it */
export function md5(b: Uint8Array): string {
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
  const all = new Uint8Array(((b.length + 8) >> 6) * 64 + 64);
  all.set(b);
  all[b.length] = 0x80;
  const v = new DataView(all.buffer);
  v.setUint32(all.length - 8, (b.length * 8) >>> 0, true);
  v.setUint32(all.length - 4, Math.floor(b.length / 2 ** 29), true);
  let [a, c, d, e] = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let at = 0; at < all.length; at += 64) {
    let [w, x, y, z] = [a, c, d, e];
    for (let i = 0; i < 64; i++) {
      const r = i >> 4;
      const f = r === 0 ? (x & y) | (~x & z) : r === 1 ? (z & x) | (~z & y) : r === 2 ? x ^ y ^ z : y ^ (x | ~z);
      const g = r === 0 ? i : r === 1 ? (5 * i + 1) % 16 : r === 2 ? (3 * i + 5) % 16 : (7 * i) % 16;
      const n = (w + f + K[i]! + v.getInt32(at + g * 4, true)) | 0;
      const s = S[r * 4 + (i % 4)]!;
      [w, z, y, x] = [z, y, x, (x + ((n << s) | (n >>> (32 - s)))) | 0];
    }
    [a, c, d, e] = [(a + w) | 0, (c + x) | 0, (d + y) | 0, (e + z) | 0];
  }
  const out = new DataView(new ArrayBuffer(16));
  [a, c, d, e].forEach((n, i) => out.setInt32(i * 4, n, true));
  return hex(out.buffer);
}
export async function hashes(b: Bytes, key = ''): Promise<[string, string][]> {
  const names = ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512'];
  if (key) return Promise.all(names.map(async (hash): Promise<[string, string]> => [`HMAC ${hash}`, hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', bytesOf(key), { name: 'HMAC', hash }, false, ['sign']), b))]));
  return [...(await Promise.all(names.map(async (n): Promise<[string, string]> => [n, hex(await crypto.subtle.digest(n, b))]))), ['MD5', md5(b)]];
}

// ---------- names that are used once ----------
export const IDS = { v4: 'UUID', v7: 'UUID v7, in order of time', ulid: 'ULID', nano: 'Nano ID', hex: '32 bytes in hex', secret: '32 bytes in Base64' } as const;
export type IdKind = keyof typeof IDS;
const some = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export function makeId(kind: IdKind, now = Date.now()): string {
  if (kind === 'v4') return crypto.randomUUID();
  if (kind === 'hex') return hex(some(32));
  if (kind === 'secret') return toBase64(some(32));
  if (kind === 'nano') return [...some(21)].map((x) => 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'[x & 63]).join('');
  const time = now.toString(16).padStart(12, '0');
  if (kind === 'v7') { const r = some(10); r[0] = (r[0]! & 15) | 0x70; r[2] = (r[2]! & 63) | 0x80; const h = time + hex(r); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); }
  const L = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let t = '';
  for (let [i, n] = [0, now]; i < 10; i++) { t = L[n % 32] + t; n = Math.floor(n / 32); }
  return t + [...some(16)].map((x) => L[x & 31]).join('');
}

// ---------- moments ----------
/** Seconds, milliseconds, or a date however it is written. Null if it is none */
export function readMoment(text: string, now = Date.now()): number | null {
  const t = text.trim();
  if (!t || /^now$/i.test(t)) return now;
  if (/^-?\d+(\.\d+)?$/.test(t)) { const n = Number(t); const size = Math.abs(n); const ms = size < 1e11 ? n * 1000 : size < 1e14 ? n : size < 1e17 ? n / 1000 : n / 1e6; return Math.abs(ms) <= 8.64e15 ? Math.round(ms) : null; }
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? null : ms;
}
export function agoText(ms: number, now = Date.now()): string {
  const s = (ms - now) / 1000;
  const [unit, size] = ([['year', 31_557_600], ['month', 2_629_800], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60]] as const).find(([, n]) => Math.abs(s) >= n) ?? ['second', 1];
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.trunc(s / size), unit);
}

// ---------- JSON ----------
/** Where JSON goes wrong. The browser finds the mistake, and doesn't always say where it is */
function wrongAt(s: string): number {
  let at = 0;
  const word = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
  const space = () => { while (' \n\r\t'.includes(s[at] ?? 'x')) at++; };
  const take = (c: string) => { space(); if (s[at] !== c) return false; at++; return true; };
  const plain = (text: boolean) => { space(); if (text && s[at] !== '"') return false; word.lastIndex = at; const m = word.exec(s); if (!m) return false; at += m[0].length; return true; };
  const value = (depth: number): boolean => {
    if (depth > 2000) return false;
    if (take('[')) { if (take(']')) return true; do { if (!value(depth + 1)) return false; } while (take(',')); return take(']'); }
    if (take('{')) { if (take('}')) return true; do { if (!plain(true) || !take(':') || !value(depth + 1)) return false; } while (take(',')); return take('}'); }
    return plain(false);
  };
  if (value(0)) space();
  return at;
}
/** The line and the column of a mistake */
export function readJson(text: string): { ok: true; value: unknown } | { ok: false; why: string; line: number; column: number } {
  try { return { ok: true, value: JSON.parse(text) }; } catch {
    const at = wrongAt(text);
    const before = text.slice(0, at);
    const c = text[at];
    return { ok: false, why: c === undefined ? 'It ends too early' : c === '"' ? 'This text has no end, or something in it that has to be escaped' : c === "'" ? 'Text goes in double quotes' : /[}\]]/.test(c) && /,\s*$/.test(before) ? 'There is a comma too many before this' : `“${c}” doesn’t belong here`, line: before.split('\n').length, column: at - before.lastIndexOf('\n') };
  }
}
/** Types for TypeScript that fit a value */
export function typesFor(value: unknown, name = 'Root'): string {
  const made: string[] = [];
  const seen = new Map<string, string>();
  const names = new Set<string>();
  const title = (s: string) => { const t = s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ?? '').toUpperCase()).replace(/^\d+/, ''); return t ? t[0]!.toUpperCase() + t.slice(1) : 'Item'; };
  const of = (all: unknown[], as: string): string => {
    const kinds = new Set<string>();
    const objects = all.filter((x): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x));
    const lists = all.filter(Array.isArray);
    for (const x of all) if (x === null) kinds.add('null'); else if (typeof x !== 'object') kinds.add(typeof x);
    if (lists.length) { const inside = lists.flat(); const t = inside.length ? of(inside, as.replace(/ies$/, 'y').replace(/(?<!s)s$/, '')) : 'unknown'; kinds.add(/[ |]/.test(t) ? `(${t})[]` : `${t}[]`); }
    if (objects.length) {
      const keys = [...new Set(objects.flatMap((o) => Object.keys(o)))];
      const lines = keys.map((k) => { const has = objects.filter((o) => Object.hasOwn(o, k)); return `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${has.length < objects.length ? '?' : ''}: ${of(has.map((o) => o[k]), title(k))};`; });
      const body = lines.length ? `{\n${lines.join('\n')}\n}` : 'Record<string, never>';
      let n = seen.get(body);
      if (!n) { n = title(as); for (let i = 2; names.has(n); i++) n = title(as) + i; names.add(n); seen.set(body, n); made.push(lines.length ? `export interface ${n} ${body}` : `export type ${n} = ${body};`); }
      kinds.add(n);
    }
    return [...kinds].join(' | ') || 'unknown';
  };
  const root = of([value], name);
  return `${made.reverse().join('\n\n')}${root === name ? '' : `${made.length ? '\n\n' : ''}export type ${name} = ${root};`}\n`;
}

// ---------- words ----------
const wordsIn = (s: string) => s.normalize('NFC').replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const up = (w: string) => w[0]!.toUpperCase() + w.slice(1).toLowerCase();
const byLine = (f: (l: string) => string) => (s: string) => s.split('\n').map(f).join('\n');
const linesBy = (f: (l: string[]) => string[]) => (s: string) => f(s.replace(/\n$/, '').split('\n')).join('\n');
export const CHANGES = {
  camel: ['camelCase', byLine((l) => wordsIn(l).map((w, i) => (i ? up(w) : w.toLowerCase())).join(''))], pascal: ['PascalCase', byLine((l) => wordsIn(l).map(up).join(''))], snake: ['snake_case', byLine((l) => wordsIn(l).join('_').toLowerCase())], constant: ['CONSTANT_CASE', byLine((l) => wordsIn(l).join('_').toUpperCase())],
  slug: ['web-address', byLine((l) => wordsIn(l.normalize('NFD').replace(/\p{M}/gu, '')).join('-').toLowerCase())], title: ['Title Case', (s: string) => s.replace(/[\p{L}\p{N}’']+/gu, up)], sentence: ['Sentence case', (s: string) => s.toLowerCase().replace(/(^|[.!?]\s+|\n)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())], upper: ['UPPER', (s: string) => s.toUpperCase()], lower: ['lower', (s: string) => s.toLowerCase()],
  sort: ['Sort lines', linesBy((l) => l.toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true })))], unique: ['Each line once', linesBy((l) => [...new Set(l)])], reverse: ['Last line first', linesBy((l) => l.toReversed())], trim: ['Tidy the spaces', (s: string) => s.split('\n').map((l) => l.replace(/[^\S\n]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()], empty: ['Without empty lines', linesBy((l) => l.filter((x) => x.trim()))],
} as const satisfies Record<string, readonly [string, (s: string) => string]>;

/** What is different, line by line. Large ones that have little in common are shown as all taken out and all put in */
export type Diff = { is: 'same' | 'out' | 'in'; text: string }[];
export function diff(a: string, b: string): Diff {
  const [x, y] = [a.split('\n'), b.split('\n')];
  let [from, end] = [0, 0];
  while (from < x.length && from < y.length && x[from] === y[from]) from++;
  while (end < x.length - from && end < y.length - from && x.at(-1 - end) === y.at(-1 - end)) end++;
  const [p, q] = [x.slice(from, x.length - end), y.slice(from, y.length - end)];
  const mid: Diff = [];
  if (p.length * q.length > 9_000_000) mid.push(...p.map((text) => ({ is: 'out' as const, text })), ...q.map((text) => ({ is: 'in' as const, text })));
  else {
    const wide = q.length + 1;
    const best = new Uint32Array((p.length + 1) * wide);
    for (let i = p.length - 1; i >= 0; i--) for (let j = q.length - 1; j >= 0; j--) best[i * wide + j] = p[i] === q[j] ? best[(i + 1) * wide + j + 1]! + 1 : Math.max(best[(i + 1) * wide + j]!, best[i * wide + j + 1]!);
    for (let [i, j] = [0, 0]; i < p.length || j < q.length;) {
      if (i < p.length && j < q.length && p[i] === q[j]) { mid.push({ is: 'same', text: p[i]! }); i++; j++; }
      else if (j >= q.length || (i < p.length && best[(i + 1) * wide + j]! >= best[i * wide + j + 1]!)) mid.push({ is: 'out', text: p[i++]! });
      else mid.push({ is: 'in', text: q[j++]! });
    }
  }
  const same = (l: string[]): Diff => l.map((text) => ({ is: 'same', text }));
  return [...same(x.slice(0, from)), ...mid, ...same(end ? x.slice(-end) : [])];
}

// ---------- colours ----------
export type Rgb = [number, number, number];
const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
export const light = ([r, g, b]: Rgb): number => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
export const contrast = (a: Rgb, b: Rgb): number => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const hexOf = (c: Rgb): string => `#${c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
export function hslOf([r, g, b]: Rgb): string {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const [most, least] = [Math.max(x, y, z), Math.min(x, y, z)];
  const [l, d] = [(most + least) / 2, most - least];
  const h = !d ? 0 : most === x ? ((y - z) / d + 6) % 6 : most === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return `hsl(${Math.round(h * 60)} ${Math.round(d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0)}% ${Math.round(l * 100)}%)`;
}
export function oklchOf(c: Rgb): string {
  const [r, g, b] = c.map(linear) as Rgb;
  const [l, m, s] = [Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)];
  const [L, A, B] = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  const C = Math.hypot(A, B);
  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.0005 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360).toFixed(1).replace(/^(\d+\.\d)$/, (n) => (Number(n) % 360).toFixed(1))})`;
}

// ---------- cron ----------
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
export interface Cron { fields: [Set<number>, Set<number>, Set<number>, Set<number>, Set<number>]; /** Which were a star, or a star with steps */ any: boolean[]; raw: string[] }
export function readCron(text: string): Cron | string {
  const raw = (SHORT[text.trim().toLowerCase()] ?? text.trim()).split(/\s+/);
  if (raw.length !== 5) return 'It needs five parts: minute, hour, day, month and weekday.';
  const limits = [[0, 59, 'minute'], [0, 23, 'hour'], [1, 31, 'day'], [1, 12, 'month'], [0, 7, 'weekday']] as const;
  const fields: Set<number>[] = [];
  for (const [i, f] of raw.entries()) {
    const [low, high, name] = limits[i]!;
    const names = i === 3 ? MONTHS : i === 4 ? DAYS : [];
    const num = (s: string) => { const at = names.findIndex((n) => n.slice(0, 3).toLowerCase() === s.toLowerCase()); return at >= 0 ? at + (i === 3 ? 1 : 0) : /^\d+$/.test(s) ? Number(s) : Number.NaN; };
    const out = new Set<number>();
    for (const part of f.split(',')) {
      const [, a, b, step] = /^(\*|[a-z\d]+)(?:-([a-z\d]+))?(?:\/(\d+))?$/i.exec(part) ?? [];
      if (!a) return `“${part}” isn’t a ${name}.`;
      const [x, y] = a === '*' ? [low, i === 4 ? 6 : high] : [num(a), b ? num(b) : step ? high : num(a)];
      const by = step ? Number(step) : 1;
      if (Number.isNaN(x) || Number.isNaN(y) || x < low || y > high || x > y || by < 1) return `“${part}” isn’t a ${name}.`;
      for (let n = x; n <= y; n += by) out.add(i === 4 ? n % 7 : n);
    }
    fields.push(out);
  }
  return { fields: fields as Cron['fields'], any: raw.map((f) => f.startsWith('*')), raw };
}
export function nextRuns(c: Cron, from: Date, count = 5): Date[] {
  const [mi, h, d, mo, wd] = c.fields;
  const out: Date[] = [];
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 366 * 9 && out.length < count; i++, day.setDate(day.getDate() + 1)) {
    if (!mo.has(day.getMonth() + 1)) continue;
    // If both the day and the weekday are given, one of them is enough. That is how cron does it
    const [byDay, byWeek] = [d.has(day.getDate()), wd.has(day.getDay())];
    if (!(c.any[2] || c.any[4] ? byDay && byWeek : byDay || byWeek)) continue;
    for (const x of [...h].sort((a, b) => a - b)) for (const y of [...mi].sort((a, b) => a - b)) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), x, y);
      if (t.getHours() === x && t > from && out.length < count) out.push(t);
    }
  }
  return out;
}
const and = (all: string[]) => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
/** A row of numbers in words: those that follow one another become “from … to …” */
const spans = (all: number[], name: (n: number) => string): string => {
  const runs: [number, number][] = [];
  for (const n of all) { const last = runs.at(-1); if (last && last[1] === n - 1) last[1] = n; else runs.push([n, n]); }
  return and(runs.flatMap(([a, b]) => (b - a > 1 ? [`${name(a)} to ${name(b)}`] : a === b ? [name(a)] : [name(a), name(b)])));
};
export function cronText(c: Cron): string {
  const [mi, h, d, mo, wd] = c.fields.map((f) => [...f].sort((a, b) => a - b)) as [number[], number[], number[], number[], number[]];
  const two = (n: number) => String(n).padStart(2, '0');
  const step = (i: number) => /^\*\/(\d+)$/.exec(c.raw[i]!)?.[1];
  const [every, everyH] = [step(0), step(1)];
  const minutes = mi.length === 60 ? 'Every minute' : every ? `Every ${every} minutes` : '';
  let out: string;
  if (!minutes && h.length * mi.length <= 6) out = `At ${and(h.flatMap((x) => mi.map((y) => `${two(x)}:${two(y)}`)))}`;
  else {
    out = minutes || (mi.length === 1 && mi[0] === 0 ? 'On the hour' : `At minute ${spans(mi, String)}`);
    if (h.length === 24) out += minutes ? '' : ', every hour'; else out += everyH ? `, every ${everyH} hours` : `, in the hours ${spans(h, (n) => `${two(n)}:00`)}`;
  }
  const [days, weekdays] = [d.length < 31 ? `on day ${spans(d, String)} of the month` : '', wd.length < 7 ? `on ${spans(wd, (n) => DAYS[n]!)}` : ''];
  if (days && weekdays) out += `, ${days}, ${c.any[2] || c.any[4] ? 'if it is' : 'and also'} ${weekdays}`; else if (days || weekdays) out += `, ${days || weekdays}`;
  if (mo.length < 12) out += `, in ${spans(mo, (n) => MONTHS[n - 1]!)}`;
  return `${out}${days || weekdays || mo.length < 12 || h.length === 24 ? '' : ', every day'}.`;
}
