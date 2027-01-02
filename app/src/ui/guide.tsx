// The help of ⌘K in a small window of its own: what one can type, the keys, and every command there is

import { useState } from 'preact/hooks';
import { guideFor } from '../shared/guide.ts';
import type { AppView, View } from '../shared/view.ts';
import { Afloat } from './afloat.tsx';
import { Drawing, Mark } from './art.tsx';
import { commandsOf, type Doors, type Hit } from './palette.tsx';
import { act, Icon, keysFor } from './parts.tsx';

/** They are only for their names here. What one of them does is done by the window, which opens the bar with it */
const NONE = new Proxy({}, { get: () => () => {} }) as Doors;
/** Those that come with what somebody has are told of in one line */
const OWN = ['Workspace', 'Profile'];
const TITLES: Record<string, string> = { Command: 'Everything else', Focus: 'Clock and focus', Game: 'Games', calc: 'Calculator', Layout: 'Layout', Developer: 'For developers' };

export function Guide({ v, a, first, close }: { v: View; /** The app in front: some commands are about it */ a: AppView | undefined; first: string; close: () => void }) {
  const [q, setQ] = useState(first);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const has = (...all: string[]) => { const t = all.join(' ').toLowerCase(); return words.every((w) => t.includes(w)); };
  const parts = guideFor(v.off, v.engines).map((p) => ({ ...p, all: has(p.name) ? p.all : p.all.filter((x) => has(x.say, x.does, p.name)) })).filter((p) => p.all.length);
  const commands = commandsOf(v, a, NONE, () => {}).filter((h) => !OWN.includes(h.where) && has(h.name, TITLES[h.where] ?? h.where));
  const groups = [...new Set(commands.map((h) => h.where))].sort((x, y) => Number(x === 'Command') - Number(y === 'Command'));
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl ';
  const say = (text: string) => void act('floatRun', `say:${text}`);
  const sign = (h: Hit) => (!h.pic ? null : typeof h.pic === 'object' && 'art' in h.pic ? <Drawing of={h.pic.art} size={22} /> : <Mark of={typeof h.pic === 'string' ? h.pic : h.pic[0]} color={typeof h.pic === 'string' ? undefined : h.pic[1]} size={22} />);
  return (
    <Afloat name="Help of the command bar" width={820} height={640} grows close={close}>
      <div class="guide_">
        <header class="top">
          <h2>What {keysFor('palette')} can do</h2>
          <p class="lead">Type what you want, and press Enter. Click a line here to try it: it is written into the bar, and nothing happens before you press Enter.</p>
          <input class="field" type="search" aria-label="Search the help" placeholder={`Search ${commands.length + parts.reduce((n, p) => n + p.all.length, 0)} things`} value={q} maxLength={60} spellcheck={false} onInput={(e) => setQ(e.currentTarget.value)} ref={(el) => { if (el && !el.dataset.was) { el.dataset.was = '1'; el.focus(); } }} />
        </header>
        <div class="guide-list">
          {!words.length && <p class="guide-keys"><span><kbd>{keysFor('palette')}</kbd> opens it</span><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>↵</kbd> does it</span><span><kbd>{mod}↵</kbd> opens an app beside the other</span><span><kbd>Esc</kbd> closes it</span></p>}
          {parts.map((p) => (
            <section key={p.name}>
              <h3>{p.name}</h3><p>{p.text}</p>
              <div class="guide-says">{p.all.map((x) => <button key={x.say} type="button" onClick={() => say(x.say)}><code>{x.say}</code><span>{x.does}</span></button>)}</div>
            </section>
          ))}
          {groups.map((g) => (
            <section key={g}>
              <h3>{TITLES[g] ?? g}</h3>
              <div class="guide-all">{commands.filter((h) => h.where === g).map((h) => <button key={h.key} type="button" onClick={() => say(h.name)}>{sign(h)}<span>{h.name}</span></button>)}</div>
            </section>
          ))}
          {!parts.length && !groups.length && <p class="lead">Nothing here is called that. Type it in the bar itself: it also looks through your apps, notes and tasks. <button type="button" class="calm soft_" onClick={() => say(q.trim())}><Icon name="find" />Try it there</button></p>}
        </div>
      </div>
    </Afloat>
  );
}
