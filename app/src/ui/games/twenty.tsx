import { useRef, useState } from 'preact/hooks';
import { drop, highest, make, push, stuck, type Table, type Tile, type Way } from '../../shared/games/twenty.ts';
import { bool, list, num, rec } from '../../shared/read.ts';
import { twentyScore } from '../../shared/games/scores.ts';
import { Fact, Frame, type GameProps, Says, useKeys, useKept } from './kit.tsx';
import { play } from '../sounds.ts';

interface Kept { table: Table; best: number; on: boolean }
function read(r: Record<string, unknown>): Kept {
  const t = rec(r.table);
  const tiles = list(t.tiles).map(rec).filter((x) => !x.gone && Number.isInteger(x.at) && (x.at as number) >= 0 && (x.at as number) < 16 && Number.isInteger(Math.log2(num(x.n, 3)))).map((x, id): Tile => ({ id, at: x.at as number, n: x.n as number }));
  const whole = tiles.length > 1 && new Set(tiles.map((x) => x.at)).size === tiles.length;
  return { table: whole ? { tiles, score: num(t.score, 0), next: tiles.length } : make(), best: num(r.best, 0), on: bool(r.on, false) };
}

export function Twenty({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('2048', read);
  const [was, setWas] = useState<Table | null>(null);
  const touch = useRef<[number, number] | null>(null);
  const go = (way: Way) => {
    if (!k) return;
    const next = push(k.table, way);
    if (!next) return;
    setWas(k.table);
    play(next.score > k.table.score ? 'place' : 'slide');
    keep({ table: drop(next), best: Math.max(k.best, next.score) });
  };
  useKeys((e) => {
    const way = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' } as Record<string, Way>)[e.key];
    if (!way) return;
    e.preventDefault();
    go(way);
  });
  if (!k) return null;
  const again = () => { keep({ table: make(), on: false }); setWas(null); };
  const won = highest(k.table) >= 2048 && !k.on;
  const over = stuck(k.table);
  return (
    <Frame name="2048" back={back} how="The arrows slide all tiles. Two of the same become one. Make one of 2048, and go on if you like."
      facts={<><Fact name="Points">{k.table.score}</Fact><Fact name="Best">{k.best}</Fact></>}
      tools={<><button class="calm" disabled={!was} onClick={() => { if (was) keep({ table: was }); setWas(null); }}>Take back</button><button class="calm" onClick={again}>New game</button></>}>
      <div class="twenty" onPointerDown={(e) => { touch.current = [e.clientX, e.clientY]; }} onPointerUp={(e) => {
        if (!touch.current) return;
        const [dx, dy] = [e.clientX - touch.current[0], e.clientY - touch.current[1]];
        touch.current = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 30) go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
      }}>
        {Array.from({ length: 16 }, (_, i) => <i key={`p${i}`} />)}
        {[...k.table.tiles].sort((a, b) => a.id - b.id).map((t) => <div key={t.id} class={`tile_ ${t.met ? 'met' : ''} ${t.gone ? 'gone_' : ''}`} style={{ transform: `translate(${(t.at % 4) * 100}%, ${Math.floor(t.at / 4) * 100}%)` }}><b class={`n${Math.min(t.n, 4096)}`}>{t.n}</b></div>)}
      </div>
      <span class="gone" aria-live="polite">{k.table.score} points</span>
      {won && <Says score={twentyScore(k.table, k.best)} title="2048!" text="You made it. There is more to come." again={again} more={<button class="calm" onClick={() => keep({ on: true })}>Go on</button>} />}
      {over && !won && <Says score={twentyScore(k.table, k.best)} title="Nothing moves any more" text={`${k.table.score} points`} again={again} tone="lose" />}
    </Frame>
  );
}
