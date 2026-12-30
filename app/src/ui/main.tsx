import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameId } from '../shared/games/index.ts';
import type { KeyId } from '../shared/keys.ts';
import type { Mine } from '../shared/model.ts';
import { palette } from '../shared/theme.ts';
import type { AppView, Command, FindResult, Layout, Size, Toast, View } from '../shared/view.ts';
import { Adding, Catalogue, type Entry } from './catalogue.tsx';
import { AppList } from './list.tsx';
import { type Doors, Palette } from './palette.tsx';
import { type Dev, Panes } from './panes.tsx';
import { addTask } from './saved.ts';
import { ring } from './sounds.ts';
import { Pill } from './timer.tsx';
import { AppSettings, LayoutPanel, NewWorkspace, Notifications, Profiles, Shortcuts, Theme, WorkspacePanel } from './panels.tsx';
import { act, Dots, full, Icon, keysFor, lazy, Panel, type Point, Tile } from './parts.tsx';

const Home = lazy(() => import('./home.tsx').then((x) => x.Home));
const HomePanel = lazy(() => import('./home.tsx').then((x) => x.HomePanel));
const TimerPanel = lazy(() => import('./timer.tsx').then((x) => x.TimerPanel));
const Make = lazy(() => import('./make.tsx').then((x) => x.Make));
const Shot = lazy(() => import('./shot.tsx').then((x) => x.Shot));
const Share = lazy(() => import('./move.tsx').then((x) => x.Share));
const OpenShared = lazy(() => import('./move.tsx').then((x) => x.OpenShared));
const Backup = lazy(() => import('./move.tsx').then((x) => x.Backup));
const Jots = lazy(() => import('./jots.tsx').then((x) => x.Jots));
const Games = lazy(() => import('./games/index.tsx').then((x) => x.Games));
const About = lazy(() => import('./about.tsx').then((x) => x.About));

/** What is there in place of the pages */
type Screen = null | 'home' | 'catalogue' | 'games' | 'about';

type Over = null | 'palette' | 'profiles' | 'notifications' | 'theme' | 'new-workspace' | 'split' | 'shortcuts' | 'more' | 'jots' | 'timer' | 'shot' | 'share' | 'shared' | 'backup' | 'change-home' | { settings: string } | { layout: Point | undefined } | { workspace: string } | { adding: Entry } | { make: Partial<Mine> };

/** Draws again when the window has another size, also when only its height changed: the pages have to follow */
function useWidth(): number {
  const [, again] = useState('');
  useEffect(() => {
    const now = () => again(`${window.innerWidth} ${window.innerHeight}`);
    window.addEventListener('resize', now);
    return () => window.removeEventListener('resize', now);
  }, []);
  return window.innerWidth;
}

