import { Component, type ComponentChildren, type FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { GAME_NAMES, type GameId, GAMES } from '../../shared/games/index.ts';
import { num, rec } from '../../shared/read.ts';
import { act, lazy } from '../parts.tsx';
import { clockOf, type GameProps } from './kit.tsx';

const most = (v: unknown) => Math.max(0, ...Object.values(rec(v)).map((n) => num(n, 0)));
const least = (v: unknown) => Math.min(...Object.values(rec(v)).map((n) => num(n, 0)).filter((n) => n > 0));
const time = (v: unknown) => { const n = least(v); return Number.isFinite(n) ? `Best time ${clockOf(n)}` : ''; };
const won = (r: Record<string, unknown>) => (num(r.won, 0) ? `${num(r.won, 0)} won` : '');

interface Entry { about: string; Game: FunctionComponent<GameProps>; best: (r: Record<string, unknown>) => string; art: ComponentChildren }
const box = (x: number, y: number, c: string, t?: string, w = 18) => <g><rect x={x} y={y} width={w} height={w} rx="4" class={c} />{t && <text x={x + w / 2} y={y + w / 2 + 4.5} class={c === 'f' ? 'inv' : ''}>{t}</text>}</g>;
const ALL: Record<GameId, Entry> = {
  typing: { about: 'How fast, how sure, and which keys slow you down. With the sound of a keyboard you like.', Game: lazy(() => import('./typing.tsx').then((m) => m.Typing)), best: (r) => { const n = Math.max(0, ...(Array.isArray(r.results) ? r.results : []).map((x) => num(rec(x).wpm, 0))); return n ? `Best ${Math.round(n)} words a minute` : ''; }, art: null },
  word: { about: 'Find the word in six tries. A new one every day, or as many as you like.', Game: lazy(() => import('./word.tsx').then((m) => m.Word)), best: (r) => (num(r.row, 0) ? `${num(r.row, 0)} ${num(r.row, 0) === 1 ? 'day' : 'days'} in a row` : ''), art: <>{box(6, 25, 'f', 'D')}{box(28, 25, 's', 'O')}{box(50, 25, 'f', 'C')}{box(72, 25, 's', 'K')}{box(94, 25, 'l', 'S')}</> },
  sudoku: { about: 'Four levels, small notes, and always exactly one answer.', Game: lazy(() => import('./sudoku.tsx').then((m) => m.Sudoku)), best: (r) => time(r.best), art: <>{[['5', 's'], ['', 'l'], ['7', 's'], ['', 'l'], ['9', 'f'], ['', 'l'], ['2', 's'], ['', 'l'], ['6', 's']].map(([t, c], i) => box(29 + (i % 3) * 21, 4 + Math.floor(i / 3) * 21, c!, t))}</> },
  solitaire: { about: 'The one with the seven piles. Turn one card at a time, or three.', Game: lazy(() => import('./solitaire.tsx').then((m) => m.Solitaire)), best: won, art: <><g transform="rotate(-12 45 40)"><rect x="28" y="12" width="32" height="45" rx="5" class="s" /></g><g transform="rotate(8 70 40)"><rect x="55" y="12" width="32" height="45" rx="5" class="f" /><text x="71" y="41" class="inv big">♠</text></g></> },
  2048: { about: 'Slide the tiles, and make two of the same into one.', Game: lazy(() => import('./twenty.tsx').then((m) => m.Twenty)), best: (r) => (num(r.best, 0) ? `Best ${num(r.best, 0)} points` : ''), art: <>{box(24, 8, 's', '2', 24)}{box(51, 8, 's', '4', 24)}{box(78, 8, 'l', '', 24)}{box(24, 35, 'l', '', 24)}{box(51, 35, 'f', '32', 24)}{box(78, 35, 's', '8', 24)}</> },
  mines: { about: 'Three sizes. The first step is always safe.', Game: lazy(() => import('./mines.tsx').then((m) => m.Mines)), best: (r) => time(r.best), art: <>{['1', '2', '', '1', '', 'f', '', '3', '1'].map((t, i) => (t === 'f' ? <g key={i}>{box(29 + (i % 3) * 21, 4 + Math.floor(i / 3) * 21, 'f')}<path d="M77 39V29.500l6.500 3-6.500 3" class="flag" /></g> : box(29 + (i % 3) * 21, 4 + Math.floor(i / 3) * 21, t ? 'l' : 's', t)))}</> },
  four: { about: 'Against Dockyard on three levels, or against somebody beside you.', Game: lazy(() => import('./four.tsx').then((m) => m.Four)), best: won, art: <>{Array.from({ length: 15 }, (_, i) => <circle key={i} cx={24 + (i % 5) * 18} cy={16 + Math.floor(i / 5) * 18} r="7" class={[7, 11, 13].includes(i) ? 'y' : [10, 12, 6].includes(i) ? 'r' : 'l'} />)}</> },
  tictactoe: { about: 'Quick, for while something loads. Hard can’t be beaten.', Game: lazy(() => import('./tictactoe.tsx').then((m) => m.TicTacToe)), best: won, art: <><path d="M50 7v54M70 7v54M33 25h54M33 43h54" class="st l_" /><path d="m36 10 10 10m0-10L36 20M55 29l10 10m0-10L55 39M74 47l10 10m0-10L74 57" class="st" /><circle cx="60" cy="15" r="5" class="st r_" /><circle cx="41" cy="52" r="5" class="st r_" /></> },
  memory: { about: 'Turn two cards, and remember where they were.', Game: lazy(() => import('./memory.tsx').then((m) => m.Memory)), best: (r) => { const n = least(r.best); return Number.isFinite(n) ? `Best ${n} turns` : ''; }, art: <>{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x={22 + (i % 3) * 27} y={6 + Math.floor(i / 3) * 29} width="23" height="25" rx="5" class={i === 1 || i === 3 ? 'l' : 'f'} />{(i === 1 || i === 3) && <text x={33.5 + (i % 3) * 27} y={23.500 + Math.floor(i / 3) * 29}>⚓︎</text>}</g>)}</> },
  sliding: { about: 'Put the numbers in order, or a photo.', Game: lazy(() => import('./sliding.tsx').then((m) => m.Sliding)), best: (r) => { const n = Math.min(...Object.values(rec(r.best)).map((b) => num(rec(b).moves, 0)).filter((x) => x > 0)); return Number.isFinite(n) ? `Best ${n} moves` : ''; }, art: <>{['1', '2', '3', '4', '', '5', '7', '8', '6'].map((t, i) => t && box(29 + (i % 3) * 21, 4 + Math.floor(i / 3) * 21, Number(t) === i + 1 ? 'f' : 's', t))}</> },
  snake: { about: 'With walls or without, and as fast as you dare.', Game: lazy(() => import('./snake.tsx').then((m) => m.Snake)), best: (r) => (most(r.best) ? `Best ${most(r.best)} eaten` : ''), art: <><path d="M20 50h26V22h28v22h14" class="st fat" /><circle cx="103" cy="44" r="5" class="r" /></> },
};

