import { useEffect, useRef, useState } from 'preact/hooks';
import { apartText, clockAt, type ConvertKept, daysApart, findZones, momentOf, offsetAt, offsetText, placeOf, readConvert } from '../shared/zones.ts';
import { readUnits, Units } from './calc.tsx';
import { act, focusOnce, Icon } from './parts.tsx';
import { Afloat } from './afloat.tsx';

const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const PANES = { units: 'Units and currency', zones: 'Time zones' } as const;

/** Units, currencies and what time it is elsewhere, all in one place */
export function Converter({ close, say }: { close: () => void; say: (t: { text: string }) => void }) {
  const [k, setK] = useState<ConvertKept | null>(null);
  useEffect(() => { void act('kit', 'convert').then((x) => setK(readConvert(x, HERE))); }, []);
  if (!k) return null;
  const set = (x: Partial<ConvertKept>) => { const next = { ...k, ...x }; setK(next); void act('saveKit', 'convert', next); };
  const copy = (text: string) => { void act('copyText', text); say({ text: 'Copied' }); };
  return (
    <Afloat name="Converter" width={820} height={620} close={close}>
      <div class="calc">
        <header class="top"><div class="choice" role="group" aria-label="What to convert">{(Object.keys(PANES) as (keyof typeof PANES)[]).map((p) => <button key={p} class={k.pane === p ? 'on' : ''} aria-pressed={k.pane === p} onClick={() => set({ pane: p })}>{PANES[p]}</button>)}</div></header>
        {k.pane === 'units' ? <Units k={readUnits(k)} set={(x) => set({ ...(x.kind ? { kind: x.kind } : {}), ...(x.pairs ? { pairs: x.pairs } : {}) })} copy={copy} /> : <Zones k={k} set={set} copy={copy} />}
      </div>
    </Afloat>
  );
}

const two = (n: number) => String(n).padStart(2, '0');
/** When most people sleep, when they are up, and when they are at work */
const partOf = (h: number, weekend: boolean) => (h < 7 || h >= 22 ? 'night' : h >= 9 && h < 17 && !weekend ? 'work' : 'day');

type Times = [picked: number | null, pick: (ms: number | null) => void];

/** The sky at that hour: its colours, and what is in it */
const skyOf = (h: number): 'night' | 'dawn' | 'day' | 'dusk' => (h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk');
/** What somebody there is likely to do */
const doing = (h: number, weekend: boolean) => ({ night: 'Asleep', day: weekend ? 'Day off' : 'Awake', work: 'At work' })[partOf(h, weekend)];
/** The sun goes over from six to six, and the moon has the other half */
function Sky({ h }: { h: number }) {
  const sun = h >= 6 && h < 18;
  const t = ((h - (sun ? 6 : 18) + 24) % 24) / 12;
  const [x, y] = [12 + 176 * t, 92 - 76 * Math.sin(Math.PI * t)];
  return (
    <svg class="wd-sky" viewBox="0 0 200 104" aria-hidden="true">
      <path d="M12 92 A88 76 0 0 1 188 92" fill="none" stroke="currentColor" stroke-opacity=".38" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round" />
      <path d="M0 92h200" stroke="currentColor" stroke-opacity=".38" stroke-width="1.5" />
      {sun ? <><circle cx={x} cy={y} r="17" fill="#ffe9a8" opacity=".35" /><circle cx={x} cy={y} r="10" fill="#ffdf7a" /></> : <><circle cx={x} cy={y} r="16" fill="#dfe6ff" opacity=".18" /><path transform={`translate(${x - 9} ${y - 9})`} d="M12.500 1a8.500 8.500 0 1 0 4.500 11.500A7 7 0 0 1 12.500 1Z" fill="#eef1ff" /></>}
    </svg>
  );
}
const laterText = (minutes: number): string => {
  if (!minutes) return 'Now';
  const [h, m] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60];
  return `${[h ? `${h} hour${h > 1 ? 's' : ''}` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')} ${minutes > 0 ? 'from now' : 'ago'}`;
};

