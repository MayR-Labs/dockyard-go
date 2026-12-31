import { Whole } from './whole.tsx';
import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import type { Listed, Secret as Kept } from '../shared/secrets.ts';
import { siteName, siteOf } from '../shared/secrets.ts';
import type { AppView, PassAsk, Toast, View } from '../shared/view.ts';
import { act, ago, Choice, Icon, Panel } from './parts.tsx';
import { FileButton } from './move.tsx';
import { Alert, Hint, isKeeping, many, NewPassword, Recovery, Secret, useAsk } from './safe.tsx';

interface Login { login: string; name: string }
type Sub = null | 'add' | 'more' | 'password' | 'recovery' | 'bring' | 'take' | 'wipe' | 'renew' | 'left' | { one: string } | { change: Kept } | { code: string };
const SHOWN = 200;
/** What was just clicked isn't there any more, so the keyboard goes on at the top of the new part */
const atTop = (): void => { const p = document.querySelector<HTMLElement>('.panel.pass_'); (p?.querySelector<HTMLElement>('[data-first]') ?? p)?.focus(); };
const who = (x: { user: string }) => x.user || 'Without a name';

/** Passwords: made, unlocked, looked through. `then` is what somebody wanted before they were asked for the password */
/** A recovery key is shown once. Whoever looks at an app before they wrote it down finds it here again */
let shownOnce: string | null = null;

type Within = { v: View; a: AppView | undefined; close: () => void; say: (t: Toast) => void; sync: () => void; then: (() => void) | null };
/** Over a page that wants one, until they are open */
export const PassPanel = (x: Within) => <Panel name="Passwords" place="middle tall pass_" close={() => { if (!isKeeping()) x.close(); }} dim><Within {...x} /></Panel>;
/** Where they are looked after */
export const PassScreen = (x: Omit<Within, 'then'>) => <Whole name="Passwords" art="pass" text="Locked with a key that only you have, and filled in when you click." place="pass_" close={x.close}><Within {...x} then={null} /></Whole>;

function Within({ v, a, close, say, sync, then }: Within) {
  const { state } = v.pass;
  const [code, setCode_] = useState<string | null>(shownOnce);
  const setCode = (x: string | null) => { shownOnce = x; setCode_(x); };
  useLayoutEffect(atTop, [state, code]);
  return (
    <>
      {code ? <Recovery code={code} of="your passwords" must done={() => { setCode(null); then?.(); }} />
        : state === 'none' ? <Begin v={v} close={close} done={setCode} />
        : state === 'locked' ? <Unlock v={v} close={close} done={() => then?.()} />
        : state === 'open' ? (then ? null : <Open v={v} a={a} close={close} say={say} sync={sync} />)
        : <Stuck newer={state === 'newer'} close={close} />}
    </>
  );
}

const Stuck = ({ newer, close }: { newer: boolean; close: () => void }) => (
  <>
    <h2 tabIndex={-1} data-first>{newer ? 'Update Dockyard to see them' : 'The file of your passwords can’t be read'}</h2>
    <p class="lead">{newer ? 'Your passwords were written by a newer Dockyard than this one. They are untouched. Update it with dockyard update in a terminal.' : 'It is kept as it is in Dockyard’s folder, and nothing is written over it. If you have a backup, bring it back under the three dots, Backup.'}</p>
    <div class="row end"><button class="main" onClick={close}>Close</button></div>
  </>
);

