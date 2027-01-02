import type { Order } from '../shared/aijobs.ts';
import { AskCard, OrderCard } from './aiorder.tsx';
import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GAME_NAMES, type GameId, GAMES } from '../shared/games/index.ts';
import type { Found, FoundKind } from '../shared/search.ts';
import { askedOf, wayOf, waysFor } from '../shared/engines.ts';
import { helpFrom } from '../shared/guide.ts';
import { type Edge, type Emblem, type Look, MOST_PANES, shown, tabLook, type Tool, TOOLS } from '../shared/model.ts';
import type { AppView, Command, Toast, View } from '../shared/view.ts';
import type { Rates } from '../shared/calc/units.ts';
import { alarmSays, exchanged, type Quick, quickFrom, shortNumber } from '../shared/quick.ts';
import { apartText, clockAt, offsetAt, placeOf } from '../shared/zones.ts';
import { type Entry, find } from './catalogue.tsx';
import { type Art, Drawing, Mark, type Sign } from './art.tsx';
import { addressFrom, hostOf } from '../shared/web.ts';
import { inWords, timerFrom } from '../shared/count.ts';
import { remindFrom, wallOf, type When, whenSays } from '../shared/remind.ts';
import { startCount } from './count.tsx';
import { EmblemIcon } from './emblem.tsx';
import { emblemOf } from '../shared/emblems.ts';
import { AppTile } from './identity.tsx';
import { useHand } from './hand.ts';
import { act, full, Icon, Panel, Tile } from './parts.tsx';

type Pic = Sign | [Sign, string] | { art: Art };
const ART: Record<Exclude<FoundKind, 'note' | 'visit'>, Art> = { jot: 'jots', task: 'tasks', later: 'later', doc: 'docs', contact: 'contacts', event: 'calendar' };
export interface Hit { key: string; name: string; more?: string; /** What stands around the words that were found */ text?: string; where: string; pic?: Pic; emblem?: Emblem; app?: AppView; tile?: { name: string; color: string; url?: string; icon?: string | null; art?: string | null; awake?: boolean }; run: () => void; beside?: () => void; /** The name is an answer, to read at once */ big?: boolean; /** An example that is written into the field */ say?: string }
export interface Doors { /** The help of this bar, about something or all of it */ help: (about: string) => void; toast: (t: Toast) => void; order: (o: Order) => void; split: () => void; catalogue: () => void; home: () => void; jots: () => void; timer: () => void; task: (text: string, when: When | null) => void; later: (address: string) => void; go: (text: string) => void; tab: (id: string) => void; found: (f: Found) => void; about: () => void; run: (c: Command) => void; shot: () => void; game: (id: GameId | null) => void; add: (e: Entry) => void; show: (panel: 'theme' | 'layout' | 'profiles' | 'notifications' | 'workspace' | 'this-workspace' | 'settings' | 'shortcuts' | 'browse' | 'split') => void }

