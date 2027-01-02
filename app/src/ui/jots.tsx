import { useEffect, useRef, useState } from 'preact/hooks';
import { type Jot, jotName, jotRest, LIMIT } from '../shared/home.ts';
import { newId } from '../shared/read.ts';
import { Clip, Clips } from './attached.tsx';
import { ago, Icon } from './parts.tsx';
import { Afloat } from './afloat.tsx';
import { changeJots, useJots } from './saved.ts';
import { NoteTasks } from './aitasks.tsx';

const made = (): Jot => ({ id: newId(), title: '', text: '', at: Date.now() });
const blank = (j: Jot) => !j.title.trim() && !j.text.trim();

/** The notes of a workspace: all of them on the left, the open one on the right. Everything typed is kept at once. */
export function Jots({ w, first, close }: { w: { id: string; name: string }; /** The one to open, or a new one */ first: string | 'new' | null; close: () => void }) {
  const kept = useJots(w.id);
  const [at, setAt] = useState<string | null>(first === 'new' ? null : first);
  // One that was only just made isn't kept until something is in it
  const [fresh, setFresh] = useState<Jot | null>(first === 'new' ? made : null);
  const [q, setQ] = useState('');
  const [gone, setGone] = useState<Jot | null>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const all = [...(kept ?? [])].sort((a, b) => b.at - a.at);
  const now = fresh ?? all.find((j) => j.id === at) ?? all[0] ?? null;
  useEffect(() => {
    const f = body.current;
    if (!f) return;
    f.focus();
    f.setSelectionRange(f.value.length, f.value.length);
  }, [now?.id]);
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => setGone(null), 8000);
    return () => clearTimeout(t);
  }, [gone]);
  if (!kept) return null;

  const write = (change: Partial<Jot>) => {
    if (!now) return;
    const next = { ...now, ...change, at: Date.now() };
    setAt(next.id);
    if (kept.some((j) => j.id === next.id)) return changeJots(w.id, kept.map((j) => (j.id === next.id ? next : j)));
    if (blank(next)) return setFresh(next);
    setFresh(null);
    changeJots(w.id, [next, ...kept]);
  };
  const add = () => { setQ(''); setFresh(made()); };
  const open = (id: string) => { setFresh(null); setAt(id); };
  const remove = (j: Jot) => {
    if (fresh?.id === j.id) return setFresh(null);
    const next = all[all.indexOf(j) + 1] ?? all[all.indexOf(j) - 1];
    if (now?.id === j.id) setAt(next?.id ?? null);
    changeJots(w.id, kept.filter((x) => x.id !== j.id));
    setGone(j);
  };
  const words = q.trim().toLowerCase();
  const shown = [...(fresh ? [fresh] : []), ...all].filter((j) => !words || `${j.title} ${j.text}`.toLowerCase().includes(words));
  return (
    <Afloat name="Notes" width={920} height={600} close={close}>
      <div class="notes">
        <aside>
          <div class="top"><h1>Notes</h1><small class="cut">{w.name}</small></div>
          <button class="main" onClick={add}><Icon name="plus" />New note</button>
          {all.length > 3 && <label class="look_"><Icon name="find" /><input aria-label="Search the notes" placeholder="Search" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label>}
          <ul>
            {shown.map((j) => (
              <li key={j.id} class={j.id === now?.id ? 'on' : ''}>
                <button class="open_" aria-current={j.id === now?.id} onClick={() => open(j.id)}><b class="cut">{jotName(j)}</b><span class="cut">{jotRest(j) || 'Nothing more in it'}</span><small>{ago(j.at)}</small></button>
                <button class="take" aria-label={`Delete ${jotName(j)}`} title="Delete" onClick={() => remove(j)}><Icon name="bin" /></button>
              </li>
            ))}
          </ul>
          {words && !shown.length && <p class="hint">No note has “{q.trim()}” in it.</p>}
          {gone && <div class="undo" role="status"><span class="cut">Deleted “{jotName(gone)}”</span><button onClick={() => { changeJots(w.id, [gone, ...kept]); setFresh(null); setAt(gone.id); setGone(null); }}>Bring it back</button></div>}
        </aside>
        {now ? (
          <article key={now.id}>
            <div class="top" />
            <input class="title" aria-label="Title" placeholder="Title" maxLength={LIMIT.title} value={now.title} onInput={(e) => write({ title: e.currentTarget.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); body.current?.focus(); } }} />
            <textarea ref={body} aria-label="Note" placeholder="Write something down" maxLength={LIMIT.jot} value={now.text} onInput={(e) => write({ text: e.currentTarget.value })} />
            {!fresh && <Clips of={`jot:${now.id}`} />}
            <footer>{!fresh && <Clip of={`jot:${now.id}`} name={jotName(now)}>Attach a file</Clip>}<NoteTasks key={now.id} text={now.text} workspace={w.id} /><span>{fresh ? 'It is kept as soon as you type' : `Kept on this computer, changed ${ago(now.at)}`}</span></footer>
          </article>
        ) : (
          <article class="none_"><div class="top" /><h2>No notes in {w.name} yet</h2><p>Each workspace has its own. They stay on this computer.</p><button class="main" onClick={add}>Write the first one</button></article>
        )}
      </div>
    </Afloat>
  );
}