/** The same beginning in the first steps, which have no panel of their own around it */
export function FirstPasswords({ v, close, done }: { v: View; close: () => void; done: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  useLayoutEffect(atTop, [code]);
  return code ? <Recovery code={code} of="your passwords" must done={done} /> : <Begin v={v} close={close} done={setCode} />;
}

function Begin({ v, close, done }: { v: View; close: () => void; done: (code: string) => void }) {
  const [on, setOn] = useState(false);
  const [word, setWord] = useState('');
  const { busy, bad, ask } = useAsk();
  const make = async (password: string, hint = '') => { const x = await ask<{ recovery: string }>('passMake', password, hint); if (x) done(x.recovery); };
  if (!on) return (
    <>
      <h2 tabIndex={-1} data-first>Keep your passwords here</h2>
      <p class="lead">Sign in once, and Dockyard asks whether to keep the password. Next time, one click on the key above the page fills it in.</p>
      <ul class="facts_">
        <li><b>Locked with a key that only you have.</b> The key is made from your password on this computer. We can’t open them, and can’t reset it.</li>
        <li><b>Only for the exact site.</b> A page that only looks like the real one gets nothing.</li>
        <li><b>Only when you click.</b> Nothing is filled in by itself, and no page can ask for it.</li>
      </ul>
      <p class="hint">Whoever can use this computer as you while they are unlocked can use them too, as with any password manager. Dockyard has not been checked by an outside expert yet.</p>
      <div class="row end"><button class="calm" onClick={close}>Not now</button><button class="main" onClick={() => setOn(true)}>Begin</button></div>
    </>
  );
  if (v.pass.synced) return (
    <form onSubmit={(e) => { e.preventDefault(); if (word && !busy) void make(word); }}>
      <h2 tabIndex={-1}>Type the password of your sync</h2>
      <p class="lead">Your passwords get the same one, so there is only one to remember. They go to your other computers too, locked before they leave this one.</p>
      <Secret id="s-word" label="Password" first value={word} set={setWord} />
      <p class="hint">You get a new recovery key that opens both. The one from before stops working.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={() => setOn(false)}>Back</button><button class="main" disabled={!word || busy}>{busy ? 'One moment…' : 'Go on'}</button></div>
    </form>
  );
  return (
    <>
      <h2 tabIndex={-1}>One password for all the others</h2>
      <p class="lead">Choose one that you don’t use anywhere else. Nobody can look it up for you.</p>
      <NewPassword seen="You see it whenever Dockyard asks for the password." word="Lock them with it" busy={busy} bad={bad} done={(p, h) => void make(p, h)} />
    </>
  );
}

/** So many went at once that it may not have been meant */
const Lost = ({ n }: { n: number }) => n > 0 ? <div class="warn_"><b>{many(n, 'password')} {n === 1 ? 'was' : 'were'} deleted or replaced on another computer</b><p>Was that you? If not, bring {n === 1 ? 'it' : 'them'} back, and lock your sync with a new key, under Sync, I lost a computer.</p><div class="row"><button class="calm soft_" onClick={() => void act('passLost', true)}>Bring {n === 1 ? 'it' : 'them'} back</button><button class="calm soft_" onClick={() => void act('passLost', false)}>Delete here too</button></div></div> : null;

function Unlock({ v, close, done }: { v: View; close: () => void; done: () => void }) {
  const [word, setWord] = useState('');
  const [lost, setLost] = useState(false);
  const { busy, bad, setBad, ask } = useAsk();
  useLayoutEffect(atTop, [lost]);
  if (lost) return (
    <>
      <button class="calm backto_" data-first onClick={() => { setBad(''); setLost(false); }}><Icon name="back" />Back</button>
      <h2>If you forgot it</h2>
      <p class="lead">Type your recovery key where the password goes. Without the password and without that key nobody can open them, and that includes us.</p>
      <p class="hint">If you have neither, you can delete them{v.pass.synced ? ', here and on your other computers,' : ''} and begin anew. Then use “Forgot your password?” on each site.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="stop" disabled={busy} onClick={() => void ask('passForget')}>Delete them and begin anew</button></div>
    </>
  );
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (word && !busy && await ask('passUnlock', word)) done(); }}>
      <h2 tabIndex={-1}>Your passwords are locked</h2>
      <p class="lead">{v.pass.stale ? 'Your sync has a new password since you lost a computer. These still have the one from before.' : v.pass.apart ? 'Your sync may have another password by now. Type the one that these had last.' : v.pass.synced ? 'It is the same password as that of your sync.' : 'Type the password that you chose for them.'} Your recovery key works too.</p>
      <Secret id="s-word" label="Password" first value={word} set={setWord} />
      <Hint of={v.pass.hint} />
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={() => setLost(true)}>I forgot it</button><button type="button" class="calm" onClick={close}>Cancel</button><button class="main" disabled={!word || busy}>{busy ? 'Unlocking…' : 'Unlock'}</button></div>
    </form>
  );
}

