import { useEffect, useState } from 'preact/hooks';
import { shuffled } from '../../shared/games/index.ts';
import { num, oneOf, rec } from '../../shared/read.ts';
import { memoryScore } from '../../shared/games/scores.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, Says, useKept, useSeconds } from './kit.tsx';
import { play } from '../sounds.ts';

const SIZES = [['12 cards', 12], ['20 cards', 20], ['30 cards', 30]] as const;
const THINGS = [['⚓️', 'anchor'], ['🚢', 'ship'], ['🐙', 'octopus'], ['🦀', 'crab'], ['🐠', 'fish'], ['🐬', 'dolphin'], ['🦞', 'lobster'], ['🌊', 'wave'], ['🏝️', 'island'], ['🧭', 'compass'], ['🐚', 'shell'], ['🦑', 'squid'], ['🐢', 'turtle'], ['🐳', 'whale'], ['⛵️', 'sailing boat']] as const;
interface Kept { size: number; best: Record<string, number> }
const deal = (size: number) => { const some = shuffled(THINGS.map((_, i) => i)).slice(0, size / 2); return shuffled([...some, ...some]); };

export function Memory({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('memory', (r) => ({ size: oneOf<number>(r.size, SIZES.map((s) => s[1]), 20), best: Object.fromEntries(Object.entries(rec(r.best)).filter(([, n]) => num(n, 0) > 0)) as Record<string, number> }));
  const [cards, setCards] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [turns, setTurns] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const done = cards.length > 0 && found.length === cards.length;
  useSeconds(turns + open.length > 0 && !done, () => setSeconds((s) => s + 1));
  const start = (size: number) => { setCards(deal(size)); setFound([]); setOpen([]); setTurns(0); setSeconds(0); };
  useEffect(() => { if (k && !cards.length) start(k.size); }, [Boolean(k)]);
  useEffect(() => {
    if (open.length < 2) return;
    const t = setTimeout(() => setOpen([]), 850);
    return () => clearTimeout(t);
  }, [open]);
  if (!k) return null;
  const turn = (i: number) => {
    if (found.includes(i) || (open.length === 1 && open[0] === i)) return;
    // A third card may be turned before the two before it are back
    play('flip');
    const one = open.length === 1 ? open[0]! : null;
    if (one === null) return setOpen([i]);
    setTurns(turns + 1);
    if (cards[one] !== cards[i]) return setOpen([one, i]);
    const all = [...found, one, i];
    setFound(all);
    if (all.length < cards.length) play('good');
    setOpen([]);
    if (all.length === cards.length) keep({ best: { ...k.best, [k.size]: Math.min(turns + 1, k.best[k.size] ?? turns + 1) } });
  };
  return (
    <Frame name="Memory" back={back} how="Turn two cards. If they are the same they stay open. Fewer turns are better."
      facts={<><Fact name="Turns">{turns}</Fact><Fact name="Time">{clockOf(seconds)}</Fact><Fact name="Best">{k.best[k.size] ? `${k.best[k.size]} turns` : '–'}</Fact></>}
      tools={<><Pick name="Cards" value={k.size} options={SIZES} pick={(size) => { keep({ size }); start(size); }} /><button class="calm" onClick={() => start(k.size)}>New game</button></>}>
      <div class={`memory m${cards.length}`}>
        {cards.map((c, i) => {
          const up = found.includes(i) || open.includes(i);
          return <button key={i} class={`${up ? 'up' : ''} ${found.includes(i) ? 'found_' : ''}`} aria-label={`Card ${i + 1}, ${up ? THINGS[c]![1] : 'face down'}`} onClick={() => turn(i)}><span class="turner"><span class="under" /><span class="over_">{THINGS[c]![0]}</span></span></button>;
        })}
      </div>
      {done && <Says score={memoryScore(cards.map((c) => THINGS[c]![0]), turns, seconds, k.best[k.size])} title="All found" text={`${turns} turns in ${clockOf(seconds)}`} again={() => start(k.size)} />}
    </Frame>
  );
}
