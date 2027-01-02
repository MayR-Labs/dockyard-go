import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explained, linkTo, LONGEST, placeOf, signed, Storage, StorageTrouble, type Bucket } from '../src/main/cloud/s3.ts';

// The examples that Amazon gives for its signatures, with a key that it made up for them
const b: Bucket = { at: 'https://s3.amazonaws.com', region: 'us-east-1', bucket: 'examplebucket', id: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' };
const at = Date.UTC(2013, 4, 24);
const end = (x: { headers: Record<string, string> }) => x.headers.authorization!.split('Signature=')[1];

test('the signature of each example of Amazon', () => {
  assert.equal(end(signed(b, { method: 'GET', key: 'test.txt', headers: { Range: 'bytes=0-9' } }, at)), 'f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
  assert.equal(end(signed(b, { method: 'PUT', key: 'test$file.text', headers: { Date: 'Fri, 24 May 2013 00:00:00 GMT', 'x-amz-storage-class': 'REDUCED_REDUNDANCY' }, body: Buffer.from('Welcome to Amazon S3.') }, at)), '98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd');
  assert.equal(end(signed(b, { method: 'GET', key: '', query: { lifecycle: '' } }, at)), 'fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543');
  assert.equal(end(signed(b, { method: 'GET', key: '', query: { 'max-keys': '2', prefix: 'J' } }, at)), '34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7');
  assert.match(linkTo(b, 'test.txt', 86400, at), /^https:\/\/examplebucket\.s3\.amazonaws\.com\/test\.txt\?.*X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});

test('where a file is, at each provider', () => {
  const r2 = { ...b, at: 'https://abc.r2.cloudflarestorage.com', region: 'auto' };
  assert.deepEqual(placeOf(r2, 'files/a b(1).txt'), { host: 'abc.r2.cloudflarestorage.com', origin: 'https://abc.r2.cloudflarestorage.com', path: '/examplebucket/files/a%20b%281%29.txt' });
  assert.equal(placeOf({ ...b, bucket: 'my.files' }, 'x').path, '/my.files/x');
  assert.equal(placeOf({ ...b, at: 'http://127.0.0.1:9000' }, '').path, '/examplebucket');
  assert.match(linkTo(r2, 'x', 10 ** 9, at), new RegExp(`X-Amz-Expires=${LONGEST}&`));
});

test('what goes wrong is said in words, and only what may pass is tried again', async () => {
  for (const [status, code, is] of [[403, 'InvalidAccessKeyId', 'key'], [403, 'SignatureDoesNotMatch', 'key'], [404, 'NoSuchBucket', 'bucket'], [301, 'PermanentRedirect', 'region'], [403, 'AccessDenied', 'denied'], [404, 'NoSuchKey', 'gone'], [403, 'RequestTimeTooSkewed', 'clock'], [503, 'SlowDown', 'offline'], [418, '', 'other']] as const) assert.equal(explained(status, code).code, is);
  const s = new Storage(b, async () => new Response('<?xml version="1.0"?><Error><Code>NoSuchBucket</Code></Error>', { status: 404 }), () => at);
  await assert.rejects(s.get('x'), (e) => e instanceof StorageTrouble && e.code === 'bucket');
  await assert.rejects(new Storage(b, async () => { throw new Error('no'); }).get('x'), (e) => e instanceof StorageTrouble && e.code === 'offline');
  const late = new Storage(b, async () => new Response('<CompleteMultipartUploadResult/><Error><Code>InternalError</Code></Error>'));
  await assert.rejects(late.finish('x', 'u', ['"a"']), StorageTrouble);
});

test('a long list comes in pages, and names are read as they are', async () => {
  const pages = ['<R><IsTruncated>true</IsTruncated><NextContinuationToken>n/1=</NextContinuationToken><Contents><Key>files/a&amp;b</Key><Size>12</Size><LastModified>2026-01-02T03:04:05.000Z</LastModified></Contents></R>', '<R><IsTruncated>false</IsTruncated><Contents><Key>files/&#x41;</Key><Size>3</Size></Contents></R>'];
  const asked: string[] = [];
  const s = new Storage(b, async (url) => { asked.push(url); return new Response(pages[asked.length - 1]); }, () => at);
  assert.deepEqual((await s.list('files/')).map((x) => [x.key, x.size]), [['files/a&b', 12], ['files/A', 3]]);
  assert.match(asked[1]!, /continuation-token=n%2F1%3D/);
});
