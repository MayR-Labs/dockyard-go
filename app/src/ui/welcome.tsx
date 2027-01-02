import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BLENDS, COLOR_IDS, COLORS, type Look, type Mode, PLACES, tabLook, tabPlaces, type Tool } from '../shared/model.ts';
import { css, palette, readable } from '../shared/theme.ts';
import type { View } from '../shared/view.ts';
import { Drawing } from './art.tsx';
import { act, Icon } from './parts.tsx';
import { FirstPasswords } from './pass.tsx';
import { changeMe, useMe } from './saved.ts';
import { Connect } from './sync.tsx';

// The passwords come after the sync, because with it both have the same password
const ALL = ['hello', 'name', 'look', 'places', 'tools', 'ads', 'swipe', 'everywhere', 'pass', 'ready'] as const;
type Step = (typeof ALL)[number];

/** What they are for, so that nobody has to read all of them */
const KIT: [string, [Tool, string, string][]][] = [
  ['Every day', [
    ['tasks', 'Tasks', 'A short list for each workspace'],
    ['jots', 'Notes', 'Write something down, over any app'],
    ['clock', 'Clock', 'Timer, Pomodoro, stopwatch, alarms, and the time elsewhere'],
    ['calendar', 'Calendar', 'Your days, the same as in iCloud and others'],
    ['calc', 'Calculator', 'Sums, bits, loans, units and currencies'],
    ['pass', 'Passwords', 'Kept and filled in, locked with your key'],
    ['ads', 'Ad blocking', 'Fewer ads and trackers, once you turn it on'],
    ['later', 'Read later', 'Keep a page, and tick it off once it is read'],
    ['contacts', 'Contacts', 'People, kept the same as in Google or iCloud'],
    ['convert', 'Converter', 'Units, currencies and time zones'],
  ]],
  ['Documents and money', [
    ['pdf', 'PDF', 'Write on one, sign it, arrange its pages'],
    ['docs', 'Markdown', 'Documents with maths and diagrams, as PDF'],
    ['files', 'Files', 'In a storage of your own, locked'],
    ['draw', 'Drawing board', 'Sketch it, and save it as a picture'],
    ['words', 'Text from pictures', 'Copy the words out of a photo or a scan'],
    ['bills', 'Business', 'Invoices, customers, stock, and who owes you'],
    ['money', 'Personal finance', 'What you have, spend and save'],
  ]],
  ['Pictures and sharing', [
    ['shot', 'Screenshots', 'Of a page, whole or in part'],
    ['record', 'Recorder', 'The page, the screen or your voice, as a film or a sound'],
    ['image', 'Image tools', 'Smaller, cropped, or another kind of file'],
    ['qr', 'QR codes', 'Of any page, with its logo'],
  ]],
  ['For people who build websites', [
    ['json', 'Data editor', 'CSV, JSON, YAML and more, to read, change and turn into each other'],
    ['devkit', 'Developer kit', 'Tokens, hashes, patterns, times and more'],
    ['api', 'API client', 'Ask any API, and see what it answers'],
    ['source', 'View source', 'What a page is made of, tidied up'],
    ['seo', 'SEO audit', 'How well a page is found, and what to mend'],
    ['preview', 'Link preview', 'How a page looks when somebody shares it'],
    ['fill', 'Fake data', 'Fill a form with people who don’t exist'],
  ]],
  ['For a break', [
    ['games', 'Games', 'Ten small ones, for a short break'],
    ['typing', 'Typing Test', 'See how fast your fingers are'],
  ]],
];

