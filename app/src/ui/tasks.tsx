import { useRef, useState } from 'preact/hooks';
import { LIMIT, type Task } from '../shared/home.ts';
import type { WorkspaceView } from '../shared/view.ts';
import { confetti } from './confetti.ts';
import { Icon, Panel } from './parts.tsx';
import { hostOf } from '../shared/web.ts';
import { addTask, changeHome, reader, useHome } from './saved.ts';
import { put, useSort } from './sort.ts';

function Line({ t, open, change, move, next }: { t: Task; open: () => void; change: (x: Partial<Task> | null) => void; move: (by: number) => void; next: () => void }) {
  return (
    <div class={`one ${t.done ? 'done' : ''}`} data-task={t.id}>
      <button class="tick" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={(e) => { if (!t.done) confetti(e.currentTarget); change({ done: !t.done }); }}>{t.done && <Icon name="check" />}</button>
      {t.url ? <button class="page_" title={t.url} aria-label={`Open ${t.text}`} onClick={open} onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); } }}><span>{t.text}</span><small>{hostOf(t.url)}</small></button> : <textarea rows={1} aria-label={`Change ${t.text}`} maxLength={LIMIT.task} defaultValue={t.text} key={t.text}
        onBlur={(e) => { const text = e.currentTarget.value.replace(/\s+/g, ' ').trim(); if (text !== t.text) change(text ? { text } : null); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); next(); }
          if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); }
        }} />}
      <button class="take" aria-label={`Delete ${t.text}`} title="Delete" onClick={() => change(null)}><Icon name="close" /></button>
    </div>
  );
}

/** The tasks of a workspace, on Home and from the bar */
export function Tasks({ id, tasks, name = 'Tasks' }: { id: string; tasks: Task[]; name?: string }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const save = (all: Task[]) => void changeHome(id, { tasks: [...all.filter((t) => !t.done), ...all.filter((t) => t.done)] });
  const change = (t: Task) => (x: Partial<Task> | null) => save(tasks.flatMap((y) => (y.id === t.id ? (x ? [{ ...y, ...x }] : []) : [y])));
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
            <Line t={t} open={() => reader.open(id, t.id)} change={change(t)} move={(by) => place(t.id, i + by)} next={() => field.current?.focus()} />
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); void addTask(id, text); setText(''); }}>
        <input ref={field} class="field" data-first aria-label="New task" placeholder="Add a task" maxLength={LIMIT.task} value={text} onInput={(e) => setText(e.currentTarget.value)} />
      </form>
      {left < tasks.length && <button class="calm" onClick={() => save(tasks.filter((t) => !t.done))}>Clear what is done</button>}
    </section>
  );
}

export function TasksPanel({ w, close }: { w: WorkspaceView; close: () => void }) {
  const at = useHome(w.id);
  return <Panel name="Tasks" place="right" close={close}>{at && <Tasks id={w.id} tasks={at.home.tasks} name={`Tasks in ${w.name}`} />}</Panel>;
}
