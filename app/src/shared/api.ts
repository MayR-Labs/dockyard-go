// The API client: what a request is, how its variables are filled in, and how collections of other programs are read

import type { Curl } from './devmore.ts';
import { bool, cleanName, id, isId, list, newId, num, oneOf, rec, str } from './read.ts';

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;
export interface Pair { on: boolean; name: string; value: string; /** In a form: the value is the name of a file, which has to be chosen again each time Dockyard starts */ file?: boolean }
export const BODIES = { none: 'None', json: 'JSON', text: 'Text', form: 'Form', parts: 'Form with files', graphql: 'GraphQL' } as const;
export type BodyKind = keyof typeof BODIES;
export const AUTHS = { none: 'None', bearer: 'Token (Bearer)', basic: 'Name and password (Basic)', key: 'API key' } as const;
export type AuthKind = keyof typeof AUTHS;
export interface Auth { kind: AuthKind; token: string; user: string; pass: string; name: string; value: string; into: 'header' | 'query' }
export interface Ask {
  id: string; name: string; /** Empty is none */ folder: string; method: string; url: string; headers: Pair[]; auth: Auth;
  body: { kind: BodyKind; text: string; pairs: Pair[]; /** Of GraphQL, as JSON */ vars: string };
  /** Goes where it is sent on to */ follow: boolean; /** Also if nobody vouches for the certificate. Only on a network at home */ loose: boolean; /** Seconds */ wait: number;
}
export interface Env { id: string; name: string; vars: Pair[] }
export interface Past { at: number; status: number; ms: number; ask: Ask }
export interface Kept { asks: Ask[]; envs: Env[]; /** The one that is used. Empty is none */ env: string; /** The one that is open */ at: string; past: Past[] }

export const MOST_API = { asks: 2000, envs: 40, past: 60, bytes: 30_000_000 } as const;
const pair = (raw: unknown): Pair => { const p = rec(raw); return { on: bool(p.on, true), name: str(p.name, '').slice(0, 2000), value: str(p.value, '').slice(0, 200_000), ...(p.file === true ? { file: true } : {}) }; };
const pairs = (raw: unknown) => list(raw).slice(0, 300).map(pair);
export const newAuth = (): Auth => ({ kind: 'none', token: '', user: '', pass: '', name: 'X-API-Key', value: '', into: 'header' });
export const newAsk = (more: Partial<Ask> = {}): Ask => ({ id: newId(), name: '', folder: '', method: 'GET', url: '', headers: [], auth: newAuth(), body: { kind: 'none', text: '', pairs: [], vars: '' }, follow: true, loose: false, wait: 60, ...more });
export function readAsk(raw: unknown): Ask {
  const r = rec(raw);
  const [a, b] = [rec(r.auth), rec(r.body)];
  const s = (x: unknown, most = 20_000) => str(x, '').slice(0, most);
  return {
    id: id(r.id), name: cleanName(s(r.name), '', 200), folder: cleanName(s(r.folder), '', 200), method: /^[A-Z][A-Z-]{0,19}$/.test(s(r.method)) ? s(r.method) : 'GET', url: s(r.url), headers: pairs(r.headers),
    auth: { kind: oneOf(a.kind, Object.keys(AUTHS) as AuthKind[], 'none'), token: s(a.token), user: s(a.user), pass: s(a.pass), name: str(a.name, 'X-API-Key').slice(0, 200), value: s(a.value), into: oneOf(a.into, ['header', 'query'] as const, 'header') },
    body: { kind: oneOf(b.kind, Object.keys(BODIES) as BodyKind[], 'none'), text: s(b.text, 5_000_000), pairs: pairs(b.pairs), vars: s(b.vars, 1_000_000) },
    follow: bool(r.follow, true), loose: bool(r.loose, false), wait: Math.round(Math.max(1, Math.min(600, num(r.wait, 60)))),
  };
}
export const readEnv = (raw: unknown): Env => { const e = rec(raw); return { id: id(e.id), name: cleanName(str(e.name, ''), 'Variables', 60), vars: pairs(e.vars) }; };
export function readKept(raw: unknown): Kept {
  const k = rec(raw);
  return { asks: list(k.asks).slice(0, MOST_API.asks).map(readAsk), envs: list(k.envs).slice(0, MOST_API.envs).map(readEnv), env: isId(k.env) ? k.env : '', at: isId(k.at) ? k.at : '', past: list(k.past).slice(0, MOST_API.past).map((x) => { const p = rec(x); return { at: num(p.at, 0), status: num(p.status, 0), ms: num(p.ms, 0), ask: readAsk(p.ask) }; }) };
}
/** What it is called in the list */
export const nameOf = (a: Ask): string => a.name || a.url.replace(/^https?:\/\//, '').replace(/^\{\{[^}]*\}\}/, '').replace(/[?#].*$/, '') || 'New request';

// ---------- the address, and what it asks for ----------

const plain = (s: string) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };
/** Only what would end the value is written otherwise. A {{variable}} stays as it is */
const safe = (s: string) => s.split(/(\{\{[^{}]*\}\})/).map((x, i) => (i % 2 ? x : encodeURIComponent(x).replace(/%(2F|3A|2C|40|24|3B)/g, (y) => decodeURIComponent(y)))).join('');
export const cut = (url: string) => { const hash = url.indexOf('#'); const bare = hash < 0 ? url : url.slice(0, hash); const at = bare.indexOf('?'); return { front: at < 0 ? bare : bare.slice(0, at), query: at < 0 ? null : bare.slice(at + 1), hash: hash < 0 ? '' : url.slice(hash) }; };
export const queryOf = (url: string): [string, string][] => { const { query } = cut(url); return query ? query.split('&').map((x) => { const at = x.indexOf('='); return at < 0 ? [plain(x), ''] : [plain(x.slice(0, at)), plain(x.slice(at + 1))]; }) : []; };
export const withQuery = (url: string, all: readonly (readonly [string, string])[]): string => { const { front, hash } = cut(url); return `${front}${all.length ? `?${all.map(([n, v]) => `${safe(n)}${v || !n ? `=${safe(v)}` : ''}`).join('&')}` : ''}${hash}`; };

