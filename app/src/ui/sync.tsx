import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Guide, GUIDES, guideOf } from '../shared/guides.ts';
import type { SyncDevice, SyncLook, SyncState, SyncThere, SyncView, Toast, View } from '../shared/view.ts';
import { act, Icon, Panel, Switch } from './parts.tsx';
import { Alert, isKeeping, many, NewPassword, Recovery, Secret, useAsk } from './safe.tsx';

/** An address is given, and looked at. The certificate is shown if nobody vouches for it */
function AddressForm({ how, word = 'Connect', done, back }: { how: 'syncLook' | 'syncMove'; word?: string; done: (x: Exclude<SyncLook, { is: 'untrusted' | 'newer' | 'moved' }>) => void; back?: (() => void) | undefined }) {
  const { busy, bad, setBad, ask } = useAsk();
  const [url, setUrl] = useState('');
  const [odd, setOdd] = useState<{ print: string; place: string } | null>(null);
  const look = async (trusted: string | null) => {
    if (!url.trim() || busy) return;
    const x = await ask<SyncLook>(how, url, trusted);
    if (!x) return;
    if (x.is === 'untrusted') return setOdd(x);
    if (x.is === 'newer') return setBad('That was made by a newer Dockyard. Update this one first, with dockyard update in a terminal.');
    if (x.is === 'moved') return setBad('The Dockyard in that database moved to another one. Use the address of that one. A computer that is there already has it under Sync, “Add a computer”.');
    done(x);
  };
  if (odd) return (
    <div class="odd_">
      <h3>Do you trust this server?</h3>
      <p class="lead"><b>{odd.place}</b> has a certificate that it made itself. Supabase and Aiven do that for all their databases, and a server of your own may too. Nothing has been sent to it yet.</p>
      <label>Its fingerprint</label>
      <code>{odd.print}</code>
      <p class="hint">If you go on, Dockyard accepts only this one from now on. If you didn’t expect this, stop here.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="calm" onClick={() => setOdd(null)}>Back</button><button class="main" disabled={busy} onClick={() => void look(odd.print)}>{busy ? 'One moment…' : 'Trust this server'}</button></div>
    </div>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); void look(null); }}>
      <label for="s-url">The address of your database</label>
      <input id="s-url" class="field" autocomplete="off" spellcheck={false} placeholder="postgresql://…" value={url} onInput={(e) => { setUrl(e.currentTarget.value); setBad(''); }}
        onPaste={(e) => { const all = e.clipboardData?.getData('text') ?? ''; if (/\n/.test(all.trim())) { e.preventDefault(); setUrl(all.trim().replace(/\s+/g, ' ')); setBad(''); } }} />
      <p class="hint">It has the password of the database in it. It stays on this computer, in a file that only you can read.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end">{back && <button type="button" class="calm" onClick={back}>Back</button>}<button class="main" disabled={!url.trim() || busy}>{busy ? 'Knocking…' : word}</button></div>
    </form>
  );
}

/** Most people who forgot it have a computer on which it is open still */
const Elsewhere = () => (
  <details class="forgot_"><summary>I forgot it</summary>
    <ol>
      <li>Type your <b>recovery key</b> in place of the password.</li>
      <li>Or use <b>another computer that still syncs</b>. There open Settings, Your cloud, Sync, and choose <b>Change the password</b>. It doesn’t ask for the old one. If you keep passwords in Dockyard, they have to be unlocked there. Then type the new one here.</li>
    </ol>
    <p class="hint">Without either of them nobody can open it, and that includes us.</p>
  </details>
);

