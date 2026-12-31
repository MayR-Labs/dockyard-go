import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bytesText, formatOf, isSame, kindOf, lookInto, NEW_OWN, newName, planOf, readImageLook, strip } from '../src/shared/images.ts';

const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const part = (m: number, data: number[]) => [0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];
/** What a phone writes: its name, how it was held, and where it was */
function exif(turn: number, order: 'II' | 'MM' = 'MM'): number[] {
  const b = Buffer.alloc(300);
  const little = order === 'II';
  const [w16, w32] = [(v: number, at: number) => (little ? b.writeUInt16LE(v, at) : b.writeUInt16BE(v, at)), (v: number, at: number) => (little ? b.writeUInt32LE(v, at) : b.writeUInt32BE(v, at))];
  b.write(order, 0, 'latin1'); w16(42, 2); w32(8, 4);
  const entry = (at: number, tag: number, type: number, count: number, value: number, short = false) => { w16(tag, at); w16(type, at + 2); w32(count, at + 4); if (short) w16(value, at + 8); else w32(value, at + 8); };
  w16(4, 8);
  entry(10, 0x10f, 2, 6, 100); b.write('Apple\0', 100, 'latin1');
  entry(22, 0x110, 2, 10, 110); b.write('iPhone 15\0', 110, 'latin1');
  entry(34, 0x112, 3, 1, turn, true);
  entry(46, 0x8825, 4, 1, 130);
  w16(4, 130);
  entry(132, 1, 2, 2, 0); b.write('N\0', 140, 'latin1');
  entry(144, 2, 5, 3, 200);
  entry(156, 3, 2, 2, 0); b.write('E\0', 164, 'latin1');
  entry(168, 4, 5, 3, 230);
  [[6, 1], [27, 1], [1800, 100]].forEach(([a, c], i) => { w32(a!, 200 + i * 8); w32(c!, 204 + i * 8); });
  [[3, 1], [23, 1], [2400, 100]].forEach(([a, c], i) => { w32(a!, 230 + i * 8); w32(c!, 234 + i * 8); });
  return [...b];
}
const scan = [...part(0xda, [1, 2, 3]), 10, 20, 0xff, 0, 30, 0xff, 0xd0, 40];
const jpeg = (turn: number, order?: 'II' | 'MM') => new Uint8Array([0xff, 0xd8, ...part(0xe0, text('JFIF\0')), ...part(0xe1, [...text('Exif\0\0'), ...exif(turn, order)]), ...part(0xe1, text('http://ns.adobe.com/xap/1.0/\0<x/>')), ...part(0xe2, text('ICC_PROFILE\0colours')), ...part(0xfe, text('by Ada')), ...part(0xdb, [5]), ...scan, 0xff, 0xd9, ...text('and a film behind it')]);

test('it finds where a photo was taken, and with what', () => {
  for (const order of ['II', 'MM'] as const) assert.deepEqual(lookInto(jpeg(6, order)), { place: { lat: 6.455, lon: 3.39 }, camera: 'Apple iPhone 15', taken: '', turn: 6, any: true });
});
test('it takes all of that away, and leaves the picture and its colours', () => {
  const out = strip(jpeg(1))!;
  assert.deepEqual(out, new Uint8Array([0xff, 0xd8, ...part(0xe0, text('JFIF\0')), ...part(0xe2, text('ICC_PROFILE\0colours')), ...part(0xdb, [5]), ...scan, 0xff, 0xd9]));
  assert.equal(lookInto(out).any, false);
  assert.equal(strip(jpeg(6)), null, 'without its note it would lie on its side');
  assert.equal(strip(jpeg(1).slice(0, -22)), null, 'one that is cut off');
});
test('the same for PNG and WebP', () => {
  const chunk = (name: string, data: number[]) => [0, 0, 0, data.length, ...text(name), ...data, 1, 2, 3, 4];
  const png = (all: number[][]) => new Uint8Array([0x89, ...text('PNG\r\n\x1a\n'), ...all.flat()]);
  const [a, b, c] = [chunk('IHDR', [1]), chunk('IDAT', [2]), chunk('IEND', [])];
  assert.deepEqual(strip(png([a, chunk('tEXt', text('Author\0Ada')), b, c])), png([a, b, c]));
  const piece = (name: string, data: number[]) => [...text(name), data.length, 0, 0, 0, ...data, ...(data.length % 2 ? [0] : [])];
  const webp = (all: number[][]) => { const x = all.flat(); return new Uint8Array([...text('RIFF'), x.length + 4, 0, 0, 0, ...text('WEBP'), ...x]); };
  const out = strip(webp([piece('VP8X', [0x1c, 0]), piece('VP8 ', [7, 8, 9]), piece('XMP ', [1, 2])]));
  assert.deepEqual(out, webp([piece('VP8X', [0x10, 0]), piece('VP8 ', [7, 8, 9])]));
  assert.equal(kindOf(out!), 'webp');
});
test('files that are damaged or no pictures do no harm', () => {
  for (const x of [[], [0xff, 0xd8], [0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff], text('RIFF1234WEBPEXIF'), text('hello')]) { const b = new Uint8Array(x); assert.equal(lookInto(b).place, null); assert.doesNotThrow(() => strip(b)); }
});
test('it knows how large a picture becomes', () => {
  const l = (x: object) => readImageLook(x);
  const size = (x: object, w = 4000, h = 3000) => { const p = planOf(w, h, l(x), NEW_OWN); return [p.w, p.h]; };
  assert.deepEqual(size({}), [4000, 3000]);
  assert.deepEqual(size({ size: 'side', side: 1000 }), [1000, 750]);
  assert.deepEqual(size({ size: 'side', side: 9000 }), [4000, 3000], 'never larger by itself');
  assert.deepEqual(size({ size: 'percent', percent: 50, crop: '1:1' }), [1500, 1500]);
  assert.deepEqual(size({ size: 'exact', width: 1080, height: 1920 }), [1080, 1920]);
  assert.deepEqual(planOf(4000, 3000, l({ crop: '1:1' }), { ...NEW_OWN, x: 1 }).from, { x: 1000, y: 0, w: 3000, h: 3000 });
  assert.deepEqual(planOf(4000, 2000, l({ size: 'exact', width: 1000, height: 1000, fill: false }), NEW_OWN).to, { x: 0, y: 250, w: 1000, h: 500 });
  assert.deepEqual(size({ size: 'side', side: 1 }, 5000, 2), [1, 1]);
});
test('names, sizes and kinds in words', () => {
  assert.deepEqual([0, 999, 51_200, 999_600, 2_340_000, 25_000_000].map(bytesText), ['0 bytes', '999 bytes', '51 KB', '1.0 MB', '2.3 MB', '25 MB']);
  const taken = new Set<string>();
  assert.deepEqual(['a.HEIC', 'A.png', 'b.tar'].map((n) => newName(n, 'jpeg', taken)), ['a.jpg', 'A 2.jpg', 'b.jpg']);
  assert.equal(formatOf(readImageLook({}), 'gif'), 'png');
  assert.ok(isSame(readImageLook({ format: 'jpeg' }), NEW_OWN, 'jpeg') && !isSame(readImageLook({ format: 'png' }), NEW_OWN, 'jpeg'));
});
