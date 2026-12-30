import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Guide, GUIDES, guideOf } from '../shared/guides.ts';
import type { SyncDevice, SyncLook, SyncState, SyncThere, SyncView, Toast, View } from '../shared/view.ts';
import { act, Icon, Panel, Switch } from './parts.tsx';

const SHORTEST = 10;
type Bad = { error: string; code: string };
const failed = (x: unknown): x is Bad => typeof x === 'object' && x !== null && 'error' in x;
const Alert = ({ children }: { children: ComponentChildren }) => <p class="hint" role="alert" style={{ color: 'var(--danger)' }}>{children}</p>;
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Asks the rest of Dockyard, and keeps what went wrong */
function useAsk() {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const here = useRef(true);
  useEffect(() => () => { here.current = false; }, []);
  const ask = async <T,>(name: string, ...args: unknown[]): Promise<T | null> => {
    setBusy(true);
    setBad('');
    const x = await act(name, ...args).catch(() => ({ error: 'That didn’t work. Try it again.', code: 'other' }));
    if (!here.current) return null;
    setBusy(false);
    if (failed(x)) { setBad(x.error); return null; }
    return x as T;
  };
  return { busy, bad, setBad, ask };
}

/** A password that can be looked at while it is typed */
function Secret({ id, label, value, set, fresh, first }: { id: string; label: string; value: string; set: (x: string) => void; fresh?: boolean; first?: boolean }) {
  const [seen, setSeen] = useState(false);
  return (
    <>
      <label for={id}>{label}</label>
      <div class="secret_"><input id={id} class="field" {...(first ? { 'data-first': true } : {})} type={(seen ? 'text' : 'password') as 'password'} autocomplete={fresh ? 'new-password' : 'off'} spellcheck={false} value={value} onInput={(e) => set(e.currentTarget.value)} /><button type="button" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div>
    </>
  );
}

/** A new password with a hint, the same wherever one is made */
function NewPassword({ word, busy, bad, children, done }: { word: string; busy: boolean; bad: string; children?: ComponentChildren; done: (password: string, hint: string) => void }) {
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [hint, setHint] = useState('');
  const ready = one.length >= SHORTEST && one === two && !busy;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) done(one, hint); }}>
      <Secret id="s-one" label="Password" fresh first value={one} set={setOne} />
      <Secret id="s-two" label="The same password again" fresh value={two} set={setTwo} />
      <p class="hint" aria-live="polite">{one && one.length < SHORTEST ? `At least ${SHORTEST} characters. A few words in a row are easy to remember.` : two && one !== two ? 'The two are not the same yet.' : 'Four or five words that have nothing to do with each other are very strong.'}</p>
      <label for="s-hint">A hint, if you like</label>
      <input id="s-hint" class="field" maxLength={120} autocomplete="off" value={hint} placeholder="Something only you understand" onInput={(e) => setHint(e.currentTarget.value)} />
      <p class="hint">You see it when you connect another computer. The hint isn’t locked, so don’t put the password in it.</p>
      {children}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="main" disabled={!ready}>{busy ? 'One moment…' : word}</button></div>
    </form>
  );
}

/** The key that opens it when the password is forgotten. It is shown now, and never again */
let keeping = false;
function Recovery({ code, done }: { code: string; done: () => void }) {
  const [kept, setKept] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { keeping = true; return () => { keeping = false; }; }, []);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <h2 tabIndex={-1} data-first>Keep your recovery key</h2>
      <p class="lead">If you ever forget your password, this key opens your Dockyard. It is shown only now. Without the password and without this key nobody can open it, and that includes us.</p>
      <div class="code_" role="group" aria-label="Your recovery key">{code.split('-').map((x, i) => <span key={i}>{x}</span>)}</div>
      <div class="row">
        <button class="calm soft_" onClick={() => void act('saveRecovery', code).then(() => { setSaved(true); setKept(true); }, () => {})}>{saved ? 'It is in your Downloads' : 'Save as a file'}</button>
        <button class="calm soft_" onClick={() => { void act('copySecret', code); setCopied(true); setKept(true); }}>{copied ? 'Copied for a minute' : 'Copy'}</button>
      </div>
      <p class="hint">Print it, or put it in a password manager. Not beside the address of your database.</p>
      <div class="row end">{!kept && <button class="calm" onClick={done}>Go on without it</button>}<button class="main" disabled={!kept} onClick={done}>I’ve kept it safe</button></div>
    </>
  );
}

