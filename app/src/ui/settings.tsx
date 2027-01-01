// The settings of Dockyard, each kind on a page of its own. What is chosen in a panel opens over them

import type { ComponentChildren } from 'preact';
import type { Command, View } from '../shared/view.ts';
import { type Art, Drawing } from './art.tsx';
import { act, Icon, Switch } from './parts.tsx';
import { ProfilesScreen, Tie, YouScreen } from './people.tsx';
import { needsYou, TITLES } from './sync.tsx';
import { Whole } from './whole.tsx';

export const PREFS = { you: 'You', profiles: 'Profiles', look: 'Look', apps: 'Apps', browser: 'Browser', sync: 'Sync and backup', help: 'Help and updates' } as const;
export type Prefs = keyof typeof PREFS;

/** Something that opens, with a word on what it is for */
const Door = ({ art, name, text, go }: { art: Art; name: string; text: string; go: () => void }) => <button class="tie_ door_" aria-label={name} onClick={go}><Drawing of={art} size={40} /><span class="grow"><b>{name}</b><small>{text}</small></span><Icon name="forward" /></button>;
const Page = ({ of, art, text, close, children }: { of: Prefs; art: Art; text: string; close: () => void; children: ComponentChildren }) => <Whole name={PREFS[of]} art={art} text={text} close={close}>{children}</Whole>;

const KINDS = { postgres: 'PostgreSQL', mysql: 'MySQL', mongo: 'MongoDB' } as const;

export function SettingsScreen({ v, at, go, run, close, about }: { v: View; at: Prefs; go: (to: Prefs) => void; run: (c: Command) => void; close: () => void; about: () => void }) {
  const { sync, look } = { sync: v.sync, look: v.profile.look };
  const synced = sync.state !== 'off';
  const has = (t: View['off'][number]) => !v.off.includes(t);
  return (
    <div class="prefs_">
      <nav aria-label="Settings">
        <h2>Settings</h2>
        {(Object.keys(PREFS) as Prefs[]).map((p) => <button key={p} class={p === at ? 'on' : ''} aria-current={p === at ? 'page' : undefined} onClick={() => go(p)}>{PREFS[p]}{((p === 'sync' && needsYou(sync)) || (p === 'help' && v.news.version)) && <span class="dot" />}</button>)}
      </nav>
      {at === 'you' ? <YouScreen v={v} run={run} close={close} /> : at === 'profiles' ? <ProfilesScreen v={v} run={run} close={close} /> : at === 'look' ? (
        <Page of="look" art="theme" text={`How ${v.profile.name} looks. Each profile has its own.`} close={close}>
          <div class="ties_">
            <Door art="theme" name="Theme" text={`Colours, and ${look.mode === 'system' ? 'light or dark as your computer is' : look.mode}`} go={() => run('theme')} />
            <Door art="layout" name="Layout" text="Where your apps are, how large their icons are, and the bar above a page" go={() => run('layout')} />
            <Door art="catalogue" name="Top bar and tools" text="What is in the bar, in which order, and the tools that you don’t need at all" go={() => run('bar')} />
          </div>
        </Page>
      ) : at === 'apps' ? (
        <Page of="apps" art="catalogue" text="How your apps behave, in all your profiles on this computer." close={close}>
          <h2>Sleep</h2>
          <p class="lead">An app that you don’t look at is closed after a while and gives its memory back. How long that takes is in the settings of each app.</p>
          <Switch title="Always wake apps when I open them" text={v.wakes ? 'An app that sleeps wakes as soon as you open it.' : 'An app that sleeps says so when you open it, with a button to wake it.'} on={v.wakes} set={(on) => void act('wakes', on)} />
          <button class="calm soft_" onClick={() => void act('sleepIdle')}>Sleep apps not in view now</button>
          <h2>Notifications</h2>
          <Switch title="Do not disturb" text="Nothing pops up. What apps send you is still under the bell." on={v.dnd} set={(on) => void act('dnd', on)} />
          <h2>For developers</h2>
          <Switch title="Developer mode" text="A bar above each page with screen sizes, the inspector, and more." on={v.dev} set={(on) => void act('dev', on)} />
        </Page>
      ) : at === 'browser' ? (
        <Page of="browser" art="tabs" text="Pages, links, and what sites may do." close={close}>
          <div class="ties_">
            {has('tabs') && <Door art="tabs" name="Browser tabs" text="Where links open, what searches, and how long a tab stays" go={() => run('browse')} />}
            {has('tabs') && <Door art="home" name="Default browser" text={v.links.is ? 'Links of other apps come to Dockyard' : 'Let links of other apps come to Dockyard, and be warned about dangerous sites'} go={() => run('links')} />}
            <Door art="pass" name="Site permissions" text="Who may use your camera, know where you are, or notify you" go={() => run('allowed')} />
            {has('ads') && <Door art="ads" name="Ad blocking" text={v.ads.on ? 'On' : 'Off'} go={() => run('ads')} />}
          </div>
        </Page>
      ) : at === 'sync' ? (
        <Page of="sync" art="convert" text="The same Dockyard elsewhere, and a copy for a bad day." close={close}>
          <div class="ties_">
            <Tie art="convert" name="Sync, with a database" on={synced && !needsYou(sync)} word={needsYou(sync) ? 'Look at it' : synced ? 'Manage' : 'Connect'} text={synced ? `${sync.kind ? KINDS[sync.kind] : 'Database'}${sync.place ? ` at ${sync.place}` : ''}. ${TITLES[sync.state]}` : 'The same Dockyard on all your computers, through a database that is yours. MLabs has no part in it, and never sees what goes through it'} go={() => run('sync')} />
            <Door art="catalogue" name="Backup" text={v.weekly.on ? 'Made by itself each week. Make one now, or bring one back' : 'One file with everything in it, now or each week'} go={() => run('backup')} />
          </div>
          <h2>Workspaces</h2>
          <div class="ties_">
            <Door art="mail" name="Share this workspace" text="Its apps as a file or a link, without your logins" go={() => run('share')} />
            <Door art="later" name="Open a shared workspace" text="One that somebody gave you" go={() => run('shared')} />
          </div>
        </Page>
      ) : (
        <Page of="help" art="notifications" text={`This is Dockyard ${v.version}.`} close={close}>
          <div class="ties_">
            <Door art="typing" name="Keyboard shortcuts" text="All of them, with a search" go={() => run('shortcuts')} />
            <Door art="timer" name="Check for updates" text={v.news.version ? `Dockyard ${v.news.version} is ${v.news.step === 'ready' ? 'ready' : 'out'}` : 'Ask now whether there is a newer one'} go={() => { void act('askNews'); about(); }} />
            <Door art="home" name="About Dockyard and MLabs" text="What it can do, answers to questions, and who makes it" go={about} />
          </div>
        </Page>
      )}
    </div>
  );
}
