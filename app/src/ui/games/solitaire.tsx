import { useEffect, useRef, useState } from 'preact/hooks';
import { type Card, type Deal, face, finish, type From, held, make, ready, red, send, spoken, suit, SUITS, toHome, toPile, turn, won } from '../../shared/games/solitaire.ts';
import { list, num, rec } from '../../shared/read.ts';
import { solitaireScore } from '../../shared/games/scores.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, Says, useKeys, useKept, useSeconds } from './kit.tsx';
import { play } from '../sounds.ts';

interface Kept { deal: Deal; seconds: number; won: number; played: number; best: number }
function read(r: Record<string, unknown>): Kept {
  const d = rec(r.deal);
  const cards = (v: unknown) => list(v).filter((c): c is Card => Number.isInteger(c) && (c as number) >= 0 && (c as number) < 52);
  const deal: Deal = { stock: cards(d.stock), waste: cards(d.waste), home: Array.from({ length: 4 }, (_, i) => cards(list(d.home)[i])), piles: Array.from({ length: 7 }, (_, i) => { const p = rec(list(d.piles)[i]); return { down: cards(p.down), up: cards(p.up) }; }), draw: d.draw === 3 ? 3 : 1, moves: num(d.moves, 0) };
  const all = [...deal.stock, ...deal.waste, ...deal.home.flat(), ...deal.piles.flatMap((p) => [...p.down, ...p.up])];
  const whole = all.length === 52 && new Set(all).size === 52 && !won(deal);
  return { deal: whole ? deal : make(deal.draw), seconds: whole ? num(r.seconds, 0) : 0, won: num(r.won, 0), played: num(r.played, 0), best: num(r.best, 0) };
}

const Face = ({ c }: { c: Card }) => <><span class="corner_">{face(c)}<small>{SUITS[suit(c)]}</small></span><span class="mid">{SUITS[suit(c)]}</span></>;

interface Drag { from: From; cards: Card[]; dx: number; dy: number; x: number; y: number; width: number }

