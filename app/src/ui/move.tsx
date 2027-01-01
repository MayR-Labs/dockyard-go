import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { readShared, type SharedWorkspace } from '../shared/share.ts';
import type { BackupIs, Toast, View, WorkspaceView } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { act, full, Panel, Switch, Tile } from './parts.tsx';
import { NewPassword, useAsk } from './safe.tsx';

interface Say { close: () => void; say: (t: Toast) => void }
const SHORTEST = 10;
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const Alert = ({ children }: { children: ComponentChildren }) => <p class="hint" role="alert" style={{ color: 'var(--danger)' }}>{children}</p>;
export const FileButton = ({ id, accept, take, children, main }: { id: string; accept: string; take: (f: File) => void; children: ComponentChildren; main?: boolean }) => (
  <label class={`${main ? 'main' : 'calm'} file`}>{children}<input id={id} type="file" class="gone" accept={accept} onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) take(f); }} /></label>
);

/** Makes a file of a workspace, for somebody else */
export function Share({ w, close, say }: { w: WorkspaceView } & Say) {
  const [out, setOut] = useState<string[]>([]);
  const left = w.apps.length - out.length;
  const save = () => void act('share', w.id, out).then((file) => { close(); say({ text: 'Saved in your Downloads', detail: 'Click to show it, then send it', file: String(file) }); }, () => say({ text: 'It couldn’t be saved', detail: 'Is the disk full?' }));
  return (
    <Panel name={`Share ${w.name}`} place="middle tall" close={close} dim>
      <h2>Share {w.name}</h2>
      <p class="lead">Makes a small file with these apps. Whoever opens it in Dockyard gets the same workspace, and signs in to it with their own accounts. Your logins, tasks and notes are not in it.</p>
      <h3>What goes in it</h3>
      <div class="items">
        {w.apps.map((a) => (
          <label key={a.id} class="item"><input type="checkbox" checked={!out.includes(a.id)} onChange={(e) => setOut(e.currentTarget.checked ? out.filter((x) => x !== a.id) : [...out, a.id])} /><Tile app={a} size={30} /><span class="grow cut"><b>{full(a)}</b><small class="cut">{a.url}</small></span></label>
        ))}
      </div>
      <p class="hint">Look at the addresses: some have the name of a team or a private link in them.</p>
      <div class="row end"><button class="calm" onClick={close}>Cancel</button><button class="main" data-first disabled={!left} onClick={save}>Save the file</button></div>
    </Panel>
  );
}

/** Opens the file that somebody else made */
export function OpenShared({ close, say, done }: { done: () => void } & Say) {
  const [it, set] = useState<{ text: string; w: SharedWorkspace } | null>(null);
  const [bad, setBad] = useState(false);
  const take = (f: File) => void (f.size > 8_000_000 ? Promise.resolve('') : f.text()).then((text) => {
    const w = readShared(text);
    setBad(!w);
    set(w && { text, w });
  }, () => setBad(true));
  const add = () => void act('addShared', it!.text).then(() => { close(); done(); say({ text: `${it!.w.name} is added`, detail: 'Sign in to its apps with your own accounts' }); }, () => setBad(true));
  return (
    <Panel name="Open a shared workspace" place="middle tall" close={close} dim>
      <h2>{it ? `Add ${it.w.name}?` : 'Open a shared workspace'}</h2>
      {it ? (
        <>
          <p class="lead">It comes beside the workspaces that you have. Every app starts signed out.</p>
          <div class="items">{it.w.apps.map((a, i) => <div key={i} class="item"><Tile app={a} size={30} /><span class="grow cut"><b>{full(a)}</b><small class="cut">{hostOf(a.url)}</small></span></div>)}</div>
          <p class="hint">Check that the addresses are the ones you expect. A stranger’s file could call another site “Gmail”.</p>
          <div class="row end"><FileButton id="shared-file" accept=".json" take={take}>Another file</FileButton><button class="main" onClick={add}>Add the workspace</button></div>
        </>
      ) : (
        <>
          <p class="lead">Somebody sent you a file whose name ends in .dockyard.json? Choose it here, and you see what is in it first.</p>
          <div class="row"><FileButton id="shared-file" accept=".json" take={take} main>Choose the file</FileButton></div>
        </>
      )}
      {bad && <Alert>That file isn’t a workspace of Dockyard.</Alert>}
    </Panel>
  );
}

