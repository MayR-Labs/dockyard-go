import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import * as c from '../src/shared/cloud.ts';
import { type Around, CloudFiles } from '../src/main/cloud/cloud.ts';
import { StorageTrouble } from '../src/main/cloud/s3.ts';
// @ts-expect-error It is plain JavaScript, for the tests in the browser too
import { storage } from './storage.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-cloud-'));
const s = await storage();
const open: CloudFiles[] = [];
after(async () => { for (const x of open) x.close(); await s.close(); fs.rmSync(root, { recursive: true, force: true }); });

/** A computer. Those with the same `box` have the same list, as if the sync were quick */
interface Box { all: c.Cloud; keys: c.Keys | null; now: number; sure: boolean }
const box = (): Box => ({ all: c.emptyCloud(), keys: s.keys(true) as c.Keys, now: 0, sure: true });
function computer(b: Box, name: string, more: Partial<Around> = {}) {
  const dir = path.join(root, name);
  const said: string[] = [];
  const to: Around = { dir, all: () => b.all, set: (x) => { b.all = { ...b.all, ...x }; }, sync: () => 'ok', keys: () => b.keys, mine: () => 'aaaaaaaaaaaa', sure: async () => b.sure, go: (u, h) => fetch(u, h as RequestInit), told: () => {}, shared: (x) => { said.push(x.link); }, write: (f, t) => fs.writeFileSync(f, t), now: () => Date.now() + b.now, again: 20, ...more };
  const is = new CloudFiles(to);
  open.push(is);
  return { is, said, dir };
}
const file = (name: string, size: number | Buffer) => { const at = path.join(root, name); const b = typeof size === 'number' ? randomBytes(size) : size; fs.writeFileSync(at, b); return { at, b }; };
const whole = async (x: CloudFiles, f: c.Filed) => { const to = path.join(root, `out-${f.id}-${Math.random()}`); await x.save(f.id, to); return fs.readFileSync(to); };
const until = async (f: () => boolean) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error('It never came'); };

test('a file goes there locked, and another computer opens it', async () => {
  const b = box();
  const [one, two] = [computer(b, 'a1'), computer(b, 'a2')];
  const { at, b: is } = file('Payslip Ada.txt', Buffer.from('Salary of Ada: 1000. '.repeat(50)));
  await one.is.add([at], '');
  await one.is.rest();
  const f = b.all.files[0]!;
  assert.equal(f.name, 'Payslip Ada.txt');
  const there = s.buckets.get('files')!.get(f.obj)!;
  assert.ok(!there.body.includes('Salary') && !f.obj.includes('Payslip') && there.body.length === is.length + c.MORE, 'the storage sees neither the name nor what is in it');
  assert.deepEqual(await whole(two.is, f), is);
  // It is kept there locked too
  for (const x of fs.readdirSync(path.join(two.dir, 'parts', f.obj.slice(6)))) assert.ok(!fs.readFileSync(path.join(two.dir, 'parts', f.obj.slice(6), x)).includes('Salary'));
});

test('an empty one, and one that ends exactly with a part', async () => {
  const b = box();
  const x = computer(b, 'b1');
  const all = [file('none.txt', 0), file('even.bin', c.PART), file('two.bin', c.PART * 2)];
  await x.is.add(all.map((y) => y.at), '');
  await x.is.rest();
  for (const { at, b: is } of all) assert.ok((await whole(x.is, b.all.files.find((f) => f.name === path.basename(at))!)).equals(is), at);
});

