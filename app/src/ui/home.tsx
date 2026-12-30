import { useEffect, useRef, useState } from 'preact/hooks';
import { dayOf, greeting, type Home as HomeState, HOME_PARTS, type HomePart, LIMIT, type Me, ofDay, ownQuotes, type PhotoFrom, type Task } from '../shared/home.ts';
import type { Photo } from '../shared/photos.ts';
import { QUOTES } from '../shared/quotes.ts';
import { countdown, PHASES } from '../shared/timer.ts';
import type { View, WorkspaceView } from '../shared/view.ts';
import { act, Choice, Icon, NameField, Panel } from './parts.tsx';
import { useLeft } from './timer.tsx';
import { addTask, changeHome, changeMe, useHome } from './saved.ts';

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

function Line({ t, change, move, next }: { t: Task; change: (x: Partial<Task> | null) => void; move: (by: number) => void; next: () => void }) {
  return (
    <div class={`one ${t.done ? 'done' : ''}`} data-task={t.id}>
      <button class="tick" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={() => change({ done: !t.done })}>{t.done && <Icon name="check" />}</button>
      <textarea rows={1} aria-label={`Change ${t.text}`} maxLength={LIMIT.task} defaultValue={t.text} key={t.text}
        onBlur={(e) => { const text = e.currentTarget.value.replace(/\s+/g, ' ').trim(); if (text !== t.text) change(text ? { text } : null); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); next(); }
          if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); }
        }} />
      <button class="take" aria-label={`Delete ${t.text}`} title="Delete" onClick={() => change(null)}><Icon name="close" /></button>
    </div>
  );
}

function Tasks({ id, tasks }: { id: string; tasks: Task[] }) {
  const field = useRef<HTMLInputElement>(null);
  const drag = useRef<string | null>(null);
  const [text, setText] = useState('');
  const save = (all: Task[]) => void changeHome(id, { tasks: [...all.filter((t) => !t.done), ...all.filter((t) => t.done)] });
  const change = (t: Task) => (x: Partial<Task> | null) => save(tasks.flatMap((y) => (y.id === t.id ? (x ? [{ ...y, ...x }] : []) : [y])));
  const place = (from: string, to: number) => {
    const t = tasks.find((x) => x.id === from);
    if (t) save(tasks.filter((x) => x !== t).toSpliced(Math.max(0, to), 0, t));
  };
  const left = tasks.filter((t) => !t.done).length;
  return (
    <section class="card tasks" aria-label="Tasks">
      <header><h2>Tasks</h2><span>{tasks.length ? (left ? `${left} to do` : 'All done') : ''}</span></header>
      <ul onDragOver={(e) => drag.current && e.preventDefault()} onDrop={(e) => {
        const at = (e.target as HTMLElement).closest<HTMLElement>('[data-task]')?.dataset.task;
        if (drag.current && at && at !== drag.current) place(drag.current, tasks.findIndex((t) => t.id === at));
        drag.current = null;
      }}>
        {tasks.map((t, i) => (
          <li key={t.id} class="line">
            <span class="hold" draggable aria-hidden="true" title="Drag to move it" onDragStart={(e) => { drag.current = t.id; e.dataTransfer?.setData('text/plain', t.text); }} />
            <Line t={t} change={change(t)} move={(by) => place(t.id, i + by)} next={() => field.current?.focus()} />
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); void addTask(id, text); setText(''); }}>
        <input ref={field} class="field" aria-label="New task" placeholder="Add a task" maxLength={LIMIT.task} value={text} onInput={(e) => setText(e.currentTarget.value)} />
      </form>
      {left < tasks.length && <button class="calm" onClick={() => save(tasks.filter((t) => !t.done))}>Clear what is done</button>}
    </section>
  );
}

function Aim({ id, aim, day }: { id: string; aim: HomeState['aim']; day: string }) {
  const today = aim.day === day && aim.text ? aim : null;
  const [text, setText] = useState('');
  if (!today) {
    return (
      <form class="aim" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void changeHome(id, { aim: { text: text.trim(), day, done: false } }); }}>
        <label for="aim">What matters most today?</label>
        <input id="aim" maxLength={LIMIT.aim} value={text} autocomplete="off" onInput={(e) => setText(e.currentTarget.value)} />
      </form>
    );
  }
  return (
    <div class={`aim ${today.done ? 'done' : ''}`}>
      <span>Today</span>
      <div class="row">
        <button class="tick" role="checkbox" aria-checked={today.done} aria-label={today.text} onClick={() => void changeHome(id, { aim: { ...today, done: !today.done } })}>{today.done && <Icon name="check" />}</button>
        <strong>{today.text}</strong>
        <button class="take" aria-label="Change it" title="Change it" onClick={() => { setText(today.text); void changeHome(id, { aim: { text: '', day: '', done: false } }); }}><Icon name="edit" /></button>
      </div>
    </div>
  );
}

function Back({ id, me, skip, day }: { id: string; me: Me; skip: number; day: string }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [here, setHere] = useState(false);
  useEffect(() => {
    let gone = false;
    void act('photo', id).then((p) => { if (!gone) setPhoto(p as Photo | null); });
    return () => { gone = true; };
  }, [id, me.photos, skip, day]);
  if (me.photos === 'none' || !photo) return null;
  return (
    <>
      <img class={`back ${here ? 'here' : ''}`} src={photo.src} alt="" onLoad={() => setHere(true)} />
      <div class="credit">
        {photo.note && <span>{photo.note}</span>}
        {photo.by && <a href={photo.page} target="_blank" rel="noreferrer" title="Open its page in your browser">Photo by {photo.by}, {photo.licence}</a>}
      </div>
    </>
  );
}