/** Everything in one locked file, and back */
export function Backup({ close, say, kept, v, first = 'make' }: Say & { /** How many passwords there are */ kept: number; v: View; first?: 'make' | 'weekly' }) {
  const [tab, setTab] = useState<'make' | 'weekly' | 'open'>(first);
  useEffect(() => () => void act('forgetBackup'), []);
  return (
    <Panel name="Backup" place="middle tall" close={close} dim>
      <h2>Backup</h2>
      <div class="choice" role="group" aria-label="Backup" style={{ margin: '12px 0 16px' }}>
        <button class={tab === 'make' ? 'on' : ''} aria-pressed={tab === 'make'} onClick={() => setTab('make')}>Make one</button>
        <button class={tab === 'weekly' ? 'on' : ''} aria-pressed={tab === 'weekly'} onClick={() => setTab('weekly')}>Every week</button>
        <button class={tab === 'open' ? 'on' : ''} aria-pressed={tab === 'open'} onClick={() => setTab('open')}>Bring one back</button>
      </div>
      {tab === 'make' ? <MakeBackup close={close} say={say} kept={kept} /> : tab === 'weekly' ? <EveryWeek v={v} close={close} say={say} kept={kept} /> : <Restore />}
    </Panel>
  );
}

function MakeBackup({ close, say, kept }: Say & { kept: number }) {
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [logins, setLogins] = useState(false);
  const [passwords, setPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const ready = one.length >= SHORTEST && one === two && !busy;
  const make = () => {
    if (!ready) return;
    setBusy(true);
    void act('backup', one, logins, passwords).then((file) => { close(); say({ text: 'The backup is in your Downloads', detail: 'Click to show it', file: String(file) }); }, (e: unknown) => { setBusy(false); setBad(/is locked\. Unlock/.test(String(e)) ? String(e).replace(/^.*Error: /, '') : 'It couldn’t be saved. Is the disk full?'); });
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); make(); }}>
      <p class="lead">One locked file with all your profiles, workspaces, apps, tasks, notes, photos and settings. Use it to move to another computer, or keep it somewhere safe.</p>
      <label for="b-one">Password</label>
      <input id="b-one" data-first class="field" type="password" autocomplete="new-password" value={one} onInput={(e) => setOne(e.currentTarget.value)} />
      <label for="b-two">The same password again</label>
      <input id="b-two" class="field" type="password" autocomplete="new-password" value={two} onInput={(e) => setTwo(e.currentTarget.value)} />
      <p class="hint" aria-live="polite">{one && one.length < SHORTEST ? `At least ${SHORTEST} characters. A few words in a row are easy to remember.` : two && one !== two ? 'The two are not the same yet.' : 'Keep it in your password manager. Without it nobody can open the file, not even we.'}</p>
      <label class="item" style={{ marginTop: '10px' }}><input type="checkbox" checked={logins} onChange={(e) => setLogins(e.currentTarget.checked)} /><span class="grow"><b>Stay signed in</b><small>Puts your logins in the file too. Whoever has the file and its password is then you on those sites. Some sites ask you to sign in again anyway.</small></span></label>
      {kept > 0 && <label class="item"><input type="checkbox" checked={passwords} onChange={(e) => setPasswords(e.currentTarget.checked)} /><span class="grow"><b>Passwords too</b><small>They stay locked inside the file as well. To open them you need the password that they have now, or your recovery key.</small></span></label>}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={close}>Cancel</button><button class="main" disabled={!ready}>{busy ? 'One moment…' : 'Save the backup'}</button></div>
    </form>
  );
}

