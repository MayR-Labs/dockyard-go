import { useEffect, useRef, useState } from 'preact/hooks';
import { COPYRIGHT, feedback, LINKS, MLABS, PARTS } from '../shared/about.ts';
import { ASKED, FEATURES, finds, FIRST_KEYS, HOWTOS } from '../shared/help.ts';
import { type KeyId, KEYS } from '../shared/keys.ts';
import type { Tool } from '../shared/model.ts';
import type { Command, View } from '../shared/view.ts';
import { type Art, Drawing, Mark, type Sign } from './art.tsx';
import { act, Keys, Switch } from './parts.tsx';

export const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

/** Whether there is a newer one, and the way to it */
function Newer({ n }: { n: View['news'] }) {
  if (!n.version) return (
    <div class="now_" role="status">
      <p>{n.step === 'asking' ? 'Asking GitHub' : n.trouble ?? (n.asked ? `This is the newest version. Checked ${new Date(n.asked).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}` : 'Is there a newer version?')}</p>
      <button class="calm soft_" disabled={n.step === 'asking'} onClick={() => void act('askNews')}>Check for updates</button>
    </div>
  );
  const busy = n.step === 'getting' || n.step === 'making';
  const says = n.step === 'getting' ? 'Getting it. You can go on working.' : n.step === 'making' ? (n.part === null ? 'Putting it together. You can go on working.' : 'Getting its new engine. You can go on working.') : n.step === 'ready' ? 'Dockyard closes for a few seconds and opens again as the new version. A call would end.' : 'Your apps and logins stay as they are.';
  return (
    <div class="warn_ news_" role="status">
      <b>Dockyard {n.version} is {n.step === 'ready' ? 'ready' : 'out'}</b>
      {n.trouble && <p class="bad_">{n.trouble}</p>}
      {n.able ? <p>{says} <Out to={LINKS.news}>What is new</Out></p> : <p>Type <code>dockyard update</code> in a terminal, and then open Dockyard again. Your apps and logins stay. <Out to={LINKS.news}>What is new</Out></p>}
      {n.able && busy && <progress aria-label="How far it is" max={100} {...(n.part === null ? {} : { value: n.part })} />}
      {n.able && !busy && <div class="row end">{n.step === 'ready' ? <button class="main" onClick={() => void act('updateNow')}>Restart now</button> : <button class="main" disabled={n.step === 'asking'} onClick={() => void act('update')}>{n.step === 'failed' ? 'Try again' : 'Update now'}</button>}</div>}
      {n.step === 'failed' && <p>If it doesn’t work, <code>dockyard update</code> in a terminal says another way.</p>}
    </div>
  );
}

/** A text with the keys of its shortcuts in it */
const Told = ({ children }: { children: string }) => <>{children.split(/\{(\w+)\}/).map((x, i) => (i % 2 ? <Keys key={i} id={x as KeyId} /> : x))}</>;

const PLACES = [['What it does', 'does'], ['How to', 'howto'], ['Questions', 'asked'], ['Shortcuts', 'keys'], ['MLabs', 'mlabs'], ['Licence', 'licence']] as const;

function Feature({ f, go }: { f: (typeof FEATURES)[number][2][number]; go: (c: Command) => void }) {
  const face = f.art ? <Drawing of={f.art as Art} size={44} /> : <Mark of={f.sign as Sign} size={44} />;
  const says = <><b>{f.name}</b><span>{f.what}</span></>;
  const { open } = f;
  return open ? <button class="can_" onClick={() => go(open)}>{face}<span class="tells_">{says}<em>Open</em></span></button> : <div class="can_">{face}<span class="tells_">{says}</span></div>;
}