/** If what a game saved breaks it, the game can begin again, and the rest of Dockyard goes on */
class Safe extends Component<{ id: GameId; back: () => void; children: ComponentChildren }, { broken: boolean }> {
  override state = { broken: false };
  static override getDerivedStateFromError = () => ({ broken: true });
  render() {
    if (!this.state.broken) return this.props.children;
    return <section class="screen says"><h2>{GAME_NAMES[this.props.id]} has stopped</h2><p>Something in what it saved may be damaged. It can begin again, without your results.</p><div class="row"><button class="main" onClick={() => void act('saveGame', this.props.id, {}).then(() => this.setState({ broken: false }))}>Begin again</button><button class="calm" onClick={this.props.back}>Other games</button></div></section>;
  }
}

export function Games({ open, pick }: { open: GameId | null; pick: (id: GameId | null) => void }) {
  const [kept, set] = useState<Record<string, unknown>>({});
  // A game writes down its last change when it closes, so this is asked a moment later
  useEffect(() => { if (!open) { const t = setTimeout(() => void act('games').then((g) => set(g as Record<string, unknown>)), 30); return () => clearTimeout(t); } }, [open]);
  if (open) {
    const { Game } = ALL[open];
    const back = () => pick(null);
    return <Safe key={open} id={open} back={back}><Game back={back} /></Safe>;
  }
  const { typing } = ALL;
  return (
    <section class="screen games" aria-label="Games">
      <div class="inner_">
        <div class="top"><h1>Games</h1></div>
        <p>All of them work without the internet, and your results stay on this computer.</p>
        <button class="big_" onClick={() => pick('typing')}>
          <span class="grow"><b>{GAME_NAMES.typing}</b><span>{typing.about}</span><small>{typing.best(rec(kept.typing)) || 'Try it for a minute'}</small></span>
          <span class="keys_" aria-hidden="true">{['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((r) => <span key={r}>{[...r].map((c) => <i key={c} class={'dock'.includes(c) ? 'on' : ''}>{c}</i>)}</span>)}</span>
        </button>
        <div class="all_">
          {GAMES.filter((id) => id !== 'typing').map((id) => [id, ALL[id]] as const).map(([id, g]) => (
            <button key={id} onClick={() => pick(id)}><svg viewBox="0 0 120 68" aria-hidden="true">{g.art}</svg><b>{GAME_NAMES[id]}</b><span>{g.about}</span><small>{g.best(rec(kept[id]))}</small></button>
          ))}
        </div>
      </div>
    </section>
  );
}
