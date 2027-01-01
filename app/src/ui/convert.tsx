import { useEffect, useRef, useState } from 'preact/hooks';
import { apartText, clockAt, type ConvertKept, daysApart, findZones, momentOf, offsetAt, offsetText, placeOf, readConvert } from '../shared/zones.ts';
import { readUnits, Units } from './calc.tsx';
import { act, Icon } from './parts.tsx';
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

/** The world clock. It has the same places as the converter */
export function World({ copy }: { copy: (text: string) => void }) {
  const [k, setK] = useState<ConvertKept | null>(null);
  useEffect(() => { void act('kit', 'convert').then((x) => setK(readConvert(x, HERE))); }, []);
  return k && <Zones k={k} set={(x) => { const next = { ...k, ...x }; setK(next); void act('saveKit', 'convert', next); }} copy={copy} />;
}

function Zones({ k, set, copy }: { k: ConvertKept; set: (x: Partial<ConvertKept>) => void; copy: (text: string) => void }) {
  /** Null follows the clock */
  const [picked, pick] = useState<number | null>(null);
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
