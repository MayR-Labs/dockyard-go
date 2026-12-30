import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dayOf, greeting, type Home as HomeState, HOME_PARTS, type HomePart, jotName, jotRest, LIMIT, type Me, ofDay, ownQuotes, type PhotoFrom } from '../shared/home.ts';
import type { Photo } from '../shared/photos.ts';
import { QUOTES } from '../shared/quotes.ts';
import { countdown, PHASES, type Rules } from '../shared/timer.ts';
import type { View, WorkspaceView } from '../shared/view.ts';
import { confetti } from './confetti.ts';
import { act, ago, Choice, Icon, NameField, Panel } from './parts.tsx';
import { photoOf } from './picture.ts';
import { changeHome, changeMe, useHome, useJots } from './saved.ts';
import { Tasks } from './tasks.tsx';
import type { Tool } from '../shared/model.ts';
import { Ring, useLeft } from './timer.tsx';
import { CalendarCard, CalendarChip, CalendarLinks, PlaceField, WeatherCard, WeatherChip } from './widgets.tsx';

/** The time, drawn again when the minute changes */
function useMinute(): Date {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const t = setTimeout(() => set(new Date()), 60_050 - (Date.now() % 60_000));
    return () => clearTimeout(t);
  }, [now]);
  return now;
}

const clock = (d: Date, h24: boolean) => (h24 ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`);

function Aim({ id, aim, day }: { id: string; aim: HomeState['aim']; day: string }) {
  const today = aim.day === day && aim.text ? aim : null;
  const [text, setText] = useState('');
  if (!today) {
    return (
      <form class="aim ask" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void changeHome(id, { aim: { text: text.trim(), day, done: false } }); }}>
        <input id="aim" aria-label="What matters most today?" placeholder="What matters most today?" maxLength={LIMIT.aim} value={text} autocomplete="off" onInput={(e) => setText(e.currentTarget.value)} />
      </form>
    );
  }
  return (
    <div class={`aim ${today.done ? 'done' : ''}`}>
      <button class="tick" role="checkbox" aria-checked={today.done} aria-label={today.text} onClick={(e) => { if (!today.done) confetti(e.currentTarget, true); void changeHome(id, { aim: { ...today, done: !today.done } }); }}>{today.done && <Icon name="check" />}</button>
      <strong>{today.text}</strong>
      <button class="take" aria-label="Change it" title="Change it" onClick={() => { setText(today.text); void changeHome(id, { aim: { text: '', day: '', done: false } }); }}><Icon name="edit" /></button>
    </div>
  );
}

/** Asks for the name once, and again when somebody clicks on it */
function Hello({ me, done }: { me: Me; done: () => void }) {
  const [name, setName] = useState(me.name);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const save = (x: string) => { void changeMe({ name: x.trim(), asked: true }); done(); };
  return (
    <form class="hello" onSubmit={(e) => { e.preventDefault(); save(name); }}>
      <label for="your-name">{me.name ? 'What should Dockyard call you?' : 'Hello. What’s your name?'}</label>
      <input ref={field} id="your-name" maxLength={40} value={name} autocomplete="off" spellcheck={false} onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Escape') save(me.name); }} />
      <div class="row"><button class="go" disabled={!name.trim() && !me.name}>Continue</button><button type="button" class="soft" onClick={() => save(me.name)}>{me.name ? 'Cancel' : 'Not now'}</button></div>
      <p>It is only for the greeting, and stays on this computer.</p>
    </form>
  );
}

/** How bright a photo is where the text goes, from 0 to 1. Null if it may not be read. */
function brightness(img: HTMLImageElement): number | null {
  const c = document.createElement('canvas');
  [c.width, c.height] = [24, 16];
  const draw = c.getContext('2d', { willReadFrequently: true })!;
  try {
    draw.drawImage(img, 0, 0, 24, 16);
    const px = draw.getImageData(5, 1, 14, 9).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
    return sum / (px.length / 4) / 255;
  } catch {
    return null;
  }
}

function Back({ photo }: { photo: Photo | null }) {
  const [here, setHere] = useState(false);
  if (!photo) return null;
  // The brighter the photo, the more of it is dimmed, so that white text can be read on any
  const dim = (img: HTMLImageElement) => {
    const b = photo.bright ?? brightness(img) ?? 0.6;
    img.parentElement?.style.setProperty('--dim', String(Math.max(0.1, Math.min(0.56, b * 0.76 - 0.05)).toFixed(2)));
    setHere(true);
  };
  return <img class={`back ${here ? 'here' : ''}`} src={photo.src} alt="" onLoad={(e) => dim(e.currentTarget)} />;
}

/** The photo of the day. It is there again at once when Home comes back */
function usePhoto(id: string, me: Me | undefined, skip: number | undefined, day: string): Photo | null {
  const [photo, set] = useState<Photo | null>(null);
  useEffect(() => {
    if (!me || me.photos === 'none') return set(null);
    let gone = false;
    void act('photo', id).then((p) => { if (!gone) set(p as Photo | null); });
    return () => { gone = true; };
  }, [id, me?.photos, skip, day]);
  return photo;
}

type Card = 'weather' | 'calendar' | 'tasks' | 'timer' | 'jots' | 'credit';

/** Something small that opens a card when it is asked to */
function Chip({ card, open, set, name, title, children }: { card: Card; open: Card | null; set: (c: Card | null) => void; name: string; title?: string; children: ComponentChildren }) {
  const on = open === card;
  return <button class={`chip_ ${on ? 'on' : ''}`} data-chip={card} aria-expanded={on} aria-label={name} title={title} onClick={() => set(on ? null : card)}>{children}</button>;
}

function Opened({ name, kind, children }: { name: string; kind: string; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => (box.current!.querySelector<HTMLElement>('[data-first]') ?? box.current!).focus(), []);
  return <section ref={box} class={`pane_ opened_ ${kind}`} aria-label={name} tabIndex={-1}>{children}</section>;
}

/** What is left of the round, or how long one takes */
function useRound(v: View): { left: number; part: number; says: string } {
  const left = useLeft(v.timer);
  const r = v.timer;
  const [long, setLong] = useState(25);
  useEffect(() => { if (!r) void act('pomodoro').then((x) => setLong((x as { rules: Rules }).rules.work)); }, [!r]);
  return { left, part: r ? left / r.total : 1, says: countdown(r ? left : long * 60_000) };
}
function TimerChip({ v }: { v: View }) {
  const { part, says } = useRound(v);
  return <><Ring part={part} size={17} line={2.6} /><span class="count">{says}</span></>;
}

function Round({ v, open }: { v: View; open: () => void }) {
  const { left, part, says } = useRound(v);
  const r = v.timer;
  return (
    <>
      <button class="ring_" aria-label="Pomodoro and focus mode" title="Change it" onClick={open}>
        <Ring part={part} size={150} line={6} />
        <span><strong>{says}</strong><small>{r ? PHASES[r.phase] : PHASES.work}</small></span>
      </button>
      <button class="soft" data-first onClick={() => void act('timer', 'toggle')}>{r?.ends ? 'Pause' : r && left < r.total ? 'Go on' : r ? `Start: ${PHASES[r.phase].toLowerCase()}` : 'Start a round'}</button>
    </>
  );
}

function Latest({ id, open }: { id: string; open: (jot: string) => void }) {
  const all = useJots(id);
  return (
    <div class="latest">
      <header><h2>Notes</h2><button class="take" aria-label="Write a note" title="New note" onClick={() => open('new')}><Icon name="plus" /></button></header>
      {all?.length ? [...all].sort((a, b) => b.at - a.at).slice(0, 5).map((j) => <button key={j.id} class="jot" onClick={() => open(j.id)}><b class="cut">{jotName(j)}</b><span class="cut">{jotRest(j) || ago(j.at)}</span></button>) : <button class="empty" onClick={() => open('new')}>Write something down, and find it here.</button>}
    </div>
  );
}

const many = (n: number, one: string, more: string, none: string) => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${more}`);