function Round({ v, open }: { v: View; open: () => void }) {
  const left = useLeft(v.timer);
  const r = v.timer;
  return (
    <div class="round_">
      <button class="go" onClick={() => void act('timer', 'toggle')}>{r?.ends ? 'Pause' : r && left < r.total ? 'Go on' : r ? `Start: ${PHASES[r.phase].toLowerCase()}` : 'Start a round'}</button>
      <button class="open" onClick={open}>{r ? `${countdown(left)} left` : 'Pomodoro'}</button>
    </div>
  );
}

export function Home({ v, w, change, jots, timer, games }: { v: View; w: WorkspaceView; change: () => void; jots: () => void; timer: () => void; games: () => void }) {
  const at = useHome(w.id);
  const now = useMinute();
  if (!at) return <section class="screen home" aria-label="Home" />;
  const { home, me } = at;
  const day = dayOf(now);
  const mine = ownQuotes(me.quotes);
  const quotes = mine.length ? mine : QUOTES;
  const [said, by] = quotes[ofDay(w.id, day, quotes.length, home.skip)]!;
  const { show } = home;
  return (
    <section class={`screen home ${me.photos === 'none' ? 'plain' : ''}`} aria-label={`Home of ${w.name}`}>
      <Back key={w.id} id={w.id} me={me} skip={home.skip} day={day} />
      <div class="tools">
        {me.photos !== 'none' && <button class="icon" aria-label="Another photo" title="Another photo and quote" onClick={() => void changeHome(w.id, { skip: home.skip + 1 })}><Icon name="reload" /></button>}
        <button class="icon" aria-label="Notes" title="Notes" onClick={jots}><Icon name="note" /></button>
        <button class="icon" aria-label="Games" title="Games" onClick={games}><Icon name="game" /></button>
        <button class="icon" aria-label="Change Home" title="Change Home" onClick={change}><Icon name="edit" /></button>
      </div>
      <div class="inner">
        <div class="now">
          {show.clock && <time dateTime={now.toISOString()}>{clock(now, me.h24)}</time>}
          {show.greeting && <h1>{greeting(now.getHours())}{me.name && `, ${me.name}`}. <span>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span></h1>}
          {show.aim && <Aim id={w.id} aim={home.aim} day={day} />}
          {show.timer && <Round v={v} open={timer} />}
          {show.quote && <blockquote><p>{said}</p>{by && <footer>{by}</footer>}</blockquote>}
        </div>
        {show.tasks && <Tasks id={w.id} tasks={home.tasks} />}
      </div>
    </section>
  );
}

/** Makes a photo small enough to keep: any kind of picture that Chromium can read becomes a JPEG */
async function shrunk(file: File): Promise<string> {
  const whole = await createImageBitmap(file);
  const k = Math.min(1, 2560 / Math.max(whole.width, whole.height));
  const c = document.createElement('canvas');
  c.width = Math.round(whole.width * k);
  c.height = Math.round(whole.height * k);
  const draw = c.getContext('2d')!;
  draw.imageSmoothingQuality = 'high';
  draw.drawImage(whole, 0, 0, c.width, c.height);
  whole.close();
  return c.toDataURL('image/jpeg', 0.84);
}

function Mine() {
  const [all, setAll] = useState<{ name: string; src: string }[]>([]);
  const [says, say] = useState('');
  const load = () => act('myPhotos').then((x) => setAll(x as typeof all));
  useEffect(() => void load(), []);
  const add = async (files: File[]) => {
    let bad = 0;
    for (const f of files) {
      const ok = await shrunk(f).then((x) => act('addPhoto', x)).catch(() => false);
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

export function HomePanel({ w, close }: { w: WorkspaceView; close: () => void }) {
  const at = useHome(w.id);
  if (!at) return null;
  const { home, me } = at;
  const toggle = (name: string, text: string, on: boolean, flip: () => void) => <button key={name} class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={flip}><span><b>{name}</b>{text && <small>{text}</small>}</span><span class="knob" /></button>;
  return (
    <Panel name="Change Home" place="right" close={close}>
      <h2>Home in {w.name}</h2>
      {toggle('Show it when this workspace opens', '', home.first, () => void changeHome(w.id, { first: !home.first }))}
      <h3>What is on it</h3>
      {(Object.entries(HOME_PARTS) as [HomePart, string][]).map(([k, name]) => toggle(name, '', home.show[k], () => void changeHome(w.id, { show: { ...home.show, [k]: !home.show[k] } })))}
      <h2 style={{ marginTop: '26px' }}>Home everywhere</h2>
      <Choice<PhotoFrom> title="Photos" value={me.photos} options={FROM} pick={(photos) => void changeMe({ photos })} hint={ABOUT[me.photos]} />
      {me.photos === 'mine' && <Mine />}
      <Choice title="Clock" value={me.h24} options={[['24 hours', true], ['12 hours', false]]} pick={(h24) => void changeMe({ h24 })} />
      <label for="me-name">Your name, for the greeting</label>
      <NameField id="me-name" value={me.name} save={(name) => void changeMe({ name })} />
      <label for="me-quotes">Your own quotes</label>
      <textarea id="me-quotes" class="field quotes" maxLength={LIMIT.quotes} defaultValue={me.quotes} placeholder={'One on each line — and who said it'} onBlur={(e) => e.currentTarget.value !== me.quotes && void changeMe({ quotes: e.currentTarget.value })} />
      <p class="hint">Leave it empty for the ones that come with Dockyard.</p>
    </Panel>
  );
}
