import { useState } from 'preact/hooks';
import { type Blend, BLENDS, COLOR_IDS, COLORS, type Edge, ICON, type Look, type Mode, type Notify, type SavedApp, USUAL } from '../shared/model.ts';
import { css, readable } from '../shared/theme.ts';
import type { AppView, Note, ProfileLine, View, WorkspaceView } from '../shared/view.ts';
import { KEYS, type KeyId } from '../shared/keys.ts';
import { act, ago, ArtField, Choice, full, Icon, type Item, Keys, keysFor, Menu, NameField, Panel, type Point, Tile } from './parts.tsx';

type Close = { close: () => void };

export function Profiles({ v, close, lock }: { v: View; lock: () => void } & Close) {
  const [name, setName] = useState('');
  const [editing, edit] = useState<string | null>(null);
  const create = () => {
    if (!name.trim()) return;
    close();
    void act('addProfile', name);
  };
  const line = (p: ProfileLine) => (
    <div key={p.id}>
      <div class="profile" style={{ background: p.paint, color: p.on }}>
        <button class="go" onClick={() => { close(); void act('openProfile', p.id); }}>
          <span aria-hidden="true" class="round" style={{ width: '40px', height: '40px', background: '#fff', color: p.solid, fontSize: '18px' }}>{[...p.name][0]?.toUpperCase()}</span>
          <span class="grow"><b class="cut">{p.name}</b><small class="cut">{p.locked ? 'Locked' : p.workspaces.join(', ')}</small></span>
          <small>{p.badge ? `${p.badge} new` : p.id === v.profile.id ? 'This window' : p.isOpen ? 'Open' : ''}</small>
        </button>
        <button class="edit" aria-label={`Change ${p.name}`} aria-expanded={editing === p.id} onClick={() => edit(editing === p.id ? null : p.id)}><Icon name="edit" /></button>
      </div>
      {editing === p.id && p.locked && <p class="hint">Open its window and unlock it first.</p>}
      {editing === p.id && !p.locked && (
        <div class="row" style={{ marginTop: '8px' }}>
          <span class="grow"><label class="gone" for={`p-${p.id}`}>Name of the profile</label><NameField id={`p-${p.id}`} value={p.name} save={(n) => void act('renameProfile', p.id, n)} /></span>
          <button class="stop" disabled={v.profiles.length === 1} onClick={() => void act('removeProfile', p.id)}>Delete</button>
        </div>
      )}
    </div>
  );
  return (
    <Panel name="Profiles" place="left" close={close}>
      <h2>Profiles</h2>
      <p class="lead">Each has its own window, workspaces, logins and colour.</p>
      <div style={{ marginTop: '14px' }}>{v.profiles.map(line)}</div>
      <button class="calm soft_ lock_" onClick={lock}><Icon name="lock" />{v.lock.on ? `The lock of ${v.profile.name}` : `Lock ${v.profile.name} with a PIN`}</button>
      <label for="new-profile">New profile</label>
      <div class="row">
        <input id="new-profile" class="field" value={name} maxLength={40} placeholder="Freelance" onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        <button class="main" disabled={!name.trim()} onClick={create}>Create</button>
      </div>
    </Panel>
  );
}

export function WorkspacePanel({ v, w, at, share, close }: { v: View; w: WorkspaceView; at?: Point | undefined; share: () => void } & Close) {
  const i = v.workspaces.findIndex((x) => x.id === w.id);
  return (
    <Panel name="Workspace" place="left" at={at} close={close}>
      <h2>Workspace</h2>
      <label for="ws-name">Name</label>
      <NameField id="ws-name" value={w.name} save={(n) => void act('renameWorkspace', w.id, n)} />
      <div class="row wrap">
        <button class="calm" disabled={i === 0} onClick={() => void act('moveWorkspace', w.id, -1)}>Move left</button>
        <button class="calm" disabled={i === v.workspaces.length - 1} onClick={() => void act('moveWorkspace', w.id, 1)}>Move right</button>
        <button class="calm" onClick={share}>Share</button>
        <button class="stop" disabled={v.workspaces.length === 1} onClick={() => void Promise.resolve(act('removeWorkspace', w.id)).then((gone) => gone && close())}>Delete workspace</button>
      </div>
      {v.workspaces.length === 1 && <p class="hint">A profile always has one workspace.</p>}
    </Panel>
  );
}

