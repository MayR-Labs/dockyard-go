import { useState } from 'preact/hooks';
import { LIMIT, linkName } from '../shared/home.ts';
import type { AppView, View, WorkspaceView } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { Drawing } from './art.tsx';
import { confetti } from './confetti.ts';
import { act, Icon, keysFor, Panel, Tile } from './parts.tsx';
import { changeHome, reader, useHome } from './saved.ts';

/** The pages of a workspace that somebody means to read. They are tasks too, and stand among those */
export function LaterPanel({ v, w, a, close }: { v: View; w: WorkspaceView; /** The page that is in front */ a: AppView | undefined; close: () => void }) {
  const at = useHome(w.id);
  const [text, setText] = useState('');
  if (!at) return null;
  const { tasks } = at.home;
  const all = tasks.filter((t) => t.url);
  const left = all.filter((t) => !t.done);
  const read = all.filter((t) => t.done);
  const save = (next: typeof tasks) => void changeHome(w.id, { tasks: [...next.filter((t) => !t.done), ...next.filter((t) => t.done)] }, tasks);
  const line = (t: (typeof all)[number]) => (
    <li key={t.id} class="line">
      <div class={`one ${t.done ? 'done' : ''}`}>
        <button class="tick" role="checkbox" aria-checked={t.done} aria-label={`${t.text} is read`} onClick={(e) => { if (!t.done) confetti(e.currentTarget); save(tasks.map((x) => (x === t ? { ...t, done: !t.done } : x))); }}>{t.done && <Icon name="check" />}</button>
        <button class="page_" title={t.url} aria-label={`Open ${t.text}`} onClick={() => reader.open(w.id, t.id)}><span>{t.text}</span><small>{hostOf(t.url!)}{v.reads.some((r) => r.task === t.id) ? ', open in a tab' : ''}</small></button>
        <button class="take" aria-label={`Delete ${t.text}`} title="Delete" onClick={() => save(tasks.filter((x) => x !== t))}><Icon name="close" /></button>
      </div>
    </li>
  );
  const here = a && /^https?:/.test(a.address) && !left.some((t) => t.url === a.address) ? a : null;
  return (
    <Panel name="Read later" place="right later" close={close}>
      <h2>Read later in {w.name}</h2>
      <p class="lead">Each one opens in a tab of its own. Mark it as read there, and it is off your list.</p>
      {here && <button class="this_" aria-label="Keep this page" onClick={() => void act('readLater', here.id)}><Tile app={here} size={30} /><span class="grow" style={{ minWidth: 0 }}><b>Keep this page</b><small class="cut">{linkName(here.address)}</small></span><span class="where">{keysFor('later')}</span></button>}
      <section class="tasks" aria-label="Pages to read">
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) void act('addLater', w.id, text.trim()).then((ok) => { if (ok) setText(''); }); }}>
          <input class="field" data-first aria-label="Address of a page to read" placeholder="Paste a link" maxLength={LIMIT.url} spellcheck={false} value={text} onInput={(e) => setText(e.currentTarget.value)} />
        </form>
        {left.length ? <ul>{left.map(line)}</ul> : <div class="none_"><Drawing of="later" size={64} /><p>{read.length ? 'You have read it all.' : 'Nothing to read yet. Right-click a link in any app to keep it here.'}</p></div>}
        {read.length > 0 && <><h3>Read</h3><ul>{read.map(line)}</ul><button class="calm" onClick={() => save(tasks.filter((t) => !t.url || !t.done))}>Clear what is read</button></>}
      </section>
      <p class="hint">A page of a site that you have as an app is opened with its login. All others share one of their own. <button class="link" onClick={() => void act('clearReads')}>Clear what they kept</button></p>
    </Panel>
  );
}