/** Where the apps are, and where the tabs. The pictures show both */
export function Sides({ l, tabs, set }: { l: Look; /** Somebody may have put them away */ tabs: boolean; set: (x: Partial<Look>) => void }) {
  const at = tabLook(l).at;
  return (
    <>
      <section role="group" aria-label="Where your apps are"><h2>Where your apps are</h2><div class="bits">{PLACES.map(([title, list]) => <button key={list} class={l.list === list ? 'on' : ''} aria-pressed={l.list === list} onClick={() => set({ list, tabsAt: at === list ? null : at, hidden: false })}><span aria-hidden="true" class={`mini ${list}`}><i /></span>{title}</button>)}</div></section>
      {tabs && <section role="group" aria-label="Where your tabs are"><h2>And your tabs <span>for pages that aren’t one of your apps</span></h2><div class="bits">{tabPlaces(l).map(([title, tabsAt]) => <button key={title} class={at === tabsAt ? 'on' : ''} aria-pressed={at === tabsAt} onClick={() => set({ tabsAt, hidden: false })}><span aria-hidden="true" class={`mini ${l.list}`}><i />{tabsAt && <b class={tabsAt} />}</span>{title}</button>)}</div></section>}
    </>
  );
}

/** Each thing in it appears a little after the one before */
export function Reveal({ children, name }: { children: ComponentChildren[]; name: string }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    [...el.children].forEach((x, i) => (x as HTMLElement).style.setProperty('--i', String(i)));
    (el.querySelector<HTMLElement>('[data-first]') ?? el.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true });
  }, []);
  return <section ref={box} class="step_" aria-label={name}>{children}</section>;
}

