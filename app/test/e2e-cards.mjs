// A card to share from every game: node test/e2e-cards.mjs <the program>. Each game is as good as over when it opens, and is then played to its end
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { begin, click, finish, home, isUi, Line, site, small, start, step, sunk, ui, until, use, usual } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
const all = usual(one, two);
all.me = { ...all.me, name: 'Ada' };
const suit = (s, to) => Array.from({ length: to }, (_, i) => s * 13 + i);
const answer = Array.from({ length: 81 }, (_, i) => ((Math.floor(i / 9) * 3 + Math.floor(i / 27) + (i % 9)) % 9) + 1);
all.games = {
  word: { free: 'plant', freeTries: ['crane', 'slate', 'pound'], won: [0, 1, 4, 6, 3, 1], lost: 2, row: 3, best: 8 },
  sudoku: { level: 'hard', puzzle: answer.map((n, i) => (i % 3 === 1 || i === 40 ? 0 : n)), answer, now: answer.map((n, i) => (i === 40 ? 0 : n)), notes: Array(81).fill(0), seconds: 754, hints: 0, done: false },
  solitaire: { deal: { stock: [], waste: [], home: [suit(0, 13), suit(1, 13), suit(2, 13), suit(3, 12)], piles: [{ down: [], up: [51] }, ...Array.from({ length: 6 }, () => ({ down: [], up: [] }))], draw: 1, moves: 131 }, seconds: 287, won: 4, played: 9, best: 300 },
  2048: { table: { tiles: [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2, 4, 8, 16, 32, 32].map((n, at) => ({ at, n })), score: 15_872 }, best: 15_000 },
  mines: { size: 'small' }, four: { level: 0 }, tictactoe: { level: 'two' }, memory: { size: 12 },
  sliding: { size: 4, tiles: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15], moves: 92, seconds: 141, photo: -1, best: {} },
  snake: { speed: 75, walls: true, best: {} },
};
begin(all);
await start();
use(await Line.to(isUi));
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
await click('Games');
const desk = ui;
use(await small('games'));
const key = (k, code = 0) => ui.key(k, k, code);
const over = () => ui.run(`Boolean(document.querySelector('.says_, .after'))`);
const press = (what) => ui.run(`document.querySelector(${JSON.stringify(what)}).click()`);
const plays = {
  'Five Letters': async () => { await click('As many as you like'); for (const c of 'plant') await ui.key(c, `Key${c.toUpperCase()}`, c.toUpperCase().charCodeAt(0), 0, c); await key('Enter', 13); },
  Sudoku: () => ui.key(String(answer[40]), `Digit${answer[40]}`, 48 + answer[40], 0, String(answer[40])),
  Solitaire: async () => {},
  2048: async () => { for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].flatMap((k) => Array(60).fill(k))) { if (await over()) break; await key(k, { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[k]); } },
  Minesweeper: async () => { for (let i = 0; i < 81 && !await over(); i++) await ui.run(`document.querySelectorAll('.mines button')[${i}].click()`); },
  'Four in a Row': async () => { for (const c of [1, 2, 1, 2, 1, 2, 1]) await ui.key(String(c), `Digit${c}`, 48 + c, 0, String(c)); },
  'Tic Tac Toe': async () => { for (const c of [1, 4, 2, 5, 3]) { await until(() => ui.run(`!document.querySelector('.ttt button:nth-child(${c})').disabled`), 'the square'); await press(`.ttt button:nth-child(${c})`); } },
  Memory: async () => {
    const what = (i) => until(() => ui.run(`(() => { const x = document.querySelectorAll('.memory button')[${i}].getAttribute('aria-label').split(', ')[1]; return x !== 'face down' && x; })()`), 'its face');
    const shut = () => until(() => ui.run(`[...document.querySelectorAll('.memory button')].every((x) => x.classList.contains('found_') || !x.classList.contains('up'))`), 'the others are turned');
    const turn = async (i) => { await ui.run(`document.querySelectorAll('.memory button')[${i}].click()`); return what(i); };
    const seen = {};
    for (let i = 0; i < 12; i += 2) for (const j of [i, i + 1]) { if (j === i) await shut(); (seen[await turn(j)] ??= []).push(j); }
    for (const [a, b] of Object.values(seen)) { await shut(); if (await ui.run(`document.querySelectorAll('.memory button')[${a}].classList.contains('found_')`)) continue; await turn(a); await turn(b); }
  },
  'Sliding Puzzle': () => press('.sliding button[aria-label="Tile 15"]'),
  // It stops while its window hasn't got the keyboard, and another test that runs beside this one may have it
  Snake: async () => { await ui.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await click('Start'); await until(over, 'its end', 30_000); },
};
const keep = async (name) => { if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, `card-${name}.png`), Buffer.from((await ui.run(`document.querySelector('.share_ img').src`)).split(',')[1], 'base64')); };
for (const [name, play] of Object.entries(plays)) {
  await step(`${name} ends with a card`, async () => {
    await until(() => ui.run(`(!document.querySelector('.games') && document.querySelector('.backto')?.click(), Boolean(document.querySelector('.games .inner_ button')))`), 'the games');
    await ui.run(`[...document.querySelectorAll('.games .inner_ button')].find((b) => b.querySelector('b').textContent === ${JSON.stringify(name)}).click()`);
    await until(() => ui.run(`document.querySelector('.game h1')?.textContent === ${JSON.stringify(name)} && document.querySelector('.table').childElementCount > 0`), name);
    await play();
    await until(over, 'its end');
    await click('Share');
    const is = (wide, high) => until(() => ui.run(`(() => { const i = document.querySelector('.sharing_ .share_ img'); return i?.naturalWidth === ${wide} && i.naturalHeight === ${high}; })()`), 'the card');
    await click('Wide');
    await is(1200, 630);
    const says = await ui.run(`document.querySelector('.share_ img').alt`);
    assert.ok(says.startsWith(`Ada: ${name}, `) && says.endsWith('Dockyard, dockyard.mlabs.ng'), says);
    if (name === 'Five Letters') assert.ok(!/plant/i.test(says), 'the word stays a secret');
    await keep(`${name}-wide`);
    await click('Tall');
    await is(1080, 1350);
    await keep(`${name}-tall`);
    if (name === 'Minesweeper') {
      await ui.shot('card-in-game');
      await click('Save as PNG');
      const f = await until(async () => fs.readdirSync(path.join(home, 'Downloads')).find((x) => /^Minesweeper .*\.png$/.test(x)), 'the card in the Downloads');
      assert.ok(fs.statSync(path.join(home, 'Downloads', f)).size > 20_000);
    }
    // Escape is for the card, and the game behind it stays
    await key('Escape', 27);
    await until(() => ui.run(`!document.querySelector('.sharing_') && Boolean(document.querySelector('.game'))`), 'the game again');
    assert.ok(await over(), 'it is still over');
    await press('.backto');
    await until(() => ui.run(`Boolean(document.querySelector('.games'))`), 'the games');
  });
}
void key('Escape', 27);
use(desk);
await sunk('games');
one.close(); two.close();
await finish();