/** The world clock. It has the same places as the converter */
export function World({ copy }: { copy: (text: string) => void }) {
  const [k, setK] = useState<ConvertKept | null>(null);
  const [table, setTable] = useState(false);
  const [adding, setAdding] = useState(false);
  const times = useState<number | null>(null);
  useEffect(() => { void act('kit', 'convert').then((x) => setK(readConvert(x, HERE))); }, []);
  if (!k) return null;
  const set = (x: Partial<ConvertKept>) => { const next = { ...k, ...x }; setK(next); void act('saveKit', 'convert', next); };
  return (
    <div class="wd">
      <div class="wd-bar"><div class="choice" role="group" aria-label="How to see them">{([['Clocks', false], ['Compare hours', true]] as const).map(([name, on]) => <button key={name} type="button" class={table === on ? 'on' : ''} aria-pressed={table === on} onClick={() => setTable(on)}>{name}</button>)}</div>{!table && k.zones.length < 12 && !adding && <button type="button" class="calm wd-plus" onClick={() => setAdding(true)}><Icon name="plus" />Add a place</button>}</div>
      {table ? <Zones k={k} set={set} copy={copy} times={times} /> : <Clocks k={k} set={set} copy={copy} times={times} adding={adding} setAdding={setAdding} />}
    </div>
  );
}

function Clocks({ k, set, copy, times: [picked, pick], adding, setAdding }: { adding: boolean; setAdding: (x: boolean) => void; k: ConvertKept; set: (x: Partial<ConvertKept>) => void; copy: (text: string) => void; times: Times }) {
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState('');
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const at = picked ?? now;
  const first = k.zones[0]!;
  const home = clockAt(first, at);
  const time = (h: number, m: number) => (k.h24 ? <>{two(h)}:{two(m)}</> : <>{h % 12 || 12}:{two(m)}<small>{h < 12 ? 'am' : 'pm'}</small></>);
  const plain_ = (h: number, m: number) => (k.h24 ? `${two(h)}:${two(m)}` : `${h % 12 || 12}:${two(m)} ${h < 12 ? 'am' : 'pm'}`);
  const day = (zone: string, long = false) => new Date(at).toLocaleDateString(undefined, { timeZone: zone, weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short' });
  const free = (c: { year: number; month: number; day: number }) => [0, 6].includes(new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay());
  const shift = Math.round((at - now) / 60_000);
  const found = findZones(text).filter((z) => !k.zones.includes(z));
  const add = (z: string) => { set({ zones: [...k.zones, z].slice(0, 12) }); setText(''); setAdding(false); };
  return (
    <div class="wd-in">
      <section class={`wd-home ${skyOf(home.hour)}`} aria-label={`${placeOf(first)}, ${plain_(home.hour, home.minute)}`}>
        <div>
          <p class="wd-at">{first === HERE ? <><Icon name="home" />{placeOf(first)}</> : placeOf(first)}</p>
          <p class="wd-big">{time(home.hour, home.minute)}</p>
          <p class="wd-day">{day(first, true)}<span>{offsetText(offsetAt(first, at))}</span></p>
        </div>
        <Sky h={home.hour + home.minute / 60} />
      </section>
      <div class="wd-when">
        <label for="wd-shift">Look ahead or back</label>
        <input id="wd-shift" type="range" min={-720} max={720} step={15} value={Math.max(-720, Math.min(720, shift))} aria-valuetext={`${laterText(shift)}, ${plain_(home.hour, home.minute)} in ${placeOf(first)}`} onInput={(e) => { const n = Number(e.currentTarget.value); pick(n ? now + n * 60_000 : null); }} />
        <output for="wd-shift">{laterText(shift)}</output>
        <button type="button" class="calm" disabled={picked === null} onClick={() => pick(null)}>Back to now</button>
      </div>
      <ul class="wd-all">
        {adding && <li class="wd-new">
          <div>
            <input class="field" type="search" aria-label="Add a place" placeholder="City or country" value={text} ref={focusOnce} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); add(found[0]); } if (e.key === 'Escape') { e.preventDefault(); setAdding(false); setText(''); } }} />
            {text.trim() ? <div class="wd-found">{found.slice(0, 4).map((z) => <button key={z} type="button" onClick={() => add(z)}><span class="cut">{placeOf(z)}</span><small>{offsetText(offsetAt(z, at))}</small></button>)}{!found.length && <small>No place is called that. Try a large city near it.</small>}</div> : null}
          </div>
        </li>}
        {k.zones.slice(1).map((z) => {
          const c = clockAt(z, at);
          const off = daysApart(home, c);
          return (
            <li key={z} class={skyOf(c.hour)}>
              <div class="wd-top"><b class="cut">{placeOf(z)}</b><span class="wd-does">
                <button type="button" aria-label={`Put ${placeOf(z)} first`} title="Make it the large one" onClick={() => set({ zones: [z, ...k.zones.filter((y) => y !== z)] })}><Icon name="up" /></button>
                <button type="button" aria-label={`Take ${placeOf(z)} out`} title="Take it out" onClick={() => set({ zones: k.zones.filter((y) => y !== z) })}><Icon name="close" /></button>
              </span></div>
              <p class="wd-time">{time(c.hour, c.minute)}</p>
              <p class="wd-says"><span>{apartText(offsetAt(z, at) - offsetAt(first, at))}{off ? <b>{off > 0 ? 'Tomorrow' : 'Yesterday'}</b> : null}</span><span>{doing(c.hour, free(c))}</span></p>
            </li>
          );
        })}
      </ul>
      <div class="wd-foot">
        <button type="button" class="calm" aria-pressed={k.h24} onClick={() => set({ h24: !k.h24 })}>{k.h24 ? '24 hours' : 'am and pm'}</button>
        <button type="button" class="calm" onClick={() => copy(`${day(first, true)}: ${k.zones.map((z) => { const c = clockAt(z, at); return `${plain_(c.hour, c.minute)} ${placeOf(z)}${daysApart(home, c) ? ` (${day(z)})` : ''}`; }).join(', ')}`)}>Copy the times</button>
      </div>
    </div>
  );
}

