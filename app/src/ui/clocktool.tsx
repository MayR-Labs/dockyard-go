// The clock: Pomodoro, timer, stopwatch, alarms and the time elsewhere, in one small window

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { type Alarm, clockText, daysText, isPart, lapsOf, lapsText, missedText, type Part, PARTS, partsOf, type Watch, watched, watchText, WEEK, whenText } from '../shared/clocktool.ts';
import type { ClockNeeds } from '../shared/float.ts';
import { rec } from '../shared/read.ts';
import { SOUNDS, type Rules, type Sound } from '../shared/timer.ts';
import type { ClockView } from '../shared/view.ts';
import { Afloat } from './afloat.tsx';
import { World } from './convert.tsx';
import { CountPart } from './count.tsx';
import { act, Choice, Icon } from './parts.tsx';
import { ring } from './sounds.ts';
import { Ring, TimerPart } from './timer.tsx';

function useWatch(w: Watch | null, every: number): number {
  const [, again] = useState(0);
  useEffect(() => {
    if (!w?.from) return;
    const t = setInterval(() => again((n) => n + 1), every);
    return () => clearInterval(t);
  }, [w?.from, every]);
  return w ? watched(w, Date.now()) : 0;
}

/** In the frame, as the timers are */
export function WatchPill({ w, open }: { w: Watch; open: () => void }) {
  const says = watchText(useWatch(w, 250), false);
  return <button class="pill" aria-label={`Stopwatch, ${says}`} title="Stopwatch" onClick={open}><Icon name="glass" /><span>{says}</span></button>;
}
/** It rings, or it could not */
export function AlarmPill({ all, open }: { all: Alarm[]; open: () => void }) {
  const a = all.find((x) => x.rang !== null) ?? all[0]!;
  const says = a.rang !== null ? a.name || 'Alarm' : `Missed ${clockText(a.hour, a.minute)}`;
  return <button class={`pill ck-pill ${a.rang !== null ? 'over_' : ''}`} aria-label={`Alarm, ${a.rang !== null ? `it rings${a.name ? `, ${a.name}` : ''}` : says.toLowerCase()}`} title={says} onClick={open}><Ring part={1} size={18} line={3} /><span class="cut">{says}</span></button>;
}

export function Clock({ v, close, say }: { v: ClockNeeds; close: () => void; say: (t: { text: string }) => void }) {
  const parts = partsOf(v.off);
  const [part, setPart] = useState<Part | null>(v.part);
  const box = useRef<HTMLDivElement>(null);
  const go = (p: Part) => { setPart(p); void act('floatPart', p); void act('saveKit', 'clock', { part: p }); };
  useEffect(() => {
    if (part) go(part);
    else void act('kit', 'clock').then((x) => { const last = rec(x).part; go(isPart(last) ? last : parts[0]!); });
  }, []);
  const at = part && parts.includes(part) ? part : parts[0]!;
  useLayoutEffect(() => { if (part) box.current?.querySelector<HTMLElement>('.ck-in [data-first]')?.focus(); }, [at, part === null]);
  const copy = (text: string) => { void act('copyText', text); say({ text: 'Copied' }); };
  return (
    <Afloat name="Clock" width={at === 'world' ? 820 : 720} height={620} close={close}>
      <div ref={box} class="calc ck">
        <header class="top"><div class="choice" role="group" aria-label="Part of the clock">{parts.map((p) => <button key={p} class={at === p ? 'on' : ''} aria-pressed={at === p} onClick={() => go(p)}>{PARTS[p]}</button>)}</div></header>
        {part && (at === 'world' ? <World copy={copy} /> : (
          <div key={at} class="ck-in">
            {at === 'timer' ? <TimerPart v={v} /> : at === 'count' ? <CountPart v={v} /> : at === 'watch' ? <Stopwatch w={v.clock.watch} copy={copy} /> : <Alarms all={v.clock.alarms} behind={v.behind} />}
          </div>
        ))}
      </div>
    </Afloat>
  );
}

function Stopwatch({ w, copy }: { w: Watch | null; copy: (text: string) => void }) {
  const ms = useWatch(w, 43);
  const laps = w ? lapsOf(w) : [];
  const runs = Boolean(w?.from);
  const [best, worst] = laps.length > 1 ? [Math.min(...laps.map((l) => l.took)), Math.max(...laps.map((l) => l.took))] : [-1, -1];
  return (
    <div class="ck-one">
      <p class="ck-big" role="timer" aria-label="Stopwatch">{watchText(ms)}</p>
      <div class="row ck-mid">
        <button data-first class="main" onClick={() => void act('watch', 'toggle')}>{runs ? 'Stop' : w ? 'Go on' : 'Start'}</button>
        {runs && <button class="calm" onClick={() => void act('watch', 'lap')}>Lap</button>}
        {laps.length > 0 && <button class="calm" onClick={() => copy(lapsText(w!))}>Copy the laps</button>}
        {w && !runs && <button class="calm" onClick={() => void act('watch', 'reset')}>Back to zero</button>}
      </div>
      {laps.length > 0 ? (
        <table class="ck-laps">
          <thead><tr><th scope="col">Lap</th><th scope="col">Time</th><th scope="col">Total</th></tr></thead>
          <tbody>{laps.map((l, i) => <tr key={i}><td>{i + 1}</td><td>{watchText(l.took)}{best !== worst && (l.took === best ? <small> fastest</small> : l.took === worst ? <small> slowest</small> : null)}</td><td>{watchText(l.at)}</td></tr>).reverse()}</tbody>
        </table>
      ) : <p class="hint ck-mid">{runs ? 'It goes on if you close this, and also if you close Dockyard.' : 'Start it, and take a lap whenever you like.'}</p>}
    </div>
  );
}