export function Home({ v, w, change, jots, timer }: { v: View; w: WorkspaceView; change: () => void; jots: (id: string) => void; timer: () => void }) {
  const at = useHome(w.id);
  const notes = useJots(w.id);
  const now = useMinute();
  const [naming, setNaming] = useState(false);
  const [open, setOpen] = useState<Card | null>(null);
  const day = dayOf(now);
  const photo = usePhoto(w.id, at?.me, at?.home.skip, day);
  const box = useRef<HTMLElement>(null);
  if (!at) return <section class="screen home" aria-label="Home" />;
  const { home, me } = at;
  const mine = ownQuotes(me.quotes);
  const quotes = mine.length ? mine : QUOTES;
  const [said, by] = quotes[ofDay(w.id, day, quotes.length, home.skip)]!;
  const show = Object.fromEntries(Object.entries(home.show).map(([k, on]) => [k, on && !v.off.includes(k as Tool)])) as HomeState['show'];
  const hello = naming || (show.greeting && !me.name && !me.asked);
  const left = home.tasks.filter((t) => !t.done).length;
  const shut = () => { const was = open; setOpen(null); box.current?.querySelector<HTMLElement>(`[data-chip="${was}"]`)?.focus(); };
  const chip = { open, set: setOpen };
  return (
    <section ref={box} class={`screen home ${me.photos === 'none' ? 'plain' : ''} ${open ? 'opened' : ''}`} aria-label={`Home of ${w.name}`}
      onPointerDown={(e) => { if (open && !(e.target as Element).closest('.opened_, [data-chip]')) setOpen(null); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); shut(); } }}>
      <Back key={`${w.id} ${photo?.src.slice(-40)}`} photo={photo} />
      <div class="inner">
        <div class="centre">
          {hello ? <Hello me={me} done={() => setNaming(false)} /> : (
            <>
              {show.clock && <time dateTime={now.toISOString()}>{clock(now, me.h24)}</time>}
              {show.greeting && <h1>{greeting(now.getHours())}{me.name ? <>, <button class="name_" title="Change your name" onClick={() => setNaming(true)}>{me.name}</button></> : ''}</h1>}
              {(show.clock || show.greeting) && <p class="date">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
              {show.aim && <Aim id={w.id} aim={home.aim} day={day} />}
            </>
          )}
        </div>
        {show.quote && <blockquote><p>{said}</p>{by && <footer>{by}</footer>}</blockquote>}
      </div>
      {(show.weather || show.calendar) && (
        <div class="corner_">
          <div class="chips_">
            {show.weather && <Chip card="weather" {...chip} name="Weather"><WeatherChip me={me} /></Chip>}
            {show.calendar && <Chip card="calendar" {...chip} name="Calendar"><CalendarChip me={me} now={now} /></Chip>}
          </div>
          {open === 'weather' && <Opened name="Weather" kind="sky_"><WeatherCard me={me} /></Opened>}
          {open === 'calendar' && <Opened name="Calendar" kind="month_"><CalendarCard me={me} now={now} /></Opened>}
        </div>
      )}
      {(show.tasks || show.jots || show.timer) && (
        <div class="dock">
          {open === 'tasks' && <Opened name="Tasks" kind="todo_"><Tasks id={w.id} tasks={home.tasks} /></Opened>}
          {open === 'jots' && <Opened name="Notes" kind="jots_"><Latest id={w.id} open={jots} /></Opened>}
          {open === 'timer' && <Opened name="Pomodoro" kind="round_"><Round v={v} open={timer} /></Opened>}
          <div class="chips_">
            {show.tasks && <Chip card="tasks" {...chip} name="Tasks of this workspace"><Icon name="check" /><span>{home.tasks.length && !left ? 'All done' : many(left, 'task', 'tasks', 'Tasks')}</span></Chip>}
            {show.jots && <Chip card="jots" {...chip} name="Notes of this workspace"><Icon name="note" /><span>{many(notes?.length ?? 0, 'note', 'notes', 'Notes')}</span></Chip>}
            {show.timer && <Chip card="timer" {...chip} name="Pomodoro of Home"><TimerChip v={v} /></Chip>}
          </div>
        </div>
      )}
      <div class="tools">
        {photo && (photo.by || photo.note) && <button class="icon" data-chip="credit" aria-label="Who took this photo" title="Who took this photo" aria-expanded={open === 'credit'} onClick={() => setOpen(open === 'credit' ? null : 'credit')}><Icon name="info" /></button>}
        {me.photos !== 'none' && <button class="icon" aria-label="Another photo" title="Another photo and quote" onClick={() => void changeHome(w.id, { skip: home.skip + 1 })}><Icon name="photo" /></button>}
        <button class="icon" aria-label="Change Home" title="Change Home" onClick={change}><Icon name="edit" /></button>
      </div>
      {open === 'credit' && photo && (
        <div class="credit opened_">
          {photo.note && <span>{photo.note}</span>}
          {photo.by && <a href={photo.page} target="_blank" rel="noreferrer" title="Open its page in your browser">Photo by {photo.by}, {photo.licence}</a>}
        </div>
      )}
    </section>
  );
}

