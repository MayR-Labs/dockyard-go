import type { Order } from '../shared/aijobs.ts';
import { OrderCard } from './aiorder.tsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GAME_NAMES, type GameId, GAMES } from '../shared/games/index.ts';
import type { Found, FoundKind } from '../shared/search.ts';
import { ENGINES } from '../shared/tabs.ts';
import { type Edge, type Emblem, type Look, MOST_PANES, shown, type Tool } from '../shared/model.ts';
import type { AppView, Command, View } from '../shared/view.ts';
import { type Entry, find } from './catalogue.tsx';
import { type Art, Drawing, Mark, type Sign } from './art.tsx';
import { addressFrom, hostOf } from '../shared/web.ts';
import { inWords, timerFrom } from '../shared/count.ts';
import { remindFrom, wallOf, type When, whenSays } from '../shared/remind.ts';
import { startCount } from './count.tsx';
import { EmblemIcon } from './emblem.tsx';
import { emblemOf } from '../shared/emblems.ts';
import { AppTile } from './identity.tsx';
import { act, full, Icon, Panel, Tile } from './parts.tsx';

type Pic = Sign | [Sign, string] | { art: Art };
const ART: Record<Exclude<FoundKind, 'note' | 'visit'>, Art> = { jot: 'jots', task: 'tasks', later: 'later', doc: 'docs', contact: 'contacts', event: 'calendar' };
interface Hit { key: string; name: string; more?: string; /** What stands around the words that were found */ text?: string; where: string; pic?: Pic; emblem?: Emblem; app?: AppView; tile?: { name: string; color: string; url?: string; icon?: string | null; art?: string | null; awake?: boolean }; run: () => void; beside?: () => void }
export interface Doors { order: (o: Order) => void; split: () => void; catalogue: () => void; home: () => void; jots: () => void; timer: () => void; task: (text: string, when: When | null) => void; later: (address: string) => void; go: (text: string) => void; tab: (id: string) => void; found: (f: Found) => void; about: () => void; run: (c: Command) => void; shot: () => void; game: (id: GameId | null) => void; add: (e: Entry) => void; show: (panel: 'theme' | 'layout' | 'profiles' | 'notifications' | 'workspace' | 'this-workspace' | 'settings' | 'shortcuts' | 'browse' | 'split') => void }

