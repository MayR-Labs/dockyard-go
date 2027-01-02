import { useEffect, useRef, useState } from 'preact/hooks';
import { isPin, LEAST, LOCK_AFTER } from '../shared/lock.ts';
import { palette } from '../shared/theme.ts';
import type { View } from '../shared/view.ts';
import { act, Choice, Icon, keysFor, Panel, type Point } from './parts.tsx';
import { Alert, isKeeping, Recovery, Secret, useAsk } from './safe.tsx';

const AFTER: [string, number][] = LOCK_AFTER.map((n) => [n === 0 ? 'Never' : n === 60 ? '1 hour' : `${n} min`, n]);

/** All there is of a profile while it is locked */
export function Locked({ v }: { v: View }) {
  const c = palette(v.profile.look, v.dark);
  const { busy, bad, setBad, ask } = useAsk();
  const [text, setText] = useState('');
  const [, tick] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const left = Math.max(0, Math.ceil((v.lock.until - Date.now()) / 1000));
  useEffect(() => { void act('layout', { over: true, panes: [] }); field.current?.focus(); }, []);
  useEffect(() => { if (v.lock.until <= Date.now()) return; const t = setInterval(() => tick(Date.now()), 500); return () => clearInterval(t); }, [v.lock.until]);
  useEffect(() => { if (!left && !busy) field.current?.focus(); }, [left > 0, busy]);
  const open = async () => { if (!text || busy || left) return; if ((await ask('unlock', text)) === null) setText(''); };
  const word = v.lock.pin ? 'PIN' : 'password';
  return (
    <div class={`window locked_ ${v.platform === 'darwin' ? 'mac' : 'other'} ${v.fullScreen ? 'full' : ''} ${v.dark ? 'dark' : ''}`} style={Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]))}>
      <header />
      <form onSubmit={(e) => { e.preventDefault(); void open(); }}>
        <span aria-hidden="true" class="round" style={{ width: '84px', height: '84px', background: c.on, color: c.frame, fontSize: '36px' }}>{[...v.profile.name][0]?.toUpperCase()}</span>
        <h1>{v.profile.name}</h1>
        <div class={`pin_ ${bad ? 'wrong' : ''}`}>
          <input ref={field} type="password" inputMode={v.lock.pin ? 'numeric' : 'text'} aria-label={`${v.lock.pin ? 'PIN' : 'Password'} of ${v.profile.name}`} placeholder={v.lock.pin ? 'PIN' : 'Password'} autocomplete="off" disabled={busy || left > 0} value={text} onInput={(e) => { setText(e.currentTarget.value); if (bad) setBad(''); }} />
          <button aria-label="Unlock" title="Unlock" disabled={!text || busy || left > 0}><Icon name="forward" /></button>
        </div>
        <p role="status">{left ? `Too many wrong guesses. Try again in ${left < 90 ? `${left} seconds` : `${Math.ceil(left / 60)} minutes`}.` : busy ? 'One moment…' : bad || (v.lock.waits ? `It is locked. ${v.lock.waits === 1 ? 'A link opens' : `${v.lock.waits} links open`} once you unlock it` : 'It is locked')}</p>
        <p class="small_">Forgot the {word}? Type the recovery key that you got with it.</p>
      </form>
      {v.profiles.length > 1 && <nav aria-label="Other profiles">{v.profiles.filter((p) => p.id !== v.profile.id).map((p) => <button key={p.id} onClick={() => void act('openProfile', p.id)}><span class="round" aria-hidden="true" style={{ width: '26px', height: '26px', background: p.solid, color: '#fff', fontSize: '13px' }}>{[...p.name][0]?.toUpperCase()}</span>{p.name}</button>)}</nav>}
    </div>
  );
}

/** Puts a lock on the profile of this window, or takes it off */
export function LockPanel({ v, at, close, locked }: { v: View; at?: Point | undefined; close: () => void; locked: () => void }) {
  const { lock, profile } = v;
  const { busy, bad, setBad, ask } = useAsk();
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [old, setOld] = useState('');
  const [minutes, setMinutes] = useState(lock.minutes);
  const [code, setCode] = useState<string | null>(null);
  const [does, setDoes] = useState<null | 'change' | 'off'>(null);
  const word = lock.pin ? 'PIN' : 'password';
  const shut = () => { if (!isKeeping()) close(); };
  const to = (x: typeof does) => { setDoes(x); setOld(''); setOne(''); setTwo(''); setBad(''); };
  const ready = one.length >= LEAST && one === two && !busy && (!lock.on || old !== '');
  const make = async () => { if (!ready) return; const x = await ask<{ recovery: string }>('setLock', one, minutes, old); if (x) { to(null); setCode(x.recovery); } };
  const end = async () => { if (old && !busy && (await ask('endLock', old))) to(null); };
  return (
    <Panel name="Lock of the profile" place="middle tall" at={at} close={shut} dim>
      {code ? <Recovery code={code} of="lock" mail={v.mail} done={() => { setCode(null); close(); }} /> : <>
        <h2>{lock.on && !does ? `${profile.name} has a lock` : does === 'off' ? 'Take the lock off?' : does === 'change' ? 'Another PIN or password' : `Lock ${profile.name}`}</h2>
        {lock.on && !does ? <>
          <p class="lead">{keysFor('lock')} locks it at once. It also locks when this computer sleeps, when its screen locks, and when the window closes.</p>
          <Choice title="And without use after" value={lock.minutes} options={AFTER} pick={(n) => void act('lockMinutes', n)} />
          <div class="row wrap"><button class="main" data-first onClick={locked}>Lock it now</button><button class="calm soft_" onClick={() => to('change')}>Change the {word}</button><button class="stop" onClick={() => to('off')}>Take the lock off</button></div>
        </> : does === 'off' ? (
          <form onSubmit={(e) => { e.preventDefault(); void end(); }}>
            <Secret id="l-old" label={`Its ${word}`} first value={old} set={setOld} />
            {bad && <Alert>{bad}</Alert>}
            <div class="row end"><button type="button" class="calm" onClick={() => to(null)}>Back</button><button class="stop" disabled={!old || busy}>{busy ? 'One moment…' : 'Take it off'}</button></div>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void make(); }}>
            {!does && <p class="lead">Its window then opens only with a PIN or a password: for a computer that you share, or a desk that people pass by.</p>}
            {does && <Secret id="l-old" label={`The ${word} it has now`} first value={old} set={setOld} />}
            <Secret id="l-one" label="PIN or password" fresh first={!does} value={one} set={setOne} />
            <Secret id="l-two" label="The same again" fresh value={two} set={setTwo} />
            <p class="hint" aria-live="polite">{one && one.length < LEAST ? `At least ${LEAST} digits or letters.` : two && one !== two ? 'The two are not the same yet.' : one && isPin(one) && one.length < 6 ? 'Six digits are much harder to guess than four.' : 'After five wrong guesses, each next one has to wait longer.'}</p>
            {!does && <Choice title="Lock it without use after" value={minutes} options={AFTER} pick={setMinutes} />}
            <p class="hint">It keeps people out of this window. It doesn’t encrypt the files on the disk, so whoever can use your account on this computer could still read those. Documents, drawings and passwords belong to all your profiles, and passwords have a lock of their own.</p>
            {bad && <Alert>{bad}</Alert>}
            <div class="row end"><button type="button" class="calm" onClick={() => (does ? to(null) : close())}>{does ? 'Back' : 'Cancel'}</button><button class="main" disabled={!ready}>{busy ? 'One moment…' : does ? 'Change it' : 'Put the lock on'}</button></div>
          </form>
        )}
      </>}
    </Panel>
  );
}
