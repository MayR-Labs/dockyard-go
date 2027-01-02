import { createHash, createHmac } from 'node:crypto';

// The few things that Dockyard asks of a storage, in the language of Amazon S3. Cloudflare R2, Backblaze B2, MinIO and
// others speak it too. Each request is signed here (AWS Signature, version 4), so that no large package is needed.

/** One bucket, and a key that reaches it */
export interface Bucket { /** Without a path: https://s3.eu-west-1.amazonaws.com */ at: string; region: string; bucket: string; id: string; secret: string }
/** What the storage said. The page shows `message`, which is for people */
export class StorageTrouble extends Error { readonly code: string; readonly status: number; constructor(code: string, message: string, status = 0) { super(message); this.code = code; this.status = status; } }

type Headers = Record<string, string>;
type Query = Record<string, string>;
export interface Ask { method: 'GET' | 'PUT' | 'POST' | 'DELETE' | 'HEAD'; key: string; query?: Query; headers?: Headers; body?: Buffer }
export type Fetch = (url: string, how: { method: string; headers: Headers; body?: Buffer; signal?: AbortSignal }) => Promise<Response>;

const sha = (what: string | Buffer): string => createHash('sha256').update(what).digest('hex');
const mac = (key: string | Buffer, what: string): Buffer => createHmac('sha256', key).update(what).digest();
/** As Amazon writes an address: everything but A-Z a-z 0-9 - . _ ~ */
const plain = (s: string): string => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const pathOf = (key: string): string => key.split('/').map(plain).join('/');
const inOrder = (q: Query): string => Object.entries(q).map(([k, v]) => [plain(k), plain(v)] as const).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&');

/** Amazon wants the bucket in the name of the server, and for the others it is in the path. One with a dot in its name has no certificate there */
export function placeOf(b: Bucket, key: string): { host: string; path: string; origin: string } {
  const u = new URL(b.at);
  const inHost = /(^|\.)amazonaws\.com(\.cn)?$/.test(u.hostname) && !b.bucket.includes('.');
  const host = inHost ? `${b.bucket}.${u.host}` : u.host;
  return { host, origin: `${u.protocol}//${host}`, path: `/${inHost ? '' : `${plain(b.bucket)}${key ? '/' : ''}`}${pathOf(key)}` };
}

const scopeOf = (b: Bucket, day: string): string => `${day}/${b.region}/s3/aws4_request`;
function sealOf(b: Bucket, when: string, request: string): string {
  const day = when.slice(0, 8);
  const key = mac(mac(mac(mac(`AWS4${b.secret}`, day), b.region), 's3'), 'aws4_request');
  return mac(key, ['AWS4-HMAC-SHA256', when, scopeOf(b, day), sha(request)].join('\n')).toString('hex');
}
/** 20130524T000000Z */
export const stampOf = (at: number): string => new Date(at).toISOString().replace(/[-:]|\.\d+/g, '');

/** The headers that say who asks, and that nothing was changed on the way */
export function signed(b: Bucket, ask: Ask, at: number): { url: string; headers: Headers } {
  const { host, path, origin } = placeOf(b, ask.key);
  const [when, query] = [stampOf(at), inOrder(ask.query ?? {})];
  const own: Headers = Object.fromEntries(Object.entries({ ...ask.headers, 'x-amz-date': when, 'x-amz-content-sha256': sha(ask.body ?? '') }).map(([k, v]) => [k.toLowerCase(), v.trim()]));
  const all = Object.entries({ ...own, host }).sort(([x], [y]) => (x < y ? -1 : 1));
  const names = all.map(([k]) => k).join(';');
  const request = [ask.method, path, query, ...all.map(([k, v]) => `${k}:${v}`), '', names, own['x-amz-content-sha256']].join('\n');
  return { url: `${origin}${path}${query ? `?${query}` : ''}`, headers: { ...own, authorization: `AWS4-HMAC-SHA256 Credential=${b.id}/${scopeOf(b, when.slice(0, 8))},SignedHeaders=${names},Signature=${sealOf(b, when, request)}` } };
}

