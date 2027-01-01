// Collections of other programs: how those of Postman and descriptions in OpenAPI are read, and how one is written.
// Only the screen loads this, as it takes a reader for YAML with it.

import { type Ask, type Auth, cut, type Env, METHODS, MOST_API, nameOf, newAsk, newAuth, type Pair, queryOf, readAsk, readEnv, withQuery } from './api.ts';
import { change } from './devmore.ts';
import { cleanName, list, newId, num, rec, str } from './read.ts';

export interface Brought { asks: Ask[]; envs: Env[]; name: string }
const kv = (raw: unknown): Pair[] => list(raw).map(rec).map((x) => ({ on: x.disabled !== true, name: str(x.key, ''), value: str(x.value, '') }));
function postman(c: Record<string, unknown>): Brought {
  const title = cleanName(str(rec(c.info).name, ''), 'Collection', 120);
  const asks: Ask[] = [];
  const authOf = (raw: unknown, or: Auth): Auth => {
    const a = rec(raw);
    const kind = str(a.type, '');
    const get = (k: string) => { const all = a[kind]; return Array.isArray(all) ? str(rec(all.map(rec).find((x) => x.key === k)).value, '') : str(rec(all)[k], ''); };
    if (kind === 'bearer') return { ...newAuth(), kind, token: get('token') };
    if (kind === 'basic') return { ...newAuth(), kind, user: get('username'), pass: get('password') };
    if (kind === 'apikey') return { ...newAuth(), kind: 'key', name: get('key'), value: get('value'), into: get('in') === 'query' ? 'query' : 'header' };
    return kind === 'noauth' ? newAuth() : or;
  };
  const walk = (items: unknown, folder: string, up: Auth, depth: number): void => {
    for (const x of list(items).map(rec)) {
      if (asks.length >= MOST_API.asks) return;
      if (Array.isArray(x.item)) { if (depth < 12) walk(x.item, `${folder} / ${str(x.name, 'Folder')}`, authOf(x.auth, up), depth + 1); continue; }
      const r = typeof x.request === 'string' ? { url: x.request } : rec(x.request);
      if (!r.url) continue;
      const url = typeof r.url === 'string' ? r.url : str(rec(r.url).raw, '');
      const b = rec(r.body);
      const mode = str(b.mode, '');
      const own = rec(b[mode]);
      const body: Ask['body'] = { kind: 'none', text: '', pairs: [], vars: '' };
      if (mode === 'raw') { body.text = str(b.raw, ''); body.kind = rec(rec(b.options).raw).language === 'json' || /^\s*[[{]/.test(body.text) ? 'json' : body.text ? 'text' : 'none'; }
      if (mode === 'urlencoded') { body.kind = 'form'; body.pairs = kv(b.urlencoded); }
      if (mode === 'formdata') { body.kind = 'parts'; body.pairs = list(b.formdata).map(rec).map((p) => (p.type === 'file' ? { on: p.disabled !== true, name: str(p.key, ''), value: str(Array.isArray(p.src) ? p.src[0] : p.src, '').replace(/^.*[\\/]/, ''), file: true } : kv([p])[0]!)); }
      if (mode === 'graphql') { body.kind = 'graphql'; body.text = str(own.query, ''); body.vars = typeof own.variables === 'string' ? own.variables : own.variables ? JSON.stringify(own.variables, null, 2) : ''; }
      asks.push(readAsk({ ...newAsk(), name: str(x.name, ''), folder, method: str(r.method, 'GET').toUpperCase(), url: url.replace(/(^|\/):(\w+)(?=[/?#]|$)/g, (_, a, n) => `${a}{{${n}}}`), headers: kv(r.header), auth: authOf(r.auth, up), body }));
    }
  };
  walk(c.item, title, authOf(c.auth, newAuth()), 0);
  const vars = kv(c.variable).filter((p) => p.name);
  return { asks, envs: vars.length ? [readEnv({ id: newId(), name: title, vars })] : [], name: title };
}
/** Something that fits a schema, so that there is a body to begin with */
function sample(all: Record<string, unknown>, raw: unknown, depth = 0): unknown {
  let s = rec(raw);
  for (let i = 0; i < 8 && typeof s.$ref === 'string'; i++) s = rec(s.$ref.replace(/^#\//, '').split('/').reduce<unknown>((o, k) => rec(o)[k.replace(/~1/g, '/').replace(/~0/g, '~')], all));
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (Array.isArray(s.enum)) return s.enum[0];
  if (depth > 5) return null;
  const mix = list(s.allOf);
  if (mix.length) return Object.assign({}, ...mix.map((x) => rec(sample(all, x, depth + 1))));
  const one = list(s.oneOf)[0] ?? list(s.anyOf)[0];
  if (one) return sample(all, one, depth + 1);
  const type = Array.isArray(s.type) ? s.type.find((x) => x !== 'null') : s.type;
  if (type === 'object' || s.properties) return Object.fromEntries(Object.entries(rec(s.properties)).filter(([, p]) => rec(p).readOnly !== true).map(([k, p]) => [k, sample(all, p, depth + 1)]));
  if (type === 'array') return [sample(all, s.items, depth + 1)];
  if (type === 'integer' || type === 'number') return num(s.minimum, 0);
  if (type === 'boolean') return true;
  return s.format === 'date-time' ? '2026-01-01T00:00:00Z' : s.format === 'date' ? '2026-01-01' : s.format === 'email' ? 'name@example.com' : s.format === 'uuid' ? '00000000-0000-4000-8000-000000000000' : '';
}
function openApi(c: Record<string, unknown>): Brought {
  const title = cleanName(str(rec(c.info).title, ''), 'API', 120);
  const server = typeof c.swagger === 'string' ? (c.host ? `${list(c.schemes).includes('http') && !list(c.schemes).includes('https') ? 'http' : 'https'}://${str(c.host, '')}${str(c.basePath, '').replace(/\/$/, '')}` : '') : str(rec(list(c.servers)[0]).url, '').replace(/\/$/, '');
  const vars = new Map<string, string>([['base', server.replace(/\{(\w+)\}/g, (_, n: string) => str(rec(rec(rec(list(c.servers)[0]).variables)[n]).default, n))]]);
  const schemes = rec(rec(c.components).securitySchemes ?? c.securityDefinitions);
  const authOf = (raw: unknown): Auth => {
    const s = rec(schemes[Object.keys(rec(list(raw)[0]))[0] ?? '']);
    if (s.type === 'http' && /^bearer$/i.test(str(s.scheme, '')) || s.type === 'oauth2' || s.type === 'openIdConnect') { vars.set('token', vars.get('token') ?? ''); return { ...newAuth(), kind: 'bearer', token: '{{token}}' }; }
    if (s.type === 'basic' || s.type === 'http') { vars.set('user', ''); vars.set('password', ''); return { ...newAuth(), kind: 'basic', user: '{{user}}', pass: '{{password}}' }; }
    if (s.type === 'apiKey' && s.in !== 'cookie') { vars.set('apiKey', ''); return { ...newAuth(), kind: 'key', name: str(s.name, 'X-API-Key'), value: '{{apiKey}}', into: s.in === 'query' ? 'query' : 'header' }; }
    return newAuth();
  };
  const asks: Ask[] = [];
  const point = (raw: unknown): Record<string, unknown> => { const r = rec(raw); return typeof r.$ref === 'string' ? rec(r.$ref.replace(/^#\//, '').split('/').reduce<unknown>((o, k) => rec(o)[k], c)) : r; };
  for (const [path, way] of Object.entries(rec(c.paths))) for (const method of METHODS) {
    const op = rec(rec(way)[method.toLowerCase()]);
    if (!Object.keys(op).length || asks.length >= MOST_API.asks) continue;
    const params = [...list(rec(way).parameters), ...list(op.parameters)].map(point);
    const value = (p: Record<string, unknown>) => { const x = p.example ?? sample(c, p.schema ?? p); return x === null || x === undefined || typeof x === 'object' ? '' : String(x); };
    for (const p of params) if (p.in === 'path' && !vars.has(str(p.name, ''))) vars.set(str(p.name, ''), value(p));
    const must = params.filter((p) => p.in === 'query' && p.required === true).map((p) => [str(p.name, ''), value(p)] as [string, string]);
    const body: Ask['body'] = { kind: 'none', text: '', pairs: [], vars: '' };
    const content = rec(point(op.requestBody).content);
    const json = Object.keys(content).find((t) => /json/i.test(t));
    const form = Object.keys(content).find((t) => /form/i.test(t));
    const old = params.find((p) => p.in === 'body');
    if (json || old) { const m = rec(content[json ?? '']); const first = rec(Object.values(rec(m.examples))[0]).value; body.kind = 'json'; body.text = JSON.stringify(m.example ?? first ?? sample(c, old ? old.schema : m.schema), null, 2) ?? ''; }
    else if (form) { const s = point(rec(content[form]).schema); body.kind = /multipart/i.test(form) ? 'parts' : 'form'; body.pairs = Object.entries(rec(s.properties)).map(([name, p]) => ({ on: true, name, value: '', ...(rec(p).format === 'binary' ? { file: true } : {}) })); }
    const tag = str(list(op.tags)[0], '');
    asks.push(readAsk({ ...newAsk(), name: str(op.summary, '') || str(op.operationId, '') || path, folder: tag ? `${title} / ${tag}` : title, method, url: withQuery(`{{base}}${path.replace(/\{([^}]+)\}/g, '{{$1}}')}`, must), headers: params.filter((p) => p.in === 'header' && p.required === true).map((p) => ({ on: true, name: str(p.name, ''), value: value(p) })), auth: authOf(op.security ?? c.security), body }));
  }
  return { asks, envs: [readEnv({ id: newId(), name: title, vars: [...vars].map(([name, value]) => ({ on: true, name, value })) })], name: title };
}
/** A collection or an environment of Postman, or a description in OpenAPI, as JSON or YAML */
export function bring(text: string): Brought | string {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { const y = change(text, 'yaml', 'json'); if (!y.ok) return 'That file is neither JSON nor YAML.'; raw = JSON.parse(y.text); }
  const c = rec(raw);
  const inner = rec(c.collection);
  const all = Array.isArray(c.item) ? postman(c) : Array.isArray(inner.item) ? postman(inner) : c.openapi || c.swagger ? openApi(c)
    : Array.isArray(c.values) ? { asks: [], name: str(c.name, 'Variables'), envs: [readEnv({ id: newId(), name: c.name, vars: list(c.values).map(rec).map((v) => ({ on: v.enabled !== false, name: v.key, value: v.value })) })] } : null;
  if (!all) return 'That isn’t a collection of Postman or a description in OpenAPI.';
  return all.asks.length || all.envs.length ? all : 'There is no request in it.';
}
/** As Postman writes it, which most others read too */
export function collection(asks: readonly Ask[], name: string): string {
  const item = (a: Ask) => {
    const { auth, body: b } = a;
    const pv = (o: Record<string, string>) => Object.entries(o).map(([key, value]) => ({ key, value, type: 'string' }));
    const out = (all: Pair[]) => all.map((p) => ({ key: p.name, ...(p.file ? { type: 'file', src: p.value } : { value: p.value, type: 'text' }), ...(p.on ? {} : { disabled: true }) }));
    const { front } = cut(a.url);
    return { name: nameOf(a), request: {
      method: a.method, header: out(a.headers), url: { raw: a.url, host: [front], query: queryOf(a.url).map(([key, value]) => ({ key, value })) },
      ...(auth.kind === 'none' ? {} : { auth: auth.kind === 'bearer' ? { type: 'bearer', bearer: pv({ token: auth.token }) } : auth.kind === 'basic' ? { type: 'basic', basic: pv({ username: auth.user, password: auth.pass }) } : { type: 'apikey', apikey: pv({ key: auth.name, value: auth.value, in: auth.into }) } }),
      ...(b.kind === 'none' ? {} : { body: b.kind === 'json' || b.kind === 'text' ? { mode: 'raw', raw: b.text, options: { raw: { language: b.kind } } } : b.kind === 'form' ? { mode: 'urlencoded', urlencoded: out(b.pairs) } : b.kind === 'parts' ? { mode: 'formdata', formdata: out(b.pairs) } : { mode: 'graphql', graphql: { query: b.text, variables: b.vars } } }),
    } };
  };
  const folders = new Map<string, Ask[]>();
  for (const a of asks) folders.set(a.folder, [...(folders.get(a.folder) ?? []), a]);
  return JSON.stringify({ info: { name, schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' }, item: [...folders].flatMap(([f, all]): unknown[] => (f ? [{ name: f, item: all.map(item) }] : all.map(item))) }, null, 2);
}