function Open({ v, a, close, say, sync }: { v: View; a: AppView | undefined; close: () => void; say: (t: Toast) => void; sync: () => void }) {
  const [sub, setSub] = useState<Sub>(null);
  const [all, setAll] = useState<Listed[] | null>(null);
  const [logins, setLogins] = useState<Login[]>([]);
  const [text, setText] = useState('');
  const [only, setOnly] = useState<'all' | 'again' | 'short'>('all');
  const [n, again] = useState(0);
  const { busy, bad, setBad, ask } = useAsk();
  const load = () => again((x) => x + 1);
  useEffect(() => { void act('passList').then((x) => { if (Array.isArray(x)) setAll(x as Listed[]); }, () => {}); }, [v.pass.count, n]);
  useEffect(() => { void act('passLogins').then((x) => setLogins(x as Login[]), () => {}); }, []);
  const to = (x: Sub) => { setBad(''); shownOnce = x && typeof x === 'object' && 'code' in x ? x.code : null; setSub(x); };
  useLayoutEffect(atTop, [sub, all === null]);
  const here = a && a.awake ? siteOf(a.address) : null;
  const list = useMemo(() => {
    const q = text.trim().toLowerCase();
    return (all ?? []).filter((x) => (only === 'all' || (only === 'again' ? x.again > 0 : x.short)) && (!q || siteName(x.site).toLowerCase().includes(q) || x.user.toLowerCase().includes(q)))
      .sort((x, y) => Number(y.site === here) - Number(x.site === here) || siteName(x.site).localeCompare(siteName(y.site)) || x.user.localeCompare(y.user));
  }, [all, text, only, here]);
  const nameOf = (login: string) => logins.find((l) => l.login === login)?.name ?? '';
  const twice = (x: Listed) => (all ?? []).some((y) => y !== x && y.site === x.site && y.user === x.user);
  const head = (title: string, words: string, back: Sub = 'more') => <><button class="calm backto_" data-first onClick={() => to(back)}><Icon name="back" />{back === 'more' ? 'Options' : 'Passwords'}</button><h2>{title}</h2><p class="lead">{words}</p></>;

  if (sub && typeof sub === 'object' && 'code' in sub) return <Recovery code={sub.code} of="your passwords" must done={() => to(null)} />;
  if (sub && typeof sub === 'object' && 'one' in sub) return <One id={sub.one} here={here} a={a} nameOf={nameOf} back={() => to(null)} change={(x) => to({ change: x })} gone={() => { to(null); load(); say({ text: 'The password is deleted' }); }} close={close} say={say} />;
  if (sub === 'add' || (sub && typeof sub === 'object')) {
    const old = sub === 'add' ? null : sub.change;
    return <Edit old={old} logins={logins} first={{ site: here ?? '', login: a?.login ?? '' }} back={() => to(old ? { one: old.id } : null)} done={(id) => { load(); to({ one: id }); say({ text: old ? 'It is changed' : 'The password is kept' }); }} />;
  }
  if (sub === 'password') return (
    <>
      {head('A new password', 'It opens all your passwords from now on, and the hint goes with it. The recovery key stays the same. If you only want another hint, type the password that you have.')}
      <NewPassword seen="You see it whenever Dockyard asks for the password." word="Change the password" busy={busy} bad={bad} done={async (p, h) => { if (await ask('passPassword', p, h)) { to(null); say({ text: 'The password is changed' }); } }} />
    </>
  );
  if (sub === 'recovery') return (
    <>
      {head('A new recovery key', 'You get another key, and the one from before stops working.')}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="main" disabled={busy} onClick={async () => { const x = await ask<{ recovery: string }>('passRecovery'); if (x) to({ code: x.recovery }); }}>{busy ? 'One moment…' : 'Make a new key'}</button></div>
    </>
  );
  if (sub === 'bring') return <Bring head={head} done={(x) => { load(); to(null); say({ text: `${many(x.n, 'password')} added`, detail: x.gone ? 'The file is deleted' : 'Now delete the file that they came from' }); }} />;
  if (sub === 'take') return <Take head={head} done={(file) => { to(null); say({ text: 'The file is in your Downloads', detail: 'Click to show it. Delete it when you are done', file }); }} />;
  if (sub === 'wipe') return <Sure key="wipe" head={head('Delete all passwords', 'They are gone then, and can’t be brought back. Your accounts on those sites aren’t touched.')} word="Delete all passwords" stop does={(p) => act('passWipe', p)} done={() => { close(); say({ text: 'All passwords are deleted' }); }} />;
  if (sub === 'renew') return <Sure key="renew" head={head(v.pass.stale ? 'Lock them again' : 'Make them the same', 'Type the password of your sync. Your passwords get it too, and a new recovery key opens both. The one from before stops working.', null)} word="Lock them again" does={(p) => act('passRenew', p)} done={(x) => to({ code: (x as { recovery: string }).recovery })} />;
  if (sub === 'left') return <Sure key="left" head={head('Passwords from before', `${many(v.pass.left, 'password')} can only be opened with the password or the recovery key that you had when they were kept.`, null)} word="Open them" does={(p) => act('passUnlockOld', p)} done={() => { load(); to(null); say({ text: 'They are open again' }); }} />;
  if (sub === 'more') {
    const row = (title: string, words: string, run: () => void, stop = false) => <button class="item" onClick={run}><span class="grow"><b style={stop ? { color: 'var(--danger)' } : {}}>{title}</b><small>{words}</small></span><Icon name="forward" /></button>;
    return (
      <>
        {head('Options', 'How they are locked, and how they come and go.', null)}
        <Choice title="Lock them after" value={v.pass.minutes} options={[['5 minutes', 5], ['15 minutes', 15], ['1 hour', 60], ['4 hours', 240]]} hint="Without using them. They are also locked when the computer sleeps or Dockyard closes, and on a Mac and on Windows when the screen is locked." pick={(x) => void act('passMinutes', x)} />
        <div class="items" style={{ marginTop: '16px' }}>
          {row('Change the password or its hint', v.pass.synced ? 'They are those of your sync, and are changed there' : v.pass.hint ? `Your hint is “${v.pass.hint}”` : 'There is no hint yet', () => (v.pass.synced ? sync() : to('password')))}
          {row('New recovery key', v.pass.synced ? 'It is the one of your sync, and is made there' : 'If you lost it, or somebody saw it', () => (v.pass.synced ? sync() : to('recovery')))}
          {row('Bring passwords from elsewhere', 'From Chrome, Edge, Firefox, Safari, Bitwarden or 1Password', () => to('bring'))}
          {row('Take them out', 'All of them in a file that every password manager reads', () => to('take'))}
          {v.pass.deleted > 0 && row(`Bring back ${many(v.pass.deleted, 'password')}`, 'Deleted or replaced on another computer in the last 30 days', () => { void act('passLost', true).then(() => { load(); to(null); }); })}
          {v.pass.nevers > 0 && row('Ask again on every site', `You said “Never” for ${many(v.pass.nevers, 'site')}`, () => void act('passNevers'))}
          {row('Delete all passwords', v.pass.synced ? 'Here, and on your other computers' : 'They can’t be brought back', () => to('wipe'), true)}
        </div>
      </>
    );
  }

  const chip = (id: typeof only, title: string, count: number) => count > 0 && <button class={only === id ? 'on' : ''} aria-pressed={only === id} onClick={() => setOnly(only === id ? 'all' : id)}>{title} ({count})</button>;
  const reused = (all ?? []).filter((x) => x.again > 0).length;
  const short = (all ?? []).filter((x) => x.short).length;
  return (
    <>
      <div class="row between"><h2 tabIndex={-1}>Passwords</h2><div class="row"><button class="calm" onClick={() => { void act('passLock'); close(); }}>Lock</button><button class="calm" onClick={() => to('more')}>Options</button><button class="main" onClick={() => to('add')}>Add one</button></div></div>
      {v.pass.stale && <div class="warn_"><b>Lock them again</b><p>Your sync has a new key since you lost a computer. These still have the old one.</p><div class="row"><button class="calm soft_" onClick={() => to('renew')}>Lock them again</button></div></div>}
      <Lost n={v.pass.lost} />
      {v.pass.apart && !v.pass.stale && <div class="warn_"><b>They aren’t locked like your sync</b><p>Their password or their recovery key is another one. Type the password of your sync once, and you get one recovery key for both.</p><div class="row"><button class="calm soft_" onClick={() => to('renew')}>Make them the same</button></div></div>}
      {v.pass.left > 0 && <div class="warn_"><b>{many(v.pass.left, 'password')} from before</b><p>{v.pass.left === 1 ? 'It needs' : 'They need'} the password that you had then.</p><div class="row"><button class="calm soft_" onClick={() => to('left')}>Open {v.pass.left === 1 ? 'it' : 'them'}</button></div></div>}
      {all && !all.length ? (
        <div class="nothing_"><p class="lead">There are none yet. Sign in to an app, and Dockyard asks whether to keep the password. Or bring them from your browser.</p><div class="row"><button class="calm soft_" data-first onClick={() => to('bring')}>Bring passwords from elsewhere</button></div></div>
      ) : (
        <>
          <input class="field" type="search" data-first aria-label="Search passwords" placeholder="Search a site or a name" autocomplete="off" spellcheck={false} value={text} onInput={(e) => setText(e.currentTarget.value)} style={{ marginTop: '12px' }} />
          {(reused > 0 || short > 0) && <div class="choice few_" role="group" aria-label="Show only">{chip('again', 'Used more than once', reused)}{chip('short', 'Easy to guess', short)}</div>}
          <div class="items safe_">
            {list.slice(0, SHOWN).map((x) => (
              <div key={x.id} class="item">
                <button class="grow cut" aria-label={`${siteName(x.site)}, ${who(x)}${twice(x) && nameOf(x.login) ? `, ${nameOf(x.login)}` : ''}`} onClick={() => to({ one: x.id })}><b>{siteName(x.site)}</b><small>{who(x)}{twice(x) && nameOf(x.login) ? `, ${nameOf(x.login)}` : ''}{x.other && ', from another computer'}{only === 'all' && x.site === here && ', this page'}</small></button>
                <button class="calm" aria-label={`Copy the password of ${who(x)} for ${siteName(x.site)}`} onClick={async () => { if (await ask('passCopy', x.id, 'password')) say({ text: 'Password copied', detail: 'It leaves the clipboard after half a minute' }); }}>Copy</button>
              </div>
            ))}
            {all && !list.length && <p class="hint" role="status">Nothing is called that.</p>}
          </div>
          {list.length > SHOWN && <p class="hint">And {list.length - SHOWN} more. Search to see them.</p>}
          {bad && <Alert>{bad}</Alert>}
        </>
      )}
    </>
  );
}

