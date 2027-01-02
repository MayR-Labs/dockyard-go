import { useState } from 'preact/hooks';
import { make, slide, solved, type Tiles } from '../../shared/games/sliding.ts';
import { PHOTOS } from '../../shared/photos.ts';
import { bool, num, oneOf, rec } from '../../shared/read.ts';
import { slidingScore } from '../../shared/games/scores.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, Says, useKeys, useKept, useSeconds } from './kit.tsx';
import { play } from '../sounds.ts';

const SIZES = [['3 by 3', 3], ['4 by 4', 4], ['5 by 5', 5]] as const;
interface Best { moves: number; seconds: number }
interface Kept { size: number; tiles: Tiles; moves: number; seconds: number; photo: number; best: Record<string, Best> }
const fresh = (size: number) => ({ size, tiles: make(size), moves: 0, seconds: 0 });

function read(r: Record<string, unknown>): Kept {
  const size = oneOf<number>(r.size, [3, 4, 5], 4);
  const t = r.tiles as Tiles;
  const ok = Array.isArray(t) && t.length === size * size && [...t].sort((a, b) => a - b).every((n, i) => n === i);
  const best = Object.fromEntries(Object.entries(rec(r.best)).map(([k, v]): [string, Best] => [k, { moves: num(rec(v).moves, 0), seconds: num(rec(v).seconds, 0) }]).filter(([, b]) => b.moves > 0));
  const photo = Math.max(-1, Math.min(PHOTOS.length - 1, Math.round(num(r.photo, -1))));
  return ok && !bool(r.done, false) ? { size, tiles: t, moves: num(r.moves, 0), seconds: num(r.seconds, 0), photo, best } : { ...fresh(size), photo, best };
}

export function Sliding({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('sliding', read);
  const [help, setHelp] = useState(false);
  const done = Boolean(k && solved(k.tiles));
  useSeconds(Boolean(k?.moves && !done), () => keep((x) => ({ seconds: x.seconds + 1 })));
  if (!k) return null;
  return <Board k={k} keep={keep} done={done} help={help} setHelp={setHelp} back={back} />;
}

function Board({ k, keep, done, help, setHelp, back }: { k: Kept; keep: (x: Partial<Kept>) => void; done: boolean; help: boolean; setHelp: (b: boolean) => void; back: () => void }) {
  const go = (at: number) => {
    const next = done ? null : slide(k.tiles, k.size, at);
    if (!next) return;
    play('slide');
    const moves = k.moves + 1;
    const was = k.best[k.size];
    keep({ tiles: next, moves, ...(solved(next) ? { best: { ...k.best, [k.size]: { moves: Math.min(moves, was?.moves ?? moves), seconds: Math.min(k.seconds, was?.seconds ?? k.seconds) } } } : {}) });
  };
  const again = () => keep(fresh(k.size));
  useKeys((e) => {
    const gap = k.tiles.indexOf(0);
    const col = gap % k.size;
    // An arrow says where the tile goes, so it comes from the other side of the gap
    const from = { ArrowUp: gap + k.size, ArrowDown: gap - k.size, ArrowLeft: col < k.size - 1 ? gap + 1 : -1, ArrowRight: col > 0 ? gap - 1 : -1 }[e.key];
    if (from === undefined) return;
    e.preventDefault();
    go(from);
  });
  const photo = k.photo >= 0 ? PHOTOS[k.photo]! : null;
  const best = k.best[k.size];
  return (
    <Frame name="Sliding Puzzle" back={back} how="Click a tile beside the gap, or use the arrows. A tile further away takes the ones between along."
      facts={<><Fact name="Moves">{k.moves}</Fact><Fact name="Time">{clockOf(k.seconds)}</Fact><Fact name="Best">{best ? `${best.moves} moves, ${clockOf(best.seconds)}` : '–'}</Fact></>}
      tools={<><Pick name="Size" value={k.size} options={SIZES} pick={(size) => keep(fresh(size))} /><button class="calm" onClick={() => keep({ photo: k.photo + 1 >= PHOTOS.length ? -1 : k.photo + 1 })}>{photo ? 'Next photo' : 'With a photo'}</button>{photo && <button class="calm" onClick={() => keep({ photo: -1 })}>Numbers</button>}<button class="calm" onClick={again}>New game</button></>}>
      <div class={`sliding ${photo ? 'photo' : ''}`} style={{ '--n': k.size }}>
        {k.tiles.map((n, i) => n > 0 && (
          <button key={n} aria-label={`Tile ${n}`} class={n === i + 1 ? 'right_' : ''} onClick={() => go(i)} style={{ transform: `translate(${(i % k.size) * 100}%, ${Math.floor(i / k.size) * 100}%)` }}>
            <span style={photo ? { backgroundImage: `url(${photo.src})`, backgroundPosition: `${(((n - 1) % k.size) / (k.size - 1)) * 100}% ${(Math.floor((n - 1) / k.size) / (k.size - 1)) * 100}%`, backgroundSize: `auto ${k.size * 100}%` } : {}}>{(!photo || help) && n}</span>
          </button>
        ))}
      </div>
      {photo && <button class={`calm ${help ? 'on' : ''}`} aria-pressed={help} onClick={() => setHelp(!help)}>Show the numbers</button>}
      {done && <Says score={slidingScore(k.size, k.moves, k.seconds, k.best[k.size])} title="Solved" text={`${k.moves} moves in ${clockOf(k.seconds)}`} again={again} />}
    </Frame>
  );
}
