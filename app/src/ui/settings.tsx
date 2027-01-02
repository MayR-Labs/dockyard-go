// The settings of Dockyard, each kind on a page of its own. Most of them are changed right there.
// What needs more room opens over the page, in the panel that it has elsewhere too

import type { ComponentChildren } from 'preact';
import { AiPage } from './aiset.tsx';
import { GoesPage } from './goes.tsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Blend, BLENDS, COLOR_IDS, COLORS, type Look, type Mode, type Notify, PLACES, type SavedApp, SLEEPS, TAB, tabLook, tabPlaces, USUAL } from '../shared/model.ts';
import { findSettings, PREFS, type Prefs, type Setting } from '../shared/prefs.ts';
import { type Browse, DAYS } from '../shared/tabs.ts';
import { type Engine, wayOf, waysOf } from '../shared/engines.ts';
import { css, readable } from '../shared/theme.ts';
import type { AppView, Command, View } from '../shared/view.ts';
import { type Art, Drawing } from './art.tsx';
import { Afloat } from './afloat.tsx';
import { AppTile } from './identity.tsx';
import { IconSize, OwnBlend } from './panels.tsx';
import { act, full, Icon, keysFor } from './parts.tsx';
import { ProfilesScreen, YouScreen } from './people.tsx';
import { Door, Flip, Group, OneOf, Page, Row, Tie } from './prefs.tsx';
import { nameOfStore } from './storage.tsx';
import { Engines } from './engines.tsx';
import { needsYou, TITLES } from './sync.tsx';

export type { Prefs };
const ARTS: Record<Prefs, Art> = { you: 'contacts', ai: 'ai', profiles: 'layout', look: 'theme', apps: 'catalogue', browser: 'tabs', sync: 'files', goes: 'convert', backup: 'mail', help: 'later' };
/** The pages in groups: who, how it looks and works, and the rest */
const NAV: readonly (readonly Prefs[])[] = [['you', 'ai', 'profiles'], ['look', 'apps', 'browser'], ['sync', 'goes', 'backup', 'help']];
const KINDS = { postgres: 'PostgreSQL', mysql: 'MySQL', mongo: 'MongoDB' } as const;

interface Ways { v: View; run: (c: Command) => void }

/** A small window in those colours, to see what one chooses */
const Window = ({ dark }: { dark: boolean }) => <span class={`p-window ${dark ? 'dark' : ''}`}><i /><i /><i /></span>;