export function Palette({ v, current, close, doors }: { v: View; current: AppView | undefined; close: () => void; doors: Doors }) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const [order, setOrder] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Found[]>([]);
  // What is written in Dockyard is searched once somebody has stopped typing for a moment
  useEffect(() => {
    if (text.trim().length < 2) return setFound([]);
    let gone = false;
    const t = setTimeout(() => void act('search', text).then((x) => { if (!gone) setFound(x as Found[]); }), 90);
    return () => { gone = true; clearTimeout(t); };
  }, [text]);
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl ';
  const go = (f: () => void) => () => { close(); f(); };
  const cmd = (name: string, run: () => void, pic: Pic, where = 'Command'): Hit => ({ key: `${where} ${name}`, name, where, pic, run: go(run) });

  const apps: Hit[] = v.workspaces.flatMap((w) => w.apps.filter((a) => !(v.focusing && a.away)).map((a): Hit => ({ key: a.id, name: a.name, more: a.label, where: a.badge ? `${a.badge} new, ${w.name}` : w.name, app: a, run: go(() => void act('openApp', a.id)), beside: go(() => void act('split', a.id)) })).concat(v.off.includes('tabs') ? [] : w.tabs.map((t): Hit => ({ key: t.id, name: t.name, more: hostOf(t.address), where: `Tab in ${w.name}`, tile: t, run: go(() => doors.tab(t.id)) }))));
  const l = v.profile.look;
  const panes = v.workspaces.filter((w) => w.id === v.open).flatMap(shown).length;
  const look = (x: Partial<Look>) => () => void act('look', x);
  const places: [string, Edge][] = [['on the left', 'left'], ['on the right', 'right'], ['on top', 'top'], ['at the bottom', 'bottom']];
  const has = (t: Tool, ...hits: Hit[]) => (v.off.includes(t) ? [] : hits);
  const commands: Hit[] = [
    ...v.workspaces.map((w): Hit => ({ ...cmd(`Go to ${w.name}`, () => void act('openWorkspace', w.id), 'workspace', 'Workspace'), ...(w.emblem && emblemOf(w.emblem.name) ? { emblem: w.emblem } : {}) })),
    ...v.profiles.filter((p) => p.id !== v.profile.id).map((p) => cmd(`Open ${p.name}`, () => void act('openProfile', p.id), ['person', p.solid], 'Profile')),
    ...has('tabs', cmd('Open a page', () => doors.run('tabs'), { art: 'tabs' }), cmd('Private tab', () => doors.run('private'), { art: 'tabs' }), cmd('Bring back the last closed tab', () => void act('reopenTab'), { art: 'tabs' }), cmd('Settings of browser tabs', () => doors.show('browse'), { art: 'tabs' }), cmd('Default browser', () => doors.run('links'), { art: 'tabs' }), cmd('Warnings about dangerous sites', () => doors.run('links'), { art: 'tabs' }), ...(v.workspaces.some((w) => w.id === v.open && w.tabs.length) ? [cmd('Close all tabs', () => void act('closeTabs'), { art: 'tabs' })] : [])),
    cmd(v.lock.on ? `Lock ${v.profile.name}` : 'Lock this profile with a PIN', () => doors.run('lock'), { art: 'pass' }),
    cmd('Home', doors.home, 'home'), ...has('jots', cmd('Notes', doors.jots, { art: 'jots' })), ...has('tasks', cmd('Tasks', () => doors.run('tasks'), { art: 'tasks' })), ...has('games', cmd('Games', () => doors.game(null), { art: 'games' })),
    ...GAMES.flatMap((g) => has(g === 'typing' ? 'typing' : 'games', cmd(`Play ${GAME_NAMES[g]}`, () => doors.game(g), { art: g === 'typing' ? 'typing' : 'games' }, 'Game'))),
    ...has('later', cmd('Read later', () => doors.run('later'), { art: 'later' })),
    ...has('qr', cmd('QR code of this page', () => doors.run('qr'), { art: 'qr' })),
    ...has('docs', cmd('Markdown editor', () => doors.run('docs'), { art: 'docs' })),
    ...has('pass', cmd('Passwords', () => doors.run('pass'), { art: 'pass' }), ...(current && v.pass.state !== 'none' ? [cmd('Sign in with a kept password', () => doors.run('key'), { art: 'pass' })] : []), ...(v.pass.state === 'open' ? [cmd('Lock passwords', () => void act('passLock'), { art: 'pass' })] : [])),
    ...has('ads', cmd('Ad blocking', () => doors.run('ads'), { art: 'ads' })),
    ...has('json', cmd('Look into a data file', () => doors.run('json'), { art: 'json' })),
    ...has('seo', cmd('SEO audit of this page', () => doors.run('seo'), { art: 'seo' })),
    ...has('preview', cmd('Preview the link to this page', () => doors.run('preview'), { art: 'preview' })),
    ...has('convert', cmd('Converter: units, currencies and time zones', () => doors.run('convert'), { art: 'convert' })),
    ...has('image', cmd('Image tools: resize, compress, convert', () => doors.run('image'), { art: 'image' })),
    ...has('record', cmd('Record the page, the screen or your voice', () => doors.run('record'), { art: 'record' })),
    ...has('words', cmd('Text from a picture', () => doors.run('words'), { art: 'words' })),
    ...has('calendar', cmd('Calendar', () => doors.run('calendar'), { art: 'calendar' }), cmd('New event in the calendar', () => void act('diary', 0, 'new'), { art: 'calendar' })),
    ...has('files', cmd('Files in your storage', () => doors.run('files'), { art: 'files' })),
    ...has('contacts', cmd('Contacts', () => doors.run('contacts'), { art: 'contacts' })),
    ...has('api', cmd('API client', () => doors.run('api'), { art: 'api' })),
    ...has('bills', cmd('Business', () => doors.run('bills'), { art: 'bills' })),
    ...has('money', cmd('Personal finance: accounts, spending and budgets', () => doors.run('money'), { art: 'money' })),
    ...has('devkit', cmd('Developer kit', () => doors.run('devkit'), { art: 'devkit' })),
    ...has('draw', cmd('Drawing board', () => doors.run('draw'), { art: 'draw' })),
    ...has('calc', cmd('Calculator', () => doors.run('calc'), { art: 'calc' }, 'calc')),
    ...has('pdf', cmd('Edit a PDF', () => doors.run('pdf'), { art: 'pdf' })),
    ...has('timer', cmd(v.timer?.ends ? 'Pause the Pomodoro' : 'Start the Pomodoro', () => void act('timer', 'toggle'), { art: 'timer' }, 'Focus'), cmd('Pomodoro and focus mode', doors.timer, { art: 'timer' }, 'Focus'), cmd(v.focusing ? 'End focus mode' : 'Start focus mode', () => void act('focus', !v.focusing), 'focus', 'Focus')),
    ...has('clock', cmd('Clock', () => doors.run('clock'), { art: 'clock' }, 'Focus'), cmd(v.clock.watch?.from ? 'Stopwatch: look at it' : 'Stopwatch', () => doors.run('watch'), { art: 'clock' }, 'Focus'), cmd('Alarms', () => doors.run('alarm'), { art: 'clock' }, 'Focus'), cmd('World clock: what time it is elsewhere', () => doors.run('world'), { art: 'clock' }, 'Focus')),
    ...has('count', cmd(v.count ? 'Timer: look at it' : 'Timer', () => doors.run('count'), { art: 'count' }, 'Focus'), ...(v.count ? [cmd('Stop the timer', () => void act('count', 'stop'), { art: 'count' }, 'Focus')] : [])),
    cmd('Downloads', () => doors.run('downloads'), { art: 'downloads' }), cmd('Site permissions', () => doors.run('allowed'), 'lock'), cmd(v.browse.swipe ? 'Turn off the swipe that goes back and forward' : 'Swipe to go back and forward', () => void act('browse', { swipe: !v.browse.swipe }), 'back'), ...(v.browse.swipe ? [cmd('How the swipe looks: slime, droplet, wave, rubber band, ring', () => doors.run('swipe'), 'back' as const)] : []),
    cmd('Add an app', doors.catalogue, 'add'), cmd('New workspace', () => doors.show('workspace'), 'workspace'), cmd('Change this workspace', () => doors.show('this-workspace'), 'workspace'),
    ...(current ? [
      cmd(current.video === 'small' ? 'Put the video back in its page' : 'Picture in picture: the video in a small window', () => void act('pip', current.id), 'pip'),
      cmd(current.css ? 'Change the CSS of this app' : 'Write CSS for this app', () => void act('float', 'css', { app: current.id }), 'code'), ...(current.css ? [cmd(current.cssOff ? 'Use your CSS on this app again' : 'Turn off your CSS on this app', () => void act('changeApp', current.id, { cssOff: !current.cssOff }), 'code')] : []),
      ...has('later', cmd('Read this page later', () => void act('readLater', current.id), { art: 'later' })), ...has('source', cmd('View the source of this page', () => doors.run('source'), { art: 'source' })),
      cmd('Back', () => void act('back', current.id), 'back'), cmd('Reload', () => void act('reload', current.id), 'reload'), ...(panes > 1 ? [...(panes < MOST_PANES ? [cmd('Split view with one more app', () => doors.show('split'), 'split' as const)] : []), cmd('Close this side of the split', doors.split, 'split' as const), cmd('Only this app, without the split', () => void act('onlySide'), 'split' as const)] : [cmd('Split view', doors.split, 'split' as const)]), cmd(`Sleep ${full(current)}`, () => void act('sleep', current.id), 'moon'), cmd(`Settings of ${full(current)}`, () => doors.show('settings'), 'settings'),
      ...has('fill', cmd('Fake fill the form', () => doors.run('fill'), { art: 'fill' })),
      cmd('Print, or save as a PDF', () => doors.run('print'), { art: 'print' }),
      ...has('shot', cmd('Take a screenshot', doors.shot, { art: 'shot' })),
      ...(v.dev ? [cmd('Inspect', () => void act('inspect', current.id), 'code', 'Developer'), cmd('Full reload', () => void act('reload', current.id, true), 'reload', 'Developer'), cmd('Clear site data', () => void act('clearSite', current.id), 'clear', 'Developer')] : []),
      cmd('Copy the address of this page', () => void act('copyAddress', current.id), 'link'), cmd('Open this page in your browser', () => void act('outside', current.id), 'out'),
    ] : []),
    cmd('Sleep apps not in view', () => void act('sleepIdle'), 'moon'),
    cmd(v.wakes ? 'Ask before a sleeping app wakes' : 'Always wake apps when I open them', () => void act('wakes', !v.wakes), 'moon'),
    cmd(v.dnd ? 'Turn off do not disturb' : 'Turn on do not disturb', () => void act('dnd', !v.dnd), v.dnd ? 'bell' : 'quiet'),
    cmd(v.dark ? 'Use the light theme' : 'Use the dark theme', () => void act('look', { mode: v.dark ? 'light' : 'dark' }), v.dark ? 'sun' : 'moon'),
    cmd('Theme', () => doors.show('theme'), 'palette'), cmd('Layout', () => doors.show('layout'), 'layout'), cmd('Top bar and tools', () => doors.run('bar'), 'bar'), cmd('Profiles', () => doors.show('profiles'), 'person'), cmd('Manage profiles', () => doors.run('manage'), 'person'), cmd('New profile', () => void act('newProfile'), 'person'), cmd('Settings', () => doors.run('prefs'), 'settings'), cmd('You: your name, email and passwords', () => doors.run('you'), 'person'), cmd('Identities', () => doors.run('identities'), 'person'), cmd('Notifications', () => doors.show('notifications'), 'bell'),
    ...places.filter(([, list]) => l.hidden || list !== l.list).map(([where, list]) => cmd(`App list ${where}`, look({ list, hidden: false }), list, 'Layout')),
    cmd(l.hidden ? 'Show the app list' : 'Hide the app list', look({ hidden: !l.hidden }), l.list, 'Layout'),
    cmd(l.names ? 'App list with only icons' : 'App list with names', look({ names: !l.names, hidden: false }), 'names', 'Layout'),
    cmd('Larger icons in the app list', look({ icon: l.icon + 6 }), 'larger', 'Layout'), cmd('Smaller icons in the app list', look({ icon: l.icon - 6 }), 'smaller', 'Layout'),
    cmd(l.bar ? 'Hide the bar above the page' : 'Show the bar above the page', look({ bar: !l.bar }), 'bar', 'Layout'),
    cmd(v.dev ? 'Turn off developer mode' : 'Turn on developer mode', () => void act('dev', !v.dev), 'code'),
    cmd('Share this workspace', () => doors.run('share'), 'share'), cmd('Open a shared workspace', () => doors.run('shared'), 'open'), cmd('Sync with my other computers', () => doors.run('sync'), 'sync'), cmd('Email that Dockyard sends from', () => doors.run('mail'), 'sync'), cmd('Make a backup', () => doors.run('backup'), 'safe'), cmd('Back up every week', () => doors.run('weekly'), 'safe'), cmd('Bring back a backup', () => doors.run('backup'), 'safe'),
    ...(v.ai.on ? [cmd('Ask AI about this page', () => doors.run('ai'), { art: 'ai' })] : []), cmd(v.ai.on ? 'Settings of the AI' : 'Set up an AI with your own key', () => doors.run('aiset'), { art: 'ai' }),
    cmd('Keyboard shortcuts', () => doors.show('shortcuts'), 'keys'), cmd('About Dockyard and MLabs', doors.about, 'info'), cmd('Check for updates', () => { void act('askNews'); doors.about(); }, 'info'),
    cmd('Quit Dockyard', () => void act('quit'), 'quit'),
  ];
  const q = text.trim().toLowerCase();
  const words = q.split(/\s+/);
  const rank = (h: Hit) => { const n = h.name.toLowerCase(); return n.startsWith(q) || h.more?.toLowerCase().startsWith(q) ? 0 : ` ${n} ${h.more?.toLowerCase() ?? ''}`.includes(` ${q}`) ? 1 : 2; };
  const known = [...apps, ...commands].filter((h) => { const all = `${h.name} ${h.more ?? ''} ${h.where}`.toLowerCase(); return words.every((x) => all.includes(x)); }).sort((a, b) => (q ? rank(a) - rank(b) : 0)).slice(0, q ? 6 : 9);
  const more = q.length > 1 ? find(text, 3, v.mine).map((e): Hit => ({ key: `add ${e.url}`, name: `Add ${e.name}`, where: 'Catalogue', tile: e, run: go(() => doors.add(e)) })) : [];
  // What isn't an app or a command may be something to remember
  const due = q.length > 2 && !addressFrom(text) && !v.off.includes('tasks') ? remindFrom(text, new Date()) : null;
  const task: Hit[] = q.length > 2 && !addressFrom(text) ? [...(due ? [{ key: 'remind', name: `Remind me: “${due.text}”`, more: whenSays(due.when, wallOf(new Date())), where: 'Tasks', pic: { art: 'tasks' as const }, run: go(() => doors.task(due.text, due.when)) }] : []), { key: 'task', name: `Add the task “${text.trim()}”`, where: due ? 'Without a time' : 'Home', pic: { art: 'tasks' as const }, run: go(() => doors.task(text.trim(), null)) }] : [];
  const page = addressFrom(text);
  const later = page ? has('later', { key: 'later', name: `Read ${hostOf(page)} later`, where: 'Read later', pic: { art: 'later' as const }, run: go(() => doors.later(page)) }) : [];
  const open: Hit[] = page && !v.off.includes('tabs') ? [{ key: 'open', name: `Open ${hostOf(page)}`, where: 'In a tab', pic: { art: 'tabs' }, run: go(() => doors.go(text)) }] : [];
  const web: Hit[] = q.length > 1 && !v.off.includes('tabs') ? [{ key: 'web', name: `Search for “${text.trim()}”`, where: ENGINES[v.browse.engine][0], pic: { art: 'tabs' }, run: go(() => doors.go(page ? ENGINES[v.browse.engine][1] + encodeURIComponent(text.trim()) : text)) }] : [];
  const apps_ = new Map(v.workspaces.flatMap((w) => w.apps).map((a) => [a.id, a]));
  const written = (q.length > 1 ? found : []).map((f): Hit => ({ key: `${f.kind} ${f.id}`, name: f.name, text: f.text, where: f.where, ...(f.kind === 'note' ? { tile: apps_.get(f.id) ?? { name: f.name, color: '#26323a' } } : f.kind === 'visit' ? {} : { pic: { art: ART[f.kind] } }), run: go(() => doors.found(f)) }));
  const time = timerFrom(text);
  const count: Hit[] = time ? has('count', { key: 'count', name: `Start a timer of ${inWords(time.ms)}`, ...(time.name ? { more: time.name } : {}), where: 'Timer', pic: { art: 'count' }, run: go(() => void startCount(time.ms, time.name)) }) : [];
  // Two words at least, or it would stand under every name of an app
  const plain: Hit[] = v.ai.on && words.length > 1 && !page ? [{ key: 'order', name: `Ask AI what to do: “${text.trim()}”`, where: 'AI', pic: { art: 'ai' }, run: () => setOrder(text.trim()) }] : [];
  const hits = [...count, ...open, ...known, ...written, ...more].concat(task, later, plain, web);
  const pick = Math.min(at, Math.max(0, hits.length - 1));

  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (by && hits.length) {
      e.preventDefault();
      const next = (pick + by + hits.length) % hits.length;
      setAt(next);
      list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && !e.isComposing) {
      const h = hits[pick];
      if (h) ((e.metaKey || e.ctrlKey) && h.beside ? h.beside : h.run)();
    }
  };
  if (order !== null) return (
    <Panel name="Ask AI what to do" place="palette" close={close} dim>
      <OrderCard v={v} text={order} back={() => setOrder(null)} run={(o) => { close(); doors.order(o); }} />
    </Panel>
  );
  return (
    <Panel name="Go to, find or do anything" place="palette" close={close} dim>
      <input data-first role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits[pick] ? `hit-${pick}` : undefined} aria-label="Search apps, workspaces and commands" value={text} placeholder="Go to, find or do anything" autocomplete="off" spellcheck={false} onInput={(e) => { setText(e.currentTarget.value); setAt(0); }} onKeyDown={key} />
      <div class="hits" id="hits" role="listbox" ref={list}>
        {hits.map((h, i) => (
          <button key={h.key} id={`hit-${i}`} role="option" tabIndex={-1} aria-selected={i === pick} class={`hit ${i === pick ? 'on' : ''}`} onMouseMove={() => i !== at && setAt(i)} onClick={(e) => ((e.metaKey || e.ctrlKey) && h.beside ? h.beside() : h.run())}>
            {h.emblem ? <EmblemIcon of={h.emblem} size={30} /> : h.app ? <AppTile app={h.app} size={30} /> : h.tile ? <Tile app={h.tile} size={30} /> : !h.pic ? <span class="spot"><Icon name="past" /></span> : typeof h.pic === 'object' && 'art' in h.pic ? <Drawing of={h.pic.art} size={30} /> : <Mark of={typeof h.pic === 'string' ? h.pic : h.pic![0]} color={typeof h.pic === 'string' ? undefined : h.pic![1]} />}
            <span class="grow cut" style={{ fontWeight: 600, fontSize: '15px' }}>{h.name}{h.more ? `, ${h.more}` : ''}{h.text && <small class="cut">{h.text}</small>}</span>
            <span class="where">{h.where}</span>
          </button>
        ))}
        {!hits.length && <p style={{ padding: '18px 14px' }}>Nothing matches. Paste the address of a site to add it.</p>}
      </div>
      <div class="keys"><span>↑ ↓ to choose</span><span>↵ to open</span><span>{mod}↵ to open in a split</span></div>
    </Panel>
  );
}
