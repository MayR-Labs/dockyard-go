import { useEffect, useRef, useState } from 'preact/hooks';
import { freshColor, lookOfLink, withLook } from '../shared/accounts.ts';
import { calendarFrom, type Happening } from '../shared/calendar.ts';
import { dayOf, LIMIT, type Me } from '../shared/home.ts';
import { degrees, type Place, type Sky, skyOf, type Weather } from '../shared/weather.ts';
import { act, Choice, Icon } from './parts.tsx';
import { changeMe } from './saved.ts';

// ---------- the weather ----------

const CLOUD = 'M7 18.5a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.66 1.02A3.5 3.5 0 0 1 17 18.5Z';
const DRAWN: Record<Sky, string> = {
  clear: 'M12 7.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9M12 2.6v1.9M12 19.5v1.9M2.6 12h1.9M19.5 12h1.9M5.35 5.35l1.35 1.35M17.3 17.3l1.35 1.35M5.35 18.65l1.35-1.35M17.3 6.7l1.35-1.35',
  some: `${CLOUD}M9.2 6.6a4 4 0 0 1 6.9 1M12.6 2.4v1.2M7.6 3.9l.8.9M17.8 4.2l-.9.8`,
  cloud: CLOUD,
  fog: 'M7 13.5a4 4 0 0 1-.4-6.98 5.5 5.5 0 0 1 10.66 1.02A3.4 3.4 0 0 1 18.4 13M4 16.8h13M7 20h13',
  rain: 'M7 15.5a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.66 1.02A3.5 3.5 0 0 1 17 15.5ZM8.4 18.4l-.9 2.2M12.4 18.4l-.9 2.2M16.4 18.4l-.9 2.2',
  snow: 'M7 15.5a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.66 1.02A3.5 3.5 0 0 1 17 15.5ZM8 19.6v.1M12 18.6v.1M16 19.6v.1M12 21.4v.1',
  storm: 'M7 15.5a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.66 1.02A3.5 3.5 0 0 1 17 15.5M12.6 12.4l-2.4 4h3.4l-2.2 4.2',
};
const MOON = 'M19.2 14.2A7.6 7.6 0 0 1 9.8 4.8a7.6 7.6 0 1 0 9.4 9.4Z';
const SkyIcon = ({ sky, night, size = 20 }: { sky: Sky; night?: boolean; size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d={night && sky === 'clear' ? MOON : DRAWN[sky]} /></svg>;

/** Asked for when Home is shown, and each half hour after that. `undefined` while it isn't known yet */
let known: { of: string; w: Weather | null } | null = null;
function useWeather(place: Place | null): Weather | null | undefined {
  const of = place ? `${place.lat} ${place.lon}` : '';
  const [, again] = useState(0);
  useEffect(() => {
    if (!of) return;
    let gone = false;
    const ask = () => void act('weather').then((w) => { if (gone) return; known = { of, w: (w as Weather | null) ?? (known?.of === of ? known.w : null) }; again((n) => n + 1); });
    ask();
    const t = setInterval(ask, 31 * 60_000);
    return () => { gone = true; clearInterval(t); };
  }, [of]);
  return known && known.of === of ? known.w : undefined;
}

export function WeatherChip({ me }: { me: Me }) {
  const w = useWeather(me.place);
  if (!me.place || !w) return <><SkyIcon sky="some" /><span>Weather</span></>;
  const [sky, says] = skyOf(w.now.code);
  return <><SkyIcon sky={sky} night={!w.now.day} /><b>{degrees(w.now.temp, me.fahrenheit)}</b><span class="word_">{says}</span></>;
}

/** A town, by its name or by two numbers of a map */
export function TownField({ value, pick, first = false, name = 'Town or city' }: { value: Place | null; pick: (p: Place) => void; first?: boolean; name?: string }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState<Place[] | null>(null);
  const [bad, setBad] = useState(false);
  const last = useRef('');
  useEffect(() => {
    last.current = text;
    setBad(false);
    if (text.trim().length < 2) return setAll(null);
    const t = setTimeout(() => void act('places', text).then((x) => { if (last.current === text) setAll(x as Place[]); }, () => { if (last.current === text) { setAll(null); setBad(true); } }), 350);
    return () => clearTimeout(t);
  }, [text]);
  const choose = (p: Place) => { setText(''); setAll(null); pick(p); };
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); if (all?.[0]) choose(all[0]); }}>
        <input class="field" data-first={first || undefined} aria-label={name} placeholder={value ? value.name : 'Your town or city'} value={text} autocomplete="off" spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} />
      </form>
      {all?.map((p) => <button key={`${p.lat} ${p.lon}`} type="button" class="spot_" onClick={() => choose(p)}>{p.name}</button>)}
      {all && !all.length && <p class="hint">No place with that name. Two numbers of a map work too, such as 6.45, 3.39.</p>}
      {bad && <p class="hint">The places couldn’t be looked up. Is there internet?</p>}
    </>
  );
}