function LookPage({ v, run }: Ways) {
  const l = v.profile.look;
  const look = (x: Partial<Look>) => void act('look', x);
  const is = (from: string, to: string) => l.blend?.from === from && l.blend.to === to;
  const named = BLENDS.find(([, from, to, angle]) => is(from, to) && l.blend?.angle === angle);
  const [own, setOwn] = useState(Boolean(l.blend) && !named);
  const mac = v.platform === 'darwin';
  const tabs = tabLook(l);
  const usual = (Object.keys(USUAL) as (keyof typeof USUAL)[]).every((k) => l[k] === USUAL[k]);
  const swatch = (name: string, on: boolean, paint: string, ink: string, pick: () => void) => <button key={name} type="button" aria-label={name} title={name} aria-pressed={on} class={on ? 'on' : ''} style={{ background: paint, color: ink }} onClick={() => { setOwn(false); pick(); }}>{on && <Icon name="check" />}</button>;
  const where = (name: string, on: boolean, change: Partial<Look>, edge: string) => <button key={name} type="button" class={on ? 'on' : ''} aria-pressed={on} onClick={() => look(change)}><span aria-hidden="true" class={`mini ${edge}`}><i /></span>{name}</button>;
  return (
    <Page of="look" text={`How ${v.profile.name} looks. Each profile has its own.`}>
      <Group name="Theme">
        <Row id="mode" tall text="For Dockyard’s own window. Sites follow your computer.">
          <div class="p-modes" role="group" aria-labelledby="set-mode">{([['Light', 'light'], ['Dark', 'dark'], ['System', 'system']] as [string, Mode][]).map(([name, mode]) => <button key={mode} type="button" class={l.mode === mode ? 'on' : ''} aria-pressed={l.mode === mode} onClick={() => look({ mode })}><span aria-hidden="true" class={`p-view ${mode}`}>{mode !== 'dark' && <Window dark={false} />}{mode !== 'light' && <Window dark />}</span>{name}</button>)}</div>
        </Row>
        <Row id="color" text={l.blend ? 'One colour for the whole frame' : COLORS[l.color][0]}><div class="p-dots" role="group" aria-labelledby="set-color">{COLOR_IDS.map((c) => swatch(COLORS[c][0], !l.blend && l.color === c, COLORS[c][1], '#fff', () => look({ color: c, blend: null, tint: true })))}</div></Row>
        <Row id="blend" text={named && !own ? named[0] : 'From one colour to another'}><div class="p-dots" role="group" aria-labelledby="set-blend">{BLENDS.map(([name, from, to, angle]) => { const b = readable({ from, to, angle }); return swatch(name, !own && is(from, to), css(b), b.on, () => look({ blend: { from, to, angle }, tint: true })); })}</div></Row>
        <Flip id="own" text="Dockyard makes them a little lighter or darker if the text on them would be hard to read." on={own} set={(on) => { setOwn(on); if (on) look({ blend: l.blend ?? { from: COLORS[l.color][1], to: '#7a1f5c', angle: 105 }, tint: true }); }} />
        {own && l.blend && <div class="p-row tall"><OwnBlend value={l.blend} set={(blend: Blend) => look({ blend, tint: true })} /></div>}
        <Flip id="tint" text="Turned off, the frame around your apps is a plain grey." on={l.tint} set={(tint) => look({ tint })} />
      </Group>
      <Group name="App list">
        <Row id="list" tall text={l.hidden ? `${keysFor('palette')} still finds every app, and ${keysFor('hideList')} brings the list back.` : 'You can also drag it to another side by its dots.'}>
          <div class="places" role="group" aria-labelledby="set-list">{PLACES.map(([name, list]) => where(name, !l.hidden && l.list === list, { list, hidden: false }, list))}{where('Hidden', l.hidden, { hidden: true }, 'none')}</div>
        </Row>
        <Flip id="names" text="Without them there are only icons." on={l.names} set={(names) => look({ names, hidden: false })} />
        <Row id="size" label="icon-size" text={mac ? 'Or scroll on the list with ⌘ held, or pinch there.' : 'Or scroll on the list with Ctrl held.'}><IconSize value={l.icon} set={(icon) => look({ icon, hidden: false })} /></Row>
        {!v.off.includes('tabs') && <>
          <Row id="tabsAt" tall text="Under the apps, or on a side of their own."><div class="places" role="group" aria-labelledby="set-tabsAt">{tabPlaces(l).map(([name, tabsAt, edge]) => where(name, tabs.at === tabsAt, { tabsAt, hidden: false }, edge))}</div></Row>
          <Flip id="tabNames" text="Without them there are only icons, also when the apps have names." on={tabs.names} set={(tabNames) => look({ tabNames, hidden: false })} />
          <Row id="tabSize" label="tab-size" text={mac ? 'Or scroll on the tabs with ⌘ held, or pinch there.' : 'Or scroll on the tabs with Ctrl held.'}><IconSize id="tab-size" least={TAB.min} value={tabs.icon} set={(tabIcon) => look({ tabIcon, hidden: false })} /></Row>
        </>}
        <Flip id="count" text={l.names ? 'At the end of the list, with a button that puts the rest to sleep.' : 'It is only there in a list with names.'} on={l.count} set={(count) => look({ count })} />
      </Group>
      <Group name="Bars">
        <Row id="bar" text={l.bar ? 'With back, reload and the address.' : `Back, reload and the rest are in ${keysFor('palette')} and on their keys.`}><OneOf id="bar" value={l.bar} options={[['Always', true], ['Only in a split', false]]} pick={(bar) => look({ bar })} /></Row>
        <Door id="top" text="What is in the bar at the top, in which order, and the tools that you don’t need at all" go={() => run('bar')} />
      </Group>
      <button type="button" class="calm p-back" disabled={usual} onClick={() => look(USUAL)}>Put the list and the bars back as they were at first</button>
    </Page>
  );
}