test('a large one goes on after the internet was away, and after a start', async () => {
  const b = box();
  const { at, b: is } = file('film.mp4', c.PART * 3 + 12345);
  let parts = 0;
  s.trouble = ({ query }: { query: Record<string, string> }) => (query.partNumber && ++parts > 2 ? 'cut' : null);
  const one = computer(b, 'c1', { again: 100_000 });
  await one.is.add([at], '');
  await one.is.rest();
  assert.equal(b.all.files.length, 0);
  assert.ok(one.is.view().jobs[0]!.done === c.PART * 2 && /online/.test(one.is.view().trouble), 'it says what is in the way');
  one.is.close();
  s.trouble = null;
  const before = s.asked.length;
  const again = computer(b, 'c1');
  again.is.looked();
  await again.is.rest();
  assert.deepEqual(s.asked.slice(before).filter((x: string) => x.startsWith('PUT')).map((x: string) => x.split(' ').at(-1)), ['3', '4'], 'only what wasn’t there');
  const f = b.all.files[0]!;
  assert.ok((await whole(computer(b, 'c2').is, f)).equals(is));
  // From the middle, over the edge of a part
  const r = computer(b, 'c3').is.read(f.id, c.PART - 10, c.PART + 20);
  assert.ok(Buffer.from(await new Response(r.body).arrayBuffer()).equals(is.subarray(c.PART - 10, c.PART + 21)));
});

test('an upload that the storage threw away begins anew, and a file that was changed meanwhile isn’t mixed', async () => {
  const b = box();
  const { at, b: is } = file('big.bin', c.PART * 2 + 5);
  s.trouble = ({ query }: { query: Record<string, string> }) => (query.partNumber === '2' ? 'cut' : null);
  const one = computer(b, 'd1', { again: 100_000 });
  await one.is.add([at], '');
  await one.is.rest();
  s.trouble = null;
  s.uploads.clear();
  one.is.again();
  await one.is.rest();
  assert.ok((await whole(one.is, b.all.files[0]!)).equals(is));
  s.trouble = ({ query }: { query: Record<string, string> }) => (query.partNumber === '2' ? 'cut' : null);
  await one.is.add([at], '');
  await one.is.rest();
  s.trouble = null;
  fs.writeFileSync(at, randomBytes(c.PART * 2 + 5));
  fs.utimesSync(at, new Date(), new Date(Date.now() + 5000));
  one.is.again();
  await one.is.rest();
  assert.equal(b.all.files.length, 1);
  assert.match(one.is.view().jobs[0]!.trouble, /changed while/);
  await one.is.cancel(one.is.view().jobs[0]!.id);
  assert.ok(!one.is.view().jobs.length && s.uploads.size === 0, 'nothing of it stays there');
});

test('nobody can change, swap, move or cut off a part without being noticed', async () => {
  const b = box();
  const one = computer(b, 'e1');
  await one.is.add([file('x.bin', c.PART + 100).at, file('y.bin', c.PART + 100).at], '');
  await one.is.rest();
  const [x, y] = b.all.files as [c.Filed, c.Filed];
  const all = s.buckets.get('files')!;
  const good = Buffer.from(all.get(x.obj)!.body);
  const cut = c.PART + c.MORE;
  let n = 0;
  for (const [what, body] of [['one byte', Buffer.concat([good.subarray(0, 100), Buffer.from([good[100]! ^ 1]), good.subarray(101)])], ['another file', all.get(y.obj)!.body], ['the parts the other way round', Buffer.concat([good.subarray(cut), good.subarray(0, cut)])], ['the last part gone', good.subarray(0, cut)]] as const) {
    all.get(x.obj)!.body = body;
    await assert.rejects(whole(computer(b, `e-${n++}`).is, x), (e) => e instanceof StorageTrouble, what);
  }
});

test('a folder comes with what is in it, and the same name twice gets a number', async () => {
  const b = box();
  const one = computer(b, 'f1');
  const dir = path.join(root, 'Trip');
  fs.mkdirSync(path.join(dir, 'Photos'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'plan.md'), 'plan');
  fs.writeFileSync(path.join(dir, 'Photos', 'sea.jpg'), 'sea');
  fs.writeFileSync(path.join(dir, '.DS_Store'), 'x');
  assert.equal(await one.is.add([dir], ''), 2);
  await one.is.rest();
  const top = c.inside(b.all, '').folders[0]!;
  assert.deepEqual([top.name, c.inside(b.all, top.id).folders[0]!.name, c.inside(b.all, top.id).files[0]!.name], ['Trip', 'Photos', 'plan.md']);
  await one.is.add([path.join(dir, 'plan.md')], top.id);
  await one.is.rest();
  assert.deepEqual(c.inside(b.all, top.id).files.map((f) => f.name), ['plan (2).md', 'plan.md']);
});

