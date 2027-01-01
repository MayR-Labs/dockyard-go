import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asLines, asText, isLang, LANGS, type Para, readLangs, sureOf } from '../src/shared/ocr.ts';

const para = (...all: [string, number?][]): Para => all.map(([text, right = 0.9], i) => ({ text, box: [0.1, i / 10, right, (i + 1) / 10], sure: 90 }));
test('lines of a picture become text that flows', () => {
  const page = [para(['The women who sell toma-'], ['toes count their baskets, and'], ['nobody shouts yet.', 0.4]), para(['Receipt No. 48213', 0.4], ['Total: 45,001.50'])];
  assert.equal(asText(page), 'The women who sell tomatoes count their baskets, and nobody shouts yet.\n\nReceipt No. 48213\nTotal: 45,001.50');
  assert.equal(asLines(page), 'The women who sell toma-\ntoes count their baskets, and\nnobody shouts yet.\n\nReceipt No. 48213\nTotal: 45,001.50');
  assert.equal(asText([para(['What to buy'], ['• lamps'], ['• wire'])]), 'What to buy\n• lamps\n• wire', 'a list stays one');
  assert.equal(asText([para(['Jean-'], ['Pierre'])]), 'Jean- Pierre', 'a name isn’t cut');
  assert.equal(asText([para(['今天'], ['天气'])]), '今天天气', 'no space where there is none');
  assert.equal(asText([]), '');
  assert.equal(sureOf([]), 0);
  assert.equal(sureOf(page), 90);
});
test('only languages that are here are read', () => {
  assert.deepEqual(readLangs(['fra', 'eng', 'xx', 'fra'], ['eng', 'fra']), ['fra', 'eng']);
  assert.deepEqual(readLangs(['yor'], ['eng']), ['eng']);
  assert.deepEqual(readLangs(null, ['eng']), ['eng']);
  assert.ok(!isLang('../eng') && !isLang('toString'));
  for (const [name, bytes, sum] of Object.values(LANGS)) assert.ok(name && bytes > 500_000 && /^[0-9a-f]{64}$/.test(sum));
});