const SLEEP_NAMES: Record<number, string> = { 5: 'Sleeps after 5 min', 15: 'Sleeps after 15 min', 60: 'Sleeps after 1 hour', 0: 'Never sleeps' };
const NOTIFY: [string, Notify][] = [['Notifies', 'on'], ['Only a badge', 'badge'], ['Silent', 'off']];

function AppsPage({ v, app }: Ways & { app: (id: string) => void }) {
  const set = (a: AppView, x: Partial<SavedApp>) => void act('changeApp', a.id, x);
  const places = v.workspaces.filter((w) => w.apps.length);
  return (
    <Page of="apps" text="How your apps behave. One that you don’t look at sleeps after a while, and gives its memory back.">
      <Group name="In all your profiles">
        <Flip id="wakes" text={v.wakes ? 'An app that sleeps wakes as soon as you open it.' : 'An app that sleeps says so when you open it, with a button to wake it.'} on={v.wakes} set={(on) => void act('wakes', on)} />
        <Flip id="dnd" text="Nothing pops up. What apps send you is still under the bell." on={v.dnd} set={(on) => void act('dnd', on)} />
        <Flip id="dev" text="A bar above each page with screen sizes, the inspector, and more." on={v.dev} set={(on) => void act('dev', on)} />
      </Group>
      <Group name="Closing and starting">
        <Flip id="behind" text={`Alarms, reminders and downloads go on, and so do your apps that never sleep. Dockyard is then in the ${v.platform === 'darwin' ? 'menu bar' : 'tray'}.`} on={v.behind} set={(on) => void act('goOn', on)} />
        {v.startup.able && <Flip id="startup" text={v.behind ? 'It starts without a window.' : 'Its window opens as soon as you sign in to this computer.'} on={v.startup.on} set={(on) => void act('startup', on)} />}
        <Flip id="askQuit" text={v.askQuit ? 'It says what would stop.' : 'It still asks when a download or a call would be cut off.'} on={v.askQuit} set={(on) => void act('askQuit', on)} />
      </Group>
      <section class="p-group" aria-label={`The apps of ${v.profile.name}`} data-set="each">
        <h2>The apps of {v.profile.name}</h2>
        <p class="lead">A sleeping app can’t notify you, so let chat and email never sleep.</p>
        {!places.length && <p class="hint">{v.profile.name} has no apps yet.</p>}
        <div class="p-slab"><Row id="idle" text="They wake again when you open them."><button type="button" class="calm" onClick={() => void act('sleepIdle')}>Sleep them now</button></Row></div>
        {places.map((w) => (
          <div key={w.id}>
            <h3>{w.name}</h3>
            <div class="p-slab">{w.apps.map((a) => (
              <div key={a.id} class="p-row p-app">
                <AppTile app={a} size={32} /><span class="p-says"><b class="cut">{a.name}</b>{a.label && <small class="cut">{a.label}</small>}</span>
                <select class="field" aria-label={`When ${full(a)} sleeps`} value={a.sleep} onChange={(e) => set(a, { sleep: Number(e.currentTarget.value) })}>{SLEEPS.map((n) => <option key={n} value={n}>{SLEEP_NAMES[n]}</option>)}</select>
                <select class="field" aria-label={`Notifications of ${full(a)}`} value={a.notify} onChange={(e) => set(a, { notify: e.currentTarget.value as Notify })}>{NOTIFY.map(([name, x]) => <option key={x} value={x}>{name}</option>)}</select>
                <button type="button" class="p-more" aria-label={`All settings of ${full(a)}`} title="All its settings" onClick={() => app(a.id)}><Icon name="tune" /></button>
              </div>
            ))}</div>
          </div>
        ))}
      </section>
    </Page>
  );
}

