import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lay, step } from '../src/shared/games/mines.ts';
import { fourScore, memoryScore, minesScore, type Score, scoreWords, slidingScore, snakeScore, solitaireScore, sudokuScore, ticScore, twentyScore, wordScore } from '../src/shared/games/scores.ts';
import { make } from '../src/shared/games/snake.ts';

const kept = { won: 4, lost: 2, drawn: 1 };
test('the word game shows how it went, and never the word', () => {
  const s = wordScore(['crane', 'slate', 'plant'], 'plant', true, { won: [0, 0, 3, 1, 0, 0], lost: 1, row: 2, best: 5 });
  assert.deepEqual([s.big, ...s.unit], ['3', 'of 6', 'tries']);
  assert.equal(s.signs, '⬛⬛🟩🟩⬛\n⬛🟩🟩🟨⬛\n🟩🟩🟩🟩🟩');
  assert.equal(s.board.squares.length, 30);
  for (const w of ['plant', 'crane', 'slate']) assert.ok(!JSON.stringify(s).toLowerCase().includes(w) && !scoreWords(s, 'Ada').toLowerCase().includes(w));
  assert.ok(s.board.squares.every((x) => !x.text));
  assert.equal(scoreWords(s, 'Ada'), `Ada: Five Letters, found in 3 tries of 6. The word of the day.\n${s.signs}\nDockyard, dockyard.mlabs.ng`);
  const lost = wordScore(Array<string>(6).fill('crane'), 'plant', false, { won: [0, 0, 0, 0, 0, 0], lost: 1, row: 0, best: 0 });
  assert.equal(lost.big, 'X');
  assert.ok(!JSON.stringify(lost).includes('plant'));
});
test('a game against Dockyard, and one between two', () => {
  const won = ticScore(['X', 'X', 'X', 'O', 'O', '', '', '', ''], 'Hard', kept);
  assert.deepEqual([won.big, ...won.unit, won.about], ['Won', 'against', 'Dockyard', 'Hard level']);
  assert.equal(ticScore(['O', 'O', 'O', 'X', 'X', '', 'X', '', ''], 'Easy', kept).big, 'Lost');
  assert.equal(ticScore(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'], 'Easy', kept).big, 'Draw');
  const b = Array(42).fill(0); for (const i of [35, 36, 37, 38]) b[i] = 2;
  assert.deepEqual([fourScore(b, null, kept).big, fourScore(b, null, kept).unit[0], fourScore(b, 'Easy', kept).big], ['Red', 'wins', 'Lost']);
});
test('mines, whether all is clear or not', () => {
  const f = { w: 3, h: 1, mines: [2], open: [0, 1], flags: [] };
  const done = minesScore(f, 'small', 83, 83);
  assert.deepEqual([done.big, done.best], ['1:23', true]);
  const hit = minesScore({ ...f, open: [0, 2] }, 'small', 9, undefined);
  assert.deepEqual([hit.big, hit.best, hit.facts[2]![0]], ['50%', false, '–']);
  const big = step(lay('large', 5), 5);
  assert.equal(minesScore(big, 'large', 1, 2).board.squares.length, 480);
});
test('every card has one large thing, at most three facts, a whole board, and says whether it is the best', () => {
  const all: Score[] = [
    sudokuScore({ puzzle: Array(81).fill(0), answer: Array(81).fill(5), seconds: 600, hints: 0, best: 600 }, 'Hard'),
    sudokuScore({ puzzle: Array(81).fill(0), answer: Array(81).fill(5), seconds: 600, hints: 3, best: 600 }, 'Hard'),
    solitaireScore({ seconds: 300, won: 1, played: 9, best: 250 }, 120, 3),
    twentyScore({ tiles: [{ id: 0, at: 3, n: 2048 }], score: 20_480, next: 1 } as never, 20_480),
    memoryScore(Array(30).fill('🦀'), 1, 9, 1), slidingScore(5, 300, 61, { moves: 200, seconds: 50 }), snakeScore(make(true), 'Fast', undefined),
  ];
  assert.deepEqual(all.map((s) => s.best), [true, false, false, true, true, false, false]);
  for (const s of all) {
    assert.ok(s.big && s.big.length < 8 && s.unit.length <= 2 && s.facts.length <= 3, s.game);
    assert.equal(s.board.squares.length % s.board.across, 0, s.game);
    assert.match(scoreWords(s, ''), /^[A-Z2].*\. .*\. ?Dockyard, dockyard\.mlabs\.ng$/);
  }
  assert.match(scoreWords(all[4]!, ''), /15 pairs in 1 turn and 0:09, my best/);
  assert.equal(all[3]!.big, '20,480');
});
