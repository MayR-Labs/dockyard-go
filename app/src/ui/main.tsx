import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { palette } from '../shared/theme.ts';
import type { AppView, Command, FindResult, Layout, Toast, View } from '../shared/view.ts';
import { Adding, Catalogue, type Entry } from './catalogue.tsx';
import { type Doors, Palette } from './palette.tsx';
import { Panes } from './panes.tsx';
import { AppSettings, NewWorkspace, Notifications, Profiles, Theme, WorkspacePanel } from './panels.tsx';
import { act, full, Icon, Moon, Tile } from './parts.tsx';

type Over = null | 'palette' | 'profiles' | 'notifications' | 'theme' | 'new-workspace' | 'split' | { settings: string } | { workspace: string } | { adding: Entry };

function useWidth(): number {
  const [n, set] = useState(window.innerWidth);
  useEffect(() => {
    const now = () => set(window.innerWidth);
    window.addEventListener('resize', now);
    return () => window.removeEventListener('resize', now);
  }, []);
  return n;
}

function Dockyard({ v }: { v: View }) {
  const [over, setOver] = useState<Over>(null);
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState<string | null>(null);
  const [found, setFound] = useState<FindResult | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [drag, setDrag] = useState(false);
  const width = useWidth();
  const w = v.workspaces.find((x) => x.id === v.open) ?? v.workspaces[0]!;
  const target = w.apps.find((a) => a.id === (w.side === 1 && w.second ? w.second : w.open));
  const catalogue = adding || !w.apps.length;
  const names = v.profile.look.names && width >= 720;
  const wide = width >= 1000;
  const c = palette(v.profile.look, v.dark);
  const close = () => setOver(null);

  const endFind = () => {
    if (finding) void act('endFind', finding);
    setFinding(null);
    setFound(null);
    void act('focusPage');
  };
  const openApp = (id: string) => {
    setAdding(false);
    void act('openApp', id);
  };
  const split = () => {
    if (w.second) void act('closeSide', w.side);
    else setOver('split');
  };

  const run = useRef<(c: Command) => void>(() => {});
  run.current = (what) => {
    if (what === 'close') { close(); setAdding(false); }
    else if (what === 'catalogue') { close(); setAdding(true); }
    else if (what === 'find') { close(); if (target && !catalogue) setFinding(target.id); }
    else if (what === 'split') { close(); if (!catalogue) split(); }
    else if (what === 'settings') { if (target) setOver({ settings: target.id }); }
    else if (what === 'workspace') setOver('new-workspace');
    else setOver(over === what ? null : what);
  };
  useEffect(() => {
    window.dockyard.onCommand((x) => run.current(x));
    window.dockyard.onToast(setToast);
    window.dockyard.onFind(setFound);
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
      return { id: el.dataset.page!, rect: { x, y, width: wide_, height } };
    });
    const l: Layout = { over: over !== null || drag || catalogue, panes: catalogue ? [] : panes };
    const text = JSON.stringify(l);
    if (text === last.current) return;
    last.current = text;
    void act('layout', l);
  });

  const doors: Doors = { catalogue: () => setAdding(true), add: (e) => setOver({ adding: e }), show: (p) => setOver(p === 'workspace' ? 'new-workspace' : p === 'settings' ? (target ? { settings: target.id } : null) : p) };
  const find = (id: string): AppView | undefined => v.workspaces.flatMap((x) => x.apps).find((a) => a.id === id);
  const settings = over && typeof over === 'object' && 'settings' in over ? find(over.settings) : undefined;
  const awake = w.apps.filter((a) => a.awake).length;
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl+';

  const drop = (e: DragEvent, index?: number, to = w.id) => {
    e.preventDefault();
    const id = e.dataTransfer?.getData('dockyard/app');
    if (id) void act('moveApp', id, to, index);
  };
  const mayDrop = (e: DragEvent) => { if (e.dataTransfer?.types.includes('dockyard/app')) e.preventDefault(); };
  const reorder = (e: KeyboardEvent, i: number, id: string) => {
    const by = e.altKey ? (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0) : 0;
    if (!by || i + by < 0 || i + by >= w.apps.length) return;
    e.preventDefault();
    void act('moveApp', id, w.id, i + by);
  };

  return (
    <div class={`window ${v.platform === 'darwin' ? 'mac' : 'other'} ${v.fullScreen ? 'full' : ''}`} style={Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]))}>
      <header>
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
                onClick={() => { if (on && !adding) setOver({ workspace: x.id }); else { setAdding(false); void act('openWorkspace', x.id); } }}>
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
          <button class="icon" aria-label={`Notifications${v.dnd ? ', do not disturb is on' : v.notes.length ? `, ${v.notes.length} new` : ''}`} title="Notifications" onClick={() => setOver('notifications')}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 8a5 5 0 0 1 10 0c0 4 1.5 5 1.5 5h-13S5 12 5 8Z" /><path d="M8.3 16a2 2 0 0 0 3.4 0" />{v.dnd && <path d="m3 3 14 14" />}</svg>
            {v.notes.length > 0 && !v.dnd && <span class="dot" />}
          </button>
          <button class="icon" aria-label="Theme" title="Theme" onClick={() => setOver('theme')}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" /></svg></button>
        </div>
      </header>

      <div class="body">
        <nav class={`apps ${names ? '' : 'bare'}`} aria-label="Apps">
          <div class="list" onDragOver={mayDrop} onDrop={(e) => drop(e)}>
            {w.apps.map((a, i) => {
              const on = !catalogue && (a.id === w.open || a.id === w.second);
              const tip = `${full(a)}${a.awake ? '' : ', asleep'}${a.badge ? `, ${a.badge} new` : ''}`;
              return (
                <button key={a.id} class={`app ${on ? 'on' : ''}`} aria-label={tip} aria-current={on} title={names ? '' : tip} draggable onDragStart={(e) => e.dataTransfer?.setData('dockyard/app', a.id)} onDragOver={mayDrop} onDrop={(e) => { e.stopPropagation(); drop(e, i); }} onKeyDown={(e) => reorder(e, i, a.id)}
                  onClick={(e) => { if (e.metaKey || e.ctrlKey) { setAdding(false); void act('split', a.id); } else openApp(a.id); }} onContextMenu={() => setOver({ settings: a.id })}>
                  <Tile app={a} />
                  {names && <span class="grow"><span class="name cut">{a.name}</span>{a.label && <span class="sub cut">{a.label}</span>}</span>}
                  {names && !a.awake && <Moon />}
                  {a.badge > 0 && <span class="badge">{a.badge > 999 ? '999+' : a.badge}</span>}
                </button>
              );
            })}
            <button class={`app ${catalogue ? 'on' : ''}`} aria-label="Add an app" title={names ? '' : 'Add an app'} onClick={() => setAdding(true)}><span class="plus" aria-hidden="true">+</span>{names && <span class="name">Add an app</span>}</button>
          </div>
          {names && w.apps.length > 0 && <div class="foot"><div>{awake} awake, {w.apps.length - awake} asleep</div><button onClick={() => void act('sleepIdle')}>Sleep apps not in view</button></div>}
        </nav>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', ...(catalogue ? { background: c.frame } : {}) }}>
            {catalogue ? <Catalogue v={v} w={w} add={(e) => setOver({ adding: e })} done={() => setAdding(false)} /> : <Panes key={w.id} w={w} down={width < 720} finding={finding} result={found} endFind={endFind} dragging={setDrag} startSplit={split} settings={(id) => setOver({ settings: id })} />}
            <div class="edge right" />
          </div>
          <div class="edge bottom" />
        </div>
      </div>

      {over === 'palette' && <Palette v={v} current={catalogue ? undefined : target} close={close} doors={doors} />}
      {over === 'split' && <SplitWith apps={w.apps.filter((a) => a.id !== w.open)} close={close} add={() => { close(); setAdding(true); }} />}
      {over === 'profiles' && <Profiles v={v} close={close} />}
      {over === 'notifications' && <Notifications v={v} close={close} />}
      {over === 'theme' && <Theme v={v} close={close} />}
      {over === 'new-workspace' && <NewWorkspace close={close} made={() => setAdding(false)} />}
      {settings && <AppSettings v={v} a={settings} close={close} />}
      {over && typeof over === 'object' && 'workspace' in over && <WorkspacePanel v={v} w={v.workspaces.find((x) => x.id === over.workspace) ?? w} close={close} />}
      {over && typeof over === 'object' && 'adding' in over && <Adding v={v} w={w} e={over.adding} close={close} added={() => setAdding(false)} />}
    </div>
  );
}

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