/** The new database first, because most goes wrong there, and then the password */
function Move({ done }: { done: (x: { recovery?: string; late?: string }) => void }) {
  const { busy, bad, setBad, ask } = useAsk();
  const [place, setPlace] = useState('');
  const [word, setWord] = useState('');
  const [anew, setAnew] = useState(false);
  const go = async (next: { password: string; hint: string } | null) => {
    if (busy) return;
    if (!word) return setBad('Type your current password first.');
    const x = await ask<{ recovery?: string; late?: string }>('syncMigrate', word, next);
    if (x) done(x);
  };
  if (!place) return <><AddressForm how="syncLook" word="Look at it" done={(x) => { if (x.is === 'empty') { setBad(''); setPlace(x.place); } else setBad('There is a Dockyard in that database already. Choose an empty one.'); }} />{bad && <Alert>{bad}</Alert>}<p class="hint">It can be of another kind: from PostgreSQL to MongoDB, for example. Files in your storage stay where they are.</p></>;
  return (
    <>
      <p class="hint"><b>{place}</b> is empty, so it can go there. <button type="button" class="calm" disabled={busy} onClick={() => setPlace('')}>Another one</button></p>
      <form onSubmit={(e) => { e.preventDefault(); if (!anew) void go(null); }}>
        <Secret id="s-now" label="Your current password" value={word} set={(x) => { setBad(''); setWord(x); }} />
      </form>
      <Switch title="A new password too" text="You get a new recovery key with it. On your other computers you then type the new address and this password." on={anew} set={(on) => { setBad(''); setAnew(on); }} />
      {anew ? <NewPassword word="Move everything" busy={busy} bad={bad} done={(password, hint) => void go({ password, hint })} /> : <>{bad && <Alert>{bad}</Alert>}<div class="row end"><button class="main" disabled={!word || busy} onClick={() => void go(null)}>{busy ? 'Moving…' : 'Move everything'}</button></div></>}
      {busy && <p class="hint" role="status">It is copied, read back and compared. That can take a minute or two. Leave Dockyard open.</p>}
    </>
  );
}

type Stage = { at: 'why' } | { at: 'pick' } | { at: 'guide'; g: Guide | null } | { at: 'old' } | { at: 'empty' } | { at: 'new' } | { at: 'enter'; hint: string; recovery: boolean; found: boolean } | { at: 'join'; there: SyncThere } | { at: 'keep'; code: string };