/** Every command there is now. The help of ⌘K shows the same ones */
export function commandsOf(v: View, current: AppView | undefined, doors: Doors, close: () => void): Hit[] {
  const go = (f: () => void) => () => { close(); f(); };
  const cmd = (name: string, run: () => void, pic: Pic, where = 'Command'): Hit => ({ key: `${where} ${name}`, name, where, pic, run: go(run) });
  const l = v.profile.look;
  const panes = v.workspaces.filter((w) => w.id === v.open).flatMap(shown).length;
  const look = (x: Partial<Look>) => () => void act('look', x);
  const places: [string, Edge][] = [['on the left', 'left'], ['on the right', 'right'], ['on top', 'top'], ['at the bottom', 'bottom']];
  const has = (t: Tool, ...hits: Hit[]) => (v.off.includes(t) ? [] : hits);
  return [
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
    ...has('tabs', cmd(tabLook(l).names ? 'Tabs with only icons' : 'Tabs with names', look({ tabNames: !tabLook(l).names, hidden: false }), 'names', 'Layout'),
      ...(tabLook(l).at ? [cmd('Tabs with the apps', look({ tabsAt: null, hidden: false }), l.list, 'Layout')] : []),
      ...places.filter(([, e]) => e !== l.list && e !== tabLook(l).at).map(([where, tabsAt]) => cmd(`Tabs ${where}`, look({ tabsAt, hidden: false }), tabsAt, 'Layout'))),
    cmd('Larger icons in the app list', look({ icon: l.icon + 6 }), 'larger', 'Layout'), cmd('Smaller icons in the app list', look({ icon: l.icon - 6 }), 'smaller', 'Layout'),
    cmd(l.bar ? 'Hide the bar above the page' : 'Show the bar above the page', look({ bar: !l.bar }), 'bar', 'Layout'),
    cmd(v.dev ? 'Turn off developer mode' : 'Turn on developer mode', () => void act('dev', !v.dev), 'code'),
    ...(v.sync.state !== 'off' || ['locked', 'open'].includes(v.pass.state) ? [cmd('Make a new recovery key', () => doors.run('newkey'), 'keys')] : []),
    cmd('Share this workspace', () => doors.run('share'), 'share'), cmd('Open a shared workspace', () => doors.run('shared'), 'open'), cmd('Sync with my other computers', () => doors.run('sync'), 'sync'), cmd('Email that Dockyard sends from', () => doors.run('mail'), 'sync'), cmd('Make a backup', () => doors.run('backup'), 'safe'), cmd('Back up every week', () => doors.run('weekly'), 'safe'), cmd('Bring back a backup', () => doors.run('backup'), 'safe'),
    ...(v.ai.on ? [cmd('Ask AI about this page', () => doors.run('ai'), { art: 'ai' }), ...(current ? [cmd('Write with AI in the field you were in', () => void act('aiHere', current.id, 'write'), { art: 'ai' }), cmd('Mend what is in the field you were in', () => void act('aiHere', current.id, 'mend'), { art: 'ai' })] : [])] : []), cmd(v.ai.on ? 'Settings of the AI' : 'Set up an AI with your own key', () => doors.run('aiset'), { art: 'ai' }),
    cmd('Help: what you can type here', () => doors.help(''), 'info'), cmd('Keyboard shortcuts', () => doors.show('shortcuts'), 'keys'), cmd('About Dockyard and MLabs', doors.about, 'info'), cmd('Report a problem, or share an idea', () => void act('tellUs', 'problem'), 'info'), cmd('Suggest an app for the catalogue', () => void act('tellUs', 'app'), 'info'), cmd('Suggest a set of apps', () => void act('tellUs', 'set'), 'info'), cmd('Leave a review', () => void act('tellUs', 'review'), 'info'), cmd('Check for updates', () => { void act('askNews'); doors.about(); }, 'info'),
    cmd('Quit Dockyard', () => void act('quit'), 'quit'),
  ];
}