/** An address is given, and looked at. The certificate is shown if nobody vouches for it */
function AddressForm({ how, word = 'Connect', done, back }: { how: 'syncLook' | 'syncMove'; word?: string; done: (x: Exclude<SyncLook, { is: 'untrusted' | 'newer' }>) => void; back?: (() => void) | undefined }) {
  const { busy, bad, setBad, ask } = useAsk();
  const [url, setUrl] = useState('');
  const [odd, setOdd] = useState<{ print: string; place: string } | null>(null);
  const look = async (trusted: string | null) => {
    if (!url.trim() || busy) return;
    const x = await ask<SyncLook>(how, url, trusted);
    if (!x) return;
    if (x.is === 'untrusted') return setOdd(x);
    if (x.is === 'newer') return setBad('That was made by a newer Dockyard. Update this one first, with dockyard update in a terminal.');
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
          <p class="lead">Paste the address of your database. On your other computer it is under the three dots, Sync, Add a computer.</p>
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
      {s.at === 'keep' && <Recovery code={s.code} done={() => done(false)} />}
      {s.at === 'enter' && (
        <form onSubmit={async (e) => { e.preventDefault(); if (!word || busy) return; const there = await ask<SyncThere>('syncEnter', word); if (there) { setComputer(there.computer); go({ at: 'join', there }); } }}>
          <h2 tabIndex={-1}>{s.found ? 'There is a Dockyard in it already' : 'Found it'}</h2>
          <p class="lead">Type its password{s.recovery ? ', or your recovery key' : ''}.</p>
          <Secret id="s-word" label="Password" first value={word} set={setWord} />
          {s.hint && <p class="hint">Your hint: {s.hint}</p>}
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button type="button" class="calm" onClick={() => go(s.found ? { at: 'pick' } : { at: 'old' })}>Back</button><button class="main" disabled={!word || busy}>{busy ? 'Opening it…' : 'Open it'}</button></div>
        </form>
      )}
      {s.at === 'join' && (
        <form onSubmit={(e) => { e.preventDefault(); void act('syncJoin', s.there.here ? how : 'replace', computer, own).catch(() => {}); done(true); }}>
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
          <div class="row end"><button type="button" class="calm" onClick={() => go({ at: 'old' })}>Back</button><button class="main" data-first>Bring it here</button></div>
        </form>
      )}
    </div>
  );
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60_000); return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `${many(Math.round(m / 60), 'hour')} ago` : new Date(t).toLocaleDateString(undefined, { dateStyle: 'medium' }); };
const TITLES: Record<SyncState, string> = { off: 'Off', idle: 'All your computers are up to date', working: 'Syncing…', offline: 'No connection at the moment', problem: 'Something is in the way', password: 'Type your password to go on', removed: 'This computer was taken off', older: 'The sync has stopped', newer: 'Update Dockyard to go on', gone: 'Your Dockyard isn’t there any more' };
/** Only somebody can put these right, so the window says so by itself */
export const needsYou = (s: SyncView) => ['password', 'removed', 'older', 'newer', 'gone', 'problem'].includes(s.state);
const SYSTEMS: Record<string, string> = { darwin: 'Mac', win32: 'Windows', linux: 'Linux' };

type Sub = 'add' | 'password' | 'recovery' | 'address' | 'lost address' | 'lost' | 'leave' | { code: string } | null;

export function SyncPanel({ v, close, say }: { v: View; close: () => void; say: (t: Toast) => void }) {
  // It is asked once: setting it up turns it on before the recovery key was shown
  const [setup, setSetup] = useState(v.sync.state === 'off');
  // A stray Escape doesn’t take away a key that is shown only once
  const shut = () => { if (!keeping) close(); };
  return (
    <Panel name="Sync" place="middle tall sync" close={shut} dim>
      {setup ? <Connect v={v} from="new" away={close} done={() => setSetup(false)} /> : v.sync.state === 'off' ? <Off again={() => setSetup(true)} /> : <Connected s={v.sync} close={close} say={say} />}
    </Panel>
  );
}
const Off = ({ again }: { again: () => void }) => <><h2 tabIndex={-1} data-first>Sync is off</h2><p class="lead">Everything is still on this computer.</p><div class="row end"><button class="main" onClick={again}>Set it up</button></div></>;