function BrowserPage({ v, run }: Ways) {
  const b = v.browse;
  const set = (x: Partial<Browse>) => void act('browse', x);
  const has = (t: View['off'][number]) => !v.off.includes(t);
  return (
    <Page of="browser" text="Pages, links, and what sites may do.">
      {has('tabs') && <Group name="Tabs">
        <Row id="links" text="Links within the same site stay where they are."><OneOf id="links" value={b.links} options={[['Here, in a tab', 'here'], [v.links.is ? 'In another browser' : 'In your browser', 'browser']] as const} pick={(links) => set({ links })} /></Row>
        <Row id="days" text={`An app, or a page for later, stays. ${keysFor('reopen')} brings back what closed.`}><OneOf id="days" value={b.days} options={DAYS.map((d) => [d === 1 ? 'After a day' : d === 7 ? 'After a week' : 'Never', d] as const)} pick={(days) => set({ days })} /></Row>
        <Row id="engine" label="set-engine" text="What you type goes there only when you press Enter."><select id="set-engine" class="field" value={wayOf(b.engine, v.engines).id} onChange={(e) => set({ engine: e.currentTarget.value as Engine })}>{waysOf(v.engines).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Row>
        <Engines v={v} />
      </Group>}
      <Group name="Downloads">
        <Row id="folder" text={<span class="dl-path">{v.folder.at}</span>}>{v.folder.own && <button type="button" class="calm" onClick={() => void act('folder', null)}>The usual one</button>}<button type="button" class="calm soft_" aria-label="Choose another folder" onClick={() => void act('folder')}>Change…</button></Row>
        <Flip id="askWhere" text="What your apps download. Files that Dockyard makes itself go to the folder above." on={v.folder.ask} set={(on) => void act('askWhere', on)} />
      </Group>
      <Group name="Back and forward">
        <Flip id="hover" text="Small, in the corner of the page, while the pointer is on the link." on={b.hover} set={(hover) => set({ hover })} />
        <Flip id="swipe" text="With two fingers on a trackpad. The page turns when you let go, unless it has something to scroll there." on={b.swipe} set={(swipe) => set({ swipe })} />
        {b.swipe && <Door id="swipe" name="How the swipe looks" text="Slime, droplet, wave, rubber band or ring, and its colour" go={() => run('swipe')} />}
      </Group>
      {has('tabs') && <Group name="Links of other apps">
        <Door id="default" text={v.links.is ? 'Links of other apps come to Dockyard. Choose where they open' : 'Let the links in your mail, chats and documents open in Dockyard'} is={v.links.is ? 'Dockyard' : 'Another one'} go={() => run('links')} />
      </Group>}
      <Group name="Safety and privacy">
        {has('tabs') && <Flip id="safe" text="Before a page opens that is known to steal passwords or money." on={v.links.safe} set={(safe) => void act('links', { safe })} />}
        {has('ads') && <Flip id="ads" text="In every app. Pages load faster and use less data." on={v.ads.on} set={(on) => void act('ads', { on })} />}
        {has('ads') && <Flip id="trackers" off={!v.ads.on} text={v.ads.on ? 'What follows you from site to site, without anything to see.' : 'This comes with blocking ads.'} on={v.ads.on && v.ads.trackers} set={(trackers) => void act('ads', { trackers })} />}
        <Door id="allowed" text="Who may use your camera, know where you are, or notify you" go={() => run('allowed')} />
        {has('tabs') && <Flip id="history" text="For suggestions, for three months, only here. Not those of private tabs, and not your apps." on={b.history} set={(history) => set({ history })} />}
        {has('tabs') && <Row id="searches" text="Searches have a login of their own, so that they aren’t tied to your accounts. Your tabs and apps stay."><span class="p-two"><button type="button" class="calm" onClick={() => void act('clearVisits')}>Forget pages</button><button type="button" class="calm" onClick={() => void act('clearSearches')}>Clear searches</button></span></Row>}
      </Group>
    </Page>
  );
}

function SyncPage({ v, run }: Ways) {
  const { sync, cloud: c } = v;
  const synced = sync.state !== 'off';
  return (
    <Page of="sync" text="Your things on servers that are yours, locked before they leave this computer.">
      <Group name="Your database">
        <Tie id="sync" art="convert" on={synced && !needsYou(sync)} word={needsYou(sync) ? 'Look at it' : synced ? 'Manage' : 'Connect'} text={synced ? `${sync.kind ? KINDS[sync.kind] : 'Database'}${sync.place ? ` at ${sync.place}` : ''}. ${TITLES[sync.state]}` : 'The same on all your computers, through a database that is yours. MLabs has no part in it, and never sees what goes through it.'} go={() => run('sync')} />
      </Group>
      <Group name="Your recovery key">
        <Flip id="keyAsk" text={`${synced || v.pass.state !== 'none' ? 'About' : 'Once you have one: about'} twice a year, above your apps. Without the password and without the key nobody can open your things.`} on={!v.recovery.never} set={(on) => void act('keyAsks', on)} />
      </Group>
      {!v.off.includes('files') && <Group name="Your files">
        <Tie id="storage" art="files" on={c.state === 'on'} word={c.state === 'on' ? 'Manage' : 'Connect'} text={c.state === 'on' ? `${nameOfStore(c.provider)}: ${c.place}` : synced ? 'In a storage of yours, such as Cloudflare R2 or Amazon S3. Attach them to tasks, notes and invoices, and send a link.' : 'In a storage of yours, once your database is connected.'} go={() => run('storage')} />
        <Door id="site" art="docs" text={c.site || (c.state === 'on' ? 'So that a document can be a page that everybody can read' : 'A document as a page that everybody can read, once your storage is connected')} is={c.site ? 'On' : 'Off'} go={() => run('storage')} />
      </Group>}
    </Page>
  );
}

function BackupPage({ v, run }: Ways) {
  return (
    <Page of="backup" text="A copy for a bad day, and workspaces for somebody else.">
      <Group name="Your Dockyard">
        <Door id="backup" art="catalogue" text="One file with everything in it. Make one now, or bring one back" is={v.weekly.on ? 'Every week' : 'By hand'} go={() => run('backup')} />
      </Group>
      <Group name="Workspaces">
        <Door id="share" art="mail" text="Its apps as a file or a link, without your logins" go={() => run('share')} />
        <Door id="shared" art="later" text="One that somebody gave you" go={() => run('shared')} />
      </Group>
    </Page>
  );
}

const HelpPage = ({ v, run, about }: Ways & { about: () => void }) => (
  <Page of="help" text={`This is Dockyard ${v.version}.`}>
    <Group name="Help">
      <Door id="guide" art="convert" text={`Alarms, sums, reminders, searches and every command of ${keysFor('palette')}, with examples to try`} go={() => run('guide')} />
      <Door id="keys" art="typing" text="All of them, with a search" go={() => run('shortcuts')} />
      <Door id="about" art="home" text="What it can do, answers to questions, and who makes it" go={about} />
      <Door id="tell" art="mail" text="Report a problem, suggest an app or a set, or leave a review. A page opens in your browser" go={() => void act('tellUs', 'problem')} />
    </Group>
    <Group name="Updates">
      <Door id="news" art="timer" text={v.news.version ? `Dockyard ${v.news.version} is ${v.news.step === 'ready' ? 'ready' : 'out'}` : 'Ask now whether there is a newer one'} is={v.news.version ? 'New' : undefined} go={() => { void act('askNews'); about(); }} />
      <Flip id="told" text="Asks GitHub once a day which version is the newest. Nothing about you is sent, and nothing is installed until you say so." on={v.news.on} set={(on) => void act('news', on)} />
    </Group>
  </Page>
);

function SettingsScreen({ v, at, go, run, app, about }: Ways & { at: Prefs; go: (to: Prefs) => void; app: (id: string) => void; about: () => void }) {
  const [q, setQ] = useState('');
  const [aim, setAim] = useState<Setting | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const found = findSettings(q, v.off);
  // To the one that was looked for, once its page is there
  useEffect(() => {
    if (!aim) return;
    const el = box.current!.querySelector<HTMLElement>(`[data-set="${aim}"]`);
    setAim(null);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    (el.matches('button') ? el : el.querySelector<HTMLElement>('button, input, select'))?.focus({ preventScroll: true });
    el.classList.add('p-found');
    setTimeout(() => el.classList.remove('p-found'), 1800);
  }, [aim]);
  const open = (x: { id: Setting; page: Prefs }) => { setQ(''); go(x.page); setAim(x.id); };
  const ways = { v, run };
  const pages: Record<Prefs, () => ComponentChildren> = {
    you: () => <YouScreen {...ways} />, ai: () => <AiPage v={v} />, profiles: () => <ProfilesScreen {...ways} />, look: () => <LookPage {...ways} />, apps: () => <AppsPage {...ways} app={app} />,
    browser: () => <BrowserPage {...ways} />, sync: () => <SyncPage {...ways} />, goes: () => <GoesPage {...ways} />, backup: () => <BackupPage {...ways} />, help: () => <HelpPage {...ways} about={about} />,
  };
  return (
    <div class="prefs_" ref={box}>
      <div class="top p-grip" />
      <div class="p-both">
        <nav aria-label="Settings">
          <div class="p-side">
            <h2>Settings</h2>
            <div class="p-seek"><Icon name="find" /><input type="search" class="field" aria-label="Search the settings" placeholder="Search" value={q} spellcheck={false} autocomplete="off" onInput={(e) => setQ(e.currentTarget.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing && found[0]) open(found[0]); if (e.key === 'Escape' && q) { e.preventDefault(); e.stopPropagation(); setQ(''); } }} /></div>
            {NAV.map((all) => <div key={all[0]} class="p-some">{all.map((p) => <button key={p} type="button" class={p === at && !q.trim() ? 'on' : ''} aria-current={p === at ? 'page' : undefined} onClick={() => { setQ(''); go(p); }}><Drawing of={ARTS[p]} size={24} />{PREFS[p]}{((p === 'sync' && needsYou(v.sync)) || (p === 'help' && v.news.version)) && <span class="dot" />}</button>)}</div>)}
          </div>
        </nav>
        {q.trim() ? (
          <section class="screen whole_" aria-label="Found in the settings">
            <header><div class="grow"><h1>{found.length ? 'Found' : 'Nothing like that'}</h1><p role="status">{found.length ? `${found.length} ${found.length === 1 ? 'setting' : 'settings'} for “${q.trim()}”` : 'Try another word, such as dark, sleep or backup.'}</p></div></header>
            {found.length > 0 && <div class="panel flat_"><div class="p-slab">{found.map((x) => <button key={x.id} type="button" class="p-row door_" aria-label={`${x.name}, in ${PREFS[x.page]}`} onClick={() => open(x)}><Drawing of={ARTS[x.page]} size={28} /><span class="p-says"><b>{x.name}</b><small>{PREFS[x.page]}</small></span><Icon name="forward" /></button>)}</div></div>}
          </section>
        ) : pages[at]()}
      </div>
    </div>
  );
}

/** They float over the apps, so that what they change can be seen. What a row opens comes up over the window, and they are still there when it closes */
export function Settings({ v, page, close }: { v: View; page: Prefs; close: () => void }) {
  const [at, go] = useState(page);
  const run = (c: Command) => void act('floatRun', c, c === 'pass' || c === 'about');
  return <Afloat name="Settings" width={980} height={720} grows close={close}><SettingsScreen v={v} at={at} go={go} run={run} app={(id) => run(`settings:${id}`)} about={() => run('about')} /></Afloat>;
}
