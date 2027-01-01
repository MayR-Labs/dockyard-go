import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import tls from 'node:tls';
import zlib from 'node:zlib';
import { type Answer, type Kept, MOST_API, readKept, whyNot } from '../shared/api.ts';
import { bool, list, num, rec, str } from '../shared/read.ts';
import { atHome } from '../shared/web.ts';
import type { Safe } from './mail.ts';
import { writeSafely } from './store.ts';

/**
 * The requests that somebody keeps. They often have keys in them, so the file is for this user only, and it neither
 * goes along with the sync nor into a backup.
 */
export class Requests {
  readonly #file: string;
  readonly #safe: Safe | null;
  #kept: Kept;
  constructor(dir: string, safe: Safe | null = null) {
    this.#file = path.join(dir, 'api.json');
    this.#safe = safe;
    let raw: unknown = null;
    try { const all = rec(JSON.parse(fs.readFileSync(this.#file, 'utf8'))); raw = typeof all.locked === 'string' ? JSON.parse(safe!.decryptString(Buffer.from(all.locked, 'base64'))) : all; }
    catch { if (fs.existsSync(this.#file)) fs.copyFileSync(this.#file, `${this.#file}.broken-${Date.now()}`); }
    this.#kept = readKept(raw);
  }
  get kept(): Kept { return this.#kept; }
  keep(raw: unknown): void {
    const text = JSON.stringify({ version: 1, ...readKept(raw) });
    if (text.length > MOST_API.bytes) throw new Error('That is too much to keep');
    this.#kept = readKept(raw);
    writeSafely(this.#file, process.platform === 'win32' && this.#safe?.isEncryptionAvailable() ? JSON.stringify({ version: 1, locked: this.#safe.encryptString(text).toString('base64') }) : text);
  }
}

const MOST = 50_000_000;
const HEAVY = 200_000_000;
/** Those that only the line itself may set */
const LINE = /^(content-length|transfer-encoding|connection|keep-alive|upgrade|expect|te|trailer)$/i;
/** What the system trusts, such as the certificate of an office, and what comes along */
let trusted: string[] | undefined;
const trust = () => (trusted ??= (() => { try { return [...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])]; } catch { return [...tls.rootCertificates]; } })());

interface Going { stop(): void }
const going = new Map<string, Going>();
export const stopAsk = (id: string): void => going.get(id)?.stop();

/** Sends one, as it is. Nothing is added but what http needs, so that what somebody sees is what the server gets */
export async function sendAsk(id: string, raw: unknown): Promise<Answer> {
  const q = rec(raw);
  const begun = performance.now();
  let method = str(q.method, 'GET');
  let url = str(q.url, '');
  let headers = list(q.headers).map(list).filter((x): x is [string, string] => typeof x[0] === 'string' && typeof x[1] === 'string' && !LINE.test(x[0]));
  let body = q.body instanceof Uint8Array && q.body.length <= HEAVY ? Buffer.from(q.body) : null;
  const chain: Answer['chain'] = [];
  const none = (error: string): Answer => ({ status: 0, reason: '', version: '', headers: [], body: new Uint8Array(), sent: 0, size: 0, cut: false, ms: Math.round(performance.now() - begun), times: [], chain, url, error });
  let stopped = false;
  let end: (() => void) | null = null;
  const late = setTimeout(() => { slow = true; end?.(); }, Math.max(1, Math.min(600, num(q.wait, 60))) * 1000);
  let slow = false;
  going.set(id, { stop: () => { stopped = true; end?.(); } });
  try {
    for (;;) {
      const u = URL.parse(url);
      if (!u || !/^https?:$/.test(u.protocol) || !/^[A-Z-]{1,20}$/.test(method)) return none('That isn’t an address for http or https.');
      const a = await one(u, method, headers, body, bool(q.loose, false) && atHome(u.href), (f) => { end = f; if (stopped || slow) f(); });
      if (typeof a === 'string') return none(stopped ? 'You stopped it.' : slow ? `${u.host} didn’t answer in time.` : a);
      const to = a.headers.find(([n]) => n.toLowerCase() === 'location')?.[1];
      const next = to && [301, 302, 303, 307, 308].includes(a.status) && bool(q.follow, true) ? URL.parse(to, u) : null;
      if (!next || !/^https?:$/.test(next.protocol)) return { ...a, chain, url: u.href, ms: Math.round(performance.now() - begun), error: a.error && (stopped ? 'You stopped it. This had come by then.' : slow ? 'It took too long. This had come by then.' : a.error) };
      chain.push({ url: u.href, status: a.status });
      if (chain.length > 10) return none('It is sent on again and again.');
      if (a.status === 303 ? method !== 'HEAD' : a.status < 303 && method === 'POST') { if (method !== 'GET') body = null; method = 'GET'; }
      if (!body) headers = headers.filter(([n]) => !/^content-/i.test(n));
      // What lets somebody in is for the site that it was meant for
      if (next.origin !== u.origin) headers = headers.filter(([n]) => !/^(authorization|cookie|proxy-authorization|host)$/i.test(n) && !/(key|token|secret|auth)/i.test(n));
      url = next.href;
    }
  } finally { clearTimeout(late); going.delete(id); }
}

export type One = Omit<Answer, 'chain' | 'url'>;
export function one(u: URL, method: string, headers: [string, string][], body: Buffer | null, loose: boolean, hold: (stop: () => void) => void): Promise<One | string> {
  return new Promise((done) => {
    const t0 = performance.now();
    const t: Record<'found' | 'joined' | 'safe' | 'first', number> = { found: 0, joined: 0, safe: 0, first: 0 };
    const has = (n: string) => headers.some(([x]) => x.toLowerCase() === n);
    const flat = headers.flat();
    if (!has('host')) flat.push('Host', u.host);
    if (!has('user-agent')) flat.push('User-Agent', 'Dockyard');
    if (!has('accept')) flat.push('Accept', '*/*');
    if (!has('accept-encoding')) flat.push('Accept-Encoding', 'gzip, deflate, br');
    if (body || ['POST', 'PUT', 'PATCH'].includes(method)) flat.push('Content-Length', String(body?.length ?? 0));
    flat.push('Connection', 'close');
    const r = (u.protocol === 'https:' ? https : http).request(u, { method, headers: flat, agent: false, ...(u.protocol === 'https:' ? { ca: trust(), rejectUnauthorized: !loose } : {}) });
    let over = false;
    const end = (x: One | string) => { if (over) return; over = true; done(x); };
    hold(() => r.destroy(new Error('stopped')));
    r.on('socket', (s) => { s.once('lookup', () => { t.found = performance.now(); }); s.once('connect', () => { t.joined = performance.now(); }); s.once('secureConnect', () => { t.safe = performance.now(); }); });
    r.on('error', (e: NodeJS.ErrnoException) => end(whyNot(e.code ?? '', e.message, u.host)));
    r.on('response', (a) => {
      t.first = performance.now();
      const all: [string, string][] = [];
      for (let i = 0; i < a.rawHeaders.length; i += 2) all.push([a.rawHeaders[i]!, Buffer.from(a.rawHeaders[i + 1]!, 'latin1').toString('utf8')]);
      const parts: Buffer[] = [];
      let [size, sent, cut] = [0, 0, false];
      const finish = (error = '') => {
        const now = performance.now();
        const steps: [string, number, number][] = [['Finding the address', t0, t.found], ['Connecting', t.found || t0, t.joined], ['Making it safe', t.joined, t.safe], ['Waiting for the server', t.safe || t.joined || t0, t.first], ['Loading', t.first, now]];
        end({ status: a.statusCode ?? 0, reason: a.statusMessage ?? '', version: a.httpVersion, headers: all, body: new Uint8Array(Buffer.concat(parts)), sent, size, cut, ms: 0, times: steps.filter(([, , x]) => x).map(([name, x, y]) => ({ name, ms: Math.max(0, Math.round((y - x) * 10) / 10) })), error });
      };
      hold(() => { finish('stopped'); r.destroy(); }); // what came so far stays
      a.on('data', (b: Buffer) => { sent += b.length; });
      a.on('error', () => finish('The answer broke off.'));
      a.on('aborted', () => finish('The answer broke off.'));
      const how = String(a.headers['content-encoding'] ?? '').toLowerCase();
      const open = method === 'HEAD' || a.statusCode === 204 || a.statusCode === 304 ? null : how === 'gzip' || how === 'x-gzip' ? zlib.createGunzip() : how === 'br' ? zlib.createBrotliDecompress() : how === 'deflate' ? zlib.createInflate() : how === 'zstd' ? zlib.createZstdDecompress() : null;
      const out = open ? a.pipe(open) : a;
      open?.on('error', () => finish('The answer can’t be unpacked.'));
      out.on('data', (b: Buffer) => { size += b.length; if (size > MOST) { cut = true; parts.push(b.subarray(0, Math.max(0, b.length - (size - MOST)))); finish(); r.destroy(); } else parts.push(b); });
      out.on('end', () => finish());
    });
    if (body) r.end(body); else r.end();
  });
}