/** From nothing to a Dockyard that is on several computers */
export function Connect({ v, from, away, done }: { v: View; from: 'new' | 'old'; /** Out of it, from the first screen */ away?: (() => void) | undefined; /** `joined` if there was one already, whose window is on its way */ done: (joined: boolean) => void }) {
  const [s, go] = useState<Stage>({ at: from === 'new' ? 'why' : 'old' });
  const { busy, bad, ask, setBad } = useAsk();
  const [computer, setComputer] = useState(v.sync.computer);
  const [word, setWord] = useState('');
  const [how, setHow] = useState<'join' | 'replace'>('join');
  const [own, setOwn] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setBad(''); (box.current?.querySelector<HTMLElement>('[data-first]') ?? box.current?.querySelector<HTMLElement>('h2'))?.focus(); }, [s.at]);
  const found = (x: { is: string; hint?: string; recovery?: boolean }, old = false) => go(x.is === 'dockyard' ? { at: 'enter', hint: x.hint ?? '', recovery: x.recovery ?? false, found: !old } : old ? { at: 'empty' } : { at: 'new' });
  const naming = <><label for="s-computer">Name of this computer</label><input id="s-computer" class="field" maxLength={40} autocomplete="off" value={computer} onInput={(e) => setComputer(e.currentTarget.value)} /></>;

  return (
    <div ref={box} class="connect_">
      {s.at === 'why' && (
        <>
          <h2 tabIndex={-1}>Your data. Your database. Your key.</h2>
          <p class="lead">Have your profiles, workspaces, apps, tasks and notes on every computer you use. They live in a database that belongs to you, locked with a password that only you know.</p>
          <ul class="why_">
            <li><b>You own it</b><span>You choose where it is. Look at it, move it or delete it whenever you like. Nobody stands between you and your things, not even us.</span></li>
            <li><b>Only you can read it</b><span>Everything is locked on this computer before it leaves. Whoever runs the database sees only noise, and how much of it there is.</span></li>
            <li><b>It is still all here</b><span>Each computer keeps a full copy, so Dockyard is as quick as before and works without the internet.</span></li>
          </ul>
          <p class="hint">Your logins to websites stay on each computer. You sign in to an app once on each.</p>
          <div class="row end">{away && <button class="calm" onClick={away}>Not now</button>}<button class="calm" onClick={() => go({ at: 'old' })}>I have one already</button><button class="main" onClick={() => go({ at: 'pick' })}>Choose my database</button></div>
        </>
      )}
      {s.at === 'pick' && (
        <>
          <h2 tabIndex={-1}>Where should it live?</h2>
          <p class="lead">Any of these is good, and has room for many thousands of notes at no cost. You never have to look at the database itself. It takes about five minutes.</p>
          <div class="items guides_">
            {GUIDES.map((g) => <button key={g.id} class="item" onClick={() => go({ at: 'guide', g })}><span class="grow"><b>{g.name}</b><small>{g.says}. {g.kind}, {g.free}</small></span><Icon name="forward" /></button>)}
            <button class="item" onClick={() => go({ at: 'guide', g: null })}><span class="grow"><b>One of my own</b><small>PostgreSQL, MySQL, MariaDB or MongoDB, on any server</small></span><Icon name="forward" /></button>
          </div>
          <div class="row end"><button class="calm" onClick={() => go({ at: 'why' })}>Back</button></div>
        </>
      )}
      {s.at === 'guide' && (
        <>
          <h2 tabIndex={-1}>{s.g ? `Get your database at ${s.g.name}` : 'A database of your own'}</h2>
          {s.g ? (
            <>
              <ol class="steps_">{s.g.steps.map((x, i) => <li key={i}><span>{x}</span>{i === 0 && <a class="calm" href={s.g!.url} target="_blank" rel="noreferrer">Open {s.g!.name}</a>}</li>)}</ol>
              <p class="hint">{s.g.note} <a href={guideOf(s.g.id)} target="_blank" rel="noreferrer">The whole guide</a></p>
            </>
          ) : <p class="lead">Dockyard makes three tables whose names begin with dockyard_, and touches nothing else. An empty database just for this is best. MongoDB has to be a replica set.</p>}
          <AddressForm how="syncLook" back={() => go({ at: 'pick' })} done={(x) => found(x)} />
        </>
      )}
      {s.at === 'old' && (
        <>
          <h2 tabIndex={-1}>Welcome back</h2>
          <p class="lead">Paste the address of your database. On your other computer it is in Settings, Your cloud, Sync, Add a computer.</p>
          <AddressForm how="syncLook" back={from === 'old' ? away : () => go({ at: 'why' })} done={(x) => found(x, true)} />
        </>
      )}
      {s.at === 'empty' && (
        <>
          <h2 tabIndex={-1}>There is no Dockyard in it yet</h2>
          <p class="lead">Dockyard got in, but the database is empty. Is it the same address as on your other computer? If you are new here, you can begin with this one.</p>
          <div class="row end"><button class="calm" onClick={() => go({ at: 'old' })}>Another address</button><button class="main" onClick={() => go({ at: 'new' })}>Begin with this one</button></div>
        </>
      )}
      {s.at === 'new' && (
        <>
          <h2 tabIndex={-1}>Now lock it</h2>
          <p class="lead">This password locks everything before it leaves your computer. Dockyard doesn’t send it anywhere, so nobody can look it up for you. Choose one that you don’t use elsewhere.</p>
          <NewPassword word="Lock it and connect" busy={busy} bad={bad} done={async (password, hint) => { const x = await ask<{ recovery: string }>('syncMake', password, hint, computer); if (x) go({ at: 'keep', code: x.recovery }); }}>{naming}</NewPassword>
          <div class="row"><button class="calm" disabled={busy} onClick={() => go({ at: 'old' })}>Another address</button></div>
        </>
      )}
      {s.at === 'keep' && <Recovery code={s.code} of={oneKey(v) ? 'both' : 'sync'} mail={v.mail} must={v.pass.state !== 'none'} done={() => done(false)} />}
      {s.at === 'enter' && (
        <form onSubmit={async (e) => { e.preventDefault(); if (!word || busy) return; const there = await ask<SyncThere>('syncEnter', word); if (there) { setComputer(there.computer); go({ at: 'join', there }); } }}>
          <h2 tabIndex={-1}>{s.found ? 'There is a Dockyard in it already' : 'Found it'}</h2>
          <p class="lead">Type its password{s.recovery ? ', or your recovery key' : ''}.</p>
          <Secret id="s-word" label="Password" first value={word} set={setWord} />
          {s.hint && <p class="hint">Your hint: {s.hint}</p>}
          <Elsewhere />
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button type="button" class="calm" onClick={() => go(s.found ? { at: 'pick' } : { at: 'old' })}>Back</button><button class="main" disabled={!word || busy}>{busy ? 'Opening it…' : 'Open it'}</button></div>
        </form>
      )}
      {s.at === 'join' && (
        <form onSubmit={async (e) => { e.preventDefault(); if (!busy && await ask('syncJoin', s.there.here ? how : 'replace', computer, own)) done(true); }}>
          <h2 tabIndex={-1}>It’s all there</h2>
          <p class="lead">{s.there.profiles.join(', ')}, with {many(s.there.apps, 'app')}{s.there.notes > 0 && ` and ${many(s.there.notes, 'note')}`}.</p>
          {naming}
          {s.there.here && (
            <fieldset class="either_">
              <legend>There are things on this computer too</legend>
              {([['join', 'Keep both', 'What is here is added to what is there, on all your computers.'], ['replace', 'Use only what is there', 'What is here now makes way. A copy stays in Dockyard’s folder.']] as const).map(([id, title, text]) => (
                <label key={id} class="item"><input type="radio" name="how" checked={how === id} onChange={() => setHow(id)} /><span class="grow"><b>{title}</b><small>{text}</small></span></label>
              ))}
            </fieldset>
          )}
          <label class="item"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.currentTarget.checked)} /><span class="grow"><b>This computer has its own layout</b><small>Good for a small screen. The colours are the same everywhere.</small></span></label>
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button type="button" class="calm" onClick={() => go({ at: 'old' })}>Back</button><button class="main" data-first disabled={busy}>{busy ? 'One moment…' : 'Bring it here'}</button></div>
        </form>
      )}
    </div>
  );
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60_000); return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `${many(Math.round(m / 60), 'hour')} ago` : new Date(t).toLocaleDateString(undefined, { dateStyle: 'medium' }); };
export const TITLES: Record<SyncState, string> = { off: 'Off', idle: 'All your computers are up to date', working: 'Syncing…', offline: 'No connection at the moment', problem: 'Something is in the way', password: 'Type your password to go on', removed: 'This computer was taken off', older: 'The sync has stopped', newer: 'Update Dockyard to go on', gone: 'Your Dockyard isn’t there any more', moved: 'Your Dockyard moved to another database' };
/** Only somebody can put these right, so the window says so by itself */
export const needsYou = (s: SyncView) => ['password', 'removed', 'older', 'newer', 'gone', 'moved', 'problem'].includes(s.state);
const SYSTEMS: Record<string, string> = { darwin: 'Mac', win32: 'Windows', linux: 'Linux' };

