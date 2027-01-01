// Two screens: the profiles, and the person that all of them belong to

import { useState } from 'preact/hooks';
import type { Command, ProfileLine, View } from '../shared/view.ts';
import { Face, FaceField } from './identity.tsx';
import { aiText } from './aiset.tsx';
import { act, Icon, NameField } from './parts.tsx';
import { many } from './safe.tsx';
import { changeMe, useMe } from './saved.ts';
import { Flip, Group, Page, Row, Tie } from './prefs.tsx';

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
            <button data-set="identities" onClick={() => run('identities')}><b>Identities</b><small>{v.identities.length === 1 ? 'One login for everything' : `${v.identities.length} logins`}</small></button>
            <button data-set="padlock" onClick={() => run('padlock')}><b>Lock</b><small>{v.lock.on ? `On, with a ${v.lock.pin ? 'PIN' : 'password'}` : 'Off'}</small></button>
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

export function ProfilesScreen({ v, run }: { v: View; run: (c: Command) => void }) {
  return (
    <Page of="profiles" text="Each has its own window, workspaces, logins and colour.">
      <div class="profs_" data-set="profiles">{v.profiles.map((p) => <Card key={p.id} v={v} p={p} run={run} />)}</div>
      <button type="button" class="p-new" data-first onClick={() => void act('newProfile')}><Icon name="plus" />New profile</button>
    </Page>
  );
}

export function YouScreen({ v, run }: { v: View; run: (c: Command) => void }) {
  const me = useMe();
  const { pass } = v;
  const [mail, keeps] = [!v.off.includes('bills'), !v.off.includes('pass')];
  return (
    <Page of="you" title={me?.name ? `Hello, ${me.name}` : 'You'} text="What belongs to you, and not to one profile. It is the same in all of them.">
      <Group name="About you">
        <Row id="name" label="my-name" text="In the greeting on Home, and on what you share."><NameField id="my-name" value={me?.name ?? ''} placeholder="Your first name" save={(name) => void changeMe({ name, asked: true })} /></Row>
        <Flip id="h24" text="15:30 in place of 3:30 PM, on Home." on={me?.h24 ?? false} set={(h24) => void changeMe({ h24 })} />
      </Group>
      <Group name="Connections and passwords">
        {mail && <Tie id="mail" art="mail" on={v.mail.senders.length > 0} word={v.mail.senders.length ? 'Manage' : 'Connect'} text={v.mail.senders.length ? v.mail.senders.map((x) => x.from).join(', ') : 'Send invoices, PDFs and pictures from your own address.'} go={() => run('mail')} />}
        {keeps && <Tie id="pass" art="pass" on={pass.state !== 'none'} word={pass.state === 'none' ? 'Set up' : 'Open'} text={pass.state === 'none' ? 'Kept and filled in, locked with a key that only you have.' : pass.state === 'open' ? many(pass.count, 'password') : 'Locked'} go={() => run('pass')} />}
        <Tie id="ai" art="ai" on={v.ai.on !== null} word={v.ai.on ? 'Manage' : 'Set up'} text={aiText(v)} go={() => run('aiset')} />
      </Group>
    </Page>
  );
}
