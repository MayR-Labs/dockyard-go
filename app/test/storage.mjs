// A storage that speaks the language of S3, for the tests. It looks at each signature, and is as strict as the real
// ones are about parts. `/public/` shows a bucket to everybody, as the public address of a provider does
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import { linkTo, signed } from '../src/main/cloud/s3.ts';

export const KEY = { id: 'TESTKEY', secret: 'not+a/secret' };
export async function storage({ minPart = 5 * 2 ** 20 } = {}) {
  /** bucket → name → { body, type, disposition, at } */
  const buckets = new Map([['files', new Map()], ['site', new Map()]]);
  const uploads = new Map();
  const is = { buckets, uploads, asked: [], /** Gets each question, and may answer with [status, code] */ trouble: null, open: new Set(['site']), port: 0, at: '' };
  const server = http.createServer(async (q, r) => {
    const chunks = [];
    for await (const b of q) chunks.push(b);
    const body = Buffer.concat(chunks);
    const u = new URL(q.url, 'http://x');
    const no = (status, code) => { r.writeHead(status, { 'content-type': 'application/xml' }); r.end(`<?xml version="1.0"?><Error><Code>${code}</Code></Error>`); };
    const open = /^\/public\/([^/]+)\/(.+)$/.exec(u.pathname);
    if (open) { const f = is.open.has(open[1]) && buckets.get(open[1])?.get(decodeURIComponent(open[2])); if (!f) return no(404, 'NoSuchKey'); r.writeHead(200, { 'content-type': f.type, ...(f.disposition ? { 'content-disposition': f.disposition } : {}) }); return r.end(f.body); }
    const [, bucket, ...rest] = u.pathname.split('/');
    const key = rest.map(decodeURIComponent).join('/');
    const query = Object.fromEntries(u.searchParams);
    is.asked.push(`${q.method} ${key}${query.partNumber ? ` ${query.partNumber}` : ''}`);
    const bad = await is.trouble?.({ method: q.method, key, query });
    if (bad === 'cut') return q.socket.destroy();
    if (bad) return no(...bad);
    const b = { at: is.at, region: 'auto', bucket, ...KEY };
    // ---------- who asks ----------
    if (query['X-Amz-Signature']) {
      const at = Date.parse(query['X-Amz-Date'].replace(/(....)(..)(..T..)(..)/, '$1-$2-$3:$4:'));
      if (linkTo(b, key, Number(query['X-Amz-Expires']), at) !== `${is.at}${q.url}`) return no(403, 'SignatureDoesNotMatch');
      if (is.now() > at + query['X-Amz-Expires'] * 1000) return no(403, 'AccessDenied');
    } else {
      const said = q.headers.authorization ?? '';
      if (!said) return no(403, 'AccessDenied');
      if (!said.includes(`Credential=${KEY.id}/`)) return no(403, 'InvalidAccessKeyId');
      const names = /SignedHeaders=([^,]+)/.exec(said)[1].split(';').filter((n) => !['host', 'x-amz-date', 'x-amz-content-sha256'].includes(n));
      const at = Date.parse(q.headers['x-amz-date'].replace(/(....)(..)(..T..)(..)/, '$1-$2-$3:$4:'));
      if (q.headers['x-amz-content-sha256'] !== createHash('sha256').update(body).digest('hex')) return no(400, 'XAmzContentSHA256Mismatch');
      const good = signed(b, { method: q.method, key, query, headers: Object.fromEntries(names.map((n) => [n, q.headers[n]])), body }, at).headers.authorization;
      if (good !== said) return no(403, 'SignatureDoesNotMatch');
    }
    const all = buckets.get(bucket);
    if (!all) return no(404, 'NoSuchBucket');
    const how = { type: q.headers['content-type'] ?? '', disposition: q.headers['content-disposition'] ?? '', at: is.now() };
    const xml = (s) => { r.writeHead(200, { 'content-type': 'application/xml' }); r.end(s); };
    if (q.method === 'POST' && 'uploads' in query) { const id = randomUUID(); uploads.set(id, { key, bucket, parts: new Map(), how }); return xml(`<R><UploadId>${id}</UploadId></R>`); }
    if (query.uploadId) {
      const x = uploads.get(query.uploadId);
      if (!x || x.key !== key) return no(404, 'NoSuchUpload');
      if (q.method === 'PUT') { x.parts.set(Number(query.partNumber), body); r.writeHead(200, { etag: `"${createHash('md5').update(body).digest('hex')}"` }); return r.end(); }
      if (q.method === 'DELETE') { uploads.delete(query.uploadId); r.writeHead(204); return r.end(); }
      const said = [...body.toString().matchAll(/<PartNumber>(\d+)<\/PartNumber><ETag>([^<]+)/g)].map((m) => [Number(m[1]), m[2]]);
      const parts = said.map(([n, tag]) => { const p = x.parts.get(n); return p && `"${createHash('md5').update(p).digest('hex')}"` === tag ? p : null; });
      if (!parts.length || parts.includes(null)) return no(400, 'InvalidPart');
      if (parts.slice(0, -1).some((p) => p.length < minPart || p.length !== parts[0].length)) return no(400, 'EntityTooSmall');
      all.set(key, { ...x.how, body: Buffer.concat(parts) });
      uploads.delete(query.uploadId);
      return xml('<R/>');
    }
    if (q.method === 'GET' && 'uploads' in query) return xml(`<R>${[...uploads].filter(([, x]) => x.key.startsWith(query.prefix)).map(([id, x]) => `<Upload><Key>${x.key}</Key><UploadId>${id}</UploadId><Initiated>${new Date(x.how.at).toISOString()}</Initiated></Upload>`).join('')}</R>`);
    if (q.method === 'GET' && query['list-type']) {
      const names = [...all.keys()].filter((k) => k.startsWith(query.prefix ?? '')).sort();
      const from = Number(query['continuation-token'] ?? 0);
      const some = names.slice(from, from + 3); // few at a time, so that each test goes on to the next page
      return xml(`<R><IsTruncated>${from + 3 < names.length}</IsTruncated>${from + 3 < names.length ? `<NextContinuationToken>${from + 3}</NextContinuationToken>` : ''}${some.map((k) => `<Contents><Key>${k.replaceAll('&', '&amp;')}</Key><Size>${all.get(k).body.length}</Size><LastModified>${new Date(all.get(k).at).toISOString()}</LastModified></Contents>`).join('')}</R>`);
    }
    if (q.method === 'PUT') { all.set(key, { ...how, body }); r.writeHead(200); return r.end(); }
    if (q.method === 'DELETE') { all.delete(key); r.writeHead(204); return r.end(); }
    const f = all.get(key);
    if (!f) return no(404, 'NoSuchKey');
    const range = /^bytes=(\d+)-(\d+)$/.exec(q.headers.range ?? '');
    const part = range ? f.body.subarray(Number(range[1]), Number(range[2]) + 1) : f.body;
    r.writeHead(range ? 206 : 200, { 'content-type': f.type, 'content-length': part.length, ...(f.disposition ? { 'content-disposition': f.disposition } : {}) });
    r.end(part);
  });
  is.now = () => Date.now();
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  is.port = server.address().port;
  is.at = `http://127.0.0.1:${is.port}`;
  is.keys = (site = false) => ({ provider: 'other', files: { at: is.at, region: 'auto', bucket: 'files', ...KEY }, site: site ? { at: is.at, region: 'auto', bucket: 'site', ...KEY, open: `${is.at}/public/site` } : null });
  is.close = () => new Promise((done) => { server.close(done); server.closeAllConnections(); });
  return is;
}
