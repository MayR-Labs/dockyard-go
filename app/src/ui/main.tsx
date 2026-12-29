import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { palette } from '../shared/theme.ts';
import type { AppView, Command, FindResult, Layout, Toast, View } from '../shared/view.ts';
import { Adding, Catalogue, type Entry } from './catalogue.tsx';
import { AppList } from './list.tsx';
import { type Doors, Palette } from './palette.tsx';
import { Panes } from './panes.tsx';
import { AppSettings, LayoutPanel, NewWorkspace, Notifications, Profiles, Theme, WorkspacePanel } from './panels.tsx';
import { act, full, Icon, type Point, Tile } from './parts.tsx';

type Over = null | 'palette' | 'profiles' | 'notifications' | 'theme' | 'new-workspace' | 'split' | { settings: string } | { layout: Point | undefined } | { workspace: string } | { adding: Entry };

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
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState<string | null>(null);
  const [found, setFound] = useState<FindResult | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [drag, setDrag] = useState(false);
  const width = useWidth();
  const w = v.workspaces.find((x) => x.id === v.open) ?? v.workspaces[0]!;
  const target = w.apps.find((a) => a.id === (w.side === 1 && w.second ? w.second : w.open));
  const catalogue = adding || !w.apps.length;
  const look = v.profile.look;
  const side = look.hidden ? null : look.list;
  const wide = width >= 1000;
  const c = palette(v.profile.look, v.dark);
  const close = () => setOver(null);
  const layout = over && typeof over === 'object' && 'layout' in over ? over : null;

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
    else if (what === 'layout') setOver(layout ? null : { layout: undefined });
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

  const doors: Doors = { split, catalogue: () => setAdding(true), add: (e) => setOver({ adding: e }), show: (p) => setOver(p === 'workspace' ? 'new-workspace' : p === 'layout' ? { layout: undefined } : p === 'settings' ? (target ? { settings: target.id } : null) : p) };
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
    <div class={`window ${v.platform === 'darwin' ? 'mac' : 'other'} ${v.fullScreen ? 'full' : ''}`} style={Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]))}>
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
          <button class="icon" aria-label="Layout" title="Layout" onClick={() => setOver({ layout: undefined })}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2.5" y="3.5" width="15" height="13" rx="2" /><path d={{ left: 'M7.5 3.5v13', right: 'M12.5 3.5v13', top: 'M2.5 8h15', bottom: 'M2.5 12h15', none: '' }[side ?? 'none']} /></svg></button>
          <button class="icon" aria-label="Theme" title="Theme" onClick={() => setOver('theme')}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" /></svg></button>
        </div>
      </header>

      <div class={`body ${side ?? ''}`}>
        {!look.hidden && <AppList v={v} w={w} catalogue={catalogue} narrow={width < 720} open={openApp} beside={(id) => { setAdding(false); void act('split', id); }} add={() => setAdding(true)} settings={(id) => setOver({ settings: id })} layout={(at) => setOver({ layout: at })} mayDrop={mayDrop} drop={drop} dragging={setDrag} />}
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', ...(catalogue ? { background: c.frame } : {}) }}>
            {side !== 'left' && <div class="edge side" />}
            {catalogue ? <Catalogue v={v} w={w} add={(e) => setOver({ adding: e })} done={() => setAdding(false)} /> : <Panes key={w.id} w={w} down={width < 720} bar={look.bar} finding={finding} result={found} endFind={endFind} dragging={setDrag} startSplit={split} settings={(id) => setOver({ settings: id })} />}
            {side !== 'right' && <div class="edge side" />}
          </div>
          {side !== 'bottom' && <div class="edge bottom" />}
        </div>
      </div>

      {over === 'palette' && <Palette v={v} current={catalogue ? undefined : target} close={close} doors={doors} />}
      {over === 'split' && <SplitWith apps={w.apps.filter((a) => a.id !== w.open)} close={close} add={() => { close(); setAdding(true); }} />}
      {over === 'profiles' && <Profiles v={v} close={close} />}
      {over === 'notifications' && <Notifications v={v} close={close} />}
      {over === 'theme' && <Theme v={v} close={close} />}
      {layout && <LayoutPanel v={v} at={layout.layout} close={close} />}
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
