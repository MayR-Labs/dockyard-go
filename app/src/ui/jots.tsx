import { useEffect, useRef, useState } from 'preact/hooks';
import { type Jot, LIMIT } from '../shared/home.ts';
import { newId } from '../shared/read.ts';
import type { WorkspaceView } from '../shared/view.ts';
import { ago, Panel } from './parts.tsx';
import { changeJots, useJots } from './saved.ts';

const title = (j: Jot) => j.text.trim().split('\n')[0]!.slice(0, 80) || 'Empty note';

/** Notes of a workspace, beside whatever page is open. Everything typed is kept at once. */
export function Jots({ w, close }: { w: WorkspaceView; close: () => void }) {
  const all = useJots(w.id);
  const [at, setAt] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [fresh, setFresh] = useState<Jot>(() => ({ id: newId(), text: '', at: 0 }));
  const now = all?.find((j) => j.id === at) ?? (at === fresh.id ? fresh : all?.[0] ?? fresh);
  useEffect(() => {
    const f = field.current;
    if (!f) return;
    f.focus();
    f.setSelectionRange(f.value.length, f.value.length);
    setSure(false);
  }, [now.id, all === null]);
  if (!all) return null;

  const write = (text: string) => {
    setAt(now.id);
    setSure(false);
    if (now.id === fresh.id) setFresh({ ...fresh, text });
    // The one that was changed last comes first, but not under the hand that writes
    const next = { ...now, text, at: Date.now() };
    changeJots(w.id, all.some((j) => j.id === now.id) ? all.map((j) => (j.id === now.id ? next : j)) : [next, ...all]);
  };
  const add = () => {
    const made = { id: newId(), text: '', at: 0 };
    setFresh(made);
    setAt(made.id);
  };
  const remove = () => {
    if (!sure) return setSure(true);
    changeJots(w.id, all.filter((j) => j.id !== now.id));
    add();
    setAt(null);
  };
  return (
    <Panel name="Notes" place="right jots" close={close}>
      <div class="row" style={{ justifyContent: 'space-between' }}><h2 class="cut">Notes in {w.name}</h2><button class="calm" disabled={!now.text.trim()} onClick={add}>New note</button></div>
      <textarea ref={field} data-first class="field" aria-label="Note" placeholder="Write something down" maxLength={LIMIT.jot} value={now.text} onInput={(e) => write(e.currentTarget.value)} />
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <span class="hint">{now.at ? `Kept on this computer, ${ago(now.at)}` : 'It stays on this computer.'}</span>
        {now.text && <button class={sure ? 'stop' : 'calm'} onClick={remove}>{sure ? 'Delete it for good' : 'Delete'}</button>}
      </div>
      {all.filter((j) => j.id !== now.id).sort((a, b) => b.at - a.at).map((j) => (
        <button key={j.id} class="jot" onClick={() => setAt(j.id)}><span class="grow cut">{title(j)}</span><small>{ago(j.at)}</small></button>
      ))}
    </Panel>
  );
}