/** The first steps: who they are, what they like, and what they want at hand. What they choose is there at once */
export function Welcome({ v }: { v: View }) {
  const me = useMe();
  const [step, setStep] = useState<Step>('hello');
  /** Connecting a database, or the first password for the others, over the step it began from */
  const [door, setDoor] = useState<'new' | 'old' | 'pass' | null>(null);
  /** What there is still to ask. A tool that was put away isn't asked about */
  const asks: Partial<Record<Step, boolean>> = { ads: !v.off.includes('ads'), everywhere: v.sync.state === 'off', pass: !v.off.includes('pass') && v.pass.state === 'none' };
  const STEPS = ALL.filter((s) => s === step || (asks[s] ?? true));
  const [name, setName] = useState<string | null>(null);
  const [profile, setProfile] = useState(v.profile.name);
  const [place, setPlace] = useState(v.workspaces[0]!.name);
  const l = v.profile.look;
  const look = (x: Partial<Look>) => void act('look', x);
  const c = palette(l, v.dark);
  const at = STEPS.indexOf(step);
  const called = (name ?? me?.name ?? '').trim();
  // The first time that it asks for them, only what everybody has a use for is ticked
  useLayoutEffect(() => { if (step === 'tools' && v.off.length === 0) void act('toolsFirst'); }, [step]);
  const go = (by: number) => setStep(STEPS[Math.max(0, Math.min(STEPS.length - 1, at + by))]!);
  const next = () => {
    if (step === 'name') void changeMe({ name: called, asked: true });
    if (step === 'places') {
      if (profile.trim() && profile.trim() !== v.profile.name) void act('renameProfile', v.profile.id, profile.trim());
      if (place.trim() && place.trim() !== v.workspaces[0]!.name) void act('renameWorkspace', v.workspaces[0]!.id, place.trim());
    }
    go(1);
  };
  const end = () => void changeMe({ asked: true }).then(() => act('welcomed'));
  const go_ = (text: string, run = next) => <button class="next_" onClick={run}>{text}</button>;
  const form = (e: Event) => { e.preventDefault(); next(); };
  const ideas = (all: string[], set: (x: string) => void) => <div class="ideas">{all.map((x) => <button key={x} type="button" onClick={() => set(x)}>{x}</button>)}</div>;

  const shown: Record<Step, () => ComponentChildren> = {
    hello: () => (
      <Reveal name="Welcome">
        <img class="logo" src="icon.png" alt="" />
        <h1 tabIndex={-1}>Hello, and welcome to Dockyard</h1>
        <p class="lead_">One calm window for all the web apps you use. Let’s make it yours. It takes a minute or two.</p>
        {go_('Let’s go')}
        <button class="quiet_ also_" onClick={() => setDoor('old')}>I already use Dockyard</button>
      </Reveal>
    ),
    name: () => (
      <Reveal name="Your name">
        <h1><label for="first-name">What should we call you?</label></h1>
        <p class="lead_">Dockyard greets you with it. That is all it is for.</p>
        <form onSubmit={form}>
          <input id="first-name" data-first class="big_" maxLength={40} value={name ?? me?.name ?? ''} placeholder="Your first name" autocomplete="off" spellcheck={false} onInput={(e) => setName(e.currentTarget.value)} />
          <button class="next_">{called ? 'Nice to meet you' : 'I’d rather not say'}</button>
        </form>
      </Reveal>
    ),
    look: () => (
      <Reveal name="Your colours and layout">
        <h1 tabIndex={-1}>{called ? `Pick a colour, ${called}` : 'Pick a colour'}</h1>
        <p class="lead_">The whole window wears it. You can change your mind at any time.</p>
        <div class="swatches" role="group" aria-label="Colours">
          {COLOR_IDS.map((x) => { const on = !l.blend && l.color === x; return <button key={x} class={on ? 'on' : ''} aria-pressed={on} aria-label={COLORS[x][0]} title={COLORS[x][0]} style={{ background: COLORS[x][1] }} onClick={() => look({ color: x, blend: null, tint: true })} />; })}
          {BLENDS.map(([title, from, to, angle]) => { const on = l.blend?.from === from && l.blend.to === to; return <button key={title} class={on ? 'on' : ''} aria-pressed={on} aria-label={title} title={title} style={{ background: css(readable({ from, to, angle })) }} onClick={() => look({ blend: { from, to, angle }, tint: true })} />; })}
        </div>
        <div class="halves">
          <section role="group" aria-label="Light or dark"><h2>Light or dark</h2><div class="bits">{([['Light', 'light'], ['Dark', 'dark'], ['Like my computer', 'system']] as [string, Mode][]).map(([title, mode]) => <button key={mode} class={l.mode === mode ? 'on' : ''} aria-pressed={l.mode === mode} onClick={() => look({ mode })}>{title}</button>)}</div></section>
          <Sides l={l} tabs={!v.off.includes('tabs')} set={look} />
        </div>
        {go_('I like it')}
      </Reveal>
    ),
    places: () => (
      <Reveal name="Your first profile and workspace">
        <h1 tabIndex={-1}>Give your apps a home</h1>
        <p class="lead_">Keep these names or choose your own. You can add as many as you like later.</p>
        <form onSubmit={form}>
          <div class="two_">
            <div>
              <label for="first-profile">Your first profile</label>
              <p>A part of your life, with its own window, colours and workspaces.</p>
              <input id="first-profile" data-first class="big_" maxLength={40} value={profile} autocomplete="off" spellcheck={false} onInput={(e) => setProfile(e.currentTarget.value)} />
              {ideas(['Personal', 'Work', 'School', 'Studio'], setProfile)}
            </div>
            <div>
              <label for="first-place">Its first workspace</label>
              <p>A tab for apps that belong together, such as one client or project.</p>
              <input id="first-place" class="big_" maxLength={40} value={place} autocomplete="off" spellcheck={false} onInput={(e) => setPlace(e.currentTarget.value)} />
              {ideas(['Main', 'Every day', 'Projects', 'Messages'], setPlace)}
            </div>
          </div>
          <button class="next_" disabled={!profile.trim() || !place.trim()}>Sounds good</button>
        </form>
      </Reveal>
    ),
    tools: () => (
      <Reveal name="What you want at hand">
        <h1 tabIndex={-1}>What would you like at hand?</h1>
        <p class="lead_">A few that everybody uses are ticked. Tap the others that you want. You can change this whenever you like.</p>
        <div class="kit">
          {KIT.map(([name, all]) => {
            const every = all.every(([id]) => !v.off.includes(id));
            return (
              <section key={name} role="group" aria-label={name}>
                <h2>{name}<button class="quiet_" aria-label={`${every ? 'None' : 'All'} of: ${name}`} onClick={() => void act('tools', all.map(([id]) => id), !every)}>{every ? 'None' : 'All'}</button></h2>
                <div>{all.map(([id, title, text]) => { const on = !v.off.includes(id); return <button key={id} class={on ? 'on' : ''} role="switch" aria-checked={on} aria-label={title} onClick={() => void act('tool', id, !on)}><Drawing of={id} size={44} /><span><b>{title}</b><small>{text}</small></span><span class="tick" aria-hidden="true">{on && <Icon name="check" />}</span></button>; })}</div>
              </section>
            );
          })}
        </div>
        {go_('That’s my kit')}
      </Reveal>
    ),
    ads: () => (
      <Reveal name="Ads">
        <Drawing of="ads" size={104} />
        <h1 tabIndex={-1}>Would you like fewer ads?</h1>
        <p class="lead_">Dockyard can stop ads and trackers in all your apps, and pages load faster without them. It decides on this computer, by open lists that it fetches. If a page needs its ads, you can let them through there.</p>
        {go_('Yes, block them', () => { void act('ads', { on: true }); next(); })}
        <button class="quiet_ also_" onClick={() => { void act('ads', { on: false }); next(); }}>No, leave them</button>
      </Reveal>
    ),
    swipe: () => (
      <Reveal name="Going back">
        <Drawing of="tabs" size={104} />
        <h1 tabIndex={-1}>Swipe to go back?</h1>
        <p class="lead_">With two fingers on your trackpad, a swipe to the right goes back to the page before, and one to the left goes forward again. Nothing happens until you let go. It works in your apps and in tabs, as in other browsers.</p>
        {go_('Yes, let me swipe', () => { void act('browse', { swipe: true }); next(); })}
        <button class="quiet_ also_" onClick={() => { void act('browse', { swipe: false }); next(); }}>No, only the buttons</button>
      </Reveal>
    ),
    pass: () => (
      <Reveal name="Your passwords">
        <Drawing of="pass" size={104} />
        <h1 tabIndex={-1}>Shall Dockyard keep your passwords?</h1>
        <p class="lead_">Sign in once, and one click fills it in next time. You choose one password that locks all the others, and nobody else can open them, not even we.</p>
        {go_('Set it up', () => setDoor('pass'))}
        <button class="quiet_ also_" onClick={next}>Maybe later</button>
      </Reveal>
    ),
    everywhere: () => (
      <Reveal name="On your other computers">
        <h1 tabIndex={-1}>Take it with you</h1>
        <p class="lead_">Have all this on your other computers too. It lives in a database that belongs to you, and only your password opens it. There are good ones that cost nothing, and we show you how.</p>
        {go_('Set up sync', () => setDoor('new'))}
        <button class="quiet_ also_" onClick={next}>Maybe later</button>
      </Reveal>
    ),
    ready: () => (
      <Reveal name="Ready">
        <img class="logo" src="icon.png" alt="" />
        <h1 tabIndex={-1}>{called ? `It’s all yours, ${called}` : 'It’s all yours'}</h1>
        <p class="lead_">Now choose the first apps you want to have here. One is enough to begin with.</p>
        {go_('Choose my apps', end)}
      </Reveal>
    ),
  };
  const off = c.on === '#ffffff' ? (v.dark ? '#14181a' : c.fill) : '#ffffff';
  return (
    <div class={`first ${v.platform === 'darwin' ? 'mac' : 'other'}`} style={{ ...Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x])), '--off': off, '--paint1': c.frame }}>
      <div class="drag" />
      <div class="sun" /><div class="sun" />
      {door ? <main key={door}><div class={`panel paper_ ${door === 'pass' ? 'pass_' : ''}`}><div class="in">{door === 'pass' ? <FirstPasswords v={v} close={() => setDoor(null)} done={() => { setDoor(null); go(1); }} /> : <Connect v={v} from={door} away={() => setDoor(null)} done={(joined) => { if (!joined) { setDoor(null); go(1); } }} />}</div></div></main> : <main key={step}>{shown[step]()}</main>}
      {!door && <footer>
        {at > 0 ? <button class="quiet_" onClick={() => go(-1)}>Back</button> : <span />}
        <div class="dots_" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>{STEPS.map((s, i) => <i key={s} class={i === at ? 'on' : ''} />)}</div>
        {step !== 'ready' ? <button class="quiet_" onClick={end}>Skip this</button> : <span />}
      </footer>}
    </div>
  );
}
