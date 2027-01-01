import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAgain, isProgram, leftText, type Load, MOST_LOADS, partOf, readLoads, sizeText, trimmed } from '../src/shared/loads.ts';

const one = (x: Partial<Load> = {}): Load => ({ id: 'a', profile: 'p', login: 'l', name: 'report.pdf', file: '/d/report.pdf', url: 'https://x.test/r', site: 'x.test', at: 1, size: 100, got: 100, state: 'done', ...x });
test('what still ran when Dockyard ended can be tried again', () => {
  const [a, b, c] = readLoads({ all: [one({ id: 'a', state: 'going', got: 40 }), one({ id: 'b' }), one({ id: 'c', state: 'paused', url: 'blob:https://x.test/1' }), { id: 'no profile' }, null] });
  assert.deepEqual([a!.state, b!.state, c!.state], ['failed', 'done', 'failed']);
  assert.deepEqual([a!, b!, c!].map(canAgain), [true, false, false]);
  for (const bad of [null, [], { all: 'x' }]) assert.deepEqual(readLoads(bad), []);
});
test('the oldest go, and never one that runs', () => {
  const all = Array.from({ length: MOST_LOADS + 5 }, (_, i) => one({ id: String(i), state: i === MOST_LOADS + 2 ? 'going' : 'done' }));
  assert.equal(trimmed(all).length, MOST_LOADS + 1);
  assert.equal(trimmed(all).at(-1)!.state, 'going');
});
test('sizes and how long it takes', () => {
  assert.deepEqual([1, 999, 1000, 999_499, 999_500, 9_940_000, 52_400_000, 999_499_999, 1_200_000_000].map(sizeText), ['1 byte', '999 bytes', '1 KB', '999 KB', '1.0 MB', '9.9 MB', '52 MB', '999 MB', '1.2 GB']);
  assert.deepEqual([leftText(0, 100, 10), leftText(0, 6000, 10), leftText(0, 72_000, 10), leftText(0, 0, 10), leftText(5, 100, 0)], ['10 s left', '10 min left', '2 h 0 min left', '', '']);
  assert.equal(partOf([one({ state: 'going', got: 50 }), one({ state: 'paused', got: 0 }), one()]), 0.25);
  assert.equal(partOf([one({ state: 'going', size: 0 })]), null);
});
test('what may run as a program', () => {
  for (const x of ['Setup.EXE', 'a.pdf.scr', 'tool.app', 'install.sh']) assert.ok(isProgram(x), x);
  for (const x of ['a.pdf', 'photo.jpg', 'notes.txt', 'exe']) assert.ok(!isProgram(x), x);
});