test('a link opens a copy for a while, and then the copy goes', async () => {
  const b = box();
  const one = computer(b, 'g1');
  const { at, b: is } = file('Offer & “terms”.pdf', 3000);
  await one.is.add([at], '');
  await one.is.rest();
  await one.is.share({ file: b.all.files[0]!.id }, 3600);
  await one.is.rest();
  const [share] = b.all.shares;
  assert.equal(one.said[0], share!.link);
  const r = await fetch(share!.link);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(is) && r.headers.get('content-type') === 'application/pdf' && /^inline/.test(r.headers.get('content-disposition')!));
  assert.equal((await fetch(share!.link.replace('Expires=3600', 'Expires=9999'))).status, 403);
  s.now = () => Date.now() + 2 * 3_600_000;
  assert.equal((await fetch(share!.link)).status, 403);
  b.now = 2 * 3_600_000;
  await one.is.tidy();
  assert.ok(!b.all.shares.length && !s.buckets.get('files')!.has(share!.obj));
  s.now = () => Date.now();
});

test('the bin keeps a file for 30 days, and nothing goes while the others may not know', async () => {
  const b = box();
  const one = computer(b, 'h1');
  await one.is.add([file('old.txt', 10).at, file('in.txt', 10).at], '');
  await one.is.rest();
  const folder: c.Folder = { id: 'folder01', name: 'F', folder: '', gone: 0 };
  const objs = b.all.files.map((f) => f.obj);
  b.all = { ...b.all, folders: [{ ...folder, gone: Date.now() }], files: b.all.files.map((f, i) => (i ? { ...f, folder: folder.id } : { ...f, gone: Date.now() })) };
  await one.is.tidy();
  assert.equal(b.all.files.length, 2);
  b.now = 31 * c.DAY;
  b.sure = false;
  await one.is.tidy();
  assert.ok(b.all.files.length === 2 && objs.every((o) => s.buckets.get('files')!.has(o)));
  b.sure = true;
  await one.is.tidy();
  assert.ok(!b.all.files.length && !b.all.folders.length && objs.every((o) => !s.buckets.get('files')!.has(o)));
});

test('what nobody knows is found after a week, and only what is of this database is ever deleted', async () => {
  const b = box();
  const one = computer(b, 'i1');
  await one.is.add([file('mine.txt', 10).at], '');
  await one.is.rest();
  const all = s.buckets.get('files')!;
  const old = Date.now() - 9 * c.DAY;
  for (const [k, at] of [[`files/aaaaaaaaaaaa_${'a'.repeat(32)}`, old], [`files/aaaaaaaaaaaa_${'b'.repeat(32)}`, Date.now()], [`files/bbbbbbbbbbbb_${'a'.repeat(32)}`, old], ['files/holiday.jpg', old], ['other/thing', old]] as const) all.set(k, { body: Buffer.alloc(100), at, type: '', disposition: '' });
  for (const x of all.values()) if (all.get(b.all.files[0]!.obj) === x) x.at = old;
  s.uploads.set('half', { key: `files/aaaaaaaaaaaa_${'c'.repeat(32)}`, bucket: 'files', parts: new Map(), how: { at: old } });
  const known = [...all.keys()].filter((k) => k !== b.all.files[0]!.obj && all.get(k)!.at === old);
  assert.deepEqual(known.length, 4);
  const found = await one.is.leftovers();
  assert.equal(found.n, 2);
  await one.is.leftovers(true);
  assert.ok(!all.has(`files/aaaaaaaaaaaa_${'a'.repeat(32)}`) && all.has(`files/aaaaaaaaaaaa_${'b'.repeat(32)}`) && all.has(`files/bbbbbbbbbbbb_${'a'.repeat(32)}`) && all.has('files/holiday.jpg') && all.has('other/thing') && all.has(b.all.files[0]!.obj) && !s.uploads.size);
});

