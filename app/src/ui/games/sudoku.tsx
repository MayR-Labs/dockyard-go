import { useState } from 'preact/hooks';
import { clashes, type Grid, type Level, LEVELS, make, peers } from '../../shared/games/sudoku.ts';
import { bool, num, oneOf, rec } from '../../shared/read.ts';
import { sudokuScore } from '../../shared/games/scores.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, Says, useKeys, useKept, useSeconds } from './kit.tsx';
import { play } from '../sounds.ts';

const NAMES = [['Easy', 'easy'], ['Medium', 'medium'], ['Hard', 'hard'], ['Expert', 'expert']] as const;
interface Kept { level: Level; puzzle: Grid; answer: Grid; now: Grid; notes: number[]; seconds: number; hints: number; done: boolean; check: boolean; best: Partial<Record<Level, number>> }

const grid = (v: unknown): Grid | null => (Array.isArray(v) && v.length === 81 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 511) ? (v as Grid) : null);
function fresh(level: Level): Pick_ {
  const { puzzle, answer } = make(level);
  return { level, puzzle, answer, now: [...puzzle], notes: Array<number>(81).fill(0), seconds: 0, hints: 0, done: false };
}
type Pick_ = Omit<Kept, 'check' | 'best'>;
function read(r: Record<string, unknown>): Kept {
  const level = oneOf(r.level, NAMES.map((n) => n[1]), 'easy');
  const [puzzle, answer, now, notes] = [r.puzzle, r.answer, r.now, r.notes].map(grid);
  const best = Object.fromEntries(Object.entries(rec(r.best)).filter(([k, v]) => k in LEVELS && num(v, 0) > 0)) as Kept['best'];
  const same = { check: bool(r.check, true), best };
  return puzzle && answer && now && notes ? { level, puzzle, answer, now, notes, seconds: num(r.seconds, 0), hints: num(r.hints, 0), done: bool(r.done, false), ...same } : { ...fresh(level), ...same };
}

export function Sudoku({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('sudoku', read);
  const [at, setAt] = useState(40);
  const [pencil, setPencil] = useState(false);
  const [past, setPast] = useState<{ now: Grid; notes: number[] }[]>([]);
  useSeconds(Boolean(k && !k.done), () => keep((x) => ({ seconds: x.seconds + 1 })));
  const start = (level: Level) => { keep(fresh(level)); setPast([]); };

  const write = (d: number, asNote = pencil) => {
    if (!k || k.done || k.puzzle[at]) return;
    play(d ? 'place' : 'slide');
    setPast([...past.slice(-200), { now: k.now, notes: k.notes }]);
    if (asNote && d) return void keep({ notes: k.now[at] ? k.notes : k.notes.with(at, k.notes[at]! ^ (1 << (d - 1))) });
    const same = k.now[at] === d;
    const now = k.now.with(at, same ? 0 : d);
    const notes = k.notes.map((n, i) => (i === at ? 0 : d && peers[at]!.includes(i) ? n & ~(1 << (d - 1)) : n));
    const done = now.every((n, i) => n === k.answer[i]);
    keep({ now, notes, done, ...(done && !k.hints ? { best: { ...k.best, [k.level]: Math.min(k.best[k.level] ?? Number.POSITIVE_INFINITY, k.seconds) } } : {}) });
  };
  const undo = () => {
    const was = past.at(-1);
    if (!was || k?.done) return;
    keep(was);
    setPast(past.slice(0, -1));
  };
  const hint = () => {
    if (!k || k.done) return;
    const i = k.now[at] === k.answer[at] ? k.now.findIndex((n, j) => n !== k.answer[j]) : at;
    if (i < 0) return;
    setAt(i);
    play('place');
    setPast([...past, { now: k.now, notes: k.notes }]);
    const now = k.now.with(i, k.answer[i]!);
    keep({ now, notes: k.notes.with(i, 0), hints: k.hints + 1, done: now.every((n, j) => n === k.answer[j]) });
  };
  useKeys((e) => {
    const by = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) { e.preventDefault(); setAt((at + by + 81) % 81); }
    const d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (d) write(Number(d), pencil !== e.shiftKey);
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') write(0);
    if (e.key === 'n') setPencil(!pencil);
    if (e.key === 'u') undo();
  });
  if (!k) return null;
  const wrong = k.check ? clashes(k.now) : new Set<number>();
  const picked = k.now[at];
  return (
    <Frame name="Sudoku" back={back} how="Arrows move, 1 to 9 fill in, Shift with a number makes a small note, N turns notes on, U takes back."
      facts={<><Fact name="Time">{clockOf(k.seconds)}</Fact><Fact name="Best">{k.best[k.level] ? clockOf(k.best[k.level]!) : '–'}</Fact></>}
      tools={<><Pick name="Level" value={k.level} options={NAMES} pick={start} /><button class="calm" onClick={() => start(k.level)}>New puzzle</button></>}>
      <div class="sudoku">
        <div class="grid" role="grid" aria-label="Sudoku">
          {k.now.map((d, i) => (
            <button key={i} role="gridcell" tabIndex={-1} aria-selected={i === at} aria-label={`Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, ${d || 'empty'}`}
              class={`${k.puzzle[i] ? 'given' : ''} ${i === at ? 'at' : peers[at]!.includes(i) ? 'peer' : ''} ${d && d === picked && i !== at ? 'same' : ''} ${wrong.has(i) ? 'wrong' : ''}`} onClick={() => setAt(i)}>
              {d || (k.notes[i] ? <small>{Array.from({ length: 9 }, (_, n) => <span key={n}>{k.notes[i]! & (1 << n) ? n + 1 : ''}</span>)}</small> : '')}
            </button>
          ))}
        </div>
        <div class="pad">
          <div class="digits">{Array.from({ length: 9 }, (_, n) => { const left = 9 - k.now.filter((d) => d === n + 1).length; return <button key={n} aria-label={`${n + 1}, ${left} left`} disabled={left <= 0} onClick={() => write(n + 1)}>{n + 1}<small>{left > 0 ? left : ''}</small></button>; })}</div>
          <button class={`calm ${pencil ? 'on' : ''}`} aria-pressed={pencil} onClick={() => setPencil(!pencil)}>Small notes</button>
          <button class="calm" onClick={() => write(0)}>Clear the square</button>
          <button class="calm" disabled={!past.length} onClick={undo}>Take back</button>
          <button class="calm" onClick={hint}>Give me one</button>
          <button class={`calm ${k.check ? 'on' : ''}`} aria-pressed={k.check} onClick={() => keep({ check: !k.check })}>Show clashes</button>
        </div>
      </div>
      {k.done && <Says score={sudokuScore({ ...k, best: k.best[k.level] }, NAMES.find((n) => n[1] === k.level)![0])} title="Solved" text={`${clockOf(k.seconds)}${k.hints ? `, with ${k.hints} given` : ''}`} again={() => start(k.level)} />}
    </Frame>
  );
}
