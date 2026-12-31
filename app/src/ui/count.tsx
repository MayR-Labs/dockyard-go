import { useEffect, useState } from 'preact/hooks';
import { clockOf, type Count, countLeft, inWords, lengthFrom, LENGTHS } from '../shared/count.ts';
import { type Rules, SOUNDS, type Sound } from '../shared/timer.ts';
import type { View } from '../shared/view.ts';
import { Drawing } from './art.tsx';
import { act, Choice, keysFor, Panel } from './parts.tsx';
import { ring } from './sounds.ts';
import { Ring } from './timer.tsx';

/** What is left, every second while it runs */
export function useCount(c: Count | null): number {
  const [, again] = useState(0);
  useEffect(() => {
    if (!c?.ends) return;
    const t = setInterval(() => again((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [c?.ends]);
  return c ? countLeft(c, Date.now()) : 0;
}

const at = (ms: number) => new Date(Date.now() + ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const startCount = (ms: number, name = '') => act('count', 'start', ms, name);

/** In the frame, so that the time is there whatever is open */
export function CountPill({ v, open }: { v: View; open: () => void }) {
  const c = v.count;
  const left = useCount(c);
  if (!c) return <button class="icon" aria-label="Timer" title={`Timer ${keysFor('count')}`} onClick={open}><Drawing of="count" size={27} /></button>;
  const says = c.over ? 'Time’s up' : clockOf(left);
  return (
    <button class={`pill ${c.over ? 'over_' : ''}`} aria-label={`Timer${c.name ? `, ${c.name}` : ''}, ${c.over ? 'time’s up' : `${says} left${c.ends ? '' : ', paused'}`}`} title={c.name || 'Timer'} onClick={open}>
      {c.over ? <Ring part={1} size={18} line={3} /> : <Ring part={left / c.total} size={18} line={3} />}<span>{says}</span>
    </button>
  );
}

/** Asks how long. One of the usual ones starts with a click, and any other can be written */
export function HowLong({ small }: { small?: boolean }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const ms = lengthFrom(text);
  const go = (n: number) => void startCount(n, name);
  return (
    <form class="howlong" onSubmit={(e) => { e.preventDefault(); if (ms) go(ms); }}>
      <div class="lengths" role="group" aria-label="Start it at once">{LENGTHS.map(([t, n]) => <button type="button" key={t} onClick={() => go(n)}>{t}</button>)}</div>
      <div class="own_"><input class="field" data-first aria-label="How long?" placeholder="Or write it: 1h 20m, 90, 0:45" value={text} autocomplete="off" spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} /><button class={small ? 'soft' : 'main'} disabled={!ms}>Start</button></div>
      <p class="hint" aria-live="polite">{ms ? `${inWords(ms)}, until ${at(ms)}` : text.trim() ? 'Write it as 1h 20m, 45 min or 0:45. The longest is 24 hours.' : 'A number alone is minutes.'}</p>
      {!small && <><label for="c-name">What for? You can leave it empty</label><input id="c-name" class="field" maxLength={60} value={name} placeholder="Write the report" autocomplete="off" onInput={(e) => setName(e.currentTarget.value)} /></>}
    </form>
  );
}

export function Counting({ c, size }: { c: Count; size: number }) {
  const left = useCount(c);
  const more = (n: number) => <button class="calm" aria-label={`${n} more minute${n === 1 ? '' : 's'}`} onClick={() => void act('count', 'more', n * 60_000)}>+{n} min</button>;
  return (
    <>
      <div class={`dial ${c.over ? 'over_' : ''}`} style={{ width: `${size}px` }}>
        <Ring part={c.over ? 1 : left / c.total} size={size} line={size / 21} />
        <div><strong class={left >= 3_600_000 ? 'long_' : ''}>{c.over ? '00:00' : clockOf(left)}</strong><span>{c.over ? 'Time’s up' : c.ends ? `Until ${at(left)}` : 'Paused'}</span></div>
      </div>
      {c.name && <p class="for_">{c.name}</p>}
      <div class="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
        {c.over ? <><button data-first class="main" onClick={() => void act('count', 'stop')}>Done</button><button class="calm" onClick={() => void act('count', 'again')}>Again</button></> : <button data-first class="main" style={{ minWidth: '110px' }} onClick={() => void act('count', 'toggle')}>{c.ends ? 'Pause' : 'Go on'}</button>}
        {more(1)}{more(5)}
        {!c.over && <button class="calm" onClick={() => void act('count', 'stop')}>Stop</button>}
      </div>
    </>
  );
}

export function CountPanel({ v, close }: { v: View; close: () => void }) {
  const [rules, set] = useState<Rules | null>(null);
  useEffect(() => void act('pomodoro').then((x) => set((x as { rules: Rules }).rules)), []);
  const c = v.count;
  return (
    <Panel name="Timer" place="right timer" close={close}>
      <h2>Timer</h2>
      {c ? <Counting key="on" c={c} size={208} /> : <><p class="lead">So long, and then it rings. Without rounds or breaks.</p><HowLong key="off" /></>}
      {rules && <Choice<Sound> title="Sound at the end" value={rules.sound} options={SOUNDS} pick={(sound) => { set({ ...rules, sound }); void act('rules', { sound }); ring(sound, rules.volume); }} hint="The Pomodoro has the same one." />}
      <p class="hint">{`Quicker still: ${keysFor('palette')}, then “timer 1h” or “20 min tea”.`}</p>
    </Panel>
  );
}