test('what stays on this computer is there without the internet, and the rest makes way', async () => {
  const b = box();
  const one = computer(b, 'j1');
  await one.is.add([file('keep.bin', 5000).at, file('spare.bin', 5000).at], '');
  await one.is.rest();
  const two = computer(b, 'j2');
  const [keep, spare] = ['keep.bin', 'spare.bin'].map((n) => b.all.files.find((f) => f.name === n)!) as [c.Filed, c.Filed];
  two.is.here(keep.id, true);
  await two.is.rest();
  await whole(two.is, spare);
  two.is.most(0);
  await until(() => !fs.existsSync(path.join(two.dir, 'parts', spare.obj.slice(6))));
  s.trouble = () => 'cut';
  assert.equal((await whole(two.is, keep)).length, 5000);
  await assert.rejects(whole(two.is, spare), /reached/);
  s.trouble = null;
});

test('connecting says what is wrong, and never lets pages and files share a bucket', async () => {
  const b = box();
  const { is } = computer(b, 'k1');
  const good = s.keys(true) as c.Keys;
  await is.check(good);
  assert.ok(![...s.buckets.get('site')!.keys()].some((k) => k.startsWith('dockyard-')), 'it leaves nothing behind');
  await assert.rejects(is.check({ ...good, files: { ...good.files, id: 'OTHER' } }), /access key ID/);
  await assert.rejects(is.check({ ...good, files: { ...good.files, secret: 'other' } }), /secret key/);
  await assert.rejects(is.check({ ...good, files: { ...good.files, bucket: 'nope' } }), /no bucket/);
  await assert.rejects(is.check({ ...good, site: { ...good.site!, bucket: 'files' } }), /of their own/);
  s.open.add('files');
  await assert.rejects(is.check({ ...good, site: { ...good.site!, open: `${s.at}/public/files` } }), /shows the bucket with your files/);
  s.open.delete('files');
  await assert.rejects(is.check({ ...good, site: { ...good.site!, open: `${s.at}/public/other` } }), /nobody can see it/);
});

test('a page keeps its address, and can be taken down', async () => {
  const b = box();
  const { is } = computer(b, 'l1');
  const link = await is.publish('doc00001', 'Our Trip, 2027!', '<!doctype html>one');
  assert.match(link, /\/our-trip-2027-[a-z0-9]{8}\.html$/);
  assert.equal(await is.publish('doc00001', 'Another name', '<!doctype html>two'), link);
  assert.equal(await (await fetch(link)).text(), '<!doctype html>two');
  await is.unpublish('doc00001');
  assert.ok((await fetch(link)).status === 404 && !b.all.pages.length);
});

// ---------- the rules ----------

test('names, sizes and what can be looked at', () => {
  assert.deepEqual(['../../etc/passwd', 'a/b:c?.txt', '  . ', `${'x'.repeat(300)}.jpeg`, 'evil\u202egpj.exe', 'con '].map((x) => c.fileName(x)).map((x) => (x.length > 60 ? [x.length, x.slice(-5)] : x)), ['..-..-etc-passwd', 'a-b-c-.txt', 'File', [180, '.jpeg'], 'evilgpj.exe', 'con']);
  assert.deepEqual([0, 1, 999, 1000, 1500, 999_999, 1e6, 12_345_678, 2e9, 5e12].map(c.sizeOf), ['0 bytes', '1 byte', '999 bytes', '1 KB', '1.5 KB', '1 MB', '1 MB', '12 MB', '2 GB', '5 TB']);
  assert.deepEqual(['a.PNG', 'b.svg', 'c.html', 'd.mp4', 'e.pdf', 'f.exe', 'g'].map(c.looksOf), ['image', 'text', 'text', 'video', 'pdf', '', '']);
  assert.deepEqual(['b.svg', 'c.html', 'd.txt'].map(c.typeOf), ['application/octet-stream', 'application/octet-stream', 'text/plain; charset=utf-8']);
  assert.equal(c.freeIn('Plan.pdf', ['plan.PDF', 'Plan (2).pdf']), 'Plan (3).pdf');
});

