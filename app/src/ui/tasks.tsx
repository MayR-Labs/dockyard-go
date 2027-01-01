import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { LIMIT, type Task } from '../shared/home.ts';
import { type Every, everyText, finished, isWall, remindFrom, sayAt, wallOf, type When, whenSays, withWhen } from '../shared/remind.ts';
import type { WorkspaceView } from '../shared/view.ts';
import { confetti } from './confetti.ts';
import { Clip, Clips } from './attached.tsx';
import { Icon, Panel } from './parts.tsx';
import { hostOf } from '../shared/web.ts';
import { addTask, changeHome, reader, useHome } from './saved.ts';
import { put, useSort } from './sort.ts';

/** The next full hour, for those who open it without having written a time */
const soon = (): When => { const d = new Date(); return { due: wallOf(new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1)) }; };

/** Chooses when */
function WhenForm({ was, name, keep, drop, close }: { was: When | null; name: string; keep: (w: When) => void; /** Without a time */ drop: (() => void) | null; close: () => void }) {
  const [w, setW] = useState<When>(was ?? soon());
  const first = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => first.current?.focus(), []);
  const at = (due: string) => { if (isWall(due)) setW((x) => ({ ...x, due, ...(x.rep?.startsWith('month') ? { rep: `month ${Number(due.slice(8, 10))}` as Every } : {}) })); };
  const often: [string, Every | ''][] = [['Once', ''], ...(['day', 'weekdays', 'week', w.rep?.startsWith('month') ? w.rep : `month ${Number(w.due.slice(8, 10))}`] as Every[]).map((e): [string, Every] => { const s = everyText(e, w.due); return [s[0]!.toUpperCase() + s.slice(1), e]; })];
  const set = (rep: Every | '') => setW(({ rep: _, ...x }) => (rep ? { ...x, rep } : x));
  return (
    <form class="rm-form" aria-label={`When: ${name}`} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); keep(w); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}>
      <div class="rm-two">
        <input ref={first} class="field" type="date" aria-label="Day" required value={w.due.slice(0, 10)} onInput={(e) => at(`${e.currentTarget.value}${w.due.slice(10)}`)} />
        <input class="field" type="time" aria-label="Time" required value={w.due.slice(11)} onInput={(e) => at(`${w.due.slice(0, 11)}${e.currentTarget.value.slice(0, 5)}`)} />
      </div>
      <select class="field" aria-label="Repeat" value={w.rep ?? ''} onChange={(e) => set(e.currentTarget.value as Every | '')}>{often.map(([name, v]) => <option key={v} value={v}>{name}</option>)}</select>
      <label class="rm-through"><input type="checkbox" checked={w.through === true} onChange={(e) => { const on = e.currentTarget.checked; setW(({ through: _, ...x }) => (on ? { ...x, through: true } : x)); }} />Comes through do not disturb and focus mode</label>
      <div class="row"><button class="main">Keep</button>{drop && <button type="button" class="calm" onClick={drop}>No time</button>}<button type="button" class="calm" onClick={close}>Cancel</button></div>
    </form>
  );
}

function Line({ t, when, open, change, move, next }: { when: () => void; t: Task; open: () => void; change: (x: Partial<Task> | null) => void; move: (by: number) => void; next: () => void }) {
  return (
    <div class={`one ${t.done ? 'done' : ''}`} data-task={t.id}>
      <button class="tick" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={(e) => { if (!t.done) confetti(e.currentTarget); if (!t.done && t.rep) change(finished(t, wallOf(new Date()))); else change({ done: !t.done }); }}>{t.done && <Icon name="check" />}</button>
      {t.url ? <button class="page_" title={t.url} aria-label={`Open ${t.text}`} onClick={open} onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); } }}><span>{t.text}</span><small>{hostOf(t.url)}</small></button> : <textarea rows={1} aria-label={`Change ${t.text}`} maxLength={LIMIT.task} defaultValue={t.text} key={t.text}
        onBlur={(e) => { const text = e.currentTarget.value.replace(/\s+/g, ' ').trim(); if (text !== t.text) change(text ? { text } : null); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); next(); }
          if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); }
        }} />}
      {!t.done && !t.due && <button class="take" aria-label={`Remind me of ${t.text}`} title="Remind me" onClick={when}><Icon name="bell" /></button>}
      <Clip of={`task:${t.id}`} name={t.text} />
      <button class="take" aria-label={`Delete ${t.text}`} title="Delete" onClick={() => change(null)}><Icon name="close" /></button>
    </div>
  );
}