export function NewWorkspace({ close, made }: { made: () => void } & Close) {
  const [name, setName] = useState('');
  const create = () => {
    close();
    void act('addWorkspace', name).then(made);
  };
  return (
    <Panel name="New workspace" place="middle" close={close} dim>
      <h2>New workspace</h2>
      <p class="lead">A group of apps for one kind of work.</p>
      <label for="new-ws">Name</label>
      <input id="new-ws" data-first class="field" value={name} maxLength={40} placeholder="Build, Talk, Grow" onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
      <div class="row end"><button class="calm" onClick={close}>Cancel</button><button class="main" onClick={create}>Create</button></div>
    </Panel>
  );
}

export function Notifications({ v, close }: { v: View } & Close) {
  const apps = new Map(v.workspaces.flatMap((w) => w.apps).map((a) => [a.id, a]));
  const line = (n: Note) => {
    const a = apps.get(n.app);
    return a && (
      <button key={n.id} class="note" onClick={() => { close(); void act('openApp', a.id); }}>
        <Tile app={a} size={34} />
        <span class="grow"><b class="cut">{n.title}</b><span class="text">{n.text}</span><small>{full(a)}, {ago(n.at)}</small></span>
      </button>
    );
  };
  return (
    <Panel name="Notifications" place="right" close={close}>
      <div class="row" style={{ justifyContent: 'space-between' }}><h2>Notifications</h2><button class="calm" disabled={!v.notes.length} onClick={() => void act('clearNotes')}>Clear all</button></div>
      <button class={`switch ${v.dnd ? 'on' : ''}`} role="switch" aria-checked={v.dnd} onClick={() => void act('dnd', !v.dnd)}>
        <span><b>Do not disturb</b><small>Badges still count, with no pop-ups or sound. It is for every profile.</small></span><span class="knob" />
      </button>
      {v.notes.map(line)}
      {!v.notes.length && <p class="lead" style={{ margin: '18px 4px 6px' }}>You’re up to date.</p>}
    </Panel>
  );
}

/** Two colours and a direction. The frame follows while they are chosen. */
function OwnBlend({ value, set }: { value: Blend; set: (b: Blend) => void }) {
  const [now, hold] = useState(value);
  const change = (x: Partial<Blend>) => {
    const next = { ...now, ...x };
    hold(next);
    set(next);
  };
  return (
    <div class="own">
      <label>From<input type="color" value={now.from} onInput={(e) => change({ from: e.currentTarget.value })} /></label>
      <label>To<input type="color" value={now.to} onInput={(e) => change({ to: e.currentTarget.value })} /></label>
      <label class="grow">Direction<input type="range" min={0} max={360} step={5} value={now.angle} aria-valuetext={`${now.angle} degrees`} onInput={(e) => change({ angle: Number(e.currentTarget.value) })} /></label>
    </div>
  );
}

