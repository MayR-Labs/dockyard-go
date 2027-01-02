import { useEffect, useState } from 'preact/hooks';
import { type Board, choose, COLS, type Disc, empty, four, lands, ROWS } from '../../shared/games/four.ts';
import { num, oneOf } from '../../shared/read.ts';
import { fourScore } from '../../shared/games/scores.ts';
import { Fact, Frame, type GameProps, Pick, Says, useKeys, useKept } from './kit.tsx';
import { play } from '../sounds.ts';

const LEVELS = [['Easy', 1], ['Medium', 3], ['Hard', 7], ['Two players', 0]] as const;
interface Kept { level: number; won: number; lost: number; drawn: number }

export function Four({ back }: GameProps) {
  const [kept, keep] = useKept<Kept>('four', (r) => ({ level: oneOf<number>(r.level, LEVELS.map((l) => l[1]), 3), won: num(r.won, 0), lost: num(r.lost, 0), drawn: num(r.drawn, 0) }));
  const [b, set] = useState<Board>(empty);
  const [first, setFirst] = useState<Disc>(1);
  const [last, setLast] = useState(-1);
  const [at, setAt] = useState(3);
  const count = b.filter(Boolean).length;
  const turn: Disc = (count % 2 === 0) === (first === 1) ? 1 : 2;
  const won = four(b);
  const over = Boolean(won) || count === COLS * ROWS;
  const alone = kept?.level !== 0;

  const put = (col: number, who: Disc) => {
    const i = lands(b, col);
    if (i < 0 || over || who !== turn) return;
    const next = b.with(i, who);
    set(next);
    play('place');
    setLast(i);
    const end = four(next);
    if (alone && (end || next.every(Boolean))) keep((k) => (end ? (who === 1 ? { won: k.won + 1 } : { lost: k.lost + 1 }) : { drawn: k.drawn + 1 }));
  };
  useEffect(() => {
    if (!kept?.level || over || turn !== 2) return;
    const t = setTimeout(() => put(choose(b, 2, kept.level), 2), 450);
    return () => clearTimeout(t);
  }, [b, kept?.level, turn, over]);
  const again = () => { set(empty()); setLast(-1); setFirst(first === 1 ? 2 : 1); };
  useKeys((e) => {
    const mine = !alone || turn === 1;
    if (e.key === 'ArrowLeft') setAt((at + COLS - 1) % COLS);
    if (e.key === 'ArrowRight') setAt((at + 1) % COLS);
    if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); if (mine) put(at, turn); }
    if (/^[1-7]$/.test(e.key) && mine) { setAt(Number(e.key) - 1); put(Number(e.key) - 1, turn); }
    if (e.key === 'Enter' && over) again();
  });
  if (!kept) return null;
  return (
    <Frame name="Four in a Row" back={back} how="Click a column, press 1 to 7, or use the arrows and space. Four of yours in a line win."
      facts={alone && <><Fact name="Won">{kept.won}</Fact><Fact name="Drawn">{kept.drawn}</Fact><Fact name="Lost">{kept.lost}</Fact></>}
      tools={<><Pick name="Level" value={kept.level} options={LEVELS} pick={(level) => { keep({ level }); set(empty()); }} /><button class="calm" onClick={again}>New game</button></>}>
      <div class="four">
        {Array.from({ length: COLS }, (_, c) => (
          <button key={c} class={at === c && !over ? `at t${turn}` : ''} aria-label={`Column ${c + 1}`} disabled={over || lands(b, c) < 0 || (alone && turn === 2)} onMouseEnter={() => setAt(c)} onClick={() => put(c, turn)}>
            {Array.from({ length: ROWS }, (_, r) => {
              const i = r * COLS + c;
              return <span key={r} class={`hole_ ${b[i] ? `d${b[i]}` : ''} ${won?.includes(i) ? 'win' : ''} ${last === i ? 'new' : ''}`} style={{ '--from': `${-(r + 1) * 100}%` }}>{b[i] ? <i /> : null}</span>;
            })}
          </button>
        ))}
      </div>
      {over && <Says score={fourScore(b, alone ? LEVELS.find((l) => l[1] === kept.level)![0] : null, kept)} title={!won ? 'A draw' : !alone ? `${b[won[0]!] === 1 ? 'Yellow' : 'Red'} wins` : b[won[0]!] === 1 ? 'You win' : 'Dockyard wins'} again={again} tone={!won ? 'bad' : alone && b[won[0]!] === 2 ? 'lose' : 'win'} />}
    </Frame>
  );
}