function Mine() {
  const [all, setAll] = useState<{ name: string; src: string }[]>([]);
  const [says, say] = useState('');
  const load = () => act('myPhotos').then((x) => setAll(x as typeof all));
  useEffect(() => void load(), []);
  const add = async (files: File[]) => {
    let bad = 0;
    for (const f of files) {
      const ok = await photoOf(f).then((x) => act('addPhoto', x)).catch(() => false);
      if (!ok) bad++;
    }
    say(bad ? `${bad === 1 ? 'One file' : `${bad} files`} couldn’t be added. Dockyard keeps up to ${LIMIT.photos} photos.` : '');
    await load();
    void changeMe({ photos: 'mine' });
  };
  return (
    <div class="mine" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...(e.dataTransfer?.files ?? [])]); }}>
      {all.map((p) => <span key={p.name} class="shot"><img src={p.src} alt="" /><button aria-label="Remove this photo" title="Remove" onClick={() => void act('removePhoto', p.name).then(load)}><Icon name="close" /></button></span>)}
      <label class="pick"><Icon name="plus" />Add photos<input type="file" class="gone" accept="image/*" multiple onChange={(e) => { const files = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void add(files); }} /></label>
      {says && <p class="hint">{says}</p>}
    </div>
  );
}

const FROM: readonly (readonly [string, PhotoFrom])[] = [['Dockyard’s', 'dockyard'], ['Online', 'online'], ['My own', 'mine'], ['None', 'none']];
const ABOUT: Record<PhotoFrom, string> = {
  dockyard: 'Twelve landscapes that come with Dockyard, another one each day. They work offline.',
  online: 'Each day one of the best landscapes on Wikimedia Commons, with the name of who took it. Dockyard gets it from Wikimedia, who see your internet address, as any site does.',
  mine: 'Your photos stay on this computer. A smaller copy is kept, and the original isn’t touched.',
  none: 'Only the colour of your theme.',
};