export function PlaceField({ me, first = false }: { me: Me; first?: boolean }) {
  const pick = (place: Place | null) => void changeMe({ place });
  return (
    <div class="place_">
      <TownField value={me.place} pick={pick} first={first} />
      {me.place ? <Choice title="Temperature" value={me.fahrenheit} options={[['Celsius', false], ['Fahrenheit', true]]} pick={(fahrenheit) => void changeMe({ fahrenheit })} /> : null}
      <p class="hint">The weather doesn’t look up where you are. It asks <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a> about the place you choose, and they see your internet address, as any site does.{me.place && <> <button class="link" onClick={() => pick(null)}>Forget this place</button></>}</p>
    </div>
  );
}

export function WeatherCard({ me }: { me: Me }) {
  const w = useWeather(me.place);
  const [moving, move] = useState(false);
  useEffect(() => move(false), [me.place?.lat, me.place?.lon]);
  if (!me.place || moving) return <><header><h2>{me.place ? 'Another place' : 'Weather where?'}</h2>{moving && <button class="take" aria-label="Back" title="Back" onClick={() => move(false)}><Icon name="close" /></button>}</header><PlaceField me={me} first /></>;
  const f = me.fahrenheit;
  const [sky, says] = w ? skyOf(w.now.code) : ['cloud' as Sky, ''];
  return (
    <>
      <header><h2 class="cut">{me.place.name}</h2><button class="take" aria-label="Another place" title="Another place" onClick={() => move(true)}><Icon name="edit" /></button></header>
      {w === undefined ? <p class="wait_">Asking for the weather</p> : !w ? <p class="wait_">The weather didn’t come. Dockyard asks again when Home is opened.</p> : (
        <>
          <div class="now_"><SkyIcon sky={sky} night={!w.now.day} size={58} /><strong>{degrees(w.now.temp, f)}</strong><span><b>{says}</b>Feels like {degrees(w.now.feels, f)}</span></div>
          <ul class="days_">
            {w.days.map((d, i) => {
              const [s, word] = skyOf(d.code);
              return <li key={d.day}><span>{i === 0 ? 'Today' : new Date(`${d.day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })}</span><i title={word}><SkyIcon sky={s} size={22} /><span class="gone">{word}</span></i><b>{degrees(d.high, f)}</b><small>{degrees(d.low, f)}</small></li>;
            })}
          </ul>
          <small class="from_">Weather by <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo.com</a></small>
        </>
      )}
    </>
  );
}

// ---------- the calendar ----------

type Events = { all: Happening[]; bad: string[] };
const DAY = 86_400_000;
const hour = (t: number, h24: boolean) => new Date(t).toLocaleTimeString('en-GB', { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !h24 });
/** Whether it is on a day that begins at `from` */
const isOn = (h: Happening, from: number) => { const next = new Date(from); next.setDate(next.getDate() + 1); return h.from < next.getTime() && Math.max(h.to, h.from + 1) > from; };

function useEvents(links: string[], stamp: number, from: number, to: number): { events: Events | null; again: () => void } {
  const [events, set] = useState<Events | null>(null);
  const key = `${links.join('\n')} ${from} ${to}`;
  const last = useRef(key);
  last.current = key;
  const ask = (again = false) => void act('events', from, to, again).then((x) => { if (last.current === key) set(x as Events); });
  useEffect(() => {
    if (!links.length && !stamp) return set(null);
    ask();
    const t = setInterval(() => ask(), 16 * 60_000);
    return () => clearInterval(t);
  }, [key]);
  return { events, again: () => ask(true) };
}
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function CalendarChip({ me, now, stamp }: { me: Me; now: Date; /** Of their own calendar. 0 is that it is put away */ stamp: number }) {
  const today = midnight(now);
  const { events } = useEvents(me.calendars, stamp, today, today + DAY);
  const next = events?.all.find((h) => !h.all && h.from > now.getTime() - 5 * 60_000) ?? events?.all.find((h) => h.all);
  return (
    <>
      <span class="leaf" aria-hidden="true">{now.getDate()}</span>
      {next ? <>{!next.all && <b>{hour(next.from, me.h24)}</b>}<span class="cut next_">{next.title}</span></> : <span>{events && (me.calendars.length || events.all.length) ? 'Nothing more today' : now.toLocaleDateString('en-GB', { month: 'long' })}</span>}
    </>
  );
}

/** The links of calendars, which nobody else should have */
export function CalendarLinks({ me, bad = [] }: { me: Me; bad?: string[] }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [says, say] = useState('');
  const add = () => {
    const link = calendarFrom(text);
    if (!link) return say(text.trim() ? 'That isn’t the link of a calendar. It begins with https:// or webcal://, and often ends in .ics' : '');
    say('');
    setText('');
    setName('');
    const calendars = [...new Set([...me.calendars, link])].slice(0, LIMIT.calendars);
    void changeMe({ calendars, looks: withLook(me.looks, calendars, link, { name: name.trim(), color: freshColor(me.calendars.map((c) => lookOfLink(me.looks, c).color)) }) });
  };
  return (
    <div class="links_">
      {me.calendars.map((c) => <div key={c} class="linked"><i class="dot_" style={{ background: lookOfLink(me.looks, c).color }} /><span class="cut">{lookOfLink(me.looks, c).name}{bad.includes(c) && <small>It didn’t answer</small>}</span><button class="take" aria-label={`Remove the calendar of ${lookOfLink(me.looks, c).name}`} title="Remove" onClick={() => void changeMe({ calendars: me.calendars.filter((x) => x !== c) })}><Icon name="close" /></button></div>)}
      {me.calendars.length < LIMIT.calendars && <form onSubmit={(e) => { e.preventDefault(); add(); }}><input class="field" aria-label="Private link of a calendar" placeholder="Paste a calendar’s private link" value={text} autocomplete="off" spellcheck={false} onInput={(e) => { setText(e.currentTarget.value); say(''); }} />{text.trim() && <input class="field" aria-label="What to call it" placeholder="Call it, such as Work" maxLength={60} value={name} onInput={(e) => setName(e.currentTarget.value)} />}<button class="calm" disabled={!text.trim()}>Add</button></form>}
      {says && <p class="hint" role="alert">{says}</p>}
      <details><summary>Where is that link?</summary>
        <p><b>Google</b>Calendar settings, choose your calendar, Integrate calendar, then “Secret address in iCal format”.</p>
        <p><b>Outlook</b>Settings, Calendar, Shared calendars, Publish a calendar, then the ICS link.</p>
        <p><b>iCloud</b>Share the calendar, turn on Public Calendar, then Copy Link.</p>
        <p>Dockyard only reads it. Whoever has the link can read your calendar, so don’t give it to others.</p>
      </details>
    </div>
  );
}

export function CalendarCard({ me, now, stamp }: { me: Me; now: Date; stamp: number }) {
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [day, setDay] = useState(() => midnight(now));
  const [linking, setLinking] = useState(false);
  // Six weeks, from the Monday before the first
  const days = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - ((month.getDay() + 6) % 7) + i));
  const { events, again } = useEvents(me.calendars, stamp, days[0]!.getTime(), days[41]!.getTime() + DAY);
  const go = (by: number) => { const m = new Date(month.getFullYear(), month.getMonth() + by, 1); setMonth(m); const t = midnight(now); setDay(m.getMonth() === now.getMonth() && m.getFullYear() === now.getFullYear() ? t : m.getTime()); };
  const on = events?.all.filter((h) => isOn(h, day)) ?? [];
  const weeks = days[35]!.getMonth() === month.getMonth() ? 42 : 35;
  if (linking) return <><header><h2>Calendars from links</h2><button class="take" aria-label="Back to the month" title="Back" onClick={() => { setLinking(false); again(); }}><Icon name="close" /></button></header><CalendarLinks me={me} bad={events?.bad ?? []} /></>;
  return (
    <>
      <header>
        <h2 aria-live="polite">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <button class="take" aria-label="The month before" onClick={() => go(-1)}><Icon name="back" /></button>
        <button class="take" aria-label="The next month" onClick={() => go(1)}><Icon name="forward" /></button>
      </header>
      <div class="weeks_">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <small key={i} aria-hidden="true">{d}</small>)}
        {days.slice(0, weeks).map((d) => {
          const n = events?.all.filter((h) => isOn(h, d.getTime())).length ?? 0;
          return <button key={d.getTime()} class={`${d.getMonth() === month.getMonth() ? '' : 'other'} ${dayOf(d) === dayOf(now) ? 'today' : ''} ${d.getTime() === day ? 'on' : ''}`} aria-pressed={d.getTime() === day} aria-label={`${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${n ? `, ${n} ${n === 1 ? 'event' : 'events'}` : ''}`} onClick={() => setDay(d.getTime())}>{d.getDate()}{n > 0 && <i />}</button>;
        })}
      </div>
      {(me.calendars.length > 0 || stamp > 0) && (
        <ul class="events_" aria-label="On this day">
          {on.map((h, i) => <li key={i} class={h.to < now.getTime() && !h.all ? 'over_' : ''}><span>{h.all ? 'All day' : h.from < day ? 'Goes on' : hour(h.from, me.h24)}</span>{h.id ? <button class="evt_" aria-label={`Open ${h.title} in the calendar`} onClick={() => void act('diary', h.from, h.id)}>{h.title}{h.where && <small class="cut">{h.where}</small>}</button> : <b>{h.title}{h.where && <small class="cut">{h.where}</small>}</b>}</li>)}
          {!on.length && <li>{events ? 'Nothing on this day' : 'Asking your calendars'}</li>}
        </ul>
      )}
      <div class="row evts_">{stamp > 0 && <><button class="soft_" onClick={() => void act('diary', day, 'new')}>New event</button><button class="soft_" onClick={() => void act('diary', day)}>Open the calendar</button></>}<button class="soft_" onClick={() => setLinking(true)}>{events?.bad.length ? 'A link didn’t answer' : 'Links'}</button></div>
    </>
  );
}
