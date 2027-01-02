import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { STRENGTHS, strengthOf } from '../shared/secrets.ts';
import { act } from './parts.tsx';

// What has to do with a password of Dockyard itself, the same for the sync and for the kept passwords.

export const SHORTEST = 10;
type Bad = { error: string; code: string };
export const failed = (x: unknown): x is Bad => typeof x === 'object' && x !== null && 'error' in x;
export const Alert = ({ children }: { children: ComponentChildren }) => <p class="hint" role="alert" style={{ color: 'var(--danger)' }}>{children}</p>;
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** A recovery key is shown once. Whoever looks at an app before they wrote it down finds it here again */
export const once: { key: string | null } = { key: null };

/** How good a password is, while it is typed. It is worked out here, and told to nobody */
export function Meter({ of }: { of: string }) {
  const n = of ? strengthOf(of) : -1;
  return <p class={`meter_ of${n}`}><span aria-hidden="true">{STRENGTHS.slice(1).map((_, i) => <i key={i} class={n > i ? 'on' : ''} />)}</span><b aria-live="polite">{n < 0 ? '' : STRENGTHS[n as 0]}</b></p>;
}

/** Asks the rest of Dockyard, and keeps what went wrong */
export function useAsk() {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const here = useRef(true);
  useEffect(() => () => { here.current = false; }, []);
  const ask = async <T,>(name: string, ...args: unknown[]): Promise<T | null> => {
    setBusy(true);
    setBad('');
    const x = await act(name, ...args).catch(() => ({ error: 'That didn’t work. Try it again.', code: 'other' }));
    if (!here.current) return failed(x) ? null : (x as T); // what is behind it may still want to know, such as a recovery key that is shown once
    setBusy(false);
    if (failed(x)) { setBad(x.error); return null; }
    return x as T;
  };
  return { busy, bad, setBad, ask };
}

/** A password that can be looked at while it is typed */
export function Secret({ id, label, value, set, fresh, first }: { id: string; label: string; value: string; set: (x: string) => void; fresh?: boolean; first?: boolean }) {
  const [seen, setSeen] = useState(false);
  return (
    <>
      <label for={id}>{label}</label>
      <div class="secret_"><input id={id} class="field" {...(first ? { 'data-first': true } : {})} type={(seen ? 'text' : 'password') as 'password'} autocomplete={fresh ? 'new-password' : 'off'} spellcheck={false} value={value} onInput={(e) => set(e.currentTarget.value)} /><button type="button" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div>
    </>
  );
}

/** A new password with a hint, the same wherever one is made */
export function NewPassword({ word, busy, bad, plain, seen, children, done }: { word: string; /** Without a hint */ plain?: boolean; /** Where the hint is seen, if it isn't on another computer */ seen?: string; busy: boolean; bad: string; children?: ComponentChildren; done: (password: string, hint: string) => void }) {
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [hint, setHint] = useState('');
  const ready = one.length >= SHORTEST && one === two && !busy;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) done(one, hint); }}>
      <Secret id="s-one" label="Password" fresh first value={one} set={setOne} />
      <Meter of={one} />
      <Secret id="s-two" label="The same password again" fresh value={two} set={setTwo} />
      <p class="hint" aria-live="polite">{one && one.length < SHORTEST ? `At least ${SHORTEST} characters. A few words in a row are easy to remember.` : two && one !== two ? 'The two are not the same yet.' : 'Four or five words that have nothing to do with each other are very strong.'}</p>
      {!plain && <>
        <label for="s-hint">A hint, if you like</label>
        <input id="s-hint" class="field" maxLength={120} autocomplete="off" value={hint} placeholder="Something only you understand" onInput={(e) => setHint(e.currentTarget.value)} />
        <p class="hint">{seen ?? 'You see it when you connect another computer.'} The hint isn’t locked, so don’t put the password in it.</p>
      </>}
      {children}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class="main" disabled={!ready}>{busy ? 'One moment…' : word}</button></div>
    </form>
  );
}

/** Above the field for the password, if there is a hint for it */
export const Hint = ({ of }: { of: string }) => (of ? <p class="hint">Your hint: {of}</p> : null);

/** The key that opens it when the password is forgotten. It is shown now, and never again */
let keeping = false;
export const isKeeping = (): boolean => keeping;
/** What a recovery key opens. Several may lie in somebody's drawer, so each says which one it is */
export type KeyOf = 'sync' | 'pass' | 'both' | 'lock';
const KEYS: Record<KeyOf, [string, string]> = {
  sync: ['Your recovery key for sync', 'If you ever forget the password of your sync, this key opens it.'],
  pass: ['Your recovery key for your passwords', 'If you ever forget the password that locks them, this key opens your passwords.'],
  both: ['Your recovery key for sync and passwords', 'If you ever forget your password, this one key opens both your sync and your passwords.'],
  lock: ['Your recovery key for this profile', 'The lock is on. If you ever forget your PIN or password, type this key in its place.'],
};
export function Recovery({ code, of, must, done }: { code: string; of: KeyOf; /** It can't be done without */ must?: boolean | undefined; done: () => void }) {
  const [kept, setKept] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { keeping = true; return () => { keeping = false; }; }, []);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <h2 tabIndex={-1} data-first>{KEYS[of][0]}</h2>
      <p class="lead">{KEYS[of][1]} {of === 'lock' ? 'It is shown only now, and nobody else has it, not even we.' : 'It is shown only now. Without the password and without this key nobody can open it, and that includes us.'}</p>
      {of === 'both' && <p class="key-note_"><b>It takes the place of any key from before.</b> A key that you saved for sync or for your passwords until now has stopped working, so you can throw that file away.</p>}
      <div class="code_" role="group" aria-label="Your recovery key">{code.split('-').map((x, i) => <span key={i}>{x}</span>)}</div>
      <div class="row">
        <button class="calm soft_" onClick={() => void act('saveRecovery', code, of).then(() => { setSaved(true); setKept(true); }, () => {})}>{saved ? 'It is in your Downloads' : 'Save as a file'}</button>
        <button class="calm soft_" onClick={() => { void act('copySecret', code); setCopied(true); setKept(true); }}>{copied ? 'Copied for a minute' : 'Copy'}</button>
      </div>
      <p class="hint">Print it, or keep it with your important papers.{of === 'lock' ? '' : ' Not beside the address of your database, if you have one.'}</p>
      <div class="row end">{!kept && !must && <button class="calm" onClick={done}>Go on without it</button>}<button class="main" disabled={!kept} onClick={done}>I’ve kept it safe</button></div>
    </>
  );
}
