import { useEffect, useRef, useState } from 'preact/hooks';
import { H, make, move, type Snake as State, turns, W, type Way } from '../../shared/games/snake.ts';
import { bool, num, oneOf, rec } from '../../shared/read.ts';
import { snakeScore } from '../../shared/games/scores.ts';
import { covered, Fact, Frame, type GameProps, Pick, Says, useKeys, useKept } from './kit.tsx';
import { play } from '../sounds.ts';

const SPEEDS = [['Slow', 170], ['Normal', 115], ['Fast', 75]] as const;
interface Kept { speed: number; walls: boolean; best: Record<string, number> }

export function Snake({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('snake', (r) => ({ speed: oneOf<number>(r.speed, SPEEDS.map((s) => s[1]), 115), walls: bool(r.walls, false), best: Object.fromEntries(Object.entries(rec(r.best)).filter(([, n]) => num(n, 0) > 0)) as Record<string, number> }));
  const [s, set] = useState<State>(() => make(false));
  const [on, setOn] = useState(false);
  const next = useRef<Way[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kind = k ? `${k.speed}${k.walls ? ' walls' : ''}` : '';

  useEffect(() => { if (k) set(make(k.walls)); }, [k?.walls]);
  useEffect(() => {
    if (!on || !k) return;
    const t = setInterval(() => {
      if (covered() || !document.hasFocus()) return setOn(false);
      set((was) => {
        const way = next.current.shift();
        return move(way !== undefined && turns(was, way) ? { ...was, way } : was);
      });
    }, k.speed);
    return () => clearInterval(t);
  }, [on, k?.speed]);
  useEffect(() => { if (s.score && !s.over) play('place'); }, [s.score]);
  useEffect(() => {
    if (!s.over) return;
    setOn(false);
    if (k && s.score > (k.best[kind] ?? 0)) keep({ best: { ...k.best, [kind]: s.score } });
  }, [s.over]);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const css = getComputedStyle(c);
    const g = c.getContext('2d')!;
    const p = c.width / W;
    g.clearRect(0, 0, c.width, c.height);
    const dot = (i: number, grow: number) => { g.beginPath(); g.roundRect((i % W) * p + (1 - grow) * p / 2, Math.floor(i / W) * p + (1 - grow) * p / 2, p * grow, p * grow, p * 0.28); g.fill(); };
    g.fillStyle = css.getPropertyValue('--danger');
    if (s.food >= 0) dot(s.food, 0.72);
    g.fillStyle = css.getPropertyValue('--accentInk');
    s.body.forEach((i, n) => { g.globalAlpha = n ? Math.max(0.45, 1 - n / (s.body.length * 1.6)) : 1; dot(i, n ? 0.86 : 1); });
    g.globalAlpha = 1;
  });
  const start = () => { next.current = []; if (k) set(make(k.walls)); setOn(true); };
  useKeys((e) => {
    const way = ({ ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 } as Record<string, Way>)[e.key];
    if (way !== undefined) {
      e.preventDefault();
      if (s.over) return;
      if (next.current.length < 3) next.current.push(way);
      if (!on) setOn(true);
    }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (s.over) start(); else setOn(!on); }
  });
  if (!k) return null;
  return (
    <Frame name="Snake" back={back} class="wide_" how="Arrows turn it, space stops and goes on."
      facts={<><Fact name="Eaten">{s.score}</Fact><Fact name="Best">{k.best[kind] ?? '–'}</Fact></>}
      tools={<><Pick name="Speed" value={k.speed} options={SPEEDS} pick={(speed) => { keep({ speed }); setOn(false); set(make(k.walls)); }} /><button class={`calm ${k.walls ? 'on' : ''}`} aria-pressed={k.walls} onClick={() => { setOn(false); keep({ walls: !k.walls }); }}>Walls</button></>}>
      <div class={`snake ${k.walls ? 'walls' : ''}`}>
        <canvas ref={canvas} width={W * 40} height={H * 40} role="img" aria-label={`Snake, ${s.score} eaten`} />
        {!on && !s.over && <button class="main go_" onClick={() => setOn(true)}>{s.score ? 'Go on' : 'Start'}</button>}
      </div>
      {s.over && <Says score={snakeScore(s, SPEEDS.find((x) => x[1] === k.speed)![0], k.best[kind])} title={s.food < 0 ? 'Nothing left to eat' : 'That hurt'} text={`${s.score} eaten`} again={start} tone={s.food < 0 ? 'win' : 'lose'} />}
    </Frame>
  );
}
