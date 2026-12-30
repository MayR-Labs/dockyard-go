export const GAMES = ['typing', 'word', 'sudoku', 'solitaire', '2048', 'mines', 'four', 'tictactoe', 'memory', 'sliding', 'snake'] as const;
export type GameId = (typeof GAMES)[number];

export const GAME_NAMES: Record<GameId, string> = { typing: 'Typing Test', word: 'Five Letters', sudoku: 'Sudoku', solitaire: 'Solitaire', 2048: '2048', mines: 'Minesweeper', four: 'Four in a Row', tictactoe: 'Tic Tac Toe', memory: 'Memory', sliding: 'Sliding Puzzle', snake: 'Snake' };

/** A game keeps what it likes here: the best results, and the board as it was left */
export function readGames(raw: unknown): Record<string, unknown> {
  const from = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(GAMES.filter((g) => small(from[g])).map((g) => [g, from[g]]));
}
export const small = (v: unknown): boolean => v !== null && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length <= 100_000;

export function shuffled<T>(all: readonly T[], random = Math.random): T[] {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