type Sub = 'add' | 'password' | 'recovery' | 'address' | 'move' | 'lost address' | 'lost' | 'leave' | { code: string } | null;

export function SyncPanel({ v, first = null, close, say }: { v: View; /** Straight to a new recovery key */ first?: 'recovery' | null; close: () => void; say: (t: Toast) => void }) {
  // It is asked once: setting it up turns it on before the recovery key was shown
  const [setup, setSetup] = useState(v.sync.state === 'off');
  // A stray Escape doesn’t take away a key that is shown only once
  const shut = () => { if (!isKeeping()) close(); };
  return (
    <Panel name="Sync" place="middle tall sync" close={shut} dim>
      {setup ? <Connect v={v} from="new" away={close} done={() => setSetup(false)} /> : v.sync.state === 'off' ? <Off again={() => setSetup(true)} /> : <Connected s={v.sync} safe={v.pass.state !== 'none'} both={oneKey(v)} mail={v.mail} first={first} close={close} say={say} />}
    </Panel>
  );
}
const Off = ({ again }: { again: () => void }) => <><h2 tabIndex={-1} data-first>Sync is off</h2><p class="lead">Everything is still on this computer.</p><div class="row end"><button class="main" onClick={again}>Set it up</button></div></>;

/** The passwords are locked like the sync, and so its key opens them too */
const oneKey = (v: View): boolean => v.pass.state !== 'none' && !v.pass.apart;

