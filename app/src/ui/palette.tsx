import { useRef, useState } from 'preact/hooks';
import { GAME_NAMES, type GameId, GAMES } from '../shared/games/index.ts';
import type { Edge, Look, Tool } from '../shared/model.ts';
import type { AppView, Command, View } from '../shared/view.ts';
import { type Entry, find } from './catalogue.tsx';
import { addressFrom } from '../shared/web.ts';
import { act, full, Panel, Tile } from './parts.tsx';

interface Hit { key: string; name: string; more?: string; where: string; tile: { name: string; color: string; url?: string; icon?: string | null; art?: string | null; awake?: boolean }; run: () => void; beside?: () => void }
export interface Doors { split: () => void; catalogue: () => void; home: () => void; jots: () => void; timer: () => void; task: (text: string) => void; about: () => void; run: (c: Command) => void; shot: () => void; game: (id: GameId | null) => void; add: (e: Entry) => void; show: (panel: 'theme' | 'layout' | 'profiles' | 'notifications' | 'workspace' | 'settings' | 'shortcuts') => void }

export function Palette({ v, current, close, doors }: { v: View; current: AppView | undefined; close: () => void; doors: Doors }) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl ';
  const go = (f: () => void) => () => { close(); f(); };
  const cmd = (name: string, run: () => void, where = 'Command', color = '#5b666c'): Hit => ({ key: `${where} ${name}`, name, where, tile: { name: name.replace(/^(Go to|Open|Turn|Use|Play) /, ''), color }, run: go(run) });

  const apps: Hit[] = v.workspaces.flatMap((w) => w.apps.filter((a) => !(v.focusing && a.away)).map((a) => ({ key: a.id, name: a.name, more: a.label, where: a.badge ? `${a.badge} new, ${w.name}` : w.name, tile: a, run: go(() => void act('openApp', a.id)), beside: go(() => void act('split', a.id)) })));
  const l = v.profile.look;
  const look = (x: Partial<Look>) => () => void act('look', x);
  const places: [string, Edge][] = [['on the left', 'left'], ['on the right', 'right'], ['on top', 'top'], ['at the bottom', 'bottom']];
  const has = (t: Tool, ...hits: Hit[]) => (v.off.includes(t) ? [] : hits);
  const commands: Hit[] = [
    ...v.workspaces.map((w) => cmd(`Go to ${w.name}`, () => void act('openWorkspace', w.id), 'Workspace')),
    ...v.profiles.filter((p) => p.id !== v.profile.id).map((p) => cmd(`Open ${p.name}`, () => void act('openProfile', p.id), 'Profile', p.solid)),
    cmd('Home', doors.home), ...has('jots', cmd('Notes', doors.jots)), ...has('tasks', cmd('Tasks', () => doors.run('tasks'))), ...has('games', cmd('Games', () => doors.game(null))), ...GAMES.flatMap((g) => has(g === 'typing' ? 'typing' : 'games', cmd(`Play ${GAME_NAMES[g]}`, () => doors.game(g), 'Game'))), ...has('pdf', cmd('Edit a PDF', () => doors.run('pdf'))), ...has('timer', cmd(v.timer?.ends ? 'Pause the Pomodoro' : 'Start the Pomodoro', () => void act('timer', 'toggle'), 'Focus'), cmd('Pomodoro and focus mode', doors.timer, 'Focus'), cmd(v.focusing ? 'End focus mode' : 'Start focus mode', () => void act('focus', !v.focusing), 'Focus')), cmd('Add an app', doors.catalogue), cmd('New workspace', () => doors.show('workspace')),
    ...(current ? [cmd('Back', () => void act('back', current.id)), cmd('Reload', () => void act('reload', current.id)), cmd('Split view', doors.split), cmd(`Sleep ${full(current)}`, () => void act('sleep', current.id)), cmd(`Settings of ${full(current)}`, () => doors.show('settings')), ...has('shot', cmd('Take a screenshot', doors.shot)), ...(v.dev ? [cmd('Inspect', () => void act('inspect', current.id), 'Developer'), cmd('Full reload', () => void act('reload', current.id, true), 'Developer'), cmd('Clear site data', () => void act('clearSite', current.id), 'Developer')] : []), cmd('Copy the address of this page', () => void act('copyAddress', current.id)), cmd('Open this page in your browser', () => void act('outside', current.id))] : []),
    cmd('Sleep apps not in view', () => void act('sleepIdle')),
    cmd(v.dnd ? 'Turn off do not disturb' : 'Turn on do not disturb', () => void act('dnd', !v.dnd)),
    cmd(v.dark ? 'Use the light theme' : 'Use the dark theme', () => void act('look', { mode: v.dark ? 'light' : 'dark' })),
    cmd('Theme', () => doors.show('theme')), cmd('Layout', () => doors.show('layout')), cmd('Top bar and tools', () => doors.run('bar')), cmd('Profiles', () => doors.show('profiles')), cmd('Notifications', () => doors.show('notifications')),
    ...places.filter(([, list]) => l.hidden || list !== l.list).map(([where, list]) => cmd(`App list ${where}`, look({ list, hidden: false }), 'Layout')),
    cmd(l.hidden ? 'Show the app list' : 'Hide the app list', look({ hidden: !l.hidden }), 'Layout'),
    cmd(l.names ? 'App list with only icons' : 'App list with names', look({ names: !l.names, hidden: false }), 'Layout'),
    cmd('Larger icons in the app list', look({ icon: l.icon + 6 }), 'Layout'), cmd('Smaller icons in the app list', look({ icon: l.icon - 6 }), 'Layout'),
    cmd(l.bar ? 'Hide the bar above the page' : 'Show the bar above the page', look({ bar: !l.bar }), 'Layout'),
    cmd(v.dev ? 'Turn off developer mode' : 'Turn on developer mode', () => void act('dev', !v.dev)),
    cmd('Share this workspace', () => doors.run('share')), cmd('Open a shared workspace', () => doors.run('shared')), cmd('Sync with my other computers', () => doors.run('sync')), cmd('Make a backup', () => doors.run('backup')), cmd('Bring back a backup', () => doors.run('backup')),
    cmd('Keyboard shortcuts', () => doors.show('shortcuts')), cmd('About Dockyard and MLabs', doors.about),
    cmd('Quit Dockyard', () => void act('quit')),
  ];
  const q = text.trim().toLowerCase();
  const words = q.split(/\s+/);
  const rank = (h: Hit) => { const n = h.name.toLowerCase(); return n.startsWith(q) || h.more?.toLowerCase().startsWith(q) ? 0 : ` ${n} ${h.more?.toLowerCase() ?? ''}`.includes(` ${q}`) ? 1 : 2; };
  const known = [...apps, ...commands].filter((h) => { const all = `${h.name} ${h.more ?? ''} ${h.where}`.toLowerCase(); return words.every((x) => all.includes(x)); }).sort((a, b) => (q ? rank(a) - rank(b) : 0)).slice(0, q ? 8 : 9);
  const more = q.length > 1 ? find(text, 3, v.mine).map((e): Hit => ({ key: `add ${e.url}`, name: `Add ${e.name}`, where: 'Catalogue', tile: e, run: go(() => doors.add(e)) })) : [];
  // What isn't an app or a command may be something to remember
  const task: Hit[] = q.length > 2 && !addressFrom(text) ? [{ key: 'task', name: `Add the task “${text.trim()}”`, where: 'Home', tile: { name: '✓', color: '#5b666c' }, run: go(() => doors.task(text.trim())) }] : [];
  const hits = [...known, ...more].slice(0, 9).concat(task);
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
  return (
    <Panel name="Go to or do anything" place="palette" close={close} dim>
      <input data-first role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits[pick] ? `hit-${pick}` : undefined} aria-label="Search apps, workspaces and commands" value={text} placeholder="Go to or do anything" autocomplete="off" spellcheck={false} onInput={(e) => { setText(e.currentTarget.value); setAt(0); }} onKeyDown={key} />
      <div class="hits" id="hits" role="listbox" ref={list}>
        {hits.map((h, i) => (
          <button key={h.key} id={`hit-${i}`} role="option" tabIndex={-1} aria-selected={i === pick} class={`hit ${i === pick ? 'on' : ''}`} onMouseMove={() => i !== at && setAt(i)} onClick={(e) => ((e.metaKey || e.ctrlKey) && h.beside ? h.beside() : h.run())}>
            <Tile app={h.tile} size={30} />
            <span class="grow cut" style={{ fontWeight: 600, fontSize: '15px' }}>{h.name}{h.more ? `, ${h.more}` : ''}</span>
            <span class="where">{h.where}</span>
          </button>
        ))}
        {!hits.length && <p style={{ padding: '18px 14px' }}>Nothing matches. Paste the address of a site to add it.</p>}
      </div>
      <div class="keys"><span>↑ ↓ to choose</span><span>↵ to open</span><span>{mod}↵ to open in a split</span></div>
    </Panel>
  );
}
