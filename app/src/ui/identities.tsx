// The screen where the identities of a profile are looked after

import { useRef, useState } from 'preact/hooks';
import { COLORS } from '../shared/model.ts';
import type { AppView, IdentityView, View } from '../shared/view.ts';
import { AppTile, Face, FaceField } from './identity.tsx';
import { act, full, Icon, NameField, Panel } from './parts.tsx';

const several = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function One({ v, x, open, toggle }: { v: View; x: IdentityView; open: boolean; toggle: () => void }) {
  const apps = v.workspaces.flatMap((w) => w.apps).filter((a) => a.login === x.id);
  const spaces = v.workspaces.filter((w) => w.identity === x.id);
  const says = [x.main ? 'The main one' : '', apps.length ? several(apps.length, 'app') : 'No apps yet', spaces.length ? `new apps in ${spaces.map((w) => w.name).join(', ')}` : ''].filter(Boolean).join(', ');
  const change = (to: Partial<IdentityView>) => void act('changeIdentity', x.id, to);
  return (
    <div class={`identity ${open ? 'on' : ''}`}>
      <button class="line_" aria-expanded={open} aria-label={`Change ${x.name}`} onClick={toggle}><Face of={x} size={40} /><span class="grow"><b class="cut">{x.name}</b><small class="cut">{says}</small></span><Icon name={open ? 'up' : 'down'} /></button>
      {open && (
        <div class="more_">
          <label for={`who-${x.id}`}>Name</label>
          <NameField id={`who-${x.id}`} value={x.name} save={(name) => change({ name })} />
          {x.main && <p class="hint">It is the name of the profile too.</p>}
          <h3>Picture</h3>
          <FaceField of={x} set={(art) => change({ art })} />
          {!x.main && !x.art && <div class="dots" role="group" aria-label="Colour behind the letter">{Object.values(COLORS).map(([name, c]) => <button key={c} aria-label={name} aria-pressed={c === x.color} class={c === x.color ? 'on' : ''} style={{ background: c }} onClick={() => change({ color: c })} />)}</div>}
          {apps.length > 0 && <><h3>Apps</h3><div class="wears">{apps.map((a) => <span key={a.id}><AppTile app={a} size={24} />{full(a)}</span>)}</div></>}
          <div class="row wrap"><button class="stop" onClick={() => void act('leaveIdentity', x.id)}>Sign out of everything</button>{!x.main && <button class="stop" onClick={() => void act('removeIdentity', x.id)}>Delete</button>}</div>
        </div>
      )}
    </div>
  );
}

export function IdentitiesPanel({ v, close }: { v: View; close: () => void }) {
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const known = new Set(v.identities.map((x) => x.id));
  const alone: AppView[] = v.workspaces.flatMap((w) => w.apps).filter((a) => !known.has(a.login));
  const make = () => {
    if (!name.trim()) return;
    void act('addIdentity', name).then((id) => { setName(''); setOpen(id as string); field.current?.focus(); }); // the button can't be pressed any more, and the keyboard would be nowhere
  };
  return (
    <Panel name="Identities" place="left identities" close={close}>
      <h2>Identities</h2>
      <p class="lead">Everything in {v.profile.name} is signed in as {v.identities[0]!.name}, as in one browser. For a second account, give an app or a workspace another identity. Its face is then on the icon.</p>
      <div style={{ marginTop: '14px' }}>{v.identities.map((x) => <One key={x.id} v={v} x={x} open={open === x.id} toggle={() => setOpen(open === x.id ? null : x.id)} />)}</div>
      <label for="new-identity">New identity</label>
      <div class="row">
        <input id="new-identity" ref={field} class="field" value={name} maxLength={40} placeholder="Work, Client, Support" onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && make()} />
        <button class="main" disabled={!name.trim()} onClick={make}>Create</button>
      </div>
      {alone.length > 0 && (
        <section class="alone_" aria-label="Apps from before">
          <h3>From before</h3>
          <p class="hint">{alone.length === 1 ? 'This app still has a login that is only its own.' : 'These apps still have a login each.'} They work as they always did. Sorted out, they share the login of {v.identities[0]!.name}, and a second account becomes an identity.</p>
          <div class="wears">{alone.map((a) => <span key={a.id}><AppTile app={a} size={24} />{full(a)}</span>)}</div>
          <button class="calm soft_" onClick={() => void act('sortLogins')}>Sort them out</button>
          <p class="hint">Or choose for each one, in its settings.</p>
        </section>
      )}
    </Panel>
  );
}
