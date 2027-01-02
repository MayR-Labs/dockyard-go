import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { AppView, PassAsk, Toast, View } from '../shared/view.ts';
import { Drawing } from './art.tsx';
import { act, Icon, Panel } from './parts.tsx';
import { Alert, Hint, isKeeping, NewPassword, once, Recovery, Secret, useAsk } from './safe.tsx';
import { Vault } from './vault.tsx';
import { Whole } from './whole.tsx';

/** What was just clicked isn't there any more, so the keyboard goes on at the top of the new part */
const atTop = (): void => { const p = document.querySelector<HTMLElement>('.panel.pass_'); (p?.querySelector<HTMLElement>('[data-first]') ?? p)?.focus(); };

/** Passwords: made, unlocked, looked through. `then` is what somebody wanted before they were asked for the password */
type Within = { v: View; a: AppView | undefined; close: () => void; say: (t: Toast) => void; sync: () => void; then: (() => void) | null };
/** Over a page that wants one, until they are open */
export const PassPanel = (x: Within) => <Panel name="Passwords" place="middle tall pass_" close={() => { if (!isKeeping()) x.close(); }} dim><Within {...x} /></Panel>;
/** Where they are looked after */
export const PassScreen = (x: Omit<Within, 'then'>) => <Whole name="Passwords" art="pass" text="Locked with a key that only you have, and filled in when you click." place="pass_" close={x.close}><Within {...x} then={null} /></Whole>;

function Within({ v, a, close, say, sync, then }: Within) {
  const { state } = v.pass;
  const [code, setCode_] = useState<string | null>(once.key);
  const setCode = (x: string | null) => { once.key = x; setCode_(x); };
  useLayoutEffect(atTop, [state, code]);
  return (
    <>
      {code ? <Recovery code={code} of={v.pass.synced ? 'both' : 'pass'} mail={v.mail} must done={() => { setCode(null); then?.(); }} />
        : state === 'none' ? <Begin v={v} close={close} done={setCode} />
        : state === 'locked' ? <Unlock v={v} close={close} done={() => then?.()} />
        : state === 'open' ? (then ? null : <Vault v={v} a={a} close={close} say={say} sync={sync} />)
        : <Stuck newer={state === 'newer'} close={close} />}
    </>
  );
}

const Stuck = ({ newer, close }: { newer: boolean; close: () => void }) => (
  <>
    <h2 tabIndex={-1} data-first>{newer ? 'Update Dockyard to see them' : 'The file of your passwords can’t be read'}</h2>
    <p class="lead">{newer ? 'Your passwords were written by a newer Dockyard than this one. They are untouched. Update it with dockyard update in a terminal.' : 'It is kept as it is in Dockyard’s folder, and nothing is written over it. If you have a backup, bring it back in Settings, Sync and backup.'}</p>
    <div class="row end"><button class="main" onClick={close}>Close</button></div>
  </>
);