export function Theme({ v, close }: { v: View } & Close) {
  const l = v.profile.look;
  const look = (x: Partial<Look>) => void act('look', x);
  const is = (from: string, to: string) => l.blend?.from === from && l.blend.to === to;
  const [own, setOwn] = useState(Boolean(l.blend) && !BLENDS.some(([, from, to, angle]) => is(from, to) && l.blend?.angle === angle));
  return (
    <Panel name="Theme" place="right" close={close}>
      <h2>Theme for {v.profile.name}</h2>
      <p class="lead">Other profiles keep their own.</p>
      <Choice<Mode> title="Light or dark" value={l.mode} options={[['Light', 'light'], ['Dark', 'dark'], ['System', 'system']]} pick={(mode) => look({ mode })} hint="This is for Dockyard’s own window. Sites follow your system." />
      <Choice title="Frame" value={l.tint} options={[['Coloured', true], ['Plain', false]]} pick={(tint) => look({ tint })} />
      <h3>One colour</h3>
      <div class="colors">{COLOR_IDS.map((c) => { const on = !l.blend && l.color === c; return <button key={c} class={on ? 'on' : ''} aria-pressed={on} style={{ background: COLORS[c][1] }} onClick={() => { setOwn(false); look({ color: c, blend: null, tint: true }); }}>{COLORS[c][0]}</button>; })}</div>
      <h3>Gradient</h3>
      <div class="colors">
        {BLENDS.map(([name, from, to, angle]) => {
          const b = readable({ from, to, angle });
          const on = !own && is(from, to);
          return <button key={name} class={on ? 'on' : ''} aria-pressed={on} style={{ background: css(b), color: b.on }} onClick={() => { setOwn(false); look({ blend: { from, to, angle }, tint: true }); }}>{name}</button>;
        })}
      </div>
      <button class={`switch ${own ? 'on' : ''}`} role="switch" aria-checked={own} onClick={() => { setOwn(!own); if (!own) look({ blend: l.blend ?? { from: COLORS[l.color][1], to: '#7a1f5c', angle: 105 }, tint: true }); }}>
        <span><b>My own colours</b><small>Dockyard makes them a little lighter or darker if the text on them would be hard to read.</small></span><span class="knob" />
      </button>
      {own && l.blend && <OwnBlend value={l.blend} set={(blend) => look({ blend, tint: true })} />}
    </Panel>
  );
}

const PLACES: [string, Edge][] = [['Left', 'left'], ['Right', 'right'], ['Top', 'top'], ['Bottom', 'bottom']];

/** Follows the hand at once, and the list follows it */
function IconSize({ value, set }: { value: number; set: (n: number) => void }) {
  const [held, hold] = useState<number | null>(null);
  const now = held ?? value;
  return (
    <div class="slider">
      <span aria-hidden="true" class="tile" style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'var(--fill)' }} />
      <input id="icon-size" type="range" min={ICON.min} max={ICON.max} step={1} value={now} aria-valuetext={`${now} pixels`} onInput={(e) => { const n = Number(e.currentTarget.value); hold(n); set(n); }} onChange={() => hold(null)} onBlur={() => hold(null)} />
      <span aria-hidden="true" class="tile" style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'var(--fill)' }} />
    </div>
  );
}

export function LayoutPanel({ v, at, close }: { v: View; at?: Point | undefined } & Close) {
  const l = v.profile.look;
  const look = (x: Partial<Look>) => void act('look', x);
  const picture = (name: string, on: boolean, change: Partial<Look>, edge: Edge | 'none') => (
    <button key={name} class={on ? 'on' : ''} aria-pressed={on} onClick={() => look(change)}><span aria-hidden="true" class={`mini ${edge}`}><i /></span>{name}</button>
  );
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl+';
  const usual = (Object.keys(USUAL) as (keyof typeof USUAL)[]).every((k) => l[k] === USUAL[k]);
  return (
    <Panel name="Layout" place="right" at={at} close={close}>
      <h2>Layout for {v.profile.name}</h2>
      <section role="group" aria-label="App list">
        <h3>App list</h3>
        <div class="places">{PLACES.map(([name, list]) => picture(name, !l.hidden && l.list === list, { list, hidden: false }, list))}{picture('Hidden', l.hidden, { hidden: true }, 'none')}</div>
        <p class="hint">{l.hidden ? `${mod}K still finds every app, and ${mod}${v.platform === 'darwin' ? '⇧' : 'Shift+'}\\ brings the list back.` : 'You can also drag the list to another side by its dots.'}</p>
      </section>
      <Choice title="In the list" value={l.names} options={[['Icons and names', true], ['Icons only', false]]} pick={(names) => look({ names, hidden: false })} />
      <section>
        <label for="icon-size">Icon size</label>
        <IconSize value={l.icon} set={(icon) => look({ icon, hidden: false })} />
        <p class="hint">{mod === '⌘' ? 'Or scroll on the list with ⌘ held, or pinch there.' : 'Or scroll on the list with Ctrl held.'}</p>
      </section>
      <Choice title="How many are awake" value={l.count} options={[['Show', true], ['Hide', false]]} pick={(count) => look({ count })} hint={l.names ? undefined : 'It is only there in a list with names.'} />
      <Choice title="Bar above the page" value={l.bar} options={[['Always', true], ['Only in a split', false]]} pick={(bar) => look({ bar })} hint={l.bar ? undefined : `Back, reload and the rest are in ${mod}K and on their keys.`} />
      <div class="row end"><button class="calm" disabled={usual} onClick={() => look(USUAL)}>Back to how it was at first</button></div>
    </Panel>
  );
}

