import { useEffect, useState } from 'preact/hooks';
import { choose, full, line, type Mark } from '../../shared/games/tictactoe.ts';
import { num, oneOf, rec } from '../../shared/read.ts';
import { ticScore } from '../../shared/games/scores.ts';
import { Fact, Frame, type GameProps, Pick, Says, useKeys, useKept } from './kit.tsx';
import { play } from '../sounds.ts';

const LEVELS = [['Easy', 'easy'], ['Medium', 'medium'], ['Hard', 'hard'], ['Two players', 'two']] as const;
type Level = (typeof LEVELS)[number][1];
interface Kept { level: Level; won: number; lost: number; drawn: number }

export function TicTacToe({ back }: GameProps) {
  const [kept, keep] = useKept<Kept>('tictactoe', (r) => ({ level: oneOf(r.level, LEVELS.map((l) => l[1]), 'medium'), won: num(rec(r).won, 0), lost: num(r.lost, 0), drawn: num(r.drawn, 0) }));
  const [b, set] = useState<Mark[]>(() => Array<Mark>(9).fill(''));
  // Who begins changes with every game. The person is always X
  const [first, setFirst] = useState<Mark>('X');
  const count = b.filter(Boolean).length;
  const turn: Mark = (count % 2 === 0) === (first === 'X') ? 'X' : 'O';
  const l = line(b);
  const over = Boolean(l) || full(b);
  const alone = kept?.level !== 'two';

  const put = (i: number, who: Mark) => {
    if (b[i] || over || who !== turn) return;
    const next = b.with(i, who);
    set(next);
    play('place');
    const end = line(next);
    if (alone && (end || full(next))) keep((k) => (end ? (who === 'X' ? { won: k.won + 1 } : { lost: k.lost + 1 }) : { drawn: k.drawn + 1 }));
  };
  useEffect(() => {
    if (!kept || kept.level === 'two' || over || turn !== 'O') return;
    const t = setTimeout(() => put(choose(b, 'O', kept.level as 'easy'), 'O'), 380);
    return () => clearTimeout(t);
  }, [b, kept?.level, turn, over]);
  const again = () => {
    set(Array<Mark>(9).fill(''));
    setFirst(first === 'X' ? 'O' : 'X');
  };
  useKeys((e) => {
    if (/^[1-9]$/.test(e.key) && (!alone || turn === 'X')) put(Number(e.key) - 1, turn);
    if (e.key === 'Enter' && over) again();
  });
  if (!kept) return null;
  return (
    <Frame name="Tic Tac Toe" back={back} how="Click a square, or press 1 to 9. You are X, and who begins changes each game."
      facts={alone && <><Fact name="Won">{kept.won}</Fact><Fact name="Drawn">{kept.drawn}</Fact><Fact name="Lost">{kept.lost}</Fact></>}
      tools={<><Pick name="Level" value={kept.level} options={LEVELS} pick={(level) => { keep({ level }); set(Array<Mark>(9).fill('')); }} /><button class="calm" onClick={again}>New game</button></>}>
      <div class="ttt">
        {b.map((m, i) => (
          <button key={i} class={`${m} ${l?.includes(i) ? 'win' : ''}`} aria-label={`Square ${i + 1}, ${m || 'empty'}`} disabled={Boolean(m) || over || (alone && turn === 'O')} onClick={() => put(i, turn)}>
            {m && <svg viewBox="0 0 40 40" aria-hidden="true">{m === 'X' ? <path d="m9 9 22 22M31 9 9 31" /> : <circle cx="20" cy="20" r="12" />}</svg>}
          </button>
        ))}
      </div>
      {over && <Says score={ticScore(b, alone ? LEVELS.find((x) => x[1] === kept.level)![0] : null, kept)} title={!l ? 'A draw' : !alone ? `${b[l[0]!]} wins` : b[l[0]!] === 'X' ? 'You win' : 'Dockyard wins'} again={again} tone={!l ? 'bad' : alone && b[l[0]!] === 'O' ? 'lose' : 'win'} />}
    </Frame>
  );
}
