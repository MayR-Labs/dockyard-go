// Another profile, from its name to its first apps. It has a window of its own, and nothing is kept before the end

import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { isPin, LEAST, LOCK_AFTER } from '../shared/lock.ts';
import { BLENDS, COLOR_IDS, COLORS, type ColorId, defaultLook, type Edge, type Look, type Mode } from '../shared/model.ts';
import { css, palette, readable } from '../shared/theme.ts';
import { find, TOP } from './catalogue.tsx';
import { Face, FaceField } from './identity.tsx';
import { act, Choice, Icon, Tile } from './parts.tsx';
import { Alert, Recovery, Secret, useAsk } from './safe.tsx';
import { Reveal } from './welcome.tsx';

const ALL = ['hello', 'name', 'look', 'apps', 'lock', 'ready'] as const;
type Step = (typeof ALL)[number];
type Pick = { name: string; url: string; color: string };
const LISTS: [string, Edge][] = [['Left', 'left'], ['Right', 'right'], ['Top', 'top'], ['Bottom', 'bottom']];
const MODES: [string, Mode][] = [['Light', 'light'], ['Dark', 'dark'], ['Like my computer', 'system']];
const mac = navigator.platform.startsWith('Mac');

export function Fresh() {
  const [facts, setFacts] = useState<{ color: ColorId; names: string[] } | null>(null);
  const [step, setStep] = useState<Step>('hello');
  const [name, setName] = useState('');
  const [art, setArt] = useState<string | null>(null);
  const [look, setLook] = useState<Look>(defaultLook('harbour'));
  const [place, setPlace] = useState('Main');
  const [apps, setApps] = useState<Pick[]>([]);
  const [text, setText] = useState('');
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [minutes, setMinutes] = useState(15);
  const [code, setCode] = useState<string | null>(null);
  const [dark, setDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches);
  const { busy, bad, ask } = useAsk();
  useEffect(() => { void act('freshFacts').then((x) => { const f = x as { color: ColorId; names: string[] }; setFacts(f); setLook(defaultLook(f.color)); }); }, []);
  useEffect(() => { const q = matchMedia('(prefers-color-scheme: dark)'); const f = () => setDark(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
  if (!facts) return null;
  const isDark = look.mode === 'dark' || (look.mode === 'system' && dark);
  const c = palette(look, isDark);
  const change = (x: Partial<Look>) => setLook({ ...look, ...x });
  const at = ALL.indexOf(step);
  const go = (by: number) => setStep(ALL[Math.max(0, Math.min(ALL.length - 1, at + by))]!);
  const form = (e: Event) => { e.preventDefault(); go(1); };
  const next = (word: string, off = false) => <button class="next_" disabled={off} onClick={() => go(1)}>{word}</button>;
  const called = name.trim();
  const same = facts.names.some((n) => n.toLowerCase() === called.toLowerCase());
  const has = (a: Pick) => apps.some((x) => x.url === a.url);
  const toggle = (a: Pick) => setApps(has(a) ? apps.filter((x) => x.url !== a.url) : [...apps, { name: a.name, url: a.url, color: a.color }]);
  const offered = text.trim() ? find(text, 18) : [...apps.filter((a) => !TOP.some((t) => t.url === a.url)), ...TOP].slice(0, 18);
  const make = async (lock: boolean) => {
    const x = await ask<{ recovery: string | null }>('freshMake', { name, art, look, place, apps, lock: lock ? { text: one, minutes } : null });
    if (!x) return;
    if (x.recovery) setCode(x.recovery); else void act('freshDone');
  };
  const locks = one.length >= LEAST && one === two;

  const shown: Record<Step, () => ComponentChildren> = {
    hello: () => (
      <Reveal name="A new profile">
        <img class="logo" src="icon.png" alt="" />
        <h1 tabIndex={-1}>A place for another part of your life</h1>
        <p class="lead_">A profile has its own window, colours, workspaces and logins. Nothing you do in one shows up in another. This takes about a minute.</p>
        {next('Let’s make one')}
      </Reveal>
    ),
    name: () => (
      <Reveal name="Name and picture">
        <h1><label for="fresh-name">What is it for?</label></h1>
        <p class="lead_">A short name that you recognise at a glance.</p>
        <form onSubmit={form}>
          <input id="fresh-name" data-first class="big_" maxLength={40} value={name} placeholder="Work" autocomplete="off" spellcheck={false} onInput={(e) => setName(e.currentTarget.value)} />
          <div class="ideas">{['Work', 'Personal', 'School', 'Freelance', 'Family'].filter((x) => !facts.names.includes(x)).map((x) => <button key={x} type="button" onClick={() => setName(x)}>{x}</button>)}</div>
          {same && called && <p class="hint">You already have a profile with that name. That’s fine, but a different one is easier to tell apart.</p>}
          <div class="face_"><FaceField of={{ name: called || '?', color: c.fill, art }} set={setArt} /></div>
          <button class="next_" disabled={!called}>Next</button>
        </form>
      </Reveal>
    ),
    look: () => (
      <Reveal name="Colours and layout">
        <h1 tabIndex={-1}>How should {called} look?</h1>
        <p class="lead_">Another colour than your other profiles, and you always know where you are.</p>
        <div class="swatches" role="group" aria-label="Colours">
          {COLOR_IDS.map((x) => { const on = !look.blend && look.color === x; return <button key={x} class={on ? 'on' : ''} aria-pressed={on} aria-label={COLORS[x][0]} title={COLORS[x][0]} style={{ background: COLORS[x][1] }} onClick={() => change({ color: x, blend: null, tint: true })} />; })}
          {BLENDS.map(([title, from, to, angle]) => { const on = look.blend?.from === from && look.blend.to === to; return <button key={title} class={on ? 'on' : ''} aria-pressed={on} aria-label={title} title={title} style={{ background: css(readable({ from, to, angle })) }} onClick={() => change({ blend: { from, to, angle }, tint: true })} />; })}
        </div>
        <div class="halves">
          <section role="group" aria-label="Light or dark"><h2>Light or dark</h2><div class="bits">{MODES.map(([title, mode]) => <button key={mode} class={look.mode === mode ? 'on' : ''} aria-pressed={look.mode === mode} onClick={() => change({ mode })}>{title}</button>)}</div></section>
          <section role="group" aria-label="Where your apps are"><h2>Where your apps are</h2><div class="bits">{LISTS.map(([title, edge]) => <button key={edge} class={look.list === edge ? 'on' : ''} aria-pressed={look.list === edge} onClick={() => change({ list: edge, hidden: false })}><span aria-hidden="true" class={`mini ${edge}`}><i /></span>{title}</button>)}</div></section>
        </div>
        {next('I like it')}
      </Reveal>
    ),
    apps: () => (
      <Reveal name="The first workspace">
        <h1 tabIndex={-1}>What do you use there?</h1>
        <p class="lead_">These go into the first workspace. You sign in to them once the profile is open.</p>
        <div class="two_ picks_">
          <div><label for="fresh-place">Name of the workspace</label><input id="fresh-place" class="big_" maxLength={40} value={place} autocomplete="off" spellcheck={false} onInput={(e) => setPlace(e.currentTarget.value)} /></div>
          <div><label for="fresh-find">Find an app, or paste its address</label><input id="fresh-find" class="big_" value={text} autocomplete="off" spellcheck={false} placeholder="Gmail" onInput={(e) => setText(e.currentTarget.value)} /></div>
        </div>
        <div class="picks" role="group" aria-label="Apps">{offered.map((a) => <button key={a.url} type="button" class={has(a) ? 'on' : ''} aria-pressed={has(a)} onClick={() => toggle(a)}><Tile app={a} size={30} /><span class="cut">{a.name}</span>{has(a) && <Icon name="check" />}</button>)}</div>
        {next(apps.length ? `Add ${apps.length === 1 ? 'this app' : `these ${apps.length}`}` : 'I’ll add them later', !place.trim())}
      </Reveal>
    ),
    lock: () => (
      <Reveal name="A lock">
        <h1 tabIndex={-1}>Should it have a lock?</h1>
        <p class="lead_">Then its window opens only with a PIN or a password. Good for a computer that you share.</p>
        <form class="panel paper_ pin_" onSubmit={(e) => { e.preventDefault(); if (locks) go(1); }}><div class="in">
          <Secret id="fresh-one" label="PIN or password" fresh value={one} set={setOne} />
          <Secret id="fresh-two" label="The same again" fresh value={two} set={setTwo} />
          <p class="hint" aria-live="polite">{one && one.length < LEAST ? `At least ${LEAST} digits or letters.` : two && one !== two ? 'The two are not the same yet.' : one && isPin(one) && one.length < 6 ? 'Six digits are much harder to guess than four.' : 'You get a key to write down, in case you forget it.'}</p>
          <Choice title="Lock it without use after" value={minutes} options={LOCK_AFTER.map((n) => [n === 0 ? 'Never' : n === 60 ? '1 hour' : `${n} min`, n] as const)} pick={setMinutes} />
          <div class="row end"><button class="main" disabled={!locks}>Use this lock</button></div>
        </div></form>
        <button class="quiet_ also_" onClick={() => { setOne(''); setTwo(''); go(1); }}>No lock</button>
      </Reveal>
    ),
    ready: () => (
      <Reveal name="Ready">
        <div class="made_"><Face of={{ name: called, color: c.fill, art }} size={96} /></div>
        <h1 tabIndex={-1}>{called} is ready</h1>
        <p class="lead_">{[place.trim(), apps.length ? `${apps.length} ${apps.length === 1 ? 'app' : 'apps'}` : 'no apps yet', locks ? 'with a lock' : 'no lock'].join(', ')}. You can change all of it later.</p>
        {bad && <Alert>{bad}</Alert>}
        <button class="next_" disabled={busy} onClick={() => void make(locks)}>{busy ? 'One moment…' : `Open ${called}`}</button>
      </Reveal>
    ),
  };
  const off = c.on === '#ffffff' ? (isDark ? '#14181a' : c.fill) : '#ffffff';
  return (
    <div class={`first ${mac ? 'mac' : 'other'} ${isDark ? 'dark' : ''}`} style={{ ...Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x])), '--off': off, '--paint1': c.frame }}>
      <div class="drag" />
      <div class="sun" /><div class="sun" />
      <main key={code ? 'code' : step}>{code ? <div class="panel paper_"><div class="in"><Recovery code={code} what="lock" done={() => void act('freshDone')} /></div></div> : shown[step]()}</main>
      {!code && <footer>
        {at > 0 ? <button class="quiet_" onClick={() => go(-1)}>Back</button> : <span />}
        <div class="dots_" role="img" aria-label={`Step ${at + 1} of ${ALL.length}`}>{ALL.map((s, i) => <i key={s} class={i === at ? 'on' : ''} />)}</div>
        <button class="quiet_" onClick={() => void act('freshDone')}>Cancel</button>
      </footer>}
    </div>
  );
}
