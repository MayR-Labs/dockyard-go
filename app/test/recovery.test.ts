import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASK_AFTER, ASK_AGAIN, isAsked, keyFile, keyLetter, keyOfWhat, readAsking } from '../src/shared/recovery.ts';

const CODE = '0000-1111-2222-3333-4444-5555-6666-7777';
const DAY = new Date(2027, 0, 2);

test('the file and the email have the key, what it opens and the day', () => {
  for (const kind of ['sync', 'pass', 'both', 'lock'] as const) {
    const [f, l] = [keyFile(CODE, kind, 'Work', DAY), keyLetter(CODE, kind, 'Work', DAY)];
    for (const text of [f.text, l.text]) assert.ok(text.includes(CODE) && text.includes('2 January 2027') && text.includes('stops working'), kind);
    assert.ok(!l.subject.includes(CODE), 'a list of emails and a notification show the subject');
  }
  assert.equal(new Set((['sync', 'pass', 'both', 'lock'] as const).map((kind) => keyLetter(CODE, kind, 'Work', DAY).subject)).size, 4, 'each says which one it is');
  assert.ok(keyLetter(CODE, 'lock', 'Work', DAY).subject.includes('Work'));
  assert.equal(keyOfWhat('anything'), 'sync');
});

test('it is asked about after a while, and never for those who said so', () => {
  const now = Date.now();
  const first = readAsking(null, now);
  assert.ok(!isAsked(first, now) && isAsked(first, now + ASK_AFTER));
  assert.ok(!isAsked({ next: 0, never: true }, now));
  // A clock that was wrong once doesn't put it off for ever
  assert.ok(isAsked(readAsking({ next: now + 1e13 }, now), now + ASK_AGAIN));
  assert.deepEqual(readAsking({ next: 5, never: true }, now), { next: 5, never: true });
});