/** The tasks of a workspace, on Home and from the bar */
export function Tasks({ id, tasks, name = 'Tasks' }: { id: string; tasks: Task[]; name?: string }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  /** What is understood of the text, unless they chose something themselves. Null is no time */
  const [mine, setMine] = useState<When | null | undefined>(undefined);
  /** The one whose time is being changed. An empty one is the new task */
  const [timing, setTiming] = useState<string | null>(null);
  const now = wallOf(new Date());
  const read = mine === null ? null : remindFrom(text, new Date());
  const when = mine === undefined ? (read?.when ?? null) : mine;
  const write = (x: string) => { setText(x); if (!x.trim()) { setMine(undefined); if (timing === '') setTiming(null); } };
  const save = (all: Task[]) => void changeHome(id, { tasks: [...all.filter((t) => !t.done), ...all.filter((t) => t.done)] });
  const change = (t: Task) => (x: Partial<Task> | null) => save(tasks.flatMap((y) => (y.id === t.id ? (x ? [{ ...y, ...x }] : []) : [y])));
  const swap = (t: Task, next: Task) => save(tasks.map((y) => (y.id === t.id ? next : y)));
  const place = (from: string, to: number) => {
    const t = tasks.find((x) => x.id === from);
    if (t) save(tasks.filter((x) => x !== t).toSpliced(Math.max(0, to), 0, t));
  };
  const left = tasks.filter((t) => !t.done).length;
  const { box, grab } = useSort<HTMLUListElement>({ flat: false, items: tasks.map((t) => t.id), drop: (id, before) => place(id, put(tasks.map((t) => t.id), id, before).indexOf(id)) });
  return (
    <section class="tasks" aria-label="Tasks">
      <header><h2 class="cut">{name}</h2><span>{tasks.length ? (left ? `${left} to do` : 'All done') : 'Nothing to do'}</span></header>
      <ul ref={box}>
        {tasks.map((t, i) => (
          <li key={t.id} class="line" data-sort={t.id}>
            <span class="hold" aria-hidden="true" title="Drag to move it" onPointerDown={grab(t.id).onPointerDown} />
            <Line t={t} when={() => setTiming(t.id)} open={() => reader.open(id, t.id)} change={change(t)} move={(by) => place(t.id, i + by)} next={() => field.current?.focus()} />
            {timing === t.id ? <WhenForm was={t.due ? { due: t.due, ...(t.rep ? { rep: t.rep } : {}), ...(t.through ? { through: true } : {}) } : null} name={t.text} close={() => setTiming(null)} drop={t.due ? () => { swap(t, withWhen(t, null)); setTiming(null); } : null} keep={(w) => { swap(t, withWhen(t, w)); setTiming(null); }} />
              : t.due && !t.done && <button class={`rm-when ${sayAt(t)! <= now ? 'late' : ''}`} aria-label={`Change when: ${t.text}, ${whenSays({ ...t, due: sayAt(t)! }, now)}`} onClick={() => setTiming(t.id)}><Icon name="bell" />{t.again ? `${whenSays({ due: t.again }, now)}, put off` : whenSays({ ...t, due: t.due }, now)}</button>}
            <Clips of={`task:${t.id}`} />
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); void addTask(id, read && when ? read.text : text, when); write(''); }}>
        <input ref={field} class="field" data-first aria-label="New task" placeholder="Add a task, such as call Ada tomorrow 9" maxLength={LIMIT.task} value={text} onInput={(e) => write(e.currentTarget.value)} />
      </form>
      {text.trim() && timing !== '' && <p class="rm-says" aria-live="polite">{when ? <><Icon name="bell" /><span class="grow">{read && <b>{read.text}</b>}{whenSays(when, now)}</span><button class="link" onClick={() => setTiming('')}>Change</button><button class="link" onClick={() => setMine(null)}>No time</button></> : <><span class="grow" /><button class="link" onClick={() => setTiming('')}>Remind me</button></>}</p>}
      {timing === '' && <WhenForm was={when} name={text} close={() => { setTiming(null); field.current?.focus(); }} drop={when ? () => { setMine(null); setTiming(null); field.current?.focus(); } : null} keep={(w) => { setMine(w); setTiming(null); field.current?.focus(); }} />}
      {left < tasks.length && <button class="calm" onClick={() => save(tasks.filter((t) => !t.done))}>Clear what is done</button>}
    </section>
  );
}

export function TasksPanel({ w, close }: { w: WorkspaceView; close: () => void }) {
  const at = useHome(w.id);
  return <Panel name="Tasks" place="right" close={close}>{at && <Tasks id={w.id} tasks={at.home.tasks} name={`Tasks in ${w.name}`} />}</Panel>;
}
