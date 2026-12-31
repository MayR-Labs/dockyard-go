// Who somebody is in a profile: the faces, the badge on an app, and choosing one

import { createContext } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { avatar, FACES, faces } from '../shared/avatar.ts';
import type { AppView, IdentityView, WorkspaceView } from '../shared/view.ts';
import { iconFrom } from './picture.ts';
import { Tile } from './parts.tsx';

/** All of the profile that is open, the main one first */
export const Identities = createContext<IdentityView[]>([]);

/** A picture, or the first letter on a colour */
export function Face({ of, size, on = '#fff' }: { of: { name: string; color: string; art: string | null }; size: number; /** The colour of the letter */ on?: string }) {
  return (
    <span aria-hidden="true" class="round face" style={{ width: `${size}px`, height: `${size}px`, background: of.art ? 'transparent' : of.color, color: on, fontSize: `${Math.round(size * 0.48)}px` }}>
      {of.art ? <img src={of.art} alt="" /> : [...of.name][0]?.toUpperCase()}
    </span>
  );
}

/** The identity of an app, if it isn't the main one */
export function useOther(login: string | null | undefined): IdentityView | undefined {
  return useContext(Identities).find((x) => !x.main && x.id === login);
}

/** The icon of an app, with the face of who it is signed in as. Not if that is the main one: most of them are */
export function AppTile({ app, size }: { app: AppView; size: number }) {
  const other = useOther(app.login);
  return other ? <span class="worn"><Tile app={app} size={size} /><Face of={other} size={Math.max(14, Math.round(size * 0.53))} /></span> : <Tile app={app} size={size} />;
}

/** Chooses the picture of a profile or an identity: one of their own, or a face that Dockyard draws */
export function FaceField({ of, set }: { of: { name: string; color: string; art: string | null }; set: (art: string | null) => void }) {
  const [from, setFrom] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  const take = (file: File) => void iconFrom(file).then((a) => { setBad(false); set(a); }, () => setBad(true));
  return (
    <div class="facefield">
      <div class="row">
        <Face of={of} size={52} />
        <button type="button" class="calm soft_" aria-expanded={from !== null} onClick={() => setFrom(Math.floor(Math.random() * FACES))}>{from === null ? 'Draw a face' : 'Others'}</button>
        <label class="calm file">Choose a picture<input type="file" class="gone" accept="image/*" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) take(f); }} /></label>
        {of.art && <button type="button" class="calm" onClick={() => set(null)}>Only the letter</button>}
      </div>
      {from !== null && <div class="faces" role="group" aria-label="Faces">{faces(from, 12).map((n, i) => <button type="button" key={n} aria-label={`Face ${i + 1}`} onClick={() => take(new File([avatar(n)], 'face.svg', { type: 'image/svg+xml' }))}><img src={`data:image/svg+xml,${encodeURIComponent(avatar(n))}`} alt="" /></button>)}</div>}
      {bad && <p class="hint">That file isn’t a picture that Dockyard can read.</p>}
    </div>
  );
}

export type Who = { login: string } | { fresh: string };
/** Which identity something gets, as cards. The new one is made only when the rest is done */
export function WhoField({ who, set, name, hints = {} }: { who: Who; set: (w: Who) => void; /** What a new one would be called */ name: string; hints?: Record<string, string> }) {
  const all = useContext(Identities);
  const fresh = 'fresh' in who;
  return (
    <div role="group" aria-label="Identity">
      {all.map((x) => { const on = !fresh && who.login === x.id; return <button type="button" key={x.id} class={`login ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set({ login: x.id })}><Face of={x} size={30} /><span class="grow"><b class="cut">{x.name}</b><small>{hints[x.id] ?? (x.main ? 'The main one of this profile' : 'Signed in by itself')}</small></span></button>; })}
      <button type="button" class={`login ${fresh ? 'on' : ''}`} aria-pressed={fresh} onClick={() => set({ fresh: '' })}><span class="plus round" aria-hidden="true">+</span><span class="grow"><b>A new identity</b><small>For another account. You sign in once.</small></span></button>
      {fresh && <><label for="fresh-who">What is it called?</label><input id="fresh-who" class="field" value={who.fresh} maxLength={40} placeholder={name} onInput={(e) => set({ fresh: e.currentTarget.value })} /></>}
    </div>
  );
}

/** The same in one line, for something that is there already. It says no if they changed their mind */
export function WhoSelect({ id, value, alone, name, change }: { id: string; value: string; /** It has a login from before, that is only its own */ alone?: boolean; name: string; change: (login: string | null, name: string) => Promise<unknown> }) {
  const all = useContext(Identities);
  const [n, again] = useState(0);
  const [fresh, setFresh] = useState<string | null>(null);
  const done = (x: Promise<unknown>) => void x.then(() => { setFresh(null); again((k) => k + 1); }, () => again((k) => k + 1));
  return (
    <>
      <select id={id} key={`${value} ${n}`} class="field" value={fresh === null ? value : 'new'} onChange={(e) => { const x = e.currentTarget.value; if (x === 'new') setFresh(''); else { setFresh(null); if (x !== value) done(change(x, '')); } }}>
        {alone && <option value={value}>A login that is only its own</option>}
        {all.map((x) => <option key={x.id} value={x.id}>{x.name}{x.main ? ', the main one' : ''}</option>)}
        <option value="new">{alone ? 'Make it an identity…' : 'A new identity…'}</option>
      </select>
      {fresh !== null && (
        <form class="row" onSubmit={(e) => { e.preventDefault(); done(change(null, fresh.trim() || name)); }}>
          <input class="field" aria-label="Name of the identity" value={fresh} maxLength={40} placeholder={name} ref={(el) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } }} onInput={(e) => setFresh(e.currentTarget.value)} />
          <button class="main">Make it</button>
        </form>
      )}
    </>
  );
}

export const usualOf = (all: IdentityView[], w: WorkspaceView): string => w.identity ?? all[0]!.id;