/** The longest that Amazon and Cloudflare allow */
export const LONGEST = 7 * 24 * 3600;
/** An address that opens one file for a while, for anybody who has it */
export function linkTo(b: Bucket, key: string, seconds: number, at: number, more: Query = {}): string {
  const { host, path, origin } = placeOf(b, key);
  const when = stampOf(at);
  const query = inOrder({ ...more, 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${b.id}/${scopeOf(b, when.slice(0, 8))}`, 'X-Amz-Date': when, 'X-Amz-Expires': String(Math.min(LONGEST, Math.max(1, Math.round(seconds)))), 'X-Amz-SignedHeaders': 'host' });
  return `${origin}${path}?${query}&X-Amz-Signature=${sealOf(b, when, ['GET', path, query, `host:${host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n'))}`;
}

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** What is between two marks. These answers have no others with the same name inside */
const all = (xml: string, tag: string): string[] => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => m[1]!);
const one = (xml: string, tag: string): string => (all(xml, tag)[0] ?? '').replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (s, x: string, d: string, n: string) => (x || d ? String.fromCodePoint(Number.parseInt(x || d, x ? 16 : 10)) : (SIGNS[n] ?? s)));

/** What went wrong, in words, and what to do about it */
export function explained(status: number, code: string): StorageTrouble {
  const t = (c: string, text: string) => new StorageTrouble(c, text, status);
  if (code === 'RequestTimeTooSkewed') return t('clock', 'The clock of this computer is wrong, and the storage doesn’t accept that. Set the time of the computer, then try again.');
  if (code === 'InvalidAccessKeyId' || (status === 401 && !code) || code === 'Unauthorized') return t('key', 'The storage doesn’t know that key. Was the access key ID copied whole?');
  if (code === 'SignatureDoesNotMatch') return t('key', 'The secret key doesn’t fit the access key ID. Copy both again.');
  if (code === 'NoSuchBucket') return t('bucket', 'There is no bucket with that name there. Look at how it is written, and whether the address or the region is right.');
  if (['PermanentRedirect', 'AuthorizationHeaderMalformed', 'IllegalLocationConstraintException'].includes(code) || status === 301) return t('region', 'The bucket is in another region. Its page at your provider says which.');
  if (code === 'InvalidBucketName') return t('bucket', 'A bucket can’t have that name.');
  if (code === 'AccessDenied' || status === 403) return t('denied', 'The key isn’t allowed to do that. It has to read, write, list and delete in this bucket.');
  if (code === 'NoSuchKey' || status === 404) return t('gone', 'The file isn’t in the storage any more.');
  if (/Quota|StorageLimit|CapExceeded/i.test(code) || status === 507) return t('full', 'The storage is full, or has reached the limit that you set there.');
  if (status === 429 || status >= 500) return t('offline', 'The storage is busy or has a problem. Dockyard tries again by itself.');
  return t('other', `The storage said no (${code || status}).`);
}
/** Whether trying again may help */
export const passes = (e: unknown): boolean => !(e instanceof StorageTrouble) || e.code === 'offline';

export interface Found { key: string; size: number; at: number }

export class Storage {
  readonly b: Bucket;
  readonly #fetch: Fetch;
  readonly #now: () => number;
  constructor(b: Bucket, go: Fetch, now: () => number = Date.now) { this.b = b; this.#fetch = go; this.#now = now; }

  async #ask(ask: Ask, signal?: AbortSignal): Promise<Response> {
    const { url, headers } = signed(this.b, ask, this.#now());
    let r: Response;
    try { r = await this.#fetch(url, { method: ask.method, headers, ...(ask.body ? { body: ask.body } : {}), ...(signal ? { signal } : {}) }); }
    catch (e) { if (signal?.aborted) throw e; throw new StorageTrouble('offline', 'The storage can’t be reached. Are you online, and is its address right?'); }
    if (r.ok) return r;
    const text = ask.method === 'HEAD' ? '' : await r.text().catch(() => '');
    throw explained(r.status, one(text, 'Code'));
  }

  async put(key: string, body: Buffer, type = 'application/octet-stream', signal?: AbortSignal, more: Headers = {}): Promise<void> { await (await this.#ask({ method: 'PUT', key, body, headers: { 'content-type': type, ...more } }, signal)).arrayBuffer(); }
  /** All of it, or the bytes from `from` up to and with `to` */
  async get(key: string, from?: number, to?: number, signal?: AbortSignal): Promise<Buffer> {
    const part = from !== undefined && to !== undefined;
    const r = await this.#ask({ method: 'GET', key, ...(part ? { headers: { range: `bytes=${from}-${to}` } } : {}) }, signal);
    const b = Buffer.from(await r.arrayBuffer());
    return part && r.status === 200 ? b.subarray(from, to + 1) : b; // one that knows nothing of parts
  }
  /** It is no mistake if there is none */
  async drop(key: string): Promise<void> { try { await (await this.#ask({ method: 'DELETE', key })).arrayBuffer(); } catch (e) { if (!(e instanceof StorageTrouble && e.code === 'gone')) throw e; } }

  // A large file goes there in parts. They become one file at the end, and until then there is none
  async begin(key: string, type = 'application/octet-stream', more: Headers = {}): Promise<string> {
    const id = one(await (await this.#ask({ method: 'POST', key, query: { uploads: '' }, headers: { 'content-type': type, ...more } })).text(), 'UploadId');
    if (!id) throw new StorageTrouble('other', 'The storage doesn’t take large files in parts.');
    return id;
  }
  async part(key: string, upload: string, n: number, body: Buffer, signal?: AbortSignal): Promise<string> {
    const r = await this.#ask({ method: 'PUT', key, query: { partNumber: String(n), uploadId: upload }, body }, signal);
    await r.arrayBuffer();
    const tag = r.headers.get('etag');
    if (!tag) throw new StorageTrouble('other', 'The storage didn’t say that it has that part.');
    return tag;
  }
  async finish(key: string, upload: string, tags: string[]): Promise<void> {
    const body = Buffer.from(`<CompleteMultipartUpload xmlns="http://s3.amazonaws.com/doc/2006-03-01/">${tags.map((t, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${t.replace(/[<>&]/g, '')}</ETag></Part>`).join('')}</CompleteMultipartUpload>`);
    const said = await (await this.#ask({ method: 'POST', key, query: { uploadId: upload }, headers: { 'content-type': 'application/xml' }, body })).text();
    // Amazon may say that all is well, and then that it isn't
    if (/<Error[\s>]/.test(said)) throw explained(500, one(said, 'Code'));
  }
  async stop(key: string, upload: string): Promise<void> { try { await (await this.#ask({ method: 'DELETE', key, query: { uploadId: upload } })).arrayBuffer(); } catch (e) { if (!(e instanceof StorageTrouble && e.status === 404)) throw e; } }

  /** Everything whose name begins like that */
  async list(prefix: string, most = 200_000): Promise<Found[]> {
    const out: Found[] = [];
    for (let next = ''; ;) {
      const xml = await (await this.#ask({ method: 'GET', key: '', query: { 'list-type': '2', prefix, ...(next ? { 'continuation-token': next } : {}) } })).text();
      for (const x of all(xml, 'Contents')) out.push({ key: one(x, 'Key'), size: Number(one(x, 'Size')) || 0, at: Date.parse(one(x, 'LastModified')) || 0 });
      next = one(xml, 'IsTruncated') === 'true' ? one(xml, 'NextContinuationToken') : '';
      if (!next || out.length >= most) return out;
    }
  }
  /** Uploads that were never finished. They take room too, and no list of files shows them */
  async unfinished(prefix: string): Promise<{ key: string; upload: string; at: number }[]> {
    const xml = await (await this.#ask({ method: 'GET', key: '', query: { uploads: '', prefix } })).text();
    return all(xml, 'Upload').map((x) => ({ key: one(x, 'Key'), upload: one(x, 'UploadId'), at: Date.parse(one(x, 'Initiated')) || 0 }));
  }
  link(key: string, seconds: number, more: Query = {}): string { return linkTo(this.b, key, seconds, this.#now(), more); }
}