export function HomePanel({ v, w, close }: { v: View; w: WorkspaceView; close: () => void }) {
  const at = useHome(w.id);
  if (!at) return null;
  const { home, me } = at;
  const toggle = (name: string, text: string, on: boolean, flip: () => void) => <button key={name} class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={flip}><span><b>{name}</b>{text && <small>{text}</small>}</span><span class="knob" /></button>;
  return (
    <Panel name="Change Home" place="right" close={close}>
      <h2>Home in {w.name}</h2>
      {toggle('Show it when this workspace opens', '', home.first, () => void changeHome(w.id, { first: !home.first }))}
      <h3>What is on it</h3>
      {(Object.entries(HOME_PARTS) as [HomePart, string][]).filter(([k]) => !v.off.includes(k as Tool)).map(([k, name]) => toggle(name, '', home.show[k], () => void changeHome(w.id, { show: { ...home.show, [k]: !home.show[k] } })))}
      <h2 style={{ marginTop: '26px' }}>Home everywhere</h2>
      <Choice<PhotoFrom> title="Photos" value={me.photos} options={FROM} pick={(photos) => void changeMe({ photos })} hint={ABOUT[me.photos]} />
      {me.photos === 'mine' && <Mine />}
      <Choice title="Clock" value={me.h24} options={[['24 hours', true], ['12 hours', false]]} pick={(h24) => void changeMe({ h24 })} />
      <label for="me-name">Your name, for the greeting</label>
      <NameField id="me-name" value={me.name} save={(name) => void changeMe({ name, asked: true })} />
      <h3>Weather</h3>
      <PlaceField me={me} />
      <h3>Calendars</h3>
      <CalendarLinks me={me} />
      <label for="me-quotes">Your own quotes</label>
      <textarea id="me-quotes" class="field quotes" maxLength={LIMIT.quotes} defaultValue={me.quotes} placeholder={'One on each line — and who said it'} onBlur={(e) => e.currentTarget.value !== me.quotes && void changeMe({ quotes: e.currentTarget.value })} />
      <p class="hint">Leave it empty for the ones that come with Dockyard.</p>
    </Panel>
  );
}
