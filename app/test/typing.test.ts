import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTS, PROVERBS, STORIES } from '../src/shared/games/pages.ts';
import { howMany, KINDS, PASSAGES, reached, textFor, tidy, typedNow } from '../src/shared/games/texts.ts';
import { judge, learned, readTyping, type Stroke, weakest } from '../src/shared/games/typing.ts';

const typed = (text: string, ms: number, wrong: number[] = []): Stroke[] => [...text].map((want, i) => ({ t: i * ms, want, ok: !wrong.includes(i) }));

test('300 letters in a minute are 60 words', () => {
  const j = judge(typed('a'.repeat(300), 200), 300, 60_000);
  assert.equal(j.wpm, 60);
  assert.equal(j.raw, 60);
  assert.equal(j.accuracy, 100);
  assert.equal(j.steady, 100);
  assert.equal(j.graph.length, 60);
});

test('mistakes count against the speed, and stay in the accuracy when they are corrected', () => {
  const j = judge(typed('a'.repeat(100), 100, [3, 50]), 98, 10_000);
  assert.equal(j.accuracy, 98);
  assert.ok(j.wpm < j.raw);
  assert.equal(j.graph.reduce((n, p) => n + p.wrong, 0), 2);
  assert.deepEqual(judge([], 0, 15_000).wpm, 0);
});

test('the weakest keys are the ones that go wrong or take long', () => {
  const s = typed('abcdefgh'.repeat(20), 100).map((x) => ({ ...x, ok: x.want !== 'c' || x.t % 1600 < 800 }));
  s.forEach((x, i) => { if (i) x.t = s[i - 1]!.t + (x.want === 'f' ? 400 : 100); });
  assert.deepEqual(weakest(learned({}, s)).map((k) => k.key), ['c', 'f']);
  assert.deepEqual(weakest({}), []);
});

test('texts have only what is on a keyboard, and enough of it', () => {
  for (const [, kind] of KINDS) {
    const t = textFor(kind, 'my “own” text — here…');
    assert.match(t, /^[\x20-\x7e]+$/, kind);
    if (kind !== 'own') assert.ok(t.length > 1500, `${kind}: ${t.length}`);
  }
  assert.equal(textFor('own', 'my “own” text — here…'), 'my "own" text - here...');
  for (const all of [PASSAGES, FACTS, PROVERBS, STORIES]) assert.ok(all.every((p) => p === tidy(p)) && new Set(all).size === all.length);
  const some = textFor('words', '', 'gh').split(' ');
  assert.ok(some.every((w) => /[gh]/.test(w)));
});

test('what was saved is checked', () => {
  const t = readTyping({ kind: 'x', seconds: 61, sound: 'loud', results: [{ wpm: 50 }, { wpm: 'a' }], keys: { a: [1, 2, 3], bb: [1, 1, 1], c: 'x' } });
  assert.deepEqual([t.kind, t.seconds, t.sound, t.results.length, Object.keys(t.keys)], ['passages', 60, 'soft', 1, ['a']]);
});

test('the timer and the score are in sight until somebody hides them', () => {
  assert.deepEqual([readTyping({}).clock, readTyping({}).score], [true, true]);
  assert.deepEqual([readTyping({ clock: false, score: 'no' }).clock, readTyping({ clock: false, score: 'no' }).score], [false, true]);
  assert.equal(readTyping({ ...readTyping({}), score: false }).score, false);
});

test('no text comes again before all the others had their turn', () => {
  for (const kind of ['passages', 'facts', 'stories', 'proverbs', 'signs', 'code'] as const) {
    let seen: number[] = [];
    const first: number[] = [];
    for (let i = 0; i < howMany(kind); i++) {
      const [n] = reached(kind, textFor(kind, '', '', Math.random, seen), 1);
      first.push(n!);
      seen = typedNow(seen, [n!]);
    }
    assert.equal(new Set(first).size, howMany(kind), kind);
    assert.equal(reached(kind, textFor(kind, '', '', Math.random, seen), 1)[0], first[0], `${kind} begins again with the oldest`);
  }
  const text = textFor('facts', '');
  assert.equal(reached('facts', text, text.length).length, 20);
  assert.deepEqual(reached('words', textFor('words', ''), 50), []);
  assert.deepEqual(readTyping({ seen: { facts: [3, 3, 900, 'x', 1], words: [1], other: [2] } }).seen, { facts: [3, 1] });
});
