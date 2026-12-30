import { useEffect, useState } from 'preact/hooks';
import { dayOf } from '../shared/home.ts';
import { countdown, type Days, inHours, leftOf, PHASES, READY, type Rules, type Run, SOUNDS, type Sound } from '../shared/timer.ts';
import type { View } from '../shared/view.ts';
import { act, Choice, full, keysFor, Panel, Tile } from './parts.tsx';
import { ring } from './sounds.ts';

/** What is left, every second while it runs */
export function useLeft(run: Run | null): number {
  const [, again] = useState(0);
  useEffect(() => {
    if (!run?.ends) return;
    const t = setInterval(() => again((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [run?.ends]);
  return run ? leftOf(run, Date.now()) : 0;
}

export function Ring({ part, size, line }: { part: number; size: number; line: number }) {
  const r = (size - line) / 2;
  const all = 2 * Math.PI * r;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" stroke="currentColor" stroke-width={line}>
      <circle cx={size / 2} cy={size / 2} r={r} opacity=".25" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke-dasharray={`${all * part} ${all}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} stroke-linecap={part > 0.02 ? 'round' : 'butt'} />
    </svg>
  );
}

/** In the frame, so that the time is there whatever is open */
export function Pill({ v, open }: { v: View; open: () => void }) {
  const left = useLeft(v.timer);
  const r = v.timer;
  if (!r && !v.focusing) {
    return (
      <button class="icon" aria-label="Pomodoro" title={`Pomodoro and focus mode ${keysFor('timer')}`} onClick={open}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="11.2" r="6.3" /><path d="M10 7.8v3.6l2.2 1.5M8 2.4h4" /></svg>
      </button>
    );
  }
  const says = r ? countdown(left) : 'Focus';
  return (
    <button class={`pill ${v.focusing ? 'busy_' : ''}`} aria-label={`Pomodoro, ${r ? `${PHASES[r.phase]}, ${says} left${r.ends ? '' : ', paused'}` : 'focus mode is on'}`} onClick={open}>
      <Ring part={r ? left / r.total : 1} size={18} line={3} /><span>{says}</span>
    </button>
  );
}

function Count({ id, label, unit, value, max, set }: { id: string; label: string; unit: string; value: number; max: number; set: (n: number) => void }) {
  return (
    <div class="count_">
      <label for={id}>{label}</label>
      <input id={id} class="field" type="number" min={1} max={max} key={value} defaultValue={String(value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onBlur={(e) => { const n = Number(e.currentTarget.value); if (n >= 1 && n !== value) set(n); else e.currentTarget.value = String(value); }} />
      <small>{unit}</small>
    </div>
  );
}

const lastDays = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });

/** The minutes of the last seven days */
function Week({ days }: { days: Days }) {
  const all = lastDays(7).map((d) => ({ d, min: days[dayOf(d)] ?? 0 }));
  const most = Math.max(30, ...all.map((x) => x.min));
  const total = all.reduce((n, x) => n + x.min, 0);
  return (
    <section aria-label="Focus in the last seven days">
      <h3>{total ? `${inHours(total)} of focus in seven days` : 'Your rounds of the last seven days show here'}</h3>
      {total > 0 && (
        <div class="week">
          {all.map(({ d, min }) => {
            const name = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
            return <div key={name} title={`${name}: ${inHours(min)}`} aria-label={`${name}: ${inHours(min)}`} role="img"><small>{min || ''}</small><i style={{ height: `${Math.max(min ? 4 : 1, (min / most) * 64)}px` }} class={min ? '' : 'none'} /><span>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span></div>;
          })}
        </div>
      )}
    </section>
  );
}

export function TimerPanel({ v, close }: { v: View; close: () => void }) {
  const [at, setAt] = useState<{ rules: Rules; days: Days } | null>(null);
  const load = () => act('pomodoro').then((x) => setAt(x as { rules: Rules; days: Days }));
  useEffect(() => void load(), [v.timer?.phase, v.timer?.round]);
  const left = useLeft(v.timer);
  if (!at) return null;
  const { rules, days } = at;
  const set = (x: Partial<Rules>) => {
    setAt({ days, rules: { ...rules, ...x } });
    void act('rules', x).then(load);
  };
  const r = v.timer;
  const total = r?.total ?? rules.work * 60_000;
  const apps = v.workspaces.flatMap((w) => w.apps);
  const toggle = (name: string, text: string, on: boolean, flip: () => void) => <button class={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={flip}><span><b>{name}</b><small>{text}</small></span><span class="knob" /></button>;
  return (
    <Panel name="Pomodoro" place="right timer" close={close}>
      <div class="dial">
        <Ring part={(r ? left : total) / total} size={208} line={10} />
        <div><strong>{countdown(r ? left : total)}</strong><span>{r ? `${PHASES[r.phase]}${r.phase === 'work' ? ` ${r.round} of ${rules.rounds}` : ''}` : `${rules.rounds} rounds`}</span></div>
      </div>
      <div class="row" style={{ justifyContent: 'center' }}>
        <button data-first class="main" style={{ minWidth: '120px' }} onClick={() => void act('timer', 'toggle')}>{r?.ends ? 'Pause' : r && left < total ? 'Go on' : 'Start'}</button>
        {r && <button class="calm" onClick={() => void act('timer', 'skip')}>Skip</button>}
        {r && <button class="calm" onClick={() => void act('timer', 'stop')}>Stop</button>}
      </div>
      <Week days={days} />

      <h2>Focus mode</h2>
      <p class="lead">Notifications wait, and the apps you choose are out of sight.</p>
      {toggle('On while a round runs', 'It ends with the round, and what you missed is in Notifications.', rules.focus, () => set({ focus: !rules.focus }))}
      {toggle('On now', `Until you turn it off. ${keysFor('focus')} does it too.`, v.focusing, () => void act('focus', !v.focusing))}
      {apps.length > 0 && (
        <>
          <h3>Out of sight while you focus</h3>
          <div class="away">{apps.map((a) => <button key={a.id} class={a.away ? 'on' : ''} aria-pressed={a.away} onClick={() => void act('changeApp', a.id, { away: !a.away })}><Tile app={a} size={24} /><span class="cut">{full(a)}</span></button>)}</div>
        </>
      )}

      <h2>Lengths</h2>
      <div class="cats" style={{ margin: '10px 0 4px' }}>{READY.map(([name, x]) => { const on = (Object.keys(x) as (keyof typeof x)[]).every((k) => rules[k] === x[k]); return <button key={name} class={on ? 'on' : ''} aria-pressed={on} onClick={() => set(x)}>{name}</button>; })}</div>
      <div class="counts">
        <Count id="t-work" label="Focus" unit="minutes" value={rules.work} max={240} set={(work) => set({ work })} />
        <Count id="t-short" label="Break" unit="minutes" value={rules.short} max={120} set={(short) => set({ short })} />
        <Count id="t-long" label="Long break" unit="minutes" value={rules.long} max={240} set={(long) => set({ long })} />
        <Count id="t-rounds" label="Rounds" unit="then the long one" value={rules.rounds} max={12} set={(rounds) => set({ rounds })} />
      </div>
      {toggle('Go on by itself', 'The next round or break starts when one is over.', rules.auto, () => set({ auto: !rules.auto }))}
      <Choice<Sound> title="Sound at the end" value={rules.sound} options={SOUNDS} pick={(sound) => { set({ sound }); ring(sound, rules.volume); }} />
      {rules.sound !== 'none' && <><label for="t-volume">How loud</label><div class="slider"><input id="t-volume" type="range" min={5} max={100} step={5} value={rules.volume} onInput={(e) => setAt({ days, rules: { ...rules, volume: Number(e.currentTarget.value) } })} onChange={(e) => { const volume = Number(e.currentTarget.value); set({ volume }); ring(rules.sound, volume); }} /></div></>}
    </Panel>
  );
}