test('folders in a circle or without a home are shown at the top, and nothing goes into itself', () => {
  const f = (id: string, folder: string, gone = 0): c.Folder => ({ id, name: id, folder, gone });
  const folders = [f('aaaaaa', 'bbbbbb'), f('bbbbbb', 'aaaaaa'), f('cccccc', 'nobody'), f('dddddd', ''), f('eeeeee', 'dddddd'), f('ffffff', '', 5)];
  const all: c.Cloud = { ...c.emptyCloud(), folders };
  assert.deepEqual(c.inside(all, '').folders.map((x) => x.id), ['aaaaaa', 'bbbbbb', 'cccccc', 'dddddd']);
  assert.ok(!c.fits(folders, 'dddddd', 'eeeeee') && !c.fits(folders, 'dddddd', 'dddddd') && c.fits(folders, 'eeeeee', ''));
  assert.deepEqual(c.under(all, 'dddddd').folders, ['dddddd', 'eeeeee']);
});

test('attachments go in the bin with their task and come back with it', () => {
  const x = (id: string, of: string, gone = 0): c.Filed => ({ id, name: id, folder: '', size: 1, at: 1, key: '', obj: '', store: '', of, gone, along: false });
  const files = [x('a', 'task:1'), x('b', 'task:2'), x('c', ''), x('d', 'task:1', 3)];
  assert.equal(c.followOwners(files, new Set(['task:1', 'task:2']), new Set(['task:1', 'task:2']), 9), files);
  const next = c.followOwners(files, new Set(['task:1', 'task:2']), new Set(['task:2']), 9);
  assert.deepEqual(next.map((f) => f.gone), [9, 0, 0, 3]);
  assert.deepEqual(c.followOwners(next, new Set(['task:2']), new Set(['task:1', 'task:2']), 10).map((f) => f.gone), [0, 0, 0, 3], 'what was there before on its own stays in the bin');
  assert.equal(c.followOwners(files, new Set(), new Set(), 9), files, 'an owner that hasn’t come yet isn’t gone');
});

test('the keys that are typed', () => {
  const k = { bucket: 'my-files', id: 'abc', secret: 'def' };
  const r2 = 'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com';
  assert.equal((c.readBucket('r2', { ...k, at: `${r2}/my-files/` }) as c.Bucketed).at, r2);
  assert.equal((c.readBucket('r2', { ...k, at: '0123456789abcdef0123456789abcdef.eu' }) as c.Bucketed).at, r2.replace('.r2', '.eu.r2'));
  assert.equal((c.readBucket('s3', { ...k, region: 'eu-west-1' }) as c.Bucketed).at, 'https://s3.eu-west-1.amazonaws.com');
  for (const [p, x] of [['r2', { ...k, at: 'https://example.com' }], ['s3', { ...k, region: 'Europe' }], ['other', { ...k, at: 'http://example.com' }], ['other', { ...k, at: 'https://a:b@example.com' }], ['s3', { ...k, region: 'eu-west-1', bucket: 'X' }], ['s3', { ...k, region: 'eu-west-1', secret: '' }]] as const) assert.equal(typeof c.readBucket(p, x), 'string');
  assert.deepEqual(['pages.example.com/', 'http://example.com', 'https://pub-1.r2.dev', 'https://x.com/?a=1'].map(c.readOpen), ['https://pages.example.com', null, 'https://pub-1.r2.dev', null]);
});