// ---------- variables ----------

/** These are made anew each time */
export const MADE: Record<string, () => string> = { $uuid: () => crypto.randomUUID(), $timestamp: () => String(Math.floor(Date.now() / 1000)), $now: () => new Date().toISOString(), $random: () => String(Math.floor(Math.random() * 1_000_000)) };
/** Puts the values in. One may have another one in it. `lost` hears of those that aren't there */
export function fill(text: string, vars: ReadonlyMap<string, string>, lost?: Set<string>, depth = 0): string {
  return text.replace(/\{\{\s*([^{}]*?)\s*\}\}/g, (all, name: string) => {
    const v = vars.get(name) ?? (Object.hasOwn(MADE, name) ? MADE[name]!() : undefined);
    if (v === undefined || depth > 5) { lost?.add(name); return all; }
    return v.includes('{{') ? fill(v, vars, lost, depth + 1) : v;
  });
}
export const varsOf = (e: Env | undefined): Map<string, string> => new Map(e?.vars.filter((p) => p.on && p.name.trim()).map((p) => [p.name.trim(), p.value]) ?? []);

// ---------- ready to be sent ----------

export interface Part { name: string; value: string; file?: { name: string; type: string; data: Uint8Array } }
export interface Ready { method: string; url: string; headers: [string, string][]; body: string | null; parts: Part[] | null; /** Variables that have no value */ lost: string[]; /** Why it can't go, in words */ bad: string }
export const fullUrl = (x: string): string => (!x || /^[a-z][\w+.-]*:\/\//i.test(x) ? x : `${/^(localhost|127\.|10\.|192\.168\.|\[|[\w-]+:\d+)/i.test(x) ? 'http' : 'https'}://${x}`);
const base64 = (s: string) => { let out = ''; for (const b of new TextEncoder().encode(s)) out += String.fromCharCode(b); return btoa(out); };
export function prepare(a: Ask, vars: ReadonlyMap<string, string>, files: ReadonlyMap<string, NonNullable<Part['file']>> = new Map()): Ready {
  const lost = new Set<string>();
  const f = (x: string) => fill(x, vars, lost);
  const on = (all: Pair[]) => all.filter((p) => p.on && p.name.trim());
  let url = fullUrl(f(a.url.trim()));
  const headers: [string, string][] = on(a.headers).map((p) => [f(p.name.trim()), f(p.value)]);
  const has = (n: string) => headers.some(([x]) => x.toLowerCase() === n);
  const { auth, body } = a;
  if (auth.kind === 'bearer' && auth.token && !has('authorization')) headers.push(['Authorization', `Bearer ${f(auth.token.trim())}`]);
  if (auth.kind === 'basic' && (auth.user || auth.pass) && !has('authorization')) headers.push(['Authorization', `Basic ${base64(`${f(auth.user)}:${f(auth.pass)}`)}`]);
  if (auth.kind === 'key' && auth.name.trim() && auth.value) { if (auth.into === 'header') headers.push([f(auth.name.trim()), f(auth.value)]); else url = withQuery(url, [...queryOf(url), [f(auth.name.trim()), f(auth.value)]]); }
  let text: string | null = null;
  let parts: Part[] | null = null;
  const type = (t: string) => { if (!has('content-type')) headers.push(['Content-Type', t]); };
  let bad = '';
  if (body.kind === 'json' && body.text.trim()) { text = f(body.text); type('application/json'); }
  if (body.kind === 'text' && body.text) { text = f(body.text); type('text/plain; charset=utf-8'); }
  if (body.kind === 'form') { text = String(new URLSearchParams(on(body.pairs).map((p) => [f(p.name), f(p.value)]))); type('application/x-www-form-urlencoded'); }
  if (body.kind === 'graphql') {
    let variables: unknown;
    try { variables = body.vars.trim() ? JSON.parse(f(body.vars)) : undefined; } catch { bad = 'The variables of GraphQL aren’t JSON.'; }
    text = JSON.stringify({ query: f(body.text), ...(variables ? { variables } : {}) });
    type('application/json');
  }
  if (body.kind === 'parts') parts = on(body.pairs).map((p) => { if (!p.file) return { name: f(p.name), value: f(p.value) }; const file = files.get(p.value); if (!file) bad ||= `Choose the file for “${p.name}” again.`; return { name: f(p.name), value: p.value, ...(file ? { file } : {}) }; });
  const u = URL.parse(url);
  if (!a.url.trim()) bad = 'Type an address first.';
  else if (lost.size) bad = `There is no value for ${[...lost].map((x) => `{{${x}}}`).join(', ')}.`;
  else if (!u || !/^https?:$/.test(u.protocol)) bad = 'That isn’t an address for http or https.';
  const wrong = headers.find(([n, v]) => !/^[\w!#$%&'*+.^`|~-]+$/.test(n) || /[\r\n\0]/.test(v));
  if (wrong && !bad) bad = `The header “${wrong[0]}” can’t be sent like that.`;
  return { method: a.method, url: u && !lost.size ? u.href : url, headers, body: text, parts, lost: [...lost], bad };
}
/** With the parts of a form in it */
export function bytesOf(r: Ready, mark = `----Dockyard${newId()}${newId()}`): { headers: [string, string][]; body: Uint8Array | null } {
  const e = new TextEncoder();
  if (!r.parts) return { headers: r.headers, body: r.body === null ? null : e.encode(r.body) };
  const q = (s: string) => s.replace(/"/g, '%22').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const all = r.parts.flatMap((p) => [e.encode(`--${mark}\r\nContent-Disposition: form-data; name="${q(p.name)}"${p.file ? `; filename="${q(p.file.name)}"\r\nContent-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(p.file.type) ? p.file.type : 'application/octet-stream'}` : ''}\r\n\r\n`), p.file ? p.file.data : e.encode(p.value), e.encode('\r\n')]);
  all.push(e.encode(`--${mark}--\r\n`));
  const body = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of all) { body.set(x, at); at += x.length; }
  return { headers: [...r.headers.filter(([n]) => n.toLowerCase() !== 'content-type'), ['Content-Type', `multipart/form-data; boundary=${mark}`]], body };
}

// ---------- as a line for curl, and back ----------

export const asCurl = (r: Ready): Curl => ({ url: r.url, method: r.method, headers: r.headers, body: r.body, form: r.parts?.map((p) => [p.name, p.file ? `@${p.file.name}` : p.value] as [string, string]) ?? [], left: [] });
const sh = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
export function toCurl(c: Curl): string {
  const on = [`curl${c.method === 'GET' && c.body === null && !c.form.length ? '' : c.method === 'HEAD' ? ' --head' : ` -X ${c.method}`} ${sh(c.url)}`, ...c.headers.map(([n, v]) => `-H ${sh(`${n}: ${v}`)}`), ...c.form.map(([n, v]) => `-F ${sh(`${n}=${v}`)}`)];
  if (c.body !== null) on.push(`--data-raw ${sh(c.body)}`);
  return on.join(' \\\n  ');
}
export function fromCurl(c: Curl): Ask {
  const auth = newAuth();
  let headers = c.headers.map(([name, value]): Pair => ({ on: true, name, value }));
  const said = headers.find((h) => h.name.toLowerCase() === 'authorization')?.value ?? '';
  const bearer = /^Bearer\s+(.+)$/i.exec(said)?.[1];
  if (bearer) { auth.kind = 'bearer'; auth.token = bearer; }
  const basic = /^Basic\s+(\S+)$/i.exec(said)?.[1];
  if (basic) try { const t = new TextDecoder().decode(Uint8Array.from(atob(basic), (x) => x.charCodeAt(0))); const at = t.indexOf(':'); Object.assign(auth, { kind: 'basic', user: at < 0 ? t : t.slice(0, at), pass: at < 0 ? '' : t.slice(at + 1) }); } catch { /* it stays a header */ }
  if (auth.kind !== 'none') headers = headers.filter((h) => h.name.toLowerCase() !== 'authorization');
  const type = headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
  const body: Ask['body'] = { kind: 'none', text: '', pairs: [], vars: '' };
  const drop = () => { headers = headers.filter((h) => h.name.toLowerCase() !== 'content-type'); };
  if (c.form.length) { body.kind = 'parts'; body.pairs = c.form.map(([name, value]) => ({ on: true, name, value: value.replace(/^@/, '').replace(/;.*$/, ''), ...(value.startsWith('@') ? { file: true } : {}) })); drop(); }
  else if (c.body !== null) {
    if (/json/i.test(type)) { body.kind = 'json'; body.text = tidy(c.body); if (/^application\/json$/i.test(type)) drop(); }
    else if (/x-www-form-urlencoded/i.test(type) && !/^\s*[[{]/.test(c.body)) { body.kind = 'form'; body.pairs = [...new URLSearchParams(c.body)].map(([name, value]) => ({ on: true, name, value })); drop(); }
    else { body.kind = /^\s*[[{]/.test(c.body) ? 'json' : 'text'; body.text = c.body; if (body.kind === 'json' && /urlencoded/i.test(type)) drop(); }
  }
  return newAsk({ method: c.method, url: c.url, headers, auth, body });
}
/** As JSON that is easy to read. What isn't JSON, such as with a {{variable}} in it, stays */
export const tidy = (text: string): string => { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; } };

// ---------- the answer ----------

export interface Answer { status: number; reason: string; version: string; headers: [string, string][]; body: Uint8Array; /** As it came over the line, and as it is here */ sent: number; size: number; /** It was longer than what is kept */ cut: boolean; ms: number; times: { name: string; ms: number }[]; chain: { url: string; status: number }[]; url: string; error: string }
export type Look = 'json' | 'image' | 'text' | 'bytes';
export function lookOf(a: Answer): { look: Look; text: string; type: string } {
  const type = (a.headers.find(([n]) => n.toLowerCase() === 'content-type')?.[1] ?? '').toLowerCase();
  const bare = type.split(';')[0]!.trim();
  if (/^image\/(png|jpeg|gif|webp|avif|bmp|svg\+xml|x-icon|vnd\.microsoft\.icon)$/.test(bare)) return { look: 'image', text: '', type: bare };
  let text: string | null = null;
  const set = /charset=["']?([\w-]+)/.exec(type)?.[1];
  try { text = new TextDecoder(set ?? 'utf-8', { fatal: !set }).decode(a.body); } catch { text = a.cut ? new TextDecoder().decode(a.body) : null; }
  if (text === null || text.slice(0, 4000).includes('\0')) return { look: 'bytes', text: '', type: bare };
  if (/json/.test(bare) || /^\s*[[{]/.test(text)) try { JSON.parse(text); return { look: 'json', text, type: bare }; } catch { /* it only looks like it */ }
  return { look: 'text', text, type: bare };
}
/** What a name of a file could be */
export const fileOf = (url: string, type: string): string => { const last = plain(URL.parse(url)?.pathname.split('/').findLast(Boolean) ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/^\.+/, '') || 'Answer'; const end = ({ 'application/json': 'json', 'text/html': 'html', 'text/csv': 'csv', 'application/xml': 'xml', 'text/xml': 'xml', 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'application/zip': 'zip' } as Record<string, string>)[type] ?? (/json/.test(type) ? 'json' : /^text\//.test(type) ? 'txt' : 'bin'); return /\.\w{2,5}$/.test(last) ? last.slice(-120) : `${last.slice(0, 100)}.${end}`; };
/** Words for what a program says when nobody answers */
export function whyNot(code: string, said: string, host: string): string {
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) return `There is no ${host}, or there is no internet.`;
  if (code === 'ECONNREFUSED') return `Nobody answers at ${host}. Does it run, and is the port right?`;
  if (code === 'ECONNRESET' || code === 'EPIPE') return `${host} ended the connection before it answered.`;
  if (code === 'ETIMEDOUT') return `${host} didn’t answer in time.`;
  if (code === 'EPROTO' || /WRONG_VERSION/.test(code)) return `${host} doesn’t speak https there. Try http.`;
  if (/CERT|SELF_SIGNED|UNABLE_TO|ALTNAME/.test(code)) return `The certificate of ${host} isn’t one to trust: ${said}.`;
  return said || 'It didn’t work.';
}
