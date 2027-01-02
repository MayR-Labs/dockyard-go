// How a game ended, in the way a card shows it: one large number, a few small ones, and the board

import { LINKS } from '../about.ts';
import { type Board as Discs, COLS, four } from './four.ts';
import { GAME_NAMES, type GameId } from './index.ts';
import { blown, type Field, near, type Size } from './mines.ts';
import { type Snake, H, W } from './snake.ts';
import { line, type Mark } from './tictactoe.ts';
import { highest, type Table } from './twenty.ts';
import { check, type Hint } from './word.ts';

/** `ink` is the colour that stands out on the card that they chose */
export type Fill = 'ink' | 'white' | 'pale' | 'soft' | 'red' | 'none';
export interface Square { fill: Fill; text?: string; /** The colour of its text */ of?: 'dark' | 'white' | 'ink' | 'red'; round?: boolean; /** Only a dot of its colour in it */ dot?: boolean }
export interface Board { across: number; squares: Square[]; /** How high one is, for its width */ high?: number; /** The lines around its boxes, such as 3 by 3 */ box?: number }
export interface Score {
  game: Exclude<GameId, 'typing'>;
  big: string;
  /** One or two lines beside it */
  unit: readonly string[];
  /** Nobody here did better so far */
  best: boolean;
  facts: readonly (readonly [string, string])[];
  /** Which kind of game it was */
  about: string;
  board: Board;
  /** The same in words, after the name of the game */
  says: string;
  /** What a chat shows in place of the board */
  signs?: string;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const or = (n: number | undefined, f: (n: number) => string) => (n ? f(n) : '–');

/** The squares say how it went, and nothing of the word */
export function wordScore(tries: string[], answer: string, daily: boolean, k: { won: number[]; lost: number; row: number; best: number }): Score {
  const won = tries.at(-1) === answer;
  const hints = tries.map((t) => check(t, answer));
  const look: Record<Hint, Square> = { right: { fill: 'ink' }, near: { fill: 'soft', dot: true }, no: { fill: 'soft' } };
  const found = k.won.reduce((n, x) => n + x, 0);
  return {
    game: 'word', big: won ? String(tries.length) : 'X', unit: won ? ['of 6', tries.length === 1 ? 'try' : 'tries'] : ['of 6', 'this time'], best: false,
    facts: [[`${found} of ${found + k.lost}`, 'words found'], [String(k.row), 'days in a row'], [String(k.best), 'longest row']],
    about: daily ? 'The word of the day' : 'A word of many', says: won ? `found in ${many(tries.length, 'try', 'tries')} of 6` : 'not found in 6 tries',
    board: { across: 5, squares: Array.from({ length: 30 }, (_, i) => { const h = hints[Math.floor(i / 5)]?.[i % 5]; return h ? look[h] : { fill: 'none' }; }) },
    signs: hints.map((r) => r.map((h) => ({ right: '🟩', near: '🟨', no: '⬛' })[h]).join('')).join('\n'),
  };
}
export const sudokuScore = (k: { puzzle: number[]; answer: number[]; seconds: number; hints: number; best: number | undefined }, level: string): Score => ({
  game: 'sudoku', big: clock(k.seconds), unit: ['Sudoku', 'solved'], best: !k.hints && k.best === k.seconds,
  facts: [[level, 'level'], [k.hints ? String(k.hints) : 'None', 'numbers given'], [or(k.best, clock), 'best time']],
  about: `${level} level`, says: `solved in ${clock(k.seconds)}${k.hints ? `, with ${k.hints} given` : ''}`,
  board: { across: 9, box: 3, squares: k.answer.map((n, i) => ({ fill: 'soft', text: String(n), of: k.puzzle[i] ? 'white' : 'ink' })) },
});
export const solitaireScore = (k: { seconds: number; won: number; played: number; best: number }, moves: number, draw: number): Score => ({
  game: 'solitaire', big: clock(k.seconds), unit: ['All cards', 'home'], best: k.best === k.seconds,
  facts: [[String(moves), 'moves'], [`${k.won} of ${k.played}`, 'games won'], [or(k.best, clock), 'best time']],
  about: draw === 3 ? 'Three cards at a time' : 'One card at a time', says: `won in ${clock(k.seconds)} with ${many(moves, 'move')}`,
  board: { across: 4, high: 1.4, squares: [...['A', 'K'].flatMap((f) => ['♠', '♥', '♣', '♦'].map((s, i): Square => ({ fill: 'white', text: `${f}${s}`, of: i % 2 ? 'red' : 'dark' })))] },
});
export function twentyScore(t: Table, best: number): Score {
  const at = new Map(t.tiles.filter((x) => !x.gone).map((x) => [x.at, x.n]));
  const top = highest(t);
  return {
    game: '2048', big: t.score.toLocaleString('en'), unit: ['points'], best: t.score > 0 && t.score >= best,
    facts: [[String(top), 'highest tile'], [best.toLocaleString('en'), 'best so far']],
    about: top >= 2048 ? 'Made 2048' : 'On the way to 2048', says: `${t.score.toLocaleString('en')} points, with a tile of ${top}`,
    board: { across: 4, squares: Array.from({ length: 16 }, (_, i) => { const n = at.get(i); return !n ? { fill: 'none' } : n === top ? { fill: 'ink', text: String(n), of: 'dark' } : n >= 64 ? { fill: 'pale', text: String(n), of: 'white' } : { fill: 'soft', text: String(n), of: 'white' }; }) },
  };
}
const MINES: Record<Size, string> = { small: 'Small field, 10 mines', medium: 'Medium field, 40 mines', large: 'Large field, 99 mines' };
export function minesScore(f: Field, size: Size, seconds: number, best: number | undefined): Score {
  const lost = blown(f);
  const safe = f.w * f.h - f.mines.length;
  const open = f.open.filter((i) => !f.mines.includes(i)).length;
  const [is, mine] = [new Set(f.open), new Set(f.mines)];
  const part = Math.floor((open / safe) * 100);
  return {
    game: 'mines', big: lost ? `${part}%` : clock(seconds), unit: lost ? ['cleared,', 'then a mine'] : ['All', 'clear'], best: !lost && best === Math.max(1, seconds),
    facts: [[String(f.mines.length), 'mines'], lost ? [clock(seconds), 'time'] : [String(safe), 'squares opened'], [or(best, clock), 'best time']],
    about: MINES[size], says: lost ? `${part}% cleared, then a mine` : `all clear in ${clock(seconds)}`,
    board: { across: f.w, squares: Array.from({ length: f.w * f.h }, (_, i): Square => { if (mine.has(i)) return { fill: is.has(i) ? 'red' : 'ink', round: true }; if (!is.has(i)) return { fill: 'pale' }; const n = near(f, i); return { fill: 'soft', ...(n ? { text: String(n), of: 'white' as const } : {}) }; }) },
  };
}
interface Against { won: number; lost: number; drawn: number }
/** Against Dockyard, or between two people, who are called by what they play with */
function match(game: 'four' | 'tictactoe', who: string | null, mine: string, level: string | null, k: Against, put: number): Pick<Score, 'game' | 'big' | 'unit' | 'best' | 'facts' | 'about' | 'says'> {
  const won = who === mine;
  return {
    game, best: false, big: !who ? 'Draw' : level === null ? who : won ? 'Won' : 'Lost', unit: level === null ? (who ? ['wins'] : ['between', 'two of us']) : ['against', 'Dockyard'],
    facts: level === null ? [[String(put), 'moves']] : [[String(k.won), 'won'], [String(k.drawn), 'drawn'], [String(k.lost), 'lost']],
    about: level === null ? 'Two players' : `${level} level`, says: !who ? 'a draw' : level === null ? `${who} wins` : `${won ? 'won' : 'lost'} against Dockyard`,
  };
}
export function fourScore(b: Discs, level: string | null, k: Against): Score {
  const won = four(b);
  return {
    ...match('four', won ? (b[won[0]!] === 1 ? 'Yellow' : 'Red') : null, 'Yellow', level, k, b.filter(Boolean).length),
    board: { across: COLS, squares: b.map((d, i) => ({ fill: d === 1 ? 'ink' : d === 2 ? 'red' : 'soft', round: true, ...(won?.includes(i) ? { text: '★', of: 'dark' as const } : {}) })) },
  };
}
export function ticScore(b: Mark[], level: string | null, k: Against): Score {
  const won = line(b);
  return {
    ...match('tictactoe', won ? b[won[0]!]! : null, 'X', level, k, b.filter(Boolean).length),
    board: { across: 3, squares: b.map((m, i) => (won?.includes(i) ? { fill: 'ink', text: m, of: 'dark' } : { fill: 'soft', text: m, of: 'white' })) },
  };
}
export const memoryScore = (cards: string[], turns: number, seconds: number, best: number | undefined): Score => ({
  game: 'memory', big: String(turns), unit: [turns === 1 ? 'turn' : 'turns', 'for all pairs'], best: best === turns,
  facts: [[String(cards.length / 2), 'pairs'], [clock(seconds), 'time'], [or(best, String), 'fewest turns']],
  about: `${cards.length} cards`, says: `${cards.length / 2} pairs in ${many(turns, 'turn')} and ${clock(seconds)}`,
  board: { across: cards.length > 20 ? 6 : cards.length > 12 ? 5 : 4, squares: cards.map((text) => ({ fill: 'pale', text })) },
});
export const slidingScore = (size: number, moves: number, seconds: number, best: { moves: number; seconds: number } | undefined): Score => ({
  game: 'sliding', big: String(moves), unit: [moves === 1 ? 'move' : 'moves', 'to order'], best: best?.moves === moves,
  facts: [[`${size} by ${size}`, 'size'], [clock(seconds), 'time'], [or(best?.moves, String), 'fewest moves']],
  about: `${size} by ${size}`, says: `${size} by ${size} solved in ${many(moves, 'move')} and ${clock(seconds)}`,
  board: { across: size, squares: Array.from({ length: size * size }, (_, i): Square => (i === size * size - 1 ? { fill: 'none' } : { ...(((i % size) + Math.floor(i / size)) % 2 ? { fill: 'soft', of: 'white' } : { fill: 'ink', of: 'dark' }), text: String(i + 1) })) },
});
export function snakeScore(s: Snake, speed: string, best: number | undefined): Score {
  const on = new Map(s.body.map((i, n) => [i, n]));
  return {
    game: 'snake', big: String(s.score), unit: ['eaten'], best: s.score > 0 && s.score >= (best ?? 0),
    facts: [[speed, 'speed'], [s.walls ? 'With' : 'Without', 'walls'], [or(Math.max(best ?? 0, s.score), String), 'best so far']],
    about: `${speed}, ${s.walls ? 'with walls' : 'without walls'}`, says: `${s.score} eaten`,
    board: { across: W, squares: Array.from({ length: W * H }, (_, i) => (i === s.food ? { fill: 'red', round: true } : on.has(i) ? { fill: on.get(i) ? 'ink' : 'white' } : { fill: 'none' })) },
  };
}
export const scoreWords = (s: Score, name: string): string => `${name ? `${name}: ` : ''}${GAME_NAMES[s.game]}, ${s.says}${s.best ? ', my best' : ''}. ${s.about}.${s.signs ? `\n${s.signs}\n` : ' '}Dockyard, ${LINKS.site.replace('https://', '')}`;