function Dockyard({ v }: { v: View }) {
  const [over, setOver] = useState<Over>(null);
  const [finding, setFinding] = useState<string | null>(null);
  const [found, setFound] = useState<FindResult | null>(null);
  const [game, setGame] = useState<GameId | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const [drag, setDrag] = useState(false);
  const width = useWidth();
  const w = v.workspaces.find((x) => x.id === v.open) ?? v.workspaces[0]!;
  const [screen, setScreen] = useState<Screen>(w.homeFirst ? 'home' : null);
  const target = w.apps.find((a) => a.id === (w.side === 1 && w.second ? w.second : w.open) && !(v.focusing && a.away));
  const inFront: Screen = screen ?? (w.apps.length ? null : 'catalogue');
  const catalogue = inFront === 'catalogue';
  const look = v.profile.look;
  const side = look.hidden ? null : look.list;
  const wide = width >= 1000;
  const c = palette(v.profile.look, v.dark);
  const close = () => setOver(null);
  const shoot = () => { if (!target || inFront) setToast({ text: 'Open an app first', detail: 'Then you can take a picture of its page' }); else setOver('shot'); };
  const dev: Dev | null = v.dev ? { sizes, size: (id, s) => setSizes(({ [id]: _, ...rest }) => (s ? { ...rest, [id]: s } : rest)), shot: shoot } : null;
  const layout = over && typeof over === 'object' && 'layout' in over ? over : null;

  const endFind = () => {
    if (finding) void act('endFind', finding);
    setFinding(null);
    setFound(null);
    void act('focusPage');
  };
  const openApp = (id: string) => {
    setScreen(null);
    void act('openApp', id);
  };
  const split = () => {
    if (w.second) void act('closeSide', w.side);
    else setOver('split');
  };

  // Home comes first in some workspaces, but not when something else opened one, such as a notification
  const entering = useRef(0);
  const enter = () => { setScreen(null); entering.current = Date.now(); };
  useLayoutEffect(() => {
    if (Date.now() - entering.current < 1500 && w.homeFirst) setScreen('home');
    entering.current = 0;
  }, [w.id]);

  const run = useRef<(c: Command) => void>(() => {});
  run.current = (what) => {
    if (what === 'close') { close(); setScreen(null); }
    else if (what === 'enter') { close(); enter(); }
    else if (what === 'home') { close(); setScreen(screen === 'home' && w.apps.length ? null : 'home'); }
    else if (what === 'games') { close(); setGame(null); setScreen(screen === 'games' && !game && w.apps.length ? null : 'games'); }
    else if (what === 'catalogue' || what === 'about') { close(); setScreen(what); }
    else if (what === 'shot') { if (over === 'shot') close(); else { close(); shoot(); } }
    else if (what === 'share') { if (w.apps.length) setOver('share'); else setToast({ text: 'There is nothing to share yet', detail: 'Add an app to this workspace first' }); }
    else if (what === 'find') { close(); if (target && !inFront) setFinding(target.id); }
    else if (what === 'split') { close(); if (!inFront) split(); }
    else if (what === 'settings') { if (target) setOver({ settings: target.id }); }
    else if (what === 'workspace') setOver('new-workspace');
    else if (what === 'layout') setOver(layout ? null : { layout: undefined });
    else setOver(over === what ? null : what);
  };
  useEffect(() => {
    window.dockyard.onCommand((x) => run.current(x));
    window.dockyard.onToast(setToast);
    window.dockyard.onFind(setFound);
    window.dockyard.onRing((r) => ring(r.sound, r.volume));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => { if (finding && !w.apps.some((a) => a.id === finding && (a.id === w.open || a.id === w.second))) endFind(); }, [w.open, w.second, w.id]);

  // Tells Dockyard where the pages go. It is asked after everything that is drawn.
  const last = useRef('');
  useLayoutEffect(() => {
    const panes = [...document.querySelectorAll<HTMLElement>('[data-page]')].map((el) => {
      const { x, y, width: wide_, height } = el.getBoundingClientRect();
      const [w_, h_] = (el.dataset.size ?? '').split(' ').map(Number);
      return { id: el.dataset.page!, rect: { x, y, width: wide_, height }, ...(w_ && h_ ? { size: { w: w_, h: h_ } } : {}) };
    });
    const l: Layout = { over: over !== null || drag || inFront !== null, panes: inFront ? [] : panes };
    const text = JSON.stringify(l);
    if (text === last.current) return;
    last.current = text;
    void act('layout', l);
  });

  const doors: Doors = { split, catalogue: () => setScreen('catalogue'), home: () => setScreen('home'), jots: () => setOver('jots'), timer: () => setOver('timer'), task: (text) => void addTask(w.id, text).then(() => setToast({ text: 'Task added', detail: text })), about: () => setScreen('about'), run: (c) => run.current(c), shot: shoot, game: (id) => { setGame(id); setScreen('games'); }, add: (e) => setOver({ adding: e }), show: (p) => setOver(p === 'workspace' ? 'new-workspace' : p === 'layout' ? { layout: undefined } : p === 'settings' ? (target ? { settings: target.id } : null) : p) };
  const find = (id: string): AppView | undefined => v.workspaces.flatMap((x) => x.apps).find((a) => a.id === id);
  const settings = over && typeof over === 'object' && 'settings' in over ? find(over.settings) : undefined;
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl+';

  const drop = (e: DragEvent, index?: number, to = w.id) => {
    e.preventDefault();
    const id = e.dataTransfer?.getData('dockyard/app');
    if (id) void act('moveApp', id, to, index);
  };
  const mayDrop = (e: DragEvent) => { if (e.dataTransfer?.types.includes('dockyard/app')) e.preventDefault(); };

  return (
    <div class={`window ${v.platform === 'darwin' ? 'mac' : 'other'} ${v.fullScreen ? 'full' : ''} ${v.dark ? 'dark' : ''}`} style={vars(c)}>
      <header onContextMenu={(e) => { if (!(e.target as HTMLElement).closest('button')) setOver({ layout: { x: e.clientX, y: e.clientY } }); }}>
        <button class="who" aria-label={`Profile ${v.profile.name}. Switch profile`} onClick={() => setOver('profiles')}>
          <span class="round" style={{ width: '26px', height: '26px', background: c.on, color: c.frame, fontSize: '13px' }}>{[...v.profile.name][0]?.toUpperCase()}</span>
          {wide && <span class="cut">{v.profile.name}</span>}
          <Icon name="chevron" />
        </button>
        <nav class="tabs" aria-label="Workspaces">
          {v.workspaces.map((x, i) => {
            const on = x.id === w.id;
            return (
              <button key={x.id} class={`tab ${on ? 'on' : ''}`} aria-current={on} title={on ? 'Change this workspace' : i < 9 ? `${mod}${i + 1}` : ''} onDragOver={mayDrop} onDrop={(e) => drop(e, undefined, x.id)}
                onClick={() => { if (on && !screen) setOver({ workspace: x.id }); else { if (on) setScreen(null); else enter(); void act('openWorkspace', x.id); } }}>
                <span>{x.name}</span>{x.badge > 0 && <span class="badge">{x.badge > 999 ? '999+' : x.badge}</span>}
              </button>
            );
          })}
          <button class="icon" aria-label="New workspace" title="New workspace" style={{ fontSize: '20px' }} onClick={() => setOver('new-workspace')}>+</button>
        </nav>
        {toast ? (
          <button class="toast" aria-live="polite" onClick={() => { if (toast.file) void act('showFile', toast.file); setToast(null); }}><b class="cut">{toast.text}</b>{toast.detail && <span class="cut">{toast.detail}</span>}</button>
        ) : (
          <button class={`search ${wide ? '' : 'small'}`} aria-label="Go to or do anything" onClick={() => setOver('palette')}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3.5 3.5" /></svg>
            {wide && <><span class="grow cut">Go to or do anything</span><b style={{ fontWeight: 600 }}>{mod}K</b></>}
          </button>
        )}
        <div style={{ display: 'flex' }}>
          <Pill v={v} open={() => setOver('timer')} />
          <button class="icon" aria-label="Notes" title={`Notes ${keysFor('jots')}`} onClick={() => setOver('jots')}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4.5 3h11v9.5l-4.5 4.5H4.5zM15.5 12.5H11V17M7.5 7h5M7.5 10h3" /></svg></button>
          <button class="icon" aria-label={`Notifications${v.dnd ? ', do not disturb is on' : v.notes.length ? `, ${v.notes.length} new` : ''}`} title="Notifications" onClick={() => setOver('notifications')}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 8a5 5 0 0 1 10 0c0 4 1.5 5 1.5 5h-13S5 12 5 8Z" /><path d="M8.3 16a2 2 0 0 0 3.4 0" />{v.dnd && <path d="m3 3 14 14" />}</svg>
            {v.notes.length > 0 && !v.dnd && <span class="dot" />}
          </button>
 {width >= 760 && <><button class="icon" aria-label="Layout" title="Layout" onClick={() => setOver({ layout: undefined })}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2.5" y="3.5" width="15" height="13" rx="2" /><path d={{ left: 'M7.5 3.5v13', right: 'M12.5 3.5v13', top: 'M2.5 8h15', bottom: 'M2.5 12h15', none: '' }[side ?? 'none']} /></svg></button>
          <button class="icon" aria-label="Theme" title="Theme" onClick={() => setOver('theme')}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" /></svg></button></>}
          <button class="icon" aria-label="More" title="More" onClick={() => setOver('more')}><Dots /></button>
        </div>
      </header>

      <div class={`body ${side ?? ''}`}>
        {!look.hidden && <AppList v={v} w={w} catalogue={catalogue} covered={inFront !== null} home={inFront === 'home'} goHome={() => setScreen('home')} narrow={width < 720} open={openApp} beside={(id) => { setScreen(null); void act('split', id); }} add={() => setScreen('catalogue')} settings={(id) => setOver({ settings: id })} layout={(at) => setOver({ layout: at })} mayDrop={mayDrop} drop={drop} dragging={setDrag} />}
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', }} class={inFront ? 'painted' : ''}>
            {side !== 'left' && <div class="edge side" />}
            {catalogue ? <Catalogue v={v} w={w} add={(e) => setOver({ adding: e })} make={(x) => setOver({ make: x })} done={() => setScreen(null)} /> : inFront === 'home' ? <Home key={w.id} w={w} change={() => setOver('change-home')} jots={() => setOver('jots')} timer={() => setOver('timer')} games={() => { setGame(null); setScreen('games'); }} v={v} /> : inFront === 'games' ? <Games open={game} pick={setGame} /> : inFront === 'about' ? <About v={v} done={() => setScreen(null)} /> : <Panes key={w.id} dev={dev} w={w} focusing={v.focusing} down={width < 720} bar={look.bar} finding={finding} result={found} endFind={endFind} dragging={setDrag} startSplit={split} settings={(id) => setOver({ settings: id })} />}
            {side !== 'right' && <div class="edge side" />}
          </div>
          {side !== 'bottom' && <div class="edge bottom" />}
        </div>
      </div>

      {over === 'palette' && <Palette v={v} current={catalogue ? undefined : target} close={close} doors={doors} />}
      {over === 'split' && <SplitWith apps={w.apps.filter((a) => a.id !== w.open)} close={close} add={() => { close(); setScreen('catalogue'); }} />}
      {over === 'profiles' && <Profiles v={v} close={close} />}
      {over === 'notifications' && <Notifications v={v} close={close} />}
      {over === 'jots' && <Jots key={w.id} w={w} close={close} />}
      {over === 'timer' && <TimerPanel v={v} close={close} />}
      {over === 'shot' && target && <Shot key={target.id} a={target} close={close} say={setToast} />}
      {over === 'share' && <Share w={w} close={close} say={setToast} />}
      {over === 'shared' && <OpenShared close={close} say={setToast} done={() => setScreen(null)} />}
      {over === 'backup' && <Backup close={close} say={setToast} />}
      {over === 'change-home' && <HomePanel w={w} close={close} />}
      {over === 'shortcuts' && <Shortcuts close={close} />}
      {over === 'more' && <More dev={v.dev} run={(c) => { close(); run.current(c); }} shoot={shoot} close={close} show={(o) => setOver(o)} go={(x) => { close(); setGame(null); setScreen(x); }} />}
      {over === 'theme' && <Theme v={v} close={close} />}
      {layout && <LayoutPanel v={v} at={layout.layout} close={close} />}
      {over === 'new-workspace' && <NewWorkspace close={close} made={() => setScreen(null)} />}
      {settings && <AppSettings v={v} a={settings} close={close} />}
      {over && typeof over === 'object' && 'workspace' in over && <WorkspacePanel v={v} w={v.workspaces.find((x) => x.id === over.workspace) ?? w} close={close} share={() => run.current('share')} />}
      {over && typeof over === 'object' && 'make' in over && <Make from={over.make} place={w.name} close={close} add={(e) => setOver({ adding: e })} />}
      {over && typeof over === 'object' && 'adding' in over && <Adding v={v} w={w} e={over.adding} close={close} make={(x) => setOver({ make: x })} added={() => setScreen(null)} />}
    </div>
  );
}

/** What is not in the frame by itself */
function More({ dev, run, shoot, close, show, go }: { dev: boolean; run: (c: Command) => void; shoot: () => void; close: () => void; show: (o: Over) => void; go: (s: Screen) => void }) {
  const line = (name: string, run: () => void, key?: KeyId) => <button key={name} class="hit" onClick={run}><span class="grow">{name}</span>{key && <span class="where">{keysFor(key)}</span>}</button>;
  return (
    <Panel name="More" place="right menu" close={close}>
      {line('Home', () => go('home'), 'home')}
      {line('Notes', () => show('jots'), 'jots')}
      {line('Games', () => go('games'), 'games')}
      {line('Pomodoro and focus mode', () => show('timer'), 'timer')}
      <hr />
      {line('Screenshot', () => { close(); shoot(); }, 'shot')}
      {line(dev ? 'Turn off developer mode' : 'Turn on developer mode', () => { close(); void act('dev', !dev); })}
      <hr />
      {line('Share this workspace', () => run('share'))}
      {line('Open a shared workspace', () => run('shared'))}
      {line('Backup', () => run('backup'))}
      <hr />
      {line('Layout', () => show({ layout: undefined }), 'layout')}
      {line('Theme', () => show('theme'), 'theme')}
      <hr />
      {line('Keyboard shortcuts', () => show('shortcuts'), 'shortcuts')}
      {line('About Dockyard and MLabs', () => go('about'))}
    </Panel>
  );
}

const vars = (c: object) => Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]));

