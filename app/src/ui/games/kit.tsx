import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { GAME_NAMES, type GameId } from '../../shared/games/index.ts';
import { type Score, scoreWords } from '../../shared/games/scores.ts';
import { act, Icon } from '../parts.tsx';
import { changeMe, useMe } from '../saved.ts';
import { play, setPlaying } from '../sounds.ts';
import { scoreCard } from './card.ts';
import { Share } from './share.tsx';

export interface GameProps { back: () => void }

/** Something else lies over the game, such as ⌘K. The game itself is in a dialog too. */
export const covered = () => Boolean(document.querySelector('[role=dialog]:not(.float)'));
let opened = 0;

/**
 * What a game remembers. `read` makes a whole thing of whatever was saved, also of nothing.
 * A change is on the screen at once, and written down a moment later.
 */
export function useKept<T extends object>(id: GameId, read: (raw: Record<string, unknown>) => T): [T | null, (change: Partial<T> | ((t: T) => Partial<T>)) => void] {
  const [, again] = useState(0);
  const now = useRef<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const write = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (now.current) void act('saveGame', id, now.current);
  };
  useEffect(() => {
    void act('games').then((all) => {
      const raw = (all as Record<string, unknown>)[id];
      try {
        now.current = read(raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {});
      } catch {
        now.current = read({}); // it was damaged: begin again
      }
      again((n) => n + 1);
    });
    return () => { if (timer.current) write(); };
  }, []);
  const change = useCallback((x: Partial<T> | ((t: T) => Partial<T>)) => {
    if (!now.current) return;
    now.current = { ...now.current, ...(typeof x === 'function' ? x(now.current) : x) };
    timer.current ??= setTimeout(write, 400);
    again((n) => n + 1);
  }, []);
  return [now.current, change];
}

/** Keys for a game. Not while something is over it, or while somebody writes in a field. */
export function useKeys(run: (e: KeyboardEvent) => void): void {
  const f = useRef(run);
  f.current = run;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // AltGr is Ctrl and Alt on Windows, and makes signs such as @
      if (e.metaKey || (e.ctrlKey && !e.getModifierState('AltGraph')) || covered()) return;
      const on_ = e.target as HTMLElement;
      if (on_.closest('input, textarea, select') || ((e.key === 'Enter' || e.key === ' ') && on_.closest('button'))) return;
      f.current(e);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** Seconds that go on while `on` is true, and the page is seen */
export function useSeconds(on: boolean, tick: () => void): void {
  const f = useRef(tick);
  f.current = tick;
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible' && !covered() && (!document.querySelector('.afloat_') || document.hasFocus())) f.current(); }, 1000); // one that floats stays there while somebody works in an app
    return () => clearInterval(t);
  }, [on]);
}
export const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Speaker() {
  const me = useMe();
  useEffect(() => { if (me) setPlaying(me.sounds); }, [me?.sounds]);
  return me && <button class="icon" aria-label="Sounds" aria-pressed={me.sounds} title={me.sounds ? 'Turn the sounds off' : 'Turn the sounds on'} onClick={() => { setPlaying(!me.sounds); play('good'); void changeMe({ sounds: !me.sounds }); }}><Icon name={me.sounds ? 'loud' : 'mute'} /></button>;
}

export function Frame({ name, back, facts, tools, children, how, own, class: more = '' }: { /** It has a choice of sounds of its own */ own?: boolean; name: string; back: () => void; facts?: ComponentChildren; tools?: ComponentChildren; children: ComponentChildren; how?: string; class?: string }) {
  useEffect(() => { opened = performance.now(); }, []);
  return (
    // A button that was clicked doesn't keep the focus: space and Enter are for the game
    <section class={`screen game ${more}`} aria-label={name} onClick={(e) => { if (e.detail && document.activeElement?.matches('button')) (document.activeElement as HTMLElement).blur(); }}>
      <header class="top">
        <button class="calm backto" onClick={back}><Icon name="back" />Games</button>
        <h1>{name}</h1>
        <div class="facts">{facts}</div>
        <div class="tools">{tools}{!own && <Speaker />}</div>
      </header>
      <div class="table">{children}</div>
      {how && <p class="how">{how}</p>}
    </section>
  );
}
export const Fact = ({ name, children }: { name: string; children: ComponentChildren }) => <span class="fact"><small>{name}</small><b>{children}</b></span>;

export function Pick<T extends string | number | boolean>({ name, value, options, pick }: { name: string; value: T; options: readonly (readonly [string, T])[]; pick: (v: T) => void }) {
  return <select class="field pick" aria-label={name} value={String(value)} onChange={(e) => { const o = options.find((x) => String(x[1]) === e.currentTarget.value); e.currentTarget.blur(); if (o) pick(o[1]); }}>{options.map(([label, v]) => <option key={label} value={String(v)}>{label}</option>)}</select>;
}

/** A button for the card of a game that is over. The card lies over the game, whose keys rest meanwhile */
export function Card({ score }: { score: Score }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current!.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  const shut = () => setOpen(false);
  return (
    <>
      <button class="calm" onClick={() => setOpen(true)}>Share</button>
      {open && createPortal(<div ref={box} class="sharing_" role="dialog" aria-label="Share your result" tabIndex={-1}><Share draw={(l) => scoreCard(score, l)} words={(name) => scoreWords(score, name)} file={`${GAME_NAMES[score.game]} ${score.big.replace(/[:/\\]/g, '.')}`} close={shut} /></div>, document.querySelector('.screen.game')!)}
    </>
  );
}

/** Says how it ended, over the board */
export function Says({ title, text, again, more, score, tone = 'win' }: { title: string; text?: string | undefined; again: () => void; more?: ComponentChildren; /** For the card to share */ score: Score; tone?: 'win' | 'lose' | 'bad' }) {
  useEffect(() => { if (performance.now() - opened > 600) play(tone); }, []); // not for one that was over already
  return <div class="says_" role="status"><b>{title}</b>{text && <span>{text}</span>}<div class="row"><button class="main" onClick={again}>Play again</button><Card score={score} />{more}</div></div>;
}