type Draft = Pick<Alarm, 'hour' | 'minute' | 'days' | 'name' | 'sound'> & { id?: string };

function Alarms({ all, behind }: { all: ClockView['alarms']; behind: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const fresh = () => { const d = new Date(Date.now() + 3_600_000); setDraft({ hour: d.getHours(), minute: 0, days: [], name: '', sound: 'bell' }); };
  if (draft) return <Setting key={draft.id ?? 'new'} was={draft} done={() => setDraft(null)} />;
  return (
    <div class="ck-one">
      {all.length > 0 && <ul class="ck-alarms">{all.map((a) => {
        const time = clockText(a.hour, a.minute);
        const does = (how: string) => void act('alarm', how, a.id);
        return (
          <li key={a.id} class={a.rang !== null ? 'rings' : a.on || a.again ? '' : 'off'}>
            <b class="ck-time">{time}</b>
            <div class="grow">
              {a.name && <b class="cut">{a.name}</b>}
              <small>{a.rang !== null ? 'It rings' : a.again !== null ? `Snoozed until ${whenText(a.again, now)}` : `${daysText(a.days)}${a.next !== null ? `, next ${whenText(a.next, now)}` : ', off'}`}</small>
              {a.missed && <small class="ck-missed">Missed: {missedText(a.missed, now)}</small>}
            </div>
            {a.rang !== null ? <><button data-first class="main" onClick={() => does('stop')}>Stop</button><button class="calm soft_" onClick={() => does('snooze')}>In 10 minutes</button></> : <>
              {(a.missed || a.again !== null) && <button class="calm soft_" aria-label={a.again !== null ? `Stop the alarm at ${time}` : `I know that I missed the one at ${time}`} onClick={() => does('stop')}>{a.again !== null ? 'Stop' : 'OK'}</button>}
              <button class="calm" aria-label={`Change the alarm at ${time}`} onClick={() => setDraft(a)}>Change</button>
              <button class="icon" aria-label={`Remove the alarm at ${time}`} title="Remove" onClick={() => does('remove')}><Icon name="close" /></button>
              <button class={`switch ck-flip ${a.on ? 'on' : ''}`} role="switch" aria-checked={a.on} aria-label={`The alarm at ${time}`} onClick={() => does(a.on ? 'off' : 'on')}><span class="knob" /></button>
            </>}
          </li>
        );
      })}</ul>}
      {!all.length && <p class="lead">An alarm rings at a time, once or on the days that you choose.</p>}
      <div class="row"><button {...(all.length ? {} : { 'data-first': true })} class="main" onClick={fresh}>New alarm</button></div>
      {behind ? <p class="hint">If the computer sleeps, an alarm can’t ring. Dockyard then says what you missed, and when it was.</p>
        : <p class="hint ck-behind"><span>An alarm rings only while Dockyard runs and the computer is awake.</span><button class="calm soft_" onClick={() => void act('goOn', true)}>Keep it running without a window</button></p>}
    </div>
  );
}

function Setting({ was, done }: { was: Draft; done: () => void }) {
  const [a, setA] = useState<Draft>(was);
  const first = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => first.current?.focus(), []);
  const set = (x: Partial<Draft>) => setA((y) => ({ ...y, ...x }));
  const hear = (sound: Sound) => { set({ sound }); void act('pomodoro').then((x) => ring(sound, (x as { rules: Rules }).rules.volume)); };
  const save = () => void act('alarm', 'set', { ...(a.id ? { id: a.id } : {}), hour: a.hour, minute: a.minute, days: a.days, name: a.name, sound: a.sound }).then(done);
  return (
    <form class="ck-one ck-set" aria-label={was.id ? 'Change the alarm' : 'New alarm'} onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); done(); } }}>
      <label for="ck-at">When</label>
      <input ref={first} id="ck-at" class="field ck-at" type="time" required value={clockText(a.hour, a.minute)} onInput={(e) => { const t = /^(\d\d):(\d\d)/.exec(e.currentTarget.value); if (t) set({ hour: Number(t[1]), minute: Number(t[2]) }); }} />
      <h3>Repeat</h3>
      <div class="cats" role="group" aria-label="Repeat on">{WEEK.map(([d, name]) => { const on = a.days.includes(d); return <button key={d} type="button" class={on ? 'on' : ''} aria-pressed={on} aria-label={name} onClick={() => set({ days: on ? a.days.filter((x) => x !== d) : [...a.days, d] })}>{name.slice(0, 3)}</button>; })}</div>
      <p class="hint">{daysText(a.days)}{a.days.length ? '' : ', and then it is off'}</p>
      <label for="ck-name">What for? You can leave it empty</label>
      <input id="ck-name" class="field" maxLength={60} value={a.name} placeholder="Stand-up" autocomplete="off" onInput={(e) => set({ name: e.currentTarget.value })} />
      <Choice<Sound> title="Sound" value={a.sound} options={SOUNDS} pick={hear} />
      <div class="row ck-end"><button class="main">{was.id ? 'Save' : 'Set the alarm'}</button><button type="button" class="calm" onClick={done}>Cancel</button></div>
    </form>
  );
}
