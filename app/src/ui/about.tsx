import { useEffect, useState } from 'preact/hooks';
import { COPYRIGHT, LINKS, MLABS, PARTS } from '../shared/about.ts';
import type { View } from '../shared/view.ts';
import { act, Switch } from './parts.tsx';

const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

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

/** What Dockyard is, and who makes it */
export function About({ v, done }: { v: View; done: () => void }) {
  const [in_, set] = useState<{ electron: string; chrome: string } | null>(null);
  useEffect(() => { void act('versions').then((x) => set(x as { electron: string; chrome: string })); }, []);
  return (
    <section class="screen about" aria-label="About Dockyard">
      <div class="column">
        <div class="head">
          <img src="icon.png" alt="" width="84" height="84" />
          <div class="grow"><h1>Dockyard</h1><p>Version {v.version}{in_ && `, with Chromium ${in_.chrome.split('.')[0]}`}</p></div>
          <button class="calm" onClick={done}>Done</button>
        </div>
        <Newer n={v.news} />
        <p class="big">Every web app you work in, in one window. Sign in once for all of them, give a second account an identity of its own, and let the ones you aren’t using sleep.</p>
        <p>Dockyard is free and open source. It has no account and no server of ours, and it doesn’t track what you do. Your apps, tasks and notes are files on this computer. If you turn on sync, they are also in a database of your own, locked with your password.</p>
        <div class="links"><Out to={LINKS.site}>dockyard.mlabs.ng</Out><Out to={LINKS.code}>Source code</Out><Out to={LINKS.issues}>Report a problem</Out></div>

        <Switch title="Tell me about new versions" text="Asks GitHub once a day which version is the newest. Nothing about you is sent, and nothing is installed until you say so." on={v.news.on} set={(on) => void act('news', on)} />

        <h2>Made by MLabs</h2>
        <p>{MLABS.about}</p>
        <div class="links"><Out to={MLABS.url}>mlabs.ng</Out><Out to={`mailto:${MLABS.email}`}>{MLABS.email}</Out></div>

        <h2>Licence</h2>
        <p>{COPYRIGHT} ({MLABS.rc}). The code has the <Out to={LINKS.licence}>MIT licence</Out>: use it, change it and share it, as long as the copyright notice stays with it. The names and logos of Dockyard and MLabs aren’t part of that licence.</p>
        <p>The names and icons of the apps in the catalogue belong to their owners. Being listed doesn’t mean that they work with us or recommend Dockyard.</p>

        <h2>Inside Dockyard</h2>
        <table><tbody>{PARTS.map(([name, licence, url]) => <tr key={name}><td><Out to={url}>{name}</Out></td><td>{licence}</td></tr>)}</tbody></table>
        <p><Out to={LINKS.parts}>The whole list, with the licences</Out></p>
      </div>
    </section>
  );
}
