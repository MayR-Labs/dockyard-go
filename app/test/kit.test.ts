import assert from 'node:assert/strict';
import { test } from 'node:test';
import decode from 'qr/decode.js';
import { readColour, toHex, toHsv } from '../src/shared/colour.ts';
import { ranges, readPrint, toPaper, toPdf, USUAL_PRINT } from '../src/shared/print.ts';
import { matrix, qrSvg, readQr, USUAL_QR } from '../src/shared/qr.ts';
import { unboxed } from '../src/shared/data.ts';

test('a QR code says what was asked, short or long, in any alphabet', () => {
  for (const text of ['a', 'https://dockyard.mlabs.ng/?a=1&b=2', 'Ẹ káàárọ̀ 你好 👋', 'x'.repeat(900)]) for (const logo of [true, false]) {
    const m = matrix(text, logo);
    const n = m.length + 8;
    assert.equal(m.length % 4, 1);
    const data = new Uint8ClampedArray(n * 4 * n * 4 * 4).fill(255);
    for (let y = 0; y < n * 4; y++) for (let x = 0; x < n * 4; x++) if (m[(y >> 2) - 4]?.[(x >> 2) - 4]) data.fill(0, (y * n * 4 + x) * 4, (y * n * 4 + x) * 4 + 3);
    assert.equal(decode({ width: n * 4, height: n * 4, data }), text);
  }
});
test('its drawing has no holes in it for markup', () => {
  const { svg, h } = qrSvg('https://a.b/', USUAL_QR, { logo: null, brand: null }, '<script>"&', 'b');
  assert.ok(svg.includes('&lt;script>&quot;&amp;') && !svg.includes('<script') && !svg.includes('<image'));
  assert.ok(h > 1000);
  assert.equal(qrSvg('a', { ...USUAL_QR, brand: false, words: false }, { logo: null, brand: null }, 'A').h, 1000);
  assert.deepEqual(readQr({ ink: 'red" onload="x', mine: 'https://a.b/c.png', size: 90, dots: 'stars' }), { ...USUAL_QR, size: 26 });
});
test('pages to print', () => {
  assert.deepEqual(ranges('1-3, 5; 8-'), [[1, 3], [5, 5], [8, 99_999]]);
  assert.deepEqual(ranges(' '), []);
  for (const bad of ['a', '3-1', '0', '1--2', '-', '1 2']) assert.equal(ranges(bad), null, bad);
  const l = readPrint({ ...USUAL_PRINT, pages: '2-3,9-', scale: 5000, paper: 'Bread' });
  assert.deepEqual([l.scale, l.paper], [200, 'A4']);
  assert.equal(toPdf(l, '').pageRanges, '2-3,9-');
  assert.deepEqual(toPaper(l, 'P').pageRanges?.[0], { from: 1, to: 2 });
  assert.ok(!toPdf({ ...l, lines: true }, '<b>').headerTemplate!.includes('<b>'));
});
test('colours, as they are typed and picked', () => {
  assert.deepEqual(['#FC0', 'ffcc00', 'rgb(255, 204, 0)', 'red', '#12', 'rgb(300,0,0)'].map(readColour), ['#ffcc00', '#ffcc00', '#ffcc00', null, null, null]);
  for (const c of ['#000000', '#ffffff', '#1254c4', '#c33c23', '#0b7a56', '#8b2fc9']) assert.equal(toHex(toHsv(c)), c);
});
test('only what can’t have scripts loses the rule “sandbox”', () => {
  const rules = "default-src 'none'; sandbox allow-forms; img-src *";
  const h = (type: string, more = {}) => unboxed('https://a.b/c.json?x', { 'Content-Type': [type], 'Content-Security-Policy': [rules], ...more })['Content-Security-Policy']![0];
  assert.ok(!h('application/json; charset=utf-8')!.includes('sandbox'));
  assert.ok(h('application/json')!.includes("default-src 'none'"));
  assert.ok(!h('text/plain', { 'X-Content-Type-Options': ['nosniff'] })!.includes('sandbox'));
  for (const type of ['text/html', 'application/xml', 'image/svg+xml', 'text/plain', '']) assert.equal(h(type), rules, type);
});