export function Solitaire({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('solitaire', read);
  const [past, setPast] = useState<Deal[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const moving = useRef<Drag | null>(null);
  const d = k?.deal;
  const over = d ? won(d) : false;
  const auto = d ? ready(d) : false;
  useSeconds(Boolean(d?.moves && !over), () => keep((x) => ({ seconds: x.seconds + 1 })));
  const set = (next: Deal | null): boolean => {
    if (!next || !k) return false;
    setPast((p) => [...p.slice(-300), k.deal]);
    const end = won(next);
    play('flip');
    keep({ deal: next, played: k.played + (k.deal.moves ? 0 : 1), ...(end ? { won: k.won + 1, best: k.best ? Math.min(k.best, k.seconds) : k.seconds } : {}) });
    return true;
  };
  useEffect(() => {
    if (!auto || !d) return;
    const t = setTimeout(() => set(finish(d)), 90);
    return () => clearTimeout(t);
  }, [d, auto]);
  const again = (draw = d?.draw ?? 1) => { keep({ deal: make(draw), seconds: 0 }); setPast([]); };
  const undo = () => { const p = past.at(-1); if (p && !over) { keep({ deal: p }); setPast(past.slice(0, -1)); } };
  useKeys((e) => {
    if (e.key === ' ') { e.preventDefault(); if (d) set(turn(d)); }
    if (e.key === 'u') undo();
  });
  if (!k || !d) return null;

  /** A press that doesn't move is a click, and sends the card where it fits */
  const press = (e: PointerEvent, from: From) => {
    if (e.button !== 0 || over) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const start: Drag = { from, cards: held(d, from), dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, width: r.width };
    let on = false;
    const move = (x: PointerEvent) => {
      if (!on && Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) < 5) return;
      on = true;
      moving.current = { ...start, x: x.clientX, y: x.clientY };
      setDrag(moving.current);
    };
    const end = (x: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      moving.current = null;
      setDrag(null);
      if (!on) return void set(send(d, from));
      // The place that the card covers most
      const left = x.clientX - start.dx;
      const top = x.clientY - start.dy;
      const places = [...document.querySelectorAll<HTMLElement>('[data-place]')].map((p) => { const b = p.getBoundingClientRect(); return { p, over: Math.max(0, Math.min(left + start.width, b.right) - Math.max(left, b.left)) * Math.max(0, Math.min(top + start.width * 1.4, b.bottom + 60) - Math.max(top, b.top)) }; }).sort((a, b) => b.over - a.over);
      for (const { p, over: much } of places.slice(0, 2)) {
        if (!much) break;
        const [kind, n] = p.dataset.place!.split(' ');
        if (set(kind === 'home' ? toHome(d, from) : toPile(d, from, Number(n)))) return;
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const away = (c: Card) => (drag?.cards.includes(c) ? 'away_' : '');
  const card = (c: Card, from: From, style = {}) => <button key={c} class={`card_ ${red(c) ? 'red' : ''} ${away(c)}`} style={style} aria-label={spoken(c)} onPointerDown={(e) => press(e, from)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); set(send(d, from)); } }}><Face c={c} /></button>;
  const shown = d.waste.slice(d.draw === 3 ? -3 : -1);
  return (
    <Frame name="Solitaire" back={back} class="wide_" how="Drag a card, or click it to send it where it fits. Space turns the next cards, U takes back."
      facts={<><Fact name="Time">{clockOf(k.seconds)}</Fact><Fact name="Moves">{d.moves}</Fact><Fact name="Won">{`${k.won} of ${k.played}`}</Fact><Fact name="Best">{k.best ? clockOf(k.best) : '–'}</Fact></>}
      tools={<><Pick name="Cards at a time" value={d.draw} options={[['One card at a time', 1], ['Three at a time', 3]] as const} pick={(n) => again(n as 1 | 3)} /><button class="calm" disabled={!past.length || over} onClick={undo}>Take back</button><button class="calm" onClick={() => again()}>New game</button></>}>
      <div class="solitaire">
        <button class={`card_ ${d.stock.length ? 'back_' : 'empty_'}`} aria-label={d.stock.length ? `Turn the next cards, ${d.stock.length} left` : 'Begin the cards again'} onClick={() => set(turn(d))}>{!d.stock.length && <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M14 6.5A5.5 5.5 0 1 0 14.5 10M14.5 3v4h-4" fill="none" stroke="currentColor" stroke-width="1.6" /></svg>}</button>
        <div class="slot waste">{shown.map((c, i) => (i === shown.length - 1 ? card(c, 'waste', { left: `${i * 26}%` }) : <span key={c} class={`card_ ${red(c) ? 'red' : ''}`} style={{ left: `${i * 26}%` }}><Face c={c} /></span>))}</div>
        <span />
        {d.home.map((h, i) => <div key={`h${i}`} class="slot" data-place={`home ${i}`}><span class="card_ empty_">{SUITS[i]}</span>{h.length > 1 && <span class={`card_ ${red(h[0]!) ? 'red' : ''}`}><Face c={h.at(-2)!} /></span>}{h.length > 0 && card(h.at(-1)!, { home: i })}</div>)}
        {d.piles.map((p, i) => (
          <div key={`p${i}`} class="slot pile" data-place={`pile ${i}`}>
            <span class="card_ empty_" />
            {p.down.map((c, n) => <span key={c} class="card_ back_" style={{ top: `calc(var(--card) * ${n * 0.13})` }} />)}
            {p.up.map((c, n) => card(c, { pile: i, at: n }, { top: `calc(var(--card) * ${p.down.length * 0.13 + n * (p.up.length > 8 ? 0.26 : 0.34)})` }))}
          </div>
        ))}
      </div>
      {drag && <div class="dragged" style={{ width: `${drag.width}px`, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px)`, '--card': `${drag.width}px` }}>{drag.cards.map((c, n) => <span key={c} class={`card_ ${red(c) ? 'red' : ''}`} style={{ top: `calc(var(--card) * ${n * 0.34})` }}><Face c={c} /></span>)}</div>}
      {over && <Says score={solitaireScore(k, d.moves, d.draw)} title="You won" text={`${d.moves} moves in ${clockOf(k.seconds)}`} again={() => again()} />}
    </Frame>
  );
}