function One({ id, here, a, nameOf, back, change, gone, close, say }: { id: string; here: string | null; a: AppView | undefined; nameOf: (login: string) => string; back: () => void; change: (x: Kept) => void; gone: () => void; close: () => void; say: (t: Toast) => void }) {
  const [x, setX] = useState<Kept | null>(null);
  const [seen, setSeen] = useState(false);
  const [past, setPast] = useState(false);
  const { bad, ask } = useAsk();
  useEffect(() => { void ask<Kept>('passOne', id).then(setX); }, [id]);
  const copy = async (what: 'user' | 'password', old = -1) => { if (await ask('passCopy', id, what, old)) say(what === 'user' ? { text: 'Name copied' } : { text: 'Password copied', detail: 'It leaves the clipboard after half a minute' }); };
  if (!x) return <><button class="calm backto_" data-first onClick={back}><Icon name="back" />Passwords</button>{bad && <Alert>{bad}</Alert>}</>;
  return (
    <>
      <button class="calm backto_" data-first onClick={back}><Icon name="back" />Passwords</button>
      <h2 class="cut">{siteName(x.site)}</h2>
      <p class="lead">Changed {ago(x.at)}{nameOf(x.login) && `, kept for ${nameOf(x.login)}`}.</p>
      {x.other && <p class="hint">This was changed on two computers at once. Delete the one that doesn’t work.</p>}
      <div class="items pair_">
        <div class="item"><span class="grow cut"><small>Name</small><b>{who(x)}</b></span>{x.user && <button class="calm" onClick={() => void copy('user')}>Copy the name</button>}</div>
        <div class="item"><span class="grow"><small>Password</small><b class={seen ? 'plain_' : ''}>{seen ? x.password : '••••••••••'}</b></span><button class="calm" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button><button class="calm" onClick={() => void copy('password')}>Copy the password</button></div>
        {x.note && <div class="item"><span class="grow"><small>Note</small><span class="note_">{x.note}</span></span></div>}
      </div>
      {x.before.length > 0 && <button class="calm" aria-expanded={past} onClick={() => setPast(!past)}>{past ? 'Hide those before' : `${many(x.before.length, 'password')} before this`}</button>}
      {past && <div class="items">{x.before.map((b, i) => <div key={i} class="item"><span class="grow"><b class={seen ? 'plain_' : ''}>{seen ? b.password : '••••••••••'}</b><small>From {ago(b.at)}</small></span><button class="calm" aria-label={`Copy password ${i + 1} before this`} onClick={() => void copy('password', i)}>Copy</button></div>)}</div>}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="calm" style={{ color: 'var(--danger)' }} onClick={async () => { if (await ask('passRemove', id)) gone(); }}>Delete</button><button class="calm" onClick={() => change(x)}>Change</button>{a && here === x.site && <button class="main" onClick={() => { close(); void act('passFill', a.id, id); }}>Fill it in</button>}</div>
    </>
  );
}