export function Palette({ v, current, first = '', close, doors }: { v: View; current: AppView | undefined; /** What is in the field already */ first?: string; close: () => void; doors: Doors }) {
  const [text, setText] = useState(first);
  const [at, setAt] = useState(0);
  const hand = useHand();
  const [order, setOrder] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [rates, setRates] = useState<Rates | null | undefined>(undefined);
  const field = useRef<HTMLInputElement>(null);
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

  const apps: Hit[] = v.workspaces.flatMap((w) => w.apps.filter((a) => !(v.focusing && a.away)).map((a): Hit => ({ key: a.id, name: a.name, more: a.label, where: a.badge ? `${a.badge} new, ${w.name}` : w.name, app: a, run: go(() => void act('openApp', a.id)), beside: go(() => void act('split', a.id)) })).concat(v.off.includes('tabs') ? [] : w.tabs.map((t): Hit => ({ key: t.id, name: t.name, more: hostOf(t.address), where: `Tab in ${w.name}`, tile: t, run: go(() => doors.tab(t.id)) }))));
  const commands = commandsOf(v, current, doors, close);
  const has = (t: Tool, ...hits: Hit[]) => (v.off.includes(t) ? [] : hits);
  const q = text.trim().toLowerCase();
  const words = q.split(/\s+/);
  const rank = (h: Hit) => { const n = h.name.toLowerCase(); return n.startsWith(q) || h.more?.toLowerCase().startsWith(q) ? 0 : ` ${n} ${h.more?.toLowerCase() ?? ''}`.includes(` ${q}`) ? 1 : 2; };
  const known = [...apps, ...commands].filter((h) => { const all = `${h.name} ${h.more ?? ''} ${h.where}`.toLowerCase(); return words.every((x) => all.includes(x)); }).sort((a, b) => (q ? rank(a) - rank(b) : 0)).slice(0, q ? 6 : 3);
  const more = q.length > 1 ? find(text, 3, v.mine).map((e): Hit => ({ key: `add ${e.url}`, name: `Add ${e.name}`, where: 'Catalogue', tile: e, run: go(() => doors.add(e)) })) : [];
  // What isn't an app or a command may be something to remember
  const due = q.length > 2 && !addressFrom(text) && !v.off.includes('tasks') ? remindFrom(text, new Date()) : null;
  const task: Hit[] = q.length > 2 && !addressFrom(text) ? [...(due ? [{ key: 'remind', name: `Remind me: “${due.text}”`, more: whenSays(due.when, wallOf(new Date())), where: 'Tasks', pic: { art: 'tasks' as const }, run: go(() => doors.task(due.text, due.when)) }] : []), { key: 'task', name: `Add the task “${text.trim()}”`, where: due ? 'Without a time' : 'Home', pic: { art: 'tasks' as const }, run: go(() => doors.task(text.trim(), null)) }] : [];
  const page = addressFrom(text);
  const later = page ? has('later', { key: 'later', name: `Read ${hostOf(page)} later`, where: 'Read later', pic: { art: 'later' as const }, run: go(() => doors.later(page)) }) : [];
  const open: Hit[] = page && !v.off.includes('tabs') ? [{ key: 'open', name: `Open ${hostOf(page)}`, where: 'In a tab', pic: { art: 'tabs' }, run: go(() => doors.go(text)) }] : [];
  const usual = wayOf(v.browse.engine, v.engines);
  // "@bing red shoes" says where to look, so that comes first and nothing else is made of it
  const asked = v.off.includes('tabs') ? null : askedOf(text, v.engines);
  const there: Hit[] = asked ? [{ key: 'there', name: asked.text ? `Search for “${asked.text}”` : `Search ${asked.way.name}`, ...(asked.text ? {} : { text: 'Type what it should look for' }), where: asked.way.name, pic: { art: 'tabs' }, run: asked.text ? go(() => doors.go(asked.way.to(asked.text))) : () => field.current?.focus() }] : [];
  const ways = v.off.includes('tabs') ? null : waysFor(text, v.engines);
  const picks: Hit[] = ways?.length ? [...ways.map((x): Hit => ({ key: `way ${x.id}`, name: `@${x.words[0]}`, where: x.name, pic: { art: 'tabs' }, run: () => { setText(`@${x.words[0]} `); setAt(0); field.current?.focus(); } })), { key: 'way', name: 'Add a search engine', where: 'Settings', pic: { art: 'tabs' }, run: go(() => void act('float', 'prefs', { page: 'browser' })) }] : [];
  const web: Hit[] = q.length > 1 && !v.off.includes('tabs') ? [{ key: 'web', name: `Search for “${text.trim()}”`, where: usual.name, pic: { art: 'tabs' }, run: go(() => doors.go(usual.to(text))) }] : [];
  const apps_ = new Map(v.workspaces.flatMap((w) => w.apps).map((a) => [a.id, a]));
  const written = (q.length > 1 ? found : []).map((f): Hit => ({ key: `${f.kind} ${f.id}`, name: f.name, text: f.text, where: f.where, ...(f.kind === 'note' ? { tile: apps_.get(f.id) ?? { name: f.name, color: '#26323a' } } : f.kind === 'visit' ? {} : { pic: { art: ART[f.kind] } }), run: go(() => doors.found(f)) }));
  const time = timerFrom(text);
  const count: Hit[] = time ? has('count', { key: 'count', name: `Start a timer of ${inWords(time.ms)}`, ...(time.name ? { more: time.name } : {}), where: 'Timer', pic: { art: 'count' }, run: go(() => void startCount(time.ms, time.name)) }) : [];
  // What it understands by itself: nothing of this goes anywhere, besides a question to the AI, which says so
  const quick = quickFrom(text, new Date());
  const money = quick?.is === 'money';
  useEffect(() => { if (money && rates === undefined) void act('rates').then((r) => setRates(r as Rates | null), () => setRates(null)); }, [money]);
  const h24 = !new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
  const copy = (key: string, value: string, text: string, where: string, art: Art): Hit => ({ key, name: value, text, where, big: true, pic: { art }, run: go(() => { void navigator.clipboard.writeText(value.replace(/^(-?[\d,.]+).*$/, '$1').replaceAll(',', '')); doors.toast({ text: 'Copied', detail: value }); }) });
  const answer = (x: Quick | null): Hit[] => {
    if (!x) return [];
    switch (x.is) {
      case 'sum': return has('calc', copy('sum', shortNumber(x.value), `${x.text.replace(/\s*=\s*$/, '')} =`, 'Copy', 'calc'));
      case 'unit': return has('convert', copy('unit', `${shortNumber(x.value)} ${x.to}`, `${shortNumber(x.n)} ${x.from} =`, 'Copy', 'convert'));
      case 'money': { const n = exchanged(x, rates ?? null); return rates === undefined ? [] : has('convert', n === null ? { key: 'money', name: rates ? `There is no rate for ${rates.of[x.from] ? x.to : x.from}` : 'The exchange rates can’t be reached now', where: 'Converter', pic: { art: 'convert' }, run: go(() => doors.run('convert')) } : copy('money', `${n.toLocaleString('en', { maximumFractionDigits: n < 1 ? 5 : 2 })} ${x.to}`, `${shortNumber(x.n)} ${x.from} = (rate of ${new Date(rates!.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })})`, 'Copy', 'convert')); }
      case 'time': { const now = Date.now(); const c = clockAt(x.zone, now); const t = new Date(now).toLocaleTimeString(undefined, { timeZone: x.zone, hour: 'numeric', minute: '2-digit' }); return has('clock', { key: 'time', name: t, big: true, text: `${placeOf(x.zone)}, ${new Date(Date.UTC(c.year, c.month - 1, c.day)).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long' })}, ${apartText(offsetAt(x.zone, now) + new Date(now).getTimezoneOffset())}`, where: 'World clock', pic: { art: 'clock' }, run: go(() => doors.run('world')) }); }
      case 'alarm': return has('clock', { key: 'alarm', name: `Set an alarm for ${alarmSays(x, h24)}`, ...(x.name ? { more: x.name } : {}), where: 'Clock', pic: { art: 'clock' }, run: go(() => void act('alarm', 'set', { hour: x.hour, minute: x.minute, days: x.days, name: x.name }).then((ok) => doors.toast(ok ? { text: 'The alarm is set', detail: alarmSays(x, h24) } : { text: 'That alarm couldn’t be set' }))) });
      case 'event': return has('calendar', { key: 'event', name: `New event: ${x.text}`, more: whenSays({ due: `${x.day}T${x.time}` }, wallOf(new Date())), where: 'Calendar', pic: { art: 'calendar' }, run: go(() => doors.order({ do: 'event', text: x.text, day: x.day, time: x.time, minutes: 60 })) });
      case 'note': return has('jots', { key: 'note', name: `Write a note: “${x.text}”`, where: 'Notes', pic: { art: 'jots' }, run: go(() => doors.order({ do: 'note', text: x.text })) });
      case 'ask': return [v.ai.on ? { key: 'ask', name: `Ask AI: “${x.text}”`, where: 'AI', pic: { art: 'ai' }, run: () => setQuestion(x.text) } : { key: 'ask', name: 'Ask an AI', text: 'Set one up first. Some are free', where: 'AI', pic: { art: 'ai' }, run: go(() => doors.run('aiset')) }];
    }
  };
  const quicks = answer(quick);
  // Who looks for a tool that was put away finds it too
  const asleep: Hit[] = q.length > 2 ? v.off.filter((t) => words.every((x) => ` ${TOOLS[t].toLowerCase()}`.includes(` ${x}`))).slice(0, 3).map((t): Hit => ({ key: `wake ${t}`, name: TOOLS[t], text: 'It is turned off. Turn it on and open it', where: 'Tool', pic: { art: t as Art }, run: go(() => void Promise.resolve(act('tool', t, true)).then(() => setTimeout(() => doors.run(t as Command), 60))) })) : [];
  const samples: Hit[] = q ? [] : ([
    ['ask', 'Ask the AI', 'ask how do I boil an egg?', 'ai', null], ['alarm', 'Set an alarm', 'alarm 7:30 on weekdays', 'clock', 'clock'], ['remind', 'Be reminded', 'call Ada tomorrow at 3pm', 'tasks', 'tasks'], ['timer', 'Start a timer', '10 min tea', 'count', 'count'],
    ['event', 'Plan something', 'event lunch with Ada friday 1pm', 'calendar', 'calendar'], ['sum', 'Work it out', '15% of 240', 'calc', 'calc'], ['money', 'Change money', '100 usd in eur', 'convert', 'convert'], ['unit', 'Change units', '70 kg in lb', 'convert', 'convert'],
    ['time', 'Time elsewhere', 'time in Tokyo', 'clock', 'clock'], ['note', 'Write a note', 'note buy rope', 'jots', 'jots'], ['engine', 'Search with another engine', '@google red shoes', 'tabs', 'tabs'],
  ] as [string, string, string, Art, Tool | null][]).filter(([, , , , t]) => !t || !v.off.includes(t)).map(([key, name, say, art]): Hit => ({ key: `say ${key}`, name, say, where: '', pic: { art }, run: () => { setText(say); setAt(0); field.current?.focus(); } }));
  // Two words at least, or it would stand under every name of an app
  const plain: Hit[] = v.ai.on && words.length > 1 && !page && !quicks.length ? [{ key: 'order', name: `Ask AI what to do: “${text.trim()}”`, where: 'AI', pic: { art: 'ai' }, run: () => setOrder(text.trim()) }] : [];
  // “help”, however it is written, is never a task or a search
  const about = helpFrom(text);
  const help: Hit[] = about === null ? [] : [{ key: 'help', name: about ? `Help with “${about}”` : 'Help: all that you can type here', where: 'Help', pic: 'info', run: go(() => doors.help(about)) }];
  const hits = asked ? there : picks.length ? picks : [...help, ...quicks, ...count, ...open, ...known, ...asleep, ...written, ...more].concat(task, later, plain, web, samples);
  const sampled = hits.length - (asked || picks.length ? 0 : samples.length);
  const pick = Math.min(at, Math.max(0, hits.length - 1));

  // A pointer that only rests there gets a move too when other lines come under it. That isn't a choice, and Enter would do something else
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (by && hits.length) {
      e.preventDefault();
      const next = (pick + by + hits.length) % hits.length;
      setAt(next);
      list.current?.querySelector(`#hit-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && !e.isComposing) {
      const h = hits[pick];
      if (h) ((e.metaKey || e.ctrlKey) && h.beside ? h.beside : h.run)();
    }
  };
  if (question !== null) return <Panel name="Ask AI" place="palette" close={close} dim><AskCard v={v} text={question} back={() => setQuestion(null)} /></Panel>;
  if (order !== null) return (
    <Panel name="Ask AI what to do" place="palette" close={close} dim>
      <OrderCard v={v} text={order} back={() => setOrder(null)} run={(o) => { close(); doors.order(o); }} />
    </Panel>
  );
  return (
    <Panel name="Go to, find or do anything" place="palette" close={close} dim>
      <input ref={field} data-first role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits[pick] ? `hit-${pick}` : undefined} aria-label="Search apps, workspaces and commands" value={text} placeholder="Go to, find or do anything" autocomplete="off" spellcheck={false} onInput={(e) => { setText(e.currentTarget.value); setAt(0); }} onKeyDown={key} />
      <div class="hits" id="hits" role="listbox" ref={list}>
        {hits.map((h, i) => (<Fragment key={h.key}>{i === sampled && samples.length > 0 && <h3 class="try_" role="presentation">Try typing</h3>}
          <button id={`hit-${i}`} role="option" tabIndex={-1} aria-selected={i === pick} class={`hit ${i === pick ? 'on' : ''} ${h.big ? 'answer_' : ''} ${h.say ? 'say_' : ''}`} onMouseMove={(e) => hand(e) && i !== at && setAt(i)} onClick={(e) => ((e.metaKey || e.ctrlKey) && h.beside ? h.beside() : h.run())}>
            {h.emblem ? <EmblemIcon of={h.emblem} size={30} /> : h.app ? <AppTile app={h.app} size={30} /> : h.tile ? <Tile app={h.tile} size={30} /> : !h.pic ? <span class="spot"><Icon name="past" /></span> : typeof h.pic === 'object' && 'art' in h.pic ? <Drawing of={h.pic.art} size={30} /> : <Mark of={typeof h.pic === 'string' ? h.pic : h.pic![0]} color={typeof h.pic === 'string' ? undefined : h.pic![1]} />}
            <span class="grow cut" style={{ fontWeight: 600, fontSize: '15px' }}>{h.name}{h.more ? `, ${h.more}` : ''}{(h.text ?? h.say) && <small class="cut">{h.text ?? h.say}</small>}</span>
            {h.where && <span class="where">{h.where}</span>}
          </button></Fragment>
        ))}
        {!hits.length && <p style={{ padding: '18px 14px' }}>Nothing matches. Paste the address of a site to add it.</p>}
      </div>
      <div class="keys"><span>↑ ↓ to choose</span><span>↵ to open</span><span>{mod}↵ to open in a split</span><span class="grow" /><button type="button" onClick={go(() => doors.help(''))}>Help</button></div>
    </Panel>
  );
}
