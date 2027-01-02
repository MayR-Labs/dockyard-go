import { useMemo, useState } from 'preact/hooks';
import { blown, clear, type Field, FIELDS, flag, lay, near, type Size, step, won } from '../../shared/games/mines.ts';
import { num, oneOf, rec } from '../../shared/read.ts';
import { minesScore } from '../../shared/games/scores.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, Says, useKeys, useKept, useSeconds } from './kit.tsx';
import { play } from '../sounds.ts';

const SIZES = [['Small, 10 mines', 'small'], ['Medium, 40 mines', 'medium'], ['Large, 99 mines', 'large']] as const;
interface Kept { size: Size; best: Partial<Record<Size, number>> }

export function Mines({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('mines', (r) => ({ size: oneOf(r.size, SIZES.map((s) => s[1]), 'small'), best: Object.fromEntries(Object.entries(rec(r.best)).filter(([s, n]) => s in FIELDS && num(n, 0) > 0)) }));
  const [f, setF] = useState<Field | null>(null);
  const [before, setBefore] = useState<number[]>([]); // flags from before the first step
  const [seconds, setSeconds] = useState(0);
  const [at, setAt] = useState(0);
  const { w, h, mines } = FIELDS[k?.size ?? 'small'];
  const lost = f ? blown(f) : false;
  const done = f ? won(f) : false;
  useSeconds(Boolean(f) && !lost && !done, () => setSeconds((s) => s + 1));
  const numbers = useMemo(() => (f ? Array.from({ length: w * h }, (_, i) => near(f, i)) : []), [f?.mines]);
  const start = () => { setF(null); setBefore([]); setSeconds(0); };
  const set = (next: Field) => {
    setF(next);
    play(next.flags.length !== (f?.flags.length ?? before.length) ? 'flip' : 'slide');
    if (k && f !== next && won(next)) keep({ best: { ...k.best, [k.size]: Math.max(1, Math.min(seconds, k.best[k.size] ?? seconds)) } });
  };
  const open = (i: number) => {
    if (!k || lost || done) return;
    setAt(i);
    if (!f) return void (before.includes(i) || set(step({ ...lay(k.size, i), flags: before.filter((x) => x !== i) }, i)));
    set(f.open.includes(i) ? clear(f, i) : step(f, i));
  };
  const mark = (i: number) => {
    if (lost || done) return;
    setAt(i);
    if (f) set(flag(f, i));
    else { play('flip'); setBefore(before.includes(i) ? before.filter((x) => x !== i) : [...before, i]); }
  };
  useKeys((e) => {
    const [x, y] = [at % w, Math.floor(at / w)];
    const to = { ArrowLeft: [x - 1, y], ArrowRight: [x + 1, y], ArrowUp: [x, y - 1], ArrowDown: [x, y + 1] }[e.key];
    if (to) { e.preventDefault(); setAt(((to[1]! + h) % h) * w + ((to[0]! + w) % w)); }
    if (e.key === ' ') { e.preventDefault(); open(at); }
    if (e.key === 'f') mark(at);
  });
  if (!k) return null;
  const flags = new Set(f?.flags ?? before);
  const is = new Set(f?.open);
  const mine = new Set(f?.mines);
  return (
    <Frame name="Minesweeper" back={back} class="wide_" how="A number says how many mines are around it. Right-click puts a flag. A click on a number with all its flags opens the rest. Keys: arrows, space and F."
      facts={<><Fact name="Mines left">{mines - flags.size}</Fact><Fact name="Time">{clockOf(seconds)}</Fact><Fact name="Best">{k.best[k.size] ? clockOf(k.best[k.size]!) : '–'}</Fact></>}
      tools={<><Pick name="Size" value={k.size} options={SIZES} pick={(size) => { keep({ size }); start(); setAt(0); }} /><button class="calm" onClick={start}>New game</button></>}>
      <div class={`mines ${k.size}`} style={{ '--w': w, '--h': h }} onContextMenu={(e) => e.preventDefault()}>
        {Array.from({ length: w * h }, (_, i) => {
          const o = is.has(i);
          const bomb = lost && mine.has(i);
          const n = o && !mine.has(i) ? numbers[i]! : 0;
          return <button key={i} tabIndex={-1} class={`${o ? 'open' : ''} ${i === at ? 'at' : ''} ${bomb ? 'bomb' : ''} ${bomb && o ? 'hit_' : ''} n${n}`} aria-label={`${Math.floor(i / w) + 1}, ${(i % w) + 1}: ${flags.has(i) ? 'flag' : bomb ? 'mine' : o ? n || 'nothing' : 'closed'}`} onClick={() => open(i)} onContextMenu={() => mark(i)}>
            {flags.has(i) ? <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 14V2.5l7 3.2-7 3.3" fill="currentColor" stroke="currentColor" stroke-width="1.5" /></svg> : bomb ? <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor" /><path d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" stroke="currentColor" stroke-width="1.3" /></svg> : n || ''}
          </button>;
        })}
      </div>
      {(lost || done) && <Says score={minesScore(f!, k.size, seconds, k.best[k.size])} title={done ? 'All clear' : 'That was a mine'} text={done ? clockOf(seconds) : `${f!.open.length} of ${w * h - mines} opened`} again={start} tone={done ? 'win' : 'lose'} />}
    </Frame>
  );
}