function Connected({ s, safe, both, mail, first, close, say }: { s: SyncView; both: boolean; mail: View['mail']; first: 'recovery' | null; /** There are passwords, which nobody could open again without that key */ safe: boolean; close: () => void; say: (t: Toast) => void }) {
  const [sub, setSub] = useState<Sub>(first);
  const [devices, setDevices] = useState<SyncDevice[]>([]);
  const [word, setWord] = useState('');
  const [name, setName] = useState(s.computer);
  const { busy, bad, ask, setBad } = useAsk();
  useEffect(() => { void act('syncDevices').then((x) => setDevices(x as SyncDevice[])); }, [s.last, s.state, s.computer]);
  const to = (x: Sub) => { setBad(''); setSub(x); };
  const head = (title: string, text: ComponentChildren) => <><button class="calm backto_" data-first onClick={() => to(null)}><Icon name="back" />Sync</button><h2>{title}</h2><p class="lead">{text}</p></>;
  const locked = s.state === 'password' || s.state === 'removed';
  const over = s.state === 'older' || s.state === 'gone' || s.state === 'moved';

  if (sub && typeof sub === 'object') return <Recovery code={sub.code} of={both ? 'both' : 'sync'} mail={mail} must={safe} done={() => to(null)} />;
  if (sub === 'add') return (
    <>
      {head('Add a computer', 'Everything you have here will be there too.')}
      <ol class="steps_">
        <li><span>Install Dockyard on the other computer, and open it.</span></li>
        <li><span>On its first screen click <b>I already use Dockyard</b>. If it is in use already, open Settings under the three dots, then Your cloud, then Sync, and click <b>I have one already</b>.</span></li>
        <li><span>Paste the address of your database.</span><button class="calm" onClick={() => void act('syncCopyAddress').then(() => say({ text: 'Address copied', detail: 'It leaves the clipboard after a minute' }))}>Copy the address</button></li>
        <li><span>Type your password.</span></li>
      </ol>
      <p class="hint">The address lets somebody into the database, though not into what is in it. Send it to yourself in a way that others don’t read, such as a password manager.</p>
    </>
  );
  if (sub === 'password') return (
    <>
      {head('A new password', 'Your computers stay connected. The next one that you add needs the new password.')}
      <NewPassword word="Change the password" busy={busy} bad={bad} done={async (p, h) => { if (await ask('syncPassword', p, h)) { to(null); say({ text: 'The password is changed' }); } }} />
    </>
  );
  if (sub === 'recovery') return (
    <>
      {head('A new recovery key', 'You get another key, and the one from before stops working.')}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="main" disabled={busy} onClick={async () => { const x = await ask<{ recovery: string }>('syncRecovery'); if (x) to({ code: x.recovery }); }}>{busy ? 'One moment…' : 'Make a new key'}</button></div>
    </>
  );
  if (sub === 'address' || sub === 'lost address') return (
    <>
      {head('Another address', 'For when the password of the database is a new one, or the same Dockyard is at another place now.')}
      <AddressForm how="syncMove" word="Use this address" done={(x) => { if (x.is === 'empty') setBad('That database is empty. To take everything there, go back and choose “Move to a new database”.'); else { to(sub === 'address' ? null : 'lost'); say({ text: 'The new address works' }); } }} />
      {bad && <Alert>{bad}</Alert>}
    </>
  );
  if (sub === 'move') return (
    <>
      {head('Move to a new database', 'Everything goes along, and the old one stays in use until all of it has arrived and was compared. Your other computers follow with one click.')}
      <Move done={(x) => { if (x.recovery) return to({ code: x.recovery }); to(null); if (x.late) setBad(`It moved, but the password is still the one from before. ${x.late}`); else say({ text: 'It moved', detail: 'The old database is still there, until you clear it' }); }} />
    </>
  );
  if (sub === 'lost') return (
    <>
      {head('I lost a computer', 'Whoever has it can’t read anything new after these two steps. What is on that computer is there still, so sign out of your sites elsewhere too.')}
      <h3>1. Give the database a new password</h3>
      <p class="hint">On the website of your database, reset its password. Then the old address stops working everywhere. Come back with the new one.</p>
      <div class="row"><button class="calm soft_" onClick={() => to('lost address')}>I have the new address</button></div>
      <h3>2. Lock everything again with a new key</h3>
      <p class="hint">Choose a new password for Dockyard. Your other computers ask for it once.</p>
      <NewPassword word="Lock everything again" busy={busy} bad={bad} done={async (p, h) => { const x = await ask<{ recovery: string }>('syncRenew', p, h); if (x) to({ code: x.recovery }); }} />
    </>
  );
  if (sub === 'leave') return (
    <>
      {head('Stop syncing', 'Whatever you choose, everything stays on this computer.')}
      <div class="items">
        <button class="item" onClick={async () => { await ask('syncLeave', false); }}><span class="grow"><b>Stop on this computer</b><small>Your other computers go on. You can connect this one again.</small></span></button>
        <button class="item" onClick={async () => { await ask('syncLeave', true); }}><span class="grow"><b style={{ color: 'var(--danger)' }}>Delete it from the database</b><small>For all computers. Each keeps what it has.</small></span></button>
      </div>
      {bad && <Alert>{bad}</Alert>}
    </>
  );
  const row = (title: string, text: string, x: Sub) => <button class="item" onClick={() => to(x)}><span class="grow"><b>{title}</b><small>{text}</small></span><Icon name="forward" /></button>;
  return (
    <>
      <div class={`status_ ${needsYou(s) ? 'bad' : s.state}`}>
        <h2 tabIndex={-1} data-first>{TITLES[s.state]}</h2>
        <p class="lead" role="status">{s.message || (s.state === 'working' ? 'One moment.' : `${s.last ? `Last ${ago(s.last)}` : 'Not yet'}, at ${s.place}.`)}{s.waiting > 0 && !locked && !over ? ` ${many(s.waiting, 'change')} still to send.` : ''}</p>
        {locked ? (
          <form onSubmit={async (e) => { e.preventDefault(); if (await ask('syncUnlock', word)) { setWord(''); say({ text: 'It goes on' }); } }}>
            <Secret id="s-word" label="Password" value={word} set={setWord} />
            {s.hint && <p class="hint">Your hint: {s.hint}</p>}
            <Elsewhere />
            {bad && <Alert>{bad}</Alert>}
            <div class="row end"><button class="main" disabled={!word || busy}>{busy ? 'One moment…' : 'Go on'}</button></div>
          </form>
        ) : s.state === 'moved' ? (
          <>
            {bad && <Alert>{bad}</Alert>}
            <div class="row end">{s.there ? <button class="main" disabled={busy} onClick={async () => { if (await ask('syncFollow')) say({ text: 'This computer is there too', detail: s.there }); }}>{busy ? 'One moment…' : 'Go on there'}</button> : <button class="main" onClick={() => to('address')}>Give the address</button>}</div>
          </>
        ) : over ? (
          <>
            <p class="hint">{s.state === 'older' ? 'Dockyard can put together what is there and what is here. Of each thing, the newest counts, and what the database lost goes back.' : 'If it is somewhere else now, give the new address. Otherwise disconnect, and begin anew.'}</p>
            {bad && <Alert>{bad}</Alert>}
            <div class="row end">{s.state === 'gone' ? <button class="main" disabled={busy} onClick={() => void ask('syncLeave', false)}>Disconnect</button> : <button class="main" disabled={busy} onClick={async () => { if (await ask('syncAgain')) say({ text: 'It goes on' }); }}>{busy ? 'One moment…' : 'Put it together'}</button>}</div>
          </>
        ) : s.state !== 'newer' && <div class="row"><button class="main" disabled={s.state === 'working'} onClick={() => void act('syncNow')}>Sync now</button></div>}
      </div>
      {(locked || s.state === 'gone' || (s.state === 'moved' && s.there)) && <div class="items">{row('Another address', 'If the password of the database is a new one, or it moved', 'address')}</div>}
      {!locked && !over && (
        <>
          <h3>Your computers</h3>
          <div class="items">
            {[...devices].sort((a, b) => Number(b.here) - Number(a.here) || b.seen - a.seen).map((d) => (
              <div key={d.id} class="item"><span class="grow"><b>{d.name}</b><small>{d.here ? 'This one' : `${SYSTEMS[d.system] ?? 'Computer'}, last ${ago(d.seen)}`}</small></span>{!d.here && <button class="calm" aria-label={`Take ${d.name} off`} onClick={async () => { if (await ask('syncRemoveDevice', d.id)) setDevices(devices.filter((x) => x.id !== d.id)); }}>Take off</button>}</div>
            ))}
            {row('Add a computer', 'How to have all this on another one', 'add')}
          </div>
          {bad && <Alert>{bad}</Alert>}
          {s.old && (
            <section class="old-db" aria-label="The old database">
              <h3>The old database</h3>
              <p class="hint">{s.old.waits.length ? <><b>{s.old.waits.join(', ')}</b> {s.old.waits.length > 1 ? 'haven’t' : 'hasn’t'} moved yet. Open Dockyard there and look under Sync. Keep the one at {s.old.place} until then.</> : <>All your computers have moved, so nothing needs the one at {s.old.place} any more.</>}</p>
              <div class="row" style={{ alignItems: 'center' }}><button class={s.old.waits.length ? 'calm soft_' : 'main'} disabled={busy} onClick={async () => { if (await ask('syncClearOld')) say({ text: 'The old database is clear' }); }}>Clear it…</button><button class="calm" onClick={() => void act('syncKeepOld')}>Leave it as it is</button></div>
            </section>
          )}
          <h3>On this computer</h3>
          <label class="quiet" for="s-name">Its name</label>
          <input id="s-name" class="field" maxLength={40} autocomplete="off" value={name} onInput={(e) => setName(e.currentTarget.value)} onChange={() => void act('syncChange', { computer: name })} />
          <Switch title="Its own layout" text="Where the list is and what is in the bar. Colours are the same everywhere." on={s.ownLayout} set={(on) => void act('syncChange', { ownLayout: on })} />
          <Switch title="Ask for my password at every start" text="The key isn’t kept on this computer then. Good for one that others use too." on={s.ask} set={(on) => void act('syncChange', { ask: on })} />
          <p class="hint">What goes along is on the page “What is synced” of the settings.</p>
          <h3>Password and database</h3>
          <div class="items">
            {row('Change the password', 'You don’t need the old one here', 'password')}
            {row(s.recovery ? 'New recovery key' : 'Make a recovery key', s.recovery ? 'If you lost it, or somebody saw it' : 'For when you forget the password', 'recovery')}
            {row('Move to a new database', 'With everything in it, and a new password if you like', 'move')}
            {row('Another address', 'If the database has a new password or address', 'address')}
            {row('I lost a computer', 'Lock it out', 'lost')}
          </div>
        </>
      )}
      <div class="items" style={{ marginTop: '10px' }}>{row('Stop syncing', 'Everything stays on this computer', 'leave')}</div>
      <div class="row end"><button class="calm" onClick={close}>Close</button></div>
    </>
  );
}
