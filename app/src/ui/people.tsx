// Two screens: the profiles, and the person that all of them belong to

import { useState } from 'preact/hooks';
import type { Command, ProfileLine, View } from '../shared/view.ts';
import { type Art, Drawing } from './art.tsx';
import { Face, FaceField } from './identity.tsx';
import { act, Icon, NameField, Switch } from './parts.tsx';
import { many } from './safe.tsx';
import { changeMe, useMe } from './saved.ts';
import { TITLES } from './sync.tsx';
import { Whole } from './whole.tsx';

function Card({ v, p, run }: { v: View; p: ProfileLine; run: (c: Command) => void }) {
  const here = p.id === v.profile.id;
  const [open, setOpen] = useState(here);
  const id = `is-${p.id}`;
  return (
    <section class={`prof_ ${open ? 'on' : ''}`} aria-label={p.name}>
      <div class="profile" style={{ background: p.paint, color: p.on }}>
        <button class="go" onClick={() => void act('openProfile', p.id)}>
          <Face of={{ name: p.name, color: '#fff', art: p.art }} on={p.solid} size={48} />
          <span class="grow"><b class="cut">{p.name}</b><small class="cut">{p.locked ? 'Locked' : p.workspaces.join(', ')}</small></span>
          <small>{p.badge ? `${p.badge} new` : here ? 'This window' : p.isOpen ? 'Open' : 'Closed'}</small>
        </button>
        <button class="edit" aria-label={`Manage ${p.name}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Icon name={open ? 'up' : 'down'} /></button>
      </div>
      {open && <div class="more_" id={id}>
        {p.locked ? <p class="hint">Open its window and unlock it, and you can change it here.</p> : <>
          <label for={`m-${p.id}`}>Name</label>
          <NameField id={`m-${p.id}`} value={p.name} save={(n) => void act('renameProfile', p.id, n)} />
          <h3>Picture</h3>
          <FaceField of={{ name: p.name, color: p.solid, art: p.art }} set={(art) => void act('faceOf', p.id, art)} />
          {here ? <div class="doors_">
            <button onClick={() => run('identities')}><b>Identities</b><small>{v.identities.length === 1 ? 'One login for everything' : `${v.identities.length} logins`}</small></button>
            <button onClick={() => run('padlock')}><b>Lock</b><small>{v.lock.on ? `On, with a ${v.lock.pin ? 'PIN' : 'password'}` : 'Off'}</small></button>
            <button onClick={() => run('theme')}><b>Theme</b><small>Colours, light or dark</small></button>
            <button onClick={() => run('layout')}><b>Layout</b><small>Where your apps are</small></button>
          </div> : <p class="hint">Its lock, identities and colours are changed in its own window.</p>}
          <div class="row wrap">
            {!here && <button class="calm soft_" onClick={() => void act('openProfile', p.id)}>{p.isOpen ? 'Go to its window' : 'Open it'}</button>}
            <button class="stop" disabled={v.profiles.length === 1} onClick={() => void act('removeProfile', p.id)}>Delete {p.name}</button>
          </div>
          {v.profiles.length === 1 && <p class="hint">There is always one profile. Make another one first, and you can delete this one.</p>}
        </>}
      </div>}
    </section>
  );
}

export function ProfilesScreen({ v, run, close }: { v: View; run: (c: Command) => void; close: () => void }) {
  return (
    <Whole name="Profiles" art="layout" text="Each has its own window, workspaces, logins and colour." close={close}>
      <div class="row wrap top_"><button class="main" data-first onClick={() => void act('newProfile')}>New profile</button><button class="calm soft_" onClick={() => run('you')}>You and your connections</button></div>
      <div class="profs_">{v.profiles.map((p) => <Card key={p.id} v={v} p={p} run={run} />)}</div>
    </Whole>
  );
}

/** One thing that belongs to the person, and how it is */
function Tie({ art, name, text, on, word, go }: { art: Art; name: string; text: string; /** It is set up */ on: boolean; word: string; go: () => void }) {
  return <div class="tie_"><Drawing of={art} size={40} /><span class="grow"><b>{name}</b><small>{text}</small></span><button class={on ? 'calm soft_' : 'main'} aria-label={`${word}: ${name}`} onClick={go}>{word}</button></div>;
}

const KINDS = { postgres: 'PostgreSQL', mysql: 'MySQL', mongo: 'MongoDB' } as const;

export function YouScreen({ v, run, close }: { v: View; run: (c: Command) => void; close: () => void }) {
  const me = useMe();
  const { sync, pass } = v;
  const synced = sync.state !== 'off';
  return (
    <Whole name="You" title={me?.name ? `Hello, ${me.name}` : 'You'} art="home" text="What belongs to you, and not to one profile. It is the same in all of them." close={close}>
      <h2>About you</h2>
      <label for="my-name">What Dockyard calls you</label>
      <NameField id="my-name" value={me?.name ?? ''} placeholder="Your first name" save={(name) => void changeMe({ name, asked: true })} />
      <Switch title="24-hour clock" text="15:30 in place of 3:30 PM, on Home." on={me?.h24 ?? false} set={(h24) => void changeMe({ h24 })} />
      <h2>Connections</h2>
      <p class="lead">Services of your own that Dockyard works with. MLabs has no part in them, and never sees what goes through them.</p>
      <div class="ties_">
        <Tie art="convert" name="Database, for sync" on={synced} word={synced ? 'Manage' : 'Connect'} text={synced ? `${sync.kind ? KINDS[sync.kind] : 'Database'}${sync.place ? ` at ${sync.place}` : ''}. ${TITLES[sync.state]}` : 'The same Dockyard on all your computers, through a database that is yours'} go={() => run('sync')} />
        {!v.off.includes('bills') && <Tie art="mail" name="Email" on={v.mail.senders.length > 0} word={v.mail.senders.length ? 'Manage' : 'Connect'} text={v.mail.senders.length ? v.mail.senders.map((x) => x.from).join(', ') : 'Send invoices, PDFs and pictures from your own address'} go={() => run('mail')} />}
      </div>
      <h2>Safe keeping</h2>
      <div class="ties_">
        {!v.off.includes('pass') && <Tie art="pass" name="Passwords" on={pass.state !== 'none'} word={pass.state === 'none' ? 'Set up' : 'Open'} text={pass.state === 'none' ? 'Kept and filled in, locked with a key that only you have' : pass.state === 'open' ? many(pass.count, 'password') : 'Locked'} go={() => run('pass')} />}
        <Tie art="catalogue" name="Backup" on word="Open" text="One file with everything in it, now or each week" go={() => run('backup')} />
      </div>
      <h2>Profiles</h2>
      <div class="ties_"><Tie art="layout" name={many(v.profiles.length, 'profile')} on word="Manage" text={v.profiles.map((p) => p.name).join(', ')} go={() => run('manage')} /></div>
    </Whole>
  );
}
