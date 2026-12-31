import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avatar, FACES, faces } from '../src/shared/avatar.ts';
import { samePage } from '../src/shared/web.ts';

test('Gmail twice is the same page, and Google Docs is another one', () => {
  assert.ok(samePage('https://mail.google.com', 'https://mail.google.com/'));
  assert.ok(samePage('https://www.example.com/a/?x=1', 'https://example.com/a'));
  for (const [a, b] of [['https://mail.google.com', 'https://docs.google.com'], ['https://docs.google.com/document', 'https://docs.google.com/spreadsheets'], ['no', 'no']]) assert.ok(!samePage(a!, b!));
});

test('a face is always the same for its number, and neighbours differ', () => {
  assert.equal(avatar(7), avatar(7));
  assert.equal(avatar(7), avatar(7 + FACES));
  const some = faces(FACES - 3, 12);
  assert.equal(new Set(some.map(avatar)).size, 12);
  assert.ok(some.every((n) => n >= 0 && n < FACES));
  assert.doesNotMatch(some.map(avatar).join(), /undefined|NaN/);
});