/** What Dockyard is, what it can do and how, and who makes it */
export function About({ v, done, go }: { v: View; done: () => void; /** Opens what a card or a line is about */ go: (c: Command) => void }) {
  const [in_, set] = useState<{ electron: string; chrome: string } | null>(null);
  const [q, setQ] = useState('');
  const [here, setHere] = useState<string>('does');
  const box = useRef<HTMLElement>(null);
  useEffect(() => { void act('versions').then((x) => set(x as { electron: string; chrome: string })); }, []);
  const jump = (id: string) => box.current?.querySelector(`#about-${id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const scrolled = () => {
    const b = box.current!;
    const end = b.scrollTop + b.clientHeight > b.scrollHeight - 8;
    const past = PLACES.filter(([, id]) => (b.querySelector(`#about-${id}`)?.getBoundingClientRect().top ?? 1e9) < b.getBoundingClientRect().top + 150);
    setHere(end ? 'licence' : past.at(-1)?.[1] ?? 'does');
  };
  const typed = q.trim();
  const hows = HOWTOS.filter((h) => finds(typed, h.q, ...h.steps));
  const asked = ASKED.filter((x) => finds(typed, x.q, x.a));
  return (
    <section class="screen about" aria-label="About Dockyard" ref={box} onScroll={scrolled}>
      <div class="hero_">
        <div class="wide_">
          <img src="icon.png" alt="" width="104" height="104" />
          <div class="grow">
            <h1>Dockyard</h1>
            <p class="big">Every web app you work in, in one window. Sign in once for all of them, and let the ones you aren’t using sleep.</p>
            <p class="which_">Version {v.version}{in_ && `, with Chromium ${in_.chrome.split('.')[0]}`}. Free and open source.</p>
            <div class="links"><Out to={LINKS.site}>dockyard.mlabs.ng</Out><Out to={LINKS.code}>Source code</Out><Out to={feedback('problem', v.version, v.platform)}>Report a problem</Out><Out to={feedback('review', v.version, v.platform)}>Leave a review</Out></div>
          </div>
        </div>
      </div>
      <nav class="places_" aria-label="On this page"><div class="wide_">{PLACES.map(([name, id]) => <button key={id} class={here === id ? 'on' : ''} {...(here === id ? { 'aria-current': 'true' as const } : {})} onClick={() => jump(id)}>{name}</button>)}<span class="grow" /><button class="done_" onClick={done}>Done</button></div></nav>

      <div class="wide_">
        <div class="news2_">
          <Newer n={v.news} />
          <Switch title="Tell me about new versions" text="Asks GitHub once a day which version is the newest. Nothing about you is sent, and nothing is installed until you say so." on={v.news.on} set={(on) => void act('news', on)} />
        </div>

        <section id="about-does">
          <h2>What it does</h2>
          {FEATURES.map(([name, what, all]) => {
            const some = all.filter((f) => !f.tool || !v.off.includes(f.tool));
            return some.length > 0 && <div key={name}><h3>{name}</h3><p class="under_">{what}</p><div class="deck_">{some.map((f) => <Feature key={f.name} f={f} go={go} />)}</div></div>;
          })}
        </section>

        <section id="about-howto">
          <h2>How to</h2>
          <input class="field seek_" type="search" value={q} placeholder="Find an answer: two accounts, timer, sync" aria-label="Find a how-to or a question" onInput={(e) => setQ(e.currentTarget.value)} />
          {hows.map((h) => (
            <details key={h.q} class="fold_" open={typed !== '' && hows.length + asked.length < 4}>
              <summary>{h.q}</summary>
              <ol>{h.steps.map((s) => <li key={s}><Told>{s}</Told></li>)}</ol>
              {h.go && <button class="soft_ calm" onClick={() => go(h.go![1])}>{h.go[0]}</button>}
            </details>
          ))}
          {!hows.length && <p class="under_" role="status">{asked.length ? 'No how-to about that. There is an answer under Questions.' : 'Nothing about that. Try another word, or ask us.'}</p>}
        </section>

        <section id="about-asked">
          <h2>Questions</h2>
          {asked.map((x) => <details key={x.q} class="fold_" open={typed !== '' && hows.length + asked.length < 4}><summary>{x.q}</summary><p>{x.a}</p></details>)}
          {!asked.length && <p class="under_">No question about “{typed}”.</p>}
          <p class="under_">Another question, or an idea? <Out to={feedback('problem', v.version, v.platform)}>Tell us</Out>, or write to <Out to={`mailto:${MLABS.email}`}>{MLABS.email}</Out>.</p>
        </section>

        <section id="about-keys">
          <h2>Shortcuts to learn first</h2>
          <div class="keylist">{FIRST_KEYS.filter((k) => !v.off.includes(k as Tool)).map((k) => <div key={k} class="keyline"><span>{KEYS[k][1] === 'This list' ? 'All the shortcuts' : KEYS[k][1]}</span><Keys id={k} /></div>)}</div>
          <button class="soft_ calm" onClick={() => go('shortcuts')}>See all of them</button>
        </section>

        <section id="about-mlabs" class="maker_">
          <h2>Made by MLabs</h2>
          <p class="big">{MLABS.about}</p>
          <p>Dockyard is one of the things that we give away. It has no account and no server of ours, and it doesn’t track what you do. Your apps, tasks and notes are files on this computer. If you turn on sync, they are also in a database of your own, locked with your password.</p>
          <div class="links"><Out to={MLABS.url}>mlabs.ng</Out><Out to={`mailto:${MLABS.email}`}>{MLABS.email}</Out><Out to={LINKS.code}>Help to build it</Out></div>
        </section>

        <section id="about-licence">
          <h2>Licence</h2>
          <p>{COPYRIGHT} ({MLABS.rc}). The code has the <Out to={LINKS.licence}>MIT licence</Out>: use it, change it and share it, as long as the copyright notice stays with it. The names and logos of Dockyard and MLabs aren’t part of that licence.</p>
          <p>The names and icons of the apps in the catalogue belong to their owners. Being listed doesn’t mean that they work with us or recommend Dockyard.</p>
          <details class="fold_"><summary>What others made that is inside</summary>
            <table><tbody>{PARTS.map(([name, licence, url]) => <tr key={name}><td><Out to={url}>{name}</Out></td><td>{licence}</td></tr>)}</tbody></table>
            <p><Out to={LINKS.parts}>The whole list, with the licences</Out></p>
          </details>
        </section>
      </div>
    </section>
  );
}