export function AppSettings({ v, a, at: point, close }: { v: View; a: AppView; at?: Point | undefined } & Close) {
  const at = v.workspaces.find((w) => w.apps.some((x) => x.id === a.id))!;
  const set = (x: Partial<SavedApp>) => void act('changeApp', a.id, x);
  const others = v.workspaces.flatMap((w) => w.apps).filter((x) => x.login === a.login && x.id !== a.id);
  return (
    <Panel name="App settings" place="right" at={point} close={close}>
      <h2 class="cut">{full(a)}</h2>
      <p class="lead">{others.length ? `Shares its login with ${others.map(full).join('; ')}` : 'Has a login of its own'}</p>
      <Choice title="Sleep when out of view for" value={a.sleep} options={[['5 min', 5], ['15 min', 15], ['1 hour', 60], ['Never', 0]]} pick={(sleep) => set({ sleep })} hint={a.sleep === 0 ? 'It stays awake, so it can notify you at any time.' : 'A sleeping app can’t notify you. Choose Never for chat and email.'} />
      <Choice<Notify> title="Notifications" value={a.notify} options={[['On', 'on'], ['Badge only', 'badge'], ['Off', 'off']]} pick={(notify) => set({ notify })} />
      <Choice title="Sound" value={a.sound} options={[['On', true], ['Off', false]]} pick={(sound) => set({ sound })} />
      <Choice title="In focus mode" value={a.away} options={[['In sight', false], ['Out of sight', true]]} pick={(away) => set({ away })} />
      <label for="app-label">What you call it</label>
      <NameField id="app-label" value={a.label} placeholder="billing" save={(label) => set({ label })} />
      <label for="app-name">App</label>
      <NameField id="app-name" value={a.name} save={(name) => set({ name })} />
      <h3>Icon</h3>
      <ArtField app={a} set={(art) => set({ art })} none="The one from the catalogue, or from the site." />
      <label for="app-ws">Workspace</label>
      <select id="app-ws" class="field" value={at.id} onChange={(e) => { close(); void act('moveApp', a.id, e.currentTarget.value); }}>{v.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
      <div class="row wrap">
        <button class="main" onClick={() => { close(); void act(a.awake ? 'sleep' : 'wake', a.id); }}>{a.awake ? 'Sleep now' : 'Wake'}</button>
        <button class="calm" onClick={() => { close(); void act('outside', a.id); }}>Open in browser</button>
        <button class="stop" onClick={() => void act('signOut', a.id).then((yes) => yes && close())}>Sign out</button>
        <button class="stop" onClick={() => void act('removeApp', a.id).then((yes) => yes && close())}>Remove</button>
      </div>
    </Panel>
  );
}

/** What a right-click on an app offers */
export function AppMenu({ v, a, at, close, open, beside, settings, source }: { v: View; a: AppView; at: Point; open: () => void; beside: () => void; settings: () => void; source: () => void } & Close) {
  const w = v.workspaces.find((x) => x.apps.some((y) => y.id === a.id))!;
  const shown = a.id === w.open || a.id === w.second;
  const [moving, move] = useState(false);
  const others = v.workspaces.filter((x) => x.id !== w.id);
  const items: Item[] = moving ? [
    { name: 'Back', run: () => move(false), keep: true }, null,
    ...others.map((x): Item => ({ name: x.name, run: () => void act('moveApp', a.id, x.id) })),
  ] : [
    { name: 'Open', run: open }, { name: 'Open beside', run: beside, off: shown || w.apps.length < 2 }, { name: 'Open in browser', run: () => void act('outside', a.id) }, { name: 'Copy address', run: () => void act('copyAddress', a.id) }, ...(v.off.includes('later') ? [] : [{ name: 'Read this page later', run: () => void act('readLater', a.id), off: !a.awake }]), ...(v.off.includes('source') ? [] : [{ name: 'View source', run: source, off: !a.awake || Boolean(a.failed) }]),
    null,
    { name: 'Reload', run: () => void act('reload', a.id), off: !a.awake }, { name: a.awake ? 'Sleep now' : 'Wake', run: () => void act(a.awake ? 'sleep' : 'wake', a.id) }, { name: a.sound ? 'Mute' : 'Turn the sound on', run: () => void act('changeApp', a.id, { sound: !a.sound }) },
    null,
    { name: 'Move to another workspace', run: () => move(true), off: !others.length, note: '›', keep: true }, { name: 'Settings', run: settings, note: '…' },
    null,
    { name: 'Sign out', run: () => void act('signOut', a.id), stop: true }, { name: 'Remove', run: () => void act('removeApp', a.id), stop: true },
  ];
  return <Menu key={String(moving)} name={`Menu of ${full(a)}`} title={<><Tile app={a} size={26} /><b class="cut">{moving ? 'Move to' : full(a)}</b></>} at={at} items={items} close={close} />;
}

/** What a right-click on a workspace offers, also on one that isn't open */
export function WorkspaceMenu({ v, w, at, close, open, home, rename, share, make }: { v: View; w: WorkspaceView; at: Point; open: () => void; home: () => void; rename: () => void; share: () => void; make: () => void } & Close) {
  const i = v.workspaces.findIndex((x) => x.id === w.id);
  const items: Item[] = [
    { name: 'Open', run: open, off: w.id === v.open }, { name: 'Open its Home', run: home },
    null,
    { name: 'Rename', run: rename, note: '…' }, { name: 'Move left', run: () => void act('moveWorkspace', w.id, -1), off: i === 0 }, { name: 'Move right', run: () => void act('moveWorkspace', w.id, 1), off: i === v.workspaces.length - 1 }, { name: 'Share', run: share, off: !w.apps.length, note: '…' },
    null,
    { name: 'New workspace', run: make, key: 'workspace' },
    null,
    { name: 'Delete', run: () => void act('removeWorkspace', w.id), stop: true, off: v.workspaces.length === 1 },
  ];
  return <Menu name={`Menu of ${w.name}`} title={<b class="cut">{w.name}</b>} at={at} items={items} close={close} />;
}

export function Shortcuts({ close }: Close) {
  const [q, setQ] = useState('');
  const all = (Object.keys(KEYS) as KeyId[]).filter((id) => KEYS[id][1].toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [...new Set(all.map((id) => KEYS[id][0]))];
  return (
    <Panel name="Keyboard shortcuts" place="sheet" close={close} dim>
      <div class="row" style={{ justifyContent: 'space-between', gap: '20px' }}>
        <h2>Keyboard shortcuts</h2>
        <input data-first class="field" style={{ maxWidth: '260px' }} aria-label="Search the shortcuts" placeholder="Search" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      </div>
      <div class="keylist">
        {groups.map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            {all.filter((id) => KEYS[id][0] === g).map((id) => <div key={id} class="keyline"><span>{KEYS[id][1]}</span><Keys id={id} /></div>)}
          </section>
        ))}
      </div>
      {!all.length && <p class="lead">No shortcut by that name. {keysFor('palette')} finds every command.</p>}
    </Panel>
  );
}