const day = (at: number) => new Date(at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

/** The one that makes itself */
function EveryWeek({ v, close, say, kept }: Say & { v: View; kept: number }) {
  const is = v.weekly;
  const [dir, setDir] = useState('');
  const [logins, setLogins] = useState(false);
  const [passwords, setPasswords] = useState(kept > 0);
  const { busy, bad, ask } = useAsk();
  if (is.on) return (
    <>
      <p class="lead">{is.bad ? is.bad : is.last ? `The last one is from ${day(is.last)}, and the next one comes on ${day(is.next)}.` : 'The first one is on its way.'}</p>
      {is.bad && <p class="hint">{is.last ? `The last one that worked is from ${day(is.last)}. ` : ''}Dockyard tries again every hour.</p>}
      <div class="items"><div class="item"><span class="grow" style={{ minWidth: 0 }}><b>Folder</b><small class="cut" title={is.dir}>{is.dir}</small></span></div></div>
      <Switch title="Stay signed in" text="Puts your logins in the file too. Whoever has it and its password is then you on those sites." on={is.logins} set={(x) => void act('weeklyChange', { logins: x })} />
      {kept > 0 && <Switch title="Passwords too" text="They stay locked inside the file as well." on={is.passwords} set={(x) => void act('weeklyChange', { passwords: x })} />}
      <p class="hint">The last six are kept, and older ones of this computer are deleted. To bring one back, choose “Bring one back” and give its password.</p>
      <div class="row wrap"><button class="main" disabled={is.busy} onClick={() => void act('weeklyNow').then((ok) => say(ok ? { text: 'The backup is made' } : { text: 'The backup didn’t work', detail: 'Settings, Sync and backup, Backup says why' }))}>{is.busy ? 'One moment…' : 'Make one now'}</button>{is.last > 0 && <button class="calm soft_" onClick={() => void act('weeklyShow')}>Show it</button>}<button class="stop" onClick={() => void act('weeklyStop')}>Stop it</button></div>
    </>
  );
  return (
    <>
      <p class="lead">Dockyard puts a locked file with everything of yours in a folder, once a week and by itself.{v.sync.state === 'off' ? ' So far, all of it is only on this computer.' : ' Your sync has a copy already, so this is a second one.'}</p>
      <div class="row"><button class={dir ? 'calm soft_' : 'main'} data-first onClick={() => void act('weeklyFolder').then((x) => { if (x) setDir(x as string); })}>{dir ? 'Another folder' : 'Choose the folder'}</button>{dir && <span class="cut" title={dir}>{dir}</span>}</div>
      <p class="hint">Best one that isn’t only on this computer: in iCloud Drive, Google Drive or Dropbox, or on another disk.</p>
      {dir && <>
        <label class="item" style={{ marginTop: '10px' }}><input type="checkbox" checked={logins} onChange={(e) => setLogins(e.currentTarget.checked)} /><span class="grow"><b>Stay signed in</b><small>Puts your logins in the file too. Whoever has it and its password is then you on those sites.</small></span></label>
        {kept > 0 && <label class="item"><input type="checkbox" checked={passwords} onChange={(e) => setPasswords(e.currentTarget.checked)} /><span class="grow"><b>Passwords too</b><small>They stay locked inside the file as well.</small></span></label>}
        <NewPassword plain word="Back up every week" busy={busy} bad={bad} done={(password) => void ask('weeklyStart', password, logins, passwords).then((ok) => { if (ok) { close(); say({ text: 'The first backup is made', detail: 'The next one comes in a week, by itself' }); } })}>
          <p class="hint">Keep this password in your password manager. Without it nobody can open the files, not even we. This computer remembers what it needs to lock them.</p>
        </NewPassword>
      </>}
    </>
  );
}

function Restore() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [is, setIs] = useState<BackupIs | null>(null);
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (!file || !password || busy) return;
    setBusy(true);
    setBad('');
    try {
      const x = (await act('openBackup', new Uint8Array(await file.arrayBuffer()), password)) as BackupIs | { error: string };
      if ('error' in x) setBad(x.error);
      else setIs(x);
    } catch { setBad('That file couldn’t be read.'); }
    setBusy(false);
  };
  if (is) return (
    <>
      <p class="lead">Made on {new Date(is.made).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}.</p>
      <div class="items">{is.profiles.map((p, i) => <div key={i} class="item"><span class="grow"><b>{p.name}</b><small>{many(p.workspaces, 'workspace')}, {many(p.apps, 'app')}</small></span></div>)}</div>
      <p class="hint">{is.logins ? 'Your logins are in it, so most apps stay signed in.' : 'Your logins are not in it, so on a new computer you sign in to each app once.'}{is.photos > 0 && ` ${many(is.photos, 'photo')} of your own ${is.photos === 1 ? 'is' : 'are'} added.`}{is.passwords > 0 && ` ${many(is.passwords, 'password')} ${is.passwords === 1 ? 'is' : 'are'} in it. They come beside those that are here, and open with the password they had then.`}</p>
      <div class="warn_"><b>This replaces what is in Dockyard now</b><p>Your windows close and open again with what is in the backup. Apps that aren’t in it are signed out here. The list from before is kept in Dockyard’s folder.</p></div>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="calm" onClick={() => { setIs(null); setBad(''); }}>Back</button><button class="stop" disabled={busy} onClick={() => { setBusy(true); void act('restore').then((x) => { if (typeof x === 'object' && x) { setBusy(false); setBad((x as { error: string }).error); } }); }}>{busy ? 'One moment…' : 'Replace everything'}</button></div>
    </>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); void open(); }}>
      <p class="lead">Choose the file, and give the password that you made for it. You see what is in it before anything changes.</p>
      <div class="row"><FileButton id="backup-file" accept=".dockyard-backup" main={!file} take={(f) => { setFile(f); setBad(''); }}>{file ? 'Another file' : 'Choose the file'}</FileButton>{file && <span class="cut">{file.name}</span>}</div>
      <label for="b-open">Its password</label>
      <input id="b-open" class="field" type="password" autocomplete="off" value={password} onInput={(e) => setPassword(e.currentTarget.value)} />
      {bad && <Alert>{bad}</Alert>}
      {!file && <p class="hint">Its name ends in .dockyard-backup.</p>}
      <div class="row end"><button class="main" disabled={!file || !password || busy}>{busy ? 'One moment…' : 'Look inside'}</button></div>
    </form>
  );
}
