import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as four from '../src/shared/games/four.ts';
import { GAMES, readGames, shuffled } from '../src/shared/games/index.ts';
import * as mines from '../src/shared/games/mines.ts';
import * as sliding from '../src/shared/games/sliding.ts';
import * as snake from '../src/shared/games/snake.ts';
import * as cards from '../src/shared/games/solitaire.ts';
import * as sudoku from '../src/shared/games/sudoku.ts';
import * as ttt from '../src/shared/games/tictactoe.ts';
import * as twenty from '../src/shared/games/twenty.ts';
import * as word from '../src/shared/games/word.ts';

/** The same numbers every time */
function luck(seed = 7): () => number {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('what games keep is an object for a game that is there, and not too large', () => {
  assert.deepEqual(Object.keys(readGames({ typing: { a: 1 }, chess: {}, word: 'x', snake: { a: 'x'.repeat(100_001) } })), ['typing']);
  assert.deepEqual(readGames(null), {});
  assert.equal(GAMES.length, 11);
  assert.deepEqual(shuffled([1, 2, 3, 4], luck()).sort(), [1, 2, 3, 4]);
});

test('Tic Tac Toe: hard never loses, whoever begins', () => {
  const random = luck();
  for (let game = 0; game < 60; game++) {
    const b: ttt.Mark[] = Array(9).fill('');
    let turn: ttt.Mark = 'X';
    const strong: ttt.Mark = game % 2 ? 'X' : 'O';
    while (!ttt.line(b) && !ttt.full(b)) {
      b[turn === strong ? ttt.choose(b, turn, 'hard', random) : ttt.choose(b, turn, 'easy', random)] = turn;
      turn = turn === 'X' ? 'O' : 'X';
    }
    const l = ttt.line(b);
    if (l) assert.equal(b[l[0]!], strong);
  }
  assert.equal(ttt.choose(['X', 'X', '', 'O', 'O', '', '', '', ''], 'X', 'hard'), 2);
});

test('Four in a Row: it wins when it can, and blocks when it must', () => {
  const b = four.empty();
  for (const c of [0, 1, 2]) { b[35 + c] = 1; b[28 + c] = 2; }
  assert.equal(four.choose(b, 1, 4), 3);
  const c = four.empty();
  for (const i of [36, 37, 38]) c[i] = 1;
  c[35] = 2;
  assert.equal(four.choose(c, 2, 4), 4);
  assert.deepEqual(four.four([...c.slice(0, 39), 1, 0, 0]), [36, 37, 38, 39]);
  assert.equal(four.lands(c, 1), 29);
  // the time of the processor, so that a busy computer doesn't count
  const t = process.cpuUsage();
  four.choose(four.empty(), 1, 7);
  const ms = process.cpuUsage(t).user / 1000;
  assert.ok(ms < 1500, `${ms} ms`);
});

test('Sudoku: one answer, on every level, and quickly', () => {
  for (const level of Object.keys(sudoku.LEVELS) as sudoku.Level[]) {
    for (let i = 1; i <= 4; i++) {
      const t = Date.now();
      const { puzzle, answer } = sudoku.make(level, luck(i));
      assert.ok(Date.now() - t < 1500, `${level}: ${Date.now() - t} ms`);
      assert.equal(sudoku.ways(puzzle), 1);
      assert.deepEqual(sudoku.solve(puzzle), answer);
      assert.equal(sudoku.clashes(answer).size, 0);
      const given = puzzle.filter(Boolean).length;
      assert.ok(given >= sudoku.LEVELS[level] && given <= sudoku.LEVELS[level] + 4, `${level} has ${given}`);
    }
  }
  assert.deepEqual([...sudoku.clashes([5, 5, ...Array(79).fill(0)])], [0, 1]);
});

test('Sliding puzzle: every order can be solved', () => {
  assert.equal(sliding.solvable([1, 2, 3, 4, 5, 6, 8, 7, 0], 3), false);
  assert.equal(sliding.solvable([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0], 4), false);
  const random = luck();
  for (const size of [3, 4, 5]) {
    // Whatever is done from the end can be undone
    let t = Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
    for (let i = 0; i < 200; i++) t = sliding.slide(t, size, Math.floor(random() * t.length)) ?? t;
    assert.ok(sliding.solvable(t, size));
    assert.ok(sliding.solvable(sliding.make(size, random), size));
  }
  assert.deepEqual(sliding.slide([1, 2, 3, 4, 5, 6, 0, 7, 8], 3, 8), [1, 2, 3, 4, 5, 6, 7, 8, 0]);
  assert.equal(sliding.slide([1, 2, 3, 4, 5, 6, 0, 7, 8], 3, 5), null);
});

test('2048: two of the same become one, once', () => {
  const row = (...n: number[]): twenty.Table => ({ tiles: n.flatMap((x, at) => (x ? [{ id: at + 1, at, n: x }] : [])), score: 0, next: 9 });
  const see = (t: twenty.Table | null) => Array.from({ length: 4 }, (_, i) => t?.tiles.find((x) => x.at === i && !x.gone)?.n ?? 0);
  assert.deepEqual(see(twenty.push(row(2, 2, 2, 2), 'left')), [4, 4, 0, 0]);
  assert.deepEqual(see(twenty.push(row(2, 2, 4, 0), 'left')), [4, 4, 0, 0]);
  assert.deepEqual(see(twenty.push(row(2, 0, 2, 4), 'right')), [0, 0, 4, 4]);
  assert.equal(twenty.push(row(2, 4, 2, 4), 'left'), null);
  assert.equal(twenty.push(row(2, 2, 0, 0), 'left')!.score, 4);
  const full: twenty.Table = { tiles: Array.from({ length: 16 }, (_, at) => ({ id: at, at, n: (at + Math.floor(at / 4)) % 2 ? 2 : 4 })), score: 0, next: 99 };
  assert.ok(twenty.stuck(full));
  assert.equal(twenty.make(luck()).tiles.length, 2);
});

test('Minesweeper: the first step is safe, and opens a space', () => {
  for (const size of Object.keys(mines.FIELDS) as mines.Size[]) {
    const f = mines.step(mines.lay(size, 0, luck()), 0);
    assert.equal(f.mines.length, mines.FIELDS[size].mines);
    assert.ok(f.open.length >= 4 && !mines.blown(f));
    const all = Array.from({ length: f.w * f.h }, (_, i) => i).filter((i) => !f.mines.includes(i)).reduce(mines.step, f);
    assert.ok(mines.won(all) && !mines.won(f));
  }
  let f: mines.Field = { w: 3, h: 1, mines: [0], open: [1], flags: [] };
  assert.equal(mines.clear(f, 1), f);
  f = mines.flag(f, 0);
  assert.equal(mines.step(f, 0), f);
  assert.ok(mines.won(mines.clear(f, 1)));
});

test('Solitaire: all cards are there, and only fitting ones move', () => {
  const d = cards.make(1, luck());
  const all = (x: cards.Deal) => [...x.stock, ...x.waste, ...x.home.flat(), ...x.piles.flatMap((p) => [...p.down, ...p.up])].sort((a, b) => a - b);
  assert.deepEqual(all(d), Array.from({ length: 52 }, (_, i) => i));
  assert.deepEqual(d.piles.map((p) => p.down.length + p.up.length), [1, 2, 3, 4, 5, 6, 7]);
  // Plays on by itself as long as something moves. No card may be lost
  let now = d;
  for (let i = 0; i < 400; i++) {
    const from: cards.From[] = ['waste', ...now.piles.map((p, pile) => ({ pile, at: Math.max(0, p.up.length - 1) }))];
    now = from.map((f) => cards.toHome(now, f)).find(Boolean) ?? (i % 3 ? null : from.map((f) => cards.send(now, f)).find(Boolean)) ?? cards.turn(now) ?? now;
    assert.equal(new Set(all(now)).size, 52);
  }
  const s: cards.Deal = { stock: [], waste: [0], home: [[], [], [], []], piles: [{ down: [5], up: [12] }, { down: [], up: [24] }, ...Array.from({ length: 5 }, () => ({ down: [], up: [] as number[] }))], draw: 1, moves: 0 };
  assert.equal(cards.toPile(s, { pile: 0, at: 0 }, 1), null, 'a king on a queen');
  const q = cards.toPile(s, { pile: 1, at: 0 }, 0)!; // the red queen on the black king
  assert.deepEqual(q.piles[0]!.up, [12, 24]);
  const k = cards.toPile(q, { pile: 0, at: 0 }, 1)!; // both to the empty pile
  assert.deepEqual([k.piles[1]!.up, k.piles[0]!.up, k.piles[0]!.down], [[12, 24], [5], []]);
  assert.deepEqual(cards.toHome(s, 'waste')!.home[0], [0]);
});

test('the word: letters are only counted as often as they are there', () => {
  assert.deepEqual(word.check('speed', 'erase'), ['near', 'no', 'near', 'near', 'no']);
  assert.deepEqual(word.check('allow', 'label'), ['near', 'near', 'near', 'no', 'no']);
  assert.deepEqual(word.check('lemon', 'lemon'), Array(5).fill('right'));
  assert.ok(word.isWord('Lemon') && !word.isWord('zzzzz') && word.ANSWERS.every((w) => word.isWord(w)));
  const days = Array.from({ length: word.ANSWERS.length }, (_, i) => word.ofDay(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)));
  assert.equal(new Set(days).size, word.ANSWERS.length, 'no word comes again before all were there');
});

test('Snake: grows, turns, and ends at a wall or in itself', () => {
  let s: snake.Snake = { ...snake.make(true, luck()), food: snake.W * 8 + 9 };
  s = snake.move(s, luck());
  assert.deepEqual([s.body.length, s.score], [5, 1]);
  assert.equal(snake.turns(s, 3), false);
  for (let i = 0; i < 30; i++) s = snake.move({ ...s, food: 0 });
  assert.ok(s.over);
  let free = snake.make(false, luck());
  for (let i = 0; i < 30; i++) free = snake.move({ ...free, food: 0 });
  assert.equal(free.over, false);
  assert.ok(snake.move({ body: [30, 31, 55, 54, 53, 29], way: 2, food: 0, over: false, walls: false, score: 0 }).over);
});
