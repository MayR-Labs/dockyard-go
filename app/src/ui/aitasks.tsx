import { useEffect, useState } from 'preact/hooks';
import { tasksFrom } from '../shared/aijobs.ts';
import { wallOf, type Wall, whenSays } from '../shared/remind.ts';
import { Box, Spark, useAi, useRun } from './aibox.tsx';
import { addTask } from './saved.ts';

interface Found { text: string; when: Wall | null; on: boolean }
/** Under a note: what has to be done in it, to choose from. Nothing is added without a click */
export function NoteTasks({ text, workspace }: { text: string; workspace: string }) {
  const v = useAi();
  const [found, setFound] = useState<Found[] | null>(null);
  const [said, say] = useState('');
  const r = useRun(v, (answer, j) => {
    const all = j.do === 'tasks' ? tasksFrom(answer, j.now) : null;
    if (!all) say('It didn’t answer with a list. Try again, or choose a larger model.');
    setFound(all?.map((t) => ({ ...t, on: true })) ?? null);
  });
  useEffect(() => { if (!said) return; const t = setTimeout(() => say(''), 7000); return () => clearTimeout(t); }, [said]);
  if (!v) return null;
  const now = wallOf(new Date());
  const shut = () => { setFound(null); r.clear(); };
  const picked = found?.filter((t) => t.on) ?? [];
  const add = async () => { for (const t of picked) await addTask(workspace, t.text, t.when ? { due: t.when } : null); say(picked.length === 1 ? 'The task is on your list.' : `${picked.length} tasks are on your list.`); shut(); };
  return <>
    {r.job ? (
      <div class="ai-under">
        <Box r={r} v={v} show={false} wait="Looking for tasks">
          {found && (found.length ? <>
            <ul class="ai-picks" aria-label="Tasks in this note">{found.map((t, i) => <li key={t.text}><label><input type="checkbox" checked={t.on} onChange={(e) => setFound(found.map((x, n) => (n === i ? { ...x, on: e.currentTarget.checked } : x)))} /><span>{t.text}{t.when && <small>{whenSays({ due: t.when }, now)}</small>}</span></label></li>)}</ul>
            <div class="ai-row"><button class="calm" onClick={shut}>Cancel</button><button class="main" disabled={!picked.length} onClick={() => void add()}>{picked.length === 1 ? 'Add 1 task' : `Add ${picked.length} tasks`}</button></div>
          </> : <p>There is nothing to do in this note.</p>)}
        </Box>
        {!r.busy && !r.first && !found?.length && <div class="ai-row"><button class="calm" onClick={shut}>Close</button></div>}
      </div>
    ) : <button class="ai-link ai-go" disabled={!text.trim()} onClick={() => r.start({ do: 'tasks', text: text.slice(0, 20_000), now })}><Spark size={15} />Find the tasks in it</button>}
    {said && <span role="status">{said}</span>}
  </>;
}