/** The same beginning in the first steps, which have no panel of their own around it */
export function FirstPasswords({ v, close, done }: { v: View; close: () => void; done: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  useLayoutEffect(atTop, [code]);
  return code ? <Recovery code={code} of={v.pass.synced ? 'both' : 'pass'} mail={v.mail} must done={done} /> : <Begin v={v} close={close} done={setCode} />;
}

function Begin({ v, close, done }: { v: View; close: () => void; done: (code: string) => void }) {
  const [on, setOn] = useState(false);
  const [word, setWord] = useState('');
  const { busy, bad, ask } = useAsk();
  const make = async (password: string, hint = '') => { const x = await ask<{ recovery: string }>('passMake', password, hint); if (x) done(x.recovery); };
  if (!on) return (
    <>
      <div class="vhero_"><Drawing of="pass" size={84} /><h2 tabIndex={-1} data-first>Keep your passwords here</h2>
        <p class="lead">Sign in once, and Dockyard asks whether to keep the password. Next time, one click on the key above the page fills it in.</p></div>
      <ul class="vwhy_">{([['lock', 'Only you have the key', 'It is made from your password, on this computer. We can’t open them, and can’t reset it.'], ['web', 'Only for the exact site', 'A page that only looks like the real one gets nothing.'], ['key', 'Only when you click', 'Nothing is filled in by itself, and no page can ask for it.']] as const).map(([icon, title, words]) => <li key={icon}><Icon name={icon} /><b>{title}</b><span>{words}</span></li>)}</ul>
      <div class="row vgoes_"><button class="calm" onClick={close}>Not now</button><button class="main" onClick={() => setOn(true)}>Begin</button></div>
      <p class="hint vmid_">Whoever can use this computer as you while they are unlocked can use them too, as with any password manager. Dockyard has not been checked by an outside expert yet.</p>
    </>
  );
  if (v.pass.synced) return (
    <form class="vcard_" onSubmit={(e) => { e.preventDefault(); if (word && !busy) void make(word); }}>
      <h2 tabIndex={-1}>Type the password of your sync</h2>
      <p class="lead">Your passwords get the same one, so there is only one to remember. They go to your other computers too, locked before they leave this one.</p>
      <Secret id="s-word" label="Password" first value={word} set={setWord} />
      <p class="hint">You get a new recovery key that opens both. The one from before stops working.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={() => setOn(false)}>Back</button><button class="main" disabled={!word || busy}>{busy ? 'One moment…' : 'Go on'}</button></div>
    </form>
  );
  return (
    <div class="vcard_">
      <h2 tabIndex={-1}>One password for all the others</h2>
      <p class="lead">Choose one that you don’t use anywhere else. Nobody can look it up for you.</p>
      <NewPassword seen="You see it whenever Dockyard asks for the password." word="Lock them with it" busy={busy} bad={bad} done={(p, h) => void make(p, h)} />
      <button type="button" class="calm vquiet_" onClick={() => setOn(false)}>Back</button>
    </div>
  );
}

function Unlock({ v, close, done }: { v: View; close: () => void; done: () => void }) {
  const [word, setWord] = useState('');
  const [lost, setLost] = useState(false);
  const { busy, bad, setBad, ask } = useAsk();
  useLayoutEffect(atTop, [lost]);
  if (lost) return (
    <div class="vcard_">
      <button class="calm backto_" data-first onClick={() => { setBad(''); setLost(false); }}><Icon name="back" />Back</button>
      <h2>If you forgot it</h2>
      <ol class="vways_">
        <li><b>You have your recovery key</b><span>Type it where the password goes. It opens them, and you can choose a new password under Options.</span><button class="calm soft_" onClick={() => { setBad(''); setLost(false); }}>Type the recovery key</button></li>
        {v.pass.synced && <li><b>They are open on another computer</b><span>There open Settings, Your cloud, Sync, and choose “Change the password”. It doesn’t ask for the old one. A moment later the new one opens them here too.</span></li>}
        <li><b>If you have neither</b><span>Nobody can open them then, and that includes us. You can delete them{v.pass.synced ? ', here and on your other computers,' : ''} and begin anew. Then use “Forgot your password?” on each site.</span><button class="stop" disabled={busy} onClick={() => void ask('passForget')}>Delete them and begin anew</button></li>
      </ol>
      {bad && <Alert>{bad}</Alert>}
    </div>
  );
  return (
    <form class={`vcard_ vunlock_ ${bad ? 'vno_' : ''}`} onSubmit={async (e) => { e.preventDefault(); if (!word || busy) return; if (await ask('passUnlock', word)) done(); else document.querySelector<HTMLInputElement>('#s-word')?.select(); }}>
      <div class="vhero_"><Drawing of="pass" size={72} /><h2 tabIndex={-1}>Your passwords are locked</h2>
        <p class="lead">{v.pass.stale ? 'Your sync has a new password since you lost a computer. These still have the one from before.' : v.pass.apart ? 'Your sync may have another password by now. Type the one that these had last.' : v.pass.synced ? 'It is the same password as that of your sync.' : 'Type the password that you chose for them.'}</p></div>
      <Secret id="s-word" label="Password, or your recovery key" first value={word} set={setWord} />
      <Hint of={v.pass.hint} />
      {bad && <Alert>{bad}</Alert>}
      <button class="main wide_" disabled={!word || busy}>{busy ? 'Unlocking…' : 'Unlock'}</button>
      <div class="vends_"><button type="button" class="calm" onClick={() => setLost(true)}>I forgot it</button><button type="button" class="calm" onClick={close}>Cancel</button></div>
    </form>
  );
}

/** Above the page, after somebody signed in there */
export function AskBar({ ask, locked, unlock }: { ask: PassAsk; locked: boolean; unlock: (user: string) => void }) {
  const [user, setUser] = useState(ask.user);
  useEffect(() => setUser(ask.user), [ask.user]);
  const say = (yes: string) => act('passAnswer', ask.app, yes, user);
  const save = () => { if (locked) unlock(user); else void say('save'); };
  return (
    <form class="askbar" aria-label={ask.made ? `The new password for ${ask.site}` : `Keep the password for ${ask.site}?`} onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Icon name="key" />
      <b class="cut" role="status">{ask.made ? `The new password for ${ask.site} is kept` : `${ask.change ? 'Change the kept password' : 'Keep this password'} for ${ask.site}?`}</b>
      <input class="field" aria-label="Name or email" placeholder="Name or email" autocomplete="off" spellcheck={false} value={user} onInput={(e) => setUser(e.currentTarget.value)} />
      <button class="main">{locked ? 'Unlock to save' : ask.made ? (ask.change ? 'Use it instead of the old one' : 'Save the name') : ask.change ? 'Change it' : 'Save'}</button>
      <button type="button" class="calm" onClick={() => void say('no')}>{ask.made ? 'Don’t keep it' : 'Not now'}</button>
      {!ask.made && <button type="button" class="calm" onClick={() => void say('never')}>Never here</button>}
    </form>
  );
}