function SplitWith({ apps, close, add }: { apps: AppView[]; close: () => void; add: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.querySelector<HTMLElement>('.hit')?.focus(), []);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const all = [...box.current!.querySelectorAll<HTMLElement>('.hit')];
    if (by) all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus();
  };
  return (
    <>
      <button class="scrim" aria-label="Close" tabIndex={-1} onClick={close} />
      <section ref={box} role="dialog" aria-modal="true" aria-label="Open beside it" class="panel right" style={{ top: '108px' }} onKeyDown={key}>
        <h2 style={{ marginBottom: '10px' }}>Open beside it</h2>
        {apps.map((a) => <button key={a.id} class="hit" onClick={() => { close(); void act('split', a.id); }}><Tile app={a} size={30} /><span class="grow cut" style={{ fontWeight: 600 }}>{full(a)}</span></button>)}
        <button class="hit" onClick={add}><span class="plus" style={{ width: '30px', height: '30px' }}>+</span><span style={{ fontWeight: 600 }}>Add an app first</span></button>
      </section>
    </>
  );
}

function App() {
  const [v, set] = useState<View | null>(null);
  useEffect(() => {
    window.dockyard.onView(set);
    void act('ready');
  }, []);
  return v ? <Dockyard v={v} /> : null;
}
render(<App />, document.getElementById('root')!);