function Zones({ k, set, copy, times }: { k: ConvertKept; set: (x: Partial<ConvertKept>) => void; copy: (text: string) => void; times?: Times }) {
  /** Null follows the clock */
  const own = useState<number | null>(null);
  const [picked, pick] = times ?? own;
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const at = picked ?? now;
  const first = k.zones[0]!;
  const c = clockAt(first, at);
  const time = (h: number, m: number) => (k.h24 ? `${two(h)}:${two(m)}` : `${h % 12 || 12}:${two(m)} ${h < 12 ? 'am' : 'pm'}`);
  const day = (zone: string) => new Date(at).toLocaleDateString(undefined, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' });
  const found = findZones(text).filter((z) => !k.zones.includes(z));
  const add = (z: string) => { set({ zones: [...k.zones, z].slice(0, 12) }); setText(''); field.current?.focus(); };
  const all = k.zones.map((z) => ({ z, c: clockAt(z, at) }));
  const words = all.map((x) => `${time(x.c.hour, x.c.minute)} ${placeOf(x.z)}${daysApart(c, x.c) ? ` (${day(x.z)})` : ''}`).join(', ');
  return (
    <div class="zones_">
      <div class="when_">
        <label>In {placeOf(first)}<input class="field" type="date" value={`${c.year}-${two(c.month)}-${two(c.day)}`} onChange={(e) => { const [y, m, d] = e.currentTarget.value.split('-').map(Number); if (y && m && d) pick(momentOf({ ...c, year: y, month: m, day: d }, first)); }} /></label>
        <label>at<input class="field" type="time" value={`${two(c.hour)}:${two(c.minute)}`} onChange={(e) => { const [h, m] = e.currentTarget.value.split(':').map(Number); if (h !== undefined && m !== undefined && !Number.isNaN(m)) pick(momentOf({ ...c, hour: h, minute: m }, first)); }} /></label>
        <button type="button" class="calm" disabled={picked === null} onClick={() => pick(null)}>Now</button>
        <span class="grow" />
        <button type="button" class="calm" aria-pressed={k.h24} onClick={() => set({ h24: !k.h24 })}>{k.h24 ? '24 hours' : 'am and pm'}</button>
        <button type="button" class="calm" onClick={() => copy(`${new Date(at).toLocaleDateString(undefined, { timeZone: first, weekday: 'long', day: 'numeric', month: 'long' })}: ${words}`)}>Copy the times</button>
      </div>
      <ul>{all.map(({ z, c: x }, i) => {
        const apart = offsetAt(z, at) - offsetAt(first, at);
        const off = daysApart(c, x);
        // One day of the first place, and what the clock shows here in each of its hours
        const start = momentOf({ ...c, hour: 0, minute: 0 }, first);
        return (
          <li key={z}>
            <div class="place_"><b>{placeOf(z)}</b><small>{i ? apartText(apart) : z === HERE ? 'Where you are' : 'The others are measured from here'}, {offsetText(offsetAt(z, at))}</small></div>
            <div class="clock_"><b>{time(x.hour, x.minute)}</b><small class={off ? 'other_' : ''}>{day(z)}{off ? (off > 0 ? ', the next day' : ', the day before') : ''}</small></div>
            <div class="hours_" role="group" aria-label={`Hours in ${placeOf(z)}`}>{Array.from({ length: 24 }, (_, h) => {
              const ms = start + h * 3_600_000;
              const there = clockAt(z, ms);
              const weekend = [0, 6].includes(new Date(Date.UTC(there.year, there.month - 1, there.day)).getUTCDay());
              const on = at >= ms && at < ms + 3_600_000;
              return <button key={h} type="button" tabIndex={i || !on ? -1 : 0} class={`${partOf(there.hour, weekend)} ${on ? 'on' : ''}`} aria-label={time(there.hour, there.minute)} aria-pressed={on} title={time(there.hour, there.minute)} onClick={() => pick(ms)}
                onKeyDown={(e) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!by) return; e.preventDefault(); pick(ms + by * 3_600_000); const next = by > 0 ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling; (next as HTMLElement | null)?.focus(); }}>{k.h24 ? there.hour : there.hour % 12 || 12}</button>;
            })}</div>
            <span class="does_">{i > 0 && <button type="button" class="icon" aria-label={`Put ${placeOf(z)} first`} title="Put it first" onClick={() => set({ zones: [z, ...k.zones.filter((y) => y !== z)] })}><Icon name="up" /></button>}{k.zones.length > 1 && <button type="button" class="icon" aria-label={`Take ${placeOf(z)} out`} title="Take it out" onClick={() => set({ zones: k.zones.filter((y) => y !== z) })}><Icon name="close" /></button>}</span>
          </li>
        );
      })}</ul>
      <p class="hint key_"><i class="work" />Nine to five<i class="day" />Awake<i class="night" />Asleep. Click an hour to see it everywhere.</p>
      <div class="adds_">
        <input ref={field} class="field" type="search" aria-label="Add a place" placeholder="Add a city or a country" value={text} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); add(found[0]); } }} />
        {text.trim() && <div class="found_">{found.map((z) => <button key={z} type="button" class="calm" onClick={() => add(z)}>{placeOf(z)} <small>{offsetText(offsetAt(z, at))}</small></button>)}{!found.length && <span class="hint">No place is called that. Try a large city near it.</span>}</div>}
      </div>
    </div>
  );
}