function Connected({ s, close, say }: { s: SyncView; close: () => void; say: (t: Toast) => void }) {
  const [sub, setSub] = useState<Sub>(null);
  const [devices, setDevices] = useState<SyncDevice[]>([]);
  const [word, setWord] = useState('');
  const [name, setName] = useState(s.computer);
  const { busy, bad, ask, setBad } = useAsk();
  useEffect(() => { void act('syncDevices').then((x) => setDevices(x as SyncDevice[])); }, [s.last, s.state, s.computer]);
  const to = (x: Sub) => { setBad(''); setSub(x); };
  const head = (title: string, text: ComponentChildren) => <><button class="calm backto_" data-first onClick={() => to(null)}><Icon name="back" />Sync</button><h2>{title}</h2><p class="lead">{text}</p></>;
  const locked = s.state === 'password' || s.state === 'removed';
  const over = s.state === 'older' || s.state === 'gone';

  if (sub && typeof sub === 'object') return <Recovery code={sub.code} done={() => to(null)} />;
  if (sub === 'add') return (
    <>
      {head('Add a computer', 'Everything you have here will be there too.')}
      <ol class="steps_">
        <li><span>Install Dockyard on the other computer, and open it.</span></li>
        <li><span>On its first screen click <b>I already use Dockyard</b>. If it is in use already, open the three dots, then Sync, and click <b>I have one already</b>.</span></li>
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
      {head('Another address', 'For when the password of the database is a new one, or you moved it to another place. It has to have the same Dockyard in it.')}
      <AddressForm how="syncMove" word="Use this address" done={(x) => { if (x.is === 'empty') setBad('That database is empty. To move there, copy the three dockyard_ tables first.'); else { to(sub === 'address' ? null : 'lost'); say({ text: 'The new address works' }); } }} />
      {bad && <Alert>{bad}</Alert>}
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
            {bad && <Alert>{bad}</Alert>}
            <div class="row end"><button class="main" disabled={!word || busy}>{busy ? 'One moment…' : 'Go on'}</button></div>
          </form>
        ) : over ? (
          <>
            <p class="hint">{s.state === 'older' ? 'Dockyard can put together what is there and what is here. Of each thing, the newest counts, and what the database lost goes back.' : 'If it is somewhere else now, give the new address. Otherwise disconnect, and begin anew.'}</p>
            {bad && <Alert>{bad}</Alert>}
            <div class="row end">{s.state === 'gone' ? <button class="main" disabled={busy} onClick={() => void ask('syncLeave', false)}>Disconnect</button> : <button class="main" disabled={busy} onClick={async () => { if (await ask('syncAgain')) say({ text: 'It goes on' }); }}>{busy ? 'One moment…' : 'Put it together'}</button>}</div>
          </>
        ) : s.state !== 'newer' && <div class="row"><button class="main" disabled={s.state === 'working'} onClick={() => void act('syncNow')}>Sync now</button></div>}
      </div>
      {(locked || s.state === 'gone') && <div class="items">{row('Another address', 'If the password of the database is a new one, or it moved', 'address')}</div>}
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
          <h3>On this computer</h3>
          <label class="quiet" for="s-name">Its name</label>
          <input id="s-name" class="field" maxLength={40} autocomplete="off" value={name} onInput={(e) => setName(e.currentTarget.value)} onChange={() => void act('syncChange', { computer: name })} />
          <Switch title="Its own layout" text="Where the list is and what is in the bar. Colours are the same everywhere." on={s.ownLayout} set={(on) => void act('syncChange', { ownLayout: on })} />
          <Switch title="Ask for my password at every start" text="The key isn’t kept on this computer then. Good for one that others use too." on={s.ask} set={(on) => void act('syncChange', { ask: on })} />
          <h3>Password and database</h3>
          <div class="items">
            {row('Change the password', 'You don’t need the old one here', 'password')}
            {row(s.recovery ? 'New recovery key' : 'Make a recovery key', s.recovery ? 'If you lost it, or somebody saw it' : 'For when you forget the password', 'recovery')}
            {row('Another address', 'If the database moved or has a new password', 'address')}
            {row('I lost a computer', 'Lock it out', 'lost')}
          </div>
        </>
      )}
      <div class="items" style={{ marginTop: '10px' }}>{row('Stop syncing', 'Everything stays on this computer', 'leave')}</div>
      <div class="row end"><button class="calm" onClick={close}>Close</button></div>
    </>
  );
}
