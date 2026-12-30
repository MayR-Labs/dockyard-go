import assert from 'node:assert/strict';
import { test } from 'node:test';
import { degrees, PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { bake, type Baked, type Matrix, unlock } from '../src/pdf/bake.ts';
import { inkBox, type Item, plan, type Point, scaled, shifted, straight, svgPath, turned, type Turn, unturn } from '../src/pdf/model.ts';

const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const make = async (words: string[], angle = 0) => {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (const w of words) { const p = d.addPage([300, 400]); p.drawText(w, { x: 30, y: 300, size: 20, font: f }); p.setRotation(degrees(angle)); }
  return d.save();
};
const open = async (data: Uint8Array) => (await pdfjs.getDocument({ data: data.slice(), verbosity: 0 }).promise);
/** Each text of a page, and where it is as the page is seen */
const words = async (data: Uint8Array, n = 1) => {
  const page = await (await open(data)).getPage(n);
  const v = page.getViewport({ scale: 1 });
  return { w: v.width, h: v.height, all: (await page.getTextContent()).items.flatMap((x) => ('str' in x && x.str.trim() ? [{ text: x.str, at: v.convertToViewportPoint(x.transform[4], x.transform[5]).map(Math.round) }] : [])) };
};
const view = async (data: Uint8Array, n = 1) => (await (await open(data)).getPage(n)).getViewport({ scale: 1 }).transform as Matrix;
const never = async () => { throw new Error('No picture is needed'); };
const say = (text: string, turn: Turn = 0): Item => ({ id: 'a', kind: 'text', x: 50, y: 60, size: 20, color: '#c8321f', text, turn });

test('a place on a turned page is found again on the page as it was', () => {
  const [w, h] = [300, 400];
  const corners: Record<Turn, Point> = { 0: [10, 20], 90: [h - 20, 10], 180: [w - 10, h - 20], 270: [20, w - 10] };
  for (const [t, seen] of Object.entries(corners)) assert.deepEqual(unturn(seen, Number(t) as Turn, w, h), [10, 20], `turned by ${t}`);
  assert.equal(turned(270, 90), 0);
  assert.equal(turned(0, -90), 270);
});

test('the file is put together only when its pages changed', () => {
  assert.equal(plan([{ doc: 0, n: 0 }, { doc: 0, n: 1 }], [2]), null);
  assert.deepEqual(plan([{ doc: 0, n: 0 }], [2]), [{ doc: 0, pages: [0], to: [0] }]);
  assert.deepEqual(plan([{ doc: 0, n: 1 }, { doc: 1, n: 0 }, { doc: 0, n: 0 }], [2, 1]), [{ doc: 0, pages: [0, 1], to: [2, 0] }, { doc: 1, pages: [0], to: [1] }]);
  assert.deepEqual(plan([{ doc: 1, n: 0 }], [2, 1]), [{ doc: 1, pages: [0], to: [0] }]);
});

test('what was drawn can be moved and scaled, and a marker is straight', () => {
  const ink: Item = { id: 'i', kind: 'ink', strokes: [[[10, 10], [20, 30]]], width: 2, color: '#000000', marker: false };
  assert.deepEqual(inkBox(ink), { x: 9, y: 9, w: 12, h: 22 });
  assert.deepEqual(inkBox(shifted(ink, 5, -5) as typeof ink), { x: 14, y: 4, w: 12, h: 22 });
  const big = inkBox(scaled(ink, 2) as typeof ink);
  assert.deepEqual([big.w, big.h], [24, 44]);
  assert.deepEqual(straight([[0, 10], [50, 14], [100, 12]], 14), [[0, 12], [100, 12]]);
  assert.equal(straight([[0, 10], [50, 90]], 14).length, 2);
  assert.match(svgPath([[[1, 2]]]), /^M1 2C/, 'a dot is something too');
});

test('text goes where it was put, also on a page that is turned in the file', async () => {
  for (const angle of [0, 90, 180, 270]) {
    const data = await make(['first'], angle);
    const out = await bake(data, [{ items: [say('Paid')], turn: 0, view: await view(data) }], never);
    const { all } = await words(out);
    assert.ok(all.some((x) => x.text === 'first'), 'what was there stays');
    assert.deepEqual(all.find((x) => x.text === 'Paid')?.at, [50, 79], `a page turned by ${angle}`);
  }
});

test('a turned page is saved turned, with what is on it', async () => {
  const data = await make(['first']);
  const out = await bake(data, [{ items: [say('Up', 90)], turn: 90, view: await view(data) }], never);
  const { w, h, all } = await words(out);
  assert.deepEqual([w, h], [400, 300]);
  assert.ok(all.some((x) => x.text === 'Up'));
});

test('letters that the font lacks become a picture, and the rest goes in too', async () => {
  const data = await make(['first', 'second']);
  let asked = '';
  const v = await view(data);
  const pages: Baked[] = [{ items: [say('Ẹ káàárọ̀')], turn: 0, view: v }, { items: [{ id: 'b', kind: 'ink', strokes: [[[1, 1], [9, 9], [20, 4]]], width: 9, color: '#ffe14d', marker: true }, { id: 'c', kind: 'image', x: 10, y: 10, w: 40, h: 40, src: DOT, turn: 0 }], turn: 0, view: v }];
  const out = await bake(data, pages, async (t) => { asked = t.text; return { src: DOT, w: 90, h: 25 }; });
  assert.equal(asked, 'Ẹ káàárọ̀');
  const page = await (await open(out)).getPage(2);
  const { fnArray } = await page.getOperatorList();
  assert.ok(fnArray.includes(pdfjs.OPS.paintImageXObject), 'the picture');
  assert.ok(fnArray.includes(pdfjs.OPS.setGState), 'the marker lets what is under it through');
});

test('a file that nobody changed stays the same to the letter', async () => {
  const data = await make(['first']);
  assert.equal(await bake(data, [{ items: [], turn: 0, view: await view(data) }], never), data);
});

test('a locked file is unlocked with its password, and then written on', async () => {
  for (const useObjectStreams of [true, false]) {
    const d = await PDFDocument.load(await make(['hush']));
    d.encrypt({ userPassword: 'abc', ownerPassword: 'xyz' });
    const locked = await d.save({ useObjectStreams });
    await assert.rejects(open(locked), { name: 'PasswordException' });
    await assert.rejects(unlock(locked, 'nope'));
    const free = await unlock(locked, 'abc');
    const out = await bake(free, [{ items: [say('Paid')], turn: 0, view: await view(free) }], never);
    assert.deepEqual((await words(out)).all.map((x) => x.text), ['hush', 'Paid']);
  }
});