function Edit({ old, logins, first, back, done }: { old: Kept | null; logins: Login[]; first: { site: string; login: string }; back: () => void; done: (id: string) => void }) {
  const [site, setSite] = useState(old?.site ?? first.site);
  const [user, setUser] = useState(old?.user ?? '');
  const [password, setPassword] = useState(old?.password ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const [login, setLogin] = useState(old?.login ?? first.login);
  const [seen, setSeen] = useState(!old);
  const { busy, bad, ask } = useAsk();
  const make = (kind: string) => void act('passMade', kind).then((x) => { setPassword(String(x)); setSeen(true); });
  const save = async () => {
    const x = { site, user, password, note, login };
    if (!old) { const id = await ask<string>('passAdd', x); if (id) done(id); } else if (await ask('passChange', old.id, x)) done(old.id);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <button type="button" class="calm backto_" onClick={back}><Icon name="back" />{old ? siteName(old.site) : 'Passwords'}</button>
      <h2>{old ? 'Change it' : 'Add a password'}</h2>
      {old && <p class="lead">This changes what Dockyard keeps, not your account. Change it on the site too.</p>}
      <label for="k-site">Address of the site</label>
      <input id="k-site" class="field" data-first autocomplete="off" spellcheck={false} placeholder="github.com" value={site} onInput={(e) => setSite(e.currentTarget.value)} />
      <label for="k-user">Name or email</label>
      <input id="k-user" class="field" autocomplete="off" spellcheck={false} value={user} onInput={(e) => setUser(e.currentTarget.value)} />
      <label for="k-pass">Password</label>
      <div class="secret_"><input id="k-pass" class="field plain_" type={(seen ? 'text' : 'password') as 'password'} autocomplete="off" spellcheck={false} value={password} onInput={(e) => setPassword(e.currentTarget.value)} /><button type="button" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div>
      <div class="row" style={{ marginTop: '8px' }}><button type="button" class="calm soft_" onClick={() => make('characters')}>Make a strong one</button><button type="button" class="calm soft_" onClick={() => make('words')}>Make one of words</button></div>
      {logins.length > 1 && <><label for="k-login">For which identity</label><select id="k-login" class="field" value={login} onChange={(e) => setLogin(e.currentTarget.value)}><option value="">Any</option>{logins.map((l) => <option key={l.login} value={l.login}>{l.name}</option>)}</select><p class="hint">It is offered there first.</p></>}
      <label for="k-note">Note</label>
      <textarea id="k-note" class="field" rows={2} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={back}>Cancel</button><button class="main" disabled={busy || !site.trim() || !password}>{busy ? 'One moment…' : old ? 'Save the change' : 'Keep it'}</button></div>
    </form>
  );
}

type Head = (title: string, words: string) => preact.JSX.Element;
function Bring({ head, done }: { head: Head; done: (x: { n: number; gone: boolean }) => void }) {
  const [is, setIs] = useState<{ from: string; found: number; there: number; left: string[]; codes: number } | null>(null);
  const { busy, bad, setBad, ask } = useAsk();
  return (
    <>
      {head('Bring passwords from elsewhere', 'In your browser or password manager, look for “Export passwords” and save them as a CSV file. Then choose that file here.')}
      {is && (
        <>
          <p class="lead" role="status"><b>{many(is.found, 'password')}</b> from {is.from}. {is.there > 0 && 'What you have already isn’t added twice. '}</p>
          {is.codes > 0 && <p class="hint">{many(is.codes, 'entry', 'entries')} also had a key for one-time codes. Dockyard doesn’t keep those, so leave them in the app where they are.</p>}
          {is.left.length > 0 && <details class="left_"><summary>{many(is.left.length, 'line')} can’t be used</summary><ul>{is.left.map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
        </>
      )}
      <p class="hint">Everybody who gets that file can read all of them. Dockyard offers to delete it afterwards.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><FileButton id="k-file" accept=".csv,text/csv" main={!is} take={(f) => { setBad(''); if (f.size > 20_000_000) return setBad('That file is too large to be a list of passwords.'); void f.text().then((t) => ask<typeof is>('passRead', t, window.dockyard.pathOf(f))).then((x) => x && setIs(x)); }}>{is ? 'Another file' : 'Choose the file'}</FileButton>{is && <button class="main" disabled={busy || !is.found} onClick={async () => { const x = await ask<{ n: number; gone: boolean }>('passBring'); if (x) done(x); }}>{busy ? 'One moment…' : 'Add them'}</button>}</div>
    </>
  );
}

const Take = ({ head, done }: { head: Head; done: (file: string) => void }) => <Sure head={<>{head('Take them out', 'All your passwords go into one CSV file in your Downloads, which every browser and password manager can read.')}<div class="warn_"><b>That file isn’t locked</b><p>Whoever opens it can read every password. Delete it as soon as you have used it.</p></div></>} word="Save the file" stop does={(p) => act('passTake', p)} done={(x) => done(String(x))} />;

/** Something that can’t be undone, or lets everything out: the password is typed once more */
function Sure({ head, word, stop, does, done }: { head: preact.JSX.Element; word: string; stop?: boolean; does: (password: string) => Promise<unknown>; done: (x: unknown) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const go = async () => {
    if (!text || busy) return;
    setBusy(true);
    setBad('');
    const x = await does(text).catch(() => ({ error: 'That didn’t work. Try it again.' }));
    setBusy(false);
    if (typeof x === 'object' && x !== null && 'error' in x) setBad(String(x.error));
    else if (x) done(x);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
      {head}
      <Secret id="s-word" label="Password" value={text} set={setText} />
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class={stop ? 'stop' : 'main'} disabled={!text || busy}>{busy ? 'One moment…' : word}</button></div>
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
