import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { type Edge, ICON, iconSize, isFlat, type Part, shown, sizedTo, TAB, tabLook, tabSize, WIDTH } from '../shared/model.ts';
import type { Held } from '../shared/held.ts';
import type { AppView, TabView, View, WorkspaceView } from '../shared/view.ts';
import { act, beside as besideOf, full, Icon, keysFor, Moon, Nth, type Point } from './parts.tsx';
import { AppTile, Identities } from './identity.tsx';
import { put, useSort } from './sort.ts';

/** Follows the pointer from where it went down, until it is let go or Escape puts everything back */
function follow(e: PointerEvent, move: (at: Point) => void, end: (kept: boolean) => void): () => void {
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  const moved = (x: PointerEvent) => move({ x: x.clientX, y: x.clientY });
  const stop = (kept: boolean) => {
    el.removeEventListener('pointermove', moved);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
    el.removeEventListener('lostpointercapture', cancel);
    window.removeEventListener('keydown', key, true);
    end(kept);
  };
  const up = () => stop(true);
  const cancel = () => stop(false);
  const key = (x: KeyboardEvent) => {
    if (x.key !== 'Escape') return;
    x.stopPropagation();
    cancel();
  };
  el.addEventListener('pointermove', moved);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('lostpointercapture', cancel); // after `up`, or when something else took the pointer
  window.addEventListener('keydown', key, true);
  return cancel;
}

/** The side of the window that a point is closest to, for its size */
function nearest({ x, y }: Point): Edge {
  const [w, h] = [window.innerWidth, window.innerHeight];
  const far: [Edge, number][] = [['left', x / w], ['right', 1 - x / w], ['top', y / h], ['bottom', 1 - y / h]];
  return far.sort((a, b) => a[1] - b[1])[0]![0];
}

interface Props {
  /** What is in it. Tabs can have a side of their own */
  part: Part;
  v: View;
  w: WorkspaceView;
  /** The catalogue is in front, so no app is */
  catalogue: boolean;
  /** Something is in place of the pages, so none of them is on */
  covered: boolean;
  home: boolean;
  /** The tab that is in front in place of the apps */
  tab: string | null;
  tabs: { open: (id: string) => void; make: () => void; menu: (id: string, at: Point) => void };
  goHome: () => void;
  narrow: boolean;
  open: (id: string) => void;
  beside: (id: string) => void;
  add: () => void;
  /** What can be done with an app, at a point */
  menu: (id: string, at: Point) => void;
  /** The numbers that are shown while keys are held down */
  held: Held | null;
  layout: (at?: Point) => void;
  /** While something is dragged, the window has to be over the pages */
  dragging: (on: boolean) => void;
}

export function AppList({ part, v, w, catalogue, covered, home, tab, tabs, goHome, narrow, open, beside, add, menu, held, layout, dragging }: Props) {
  const look = v.profile.look;
  const [to, setTo] = useState<Edge | null>(null);
  const [px, setPx] = useState<number | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const wasMoved = useRef(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => () => cancel.current?.(), []);
  useEffect(() => nav.current!.querySelectorAll('.roll .app.on').forEach((x) => x.scrollIntoView({ block: 'nearest', inline: 'nearest' })), [w.open, w.second, w.rest.join(), w.side, tab, Object.values(look).join()]);

  const edge = part === 'tabs' ? tabLook(look).at ?? look.list : look.list;
  const flat = isFlat(edge);
  const [hasApps, hasTabs] = [part !== 'tabs', part !== 'apps' && !v.off.includes('tabs')];
  const live = px === null ? look : { ...look, ...sizedTo(look, part, px) };
  const tabs_ = tabLook(live);
  /** A list on a side is wide when something in it has names. The rest lies there side by side, as only icons */
  const wide = (flat || !narrow) && ((hasApps && live.names) || (hasTabs && tabs_.names));
  const names = live.names && wide;
  const tabNames = tabs_.names && wide;
  /** Home and the buttons at the ends */
  const said = (own: boolean) => (flat ? own && !narrow : wide);

  const seen = w.apps.filter((a) => !(v.focusing && a.away));
  const { box: list, grab } = useSort<HTMLDivElement>({
    flat: flat || (wide && !names ? 'grid' : false), items: seen.map((a) => a.id), dragging,
    drop: (id, before) => act('moveApp', id, w.id, put(w.apps.map((a) => a.id), id, before).indexOf(id)),
    onto: { at: '[data-workspace]', of: (el) => (el.dataset.workspace === w.id ? null : el.dataset.workspace ?? null), drop: (id, to) => act('moveApp', id, to) },
  });
  const tile = live.icon;
  const width = part === 'tabs' ? tabs_.width : live.width;
  const awake = w.apps.filter((a) => a.awake).length;

  const move = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY };
    let side: Edge | null = null;
    wasMoved.current = false;
    cancel.current = follow(e, (at) => {
      if (!wasMoved.current && Math.hypot(at.x - from.x, at.y - from.y) < 6) return;
      if (!wasMoved.current) dragging(true);
      wasMoved.current = true;
      side = nearest(at);
      setTo(side);
    }, (kept) => {
      cancel.current = null;
      setTo(null);
      if (wasMoved.current) dragging(false);
      if (kept && side && side !== edge) void act('look', part === 'tabs' ? { tabsAt: side === look.list ? null : side } : { list: side });
    });
  };
  const resize = (e: PointerEvent) => {
    if (e.button !== 0) return;
    let last: number | null = null;
    const box = nav.current!.getBoundingClientRect();
    dragging(true);
    cancel.current = follow(e, ({ x, y }) => {
      last = { left: x - box.left, right: box.right - x, top: y - box.top, bottom: box.bottom - y }[edge];
      setPx(last);
    }, (kept) => {
      cancel.current = null;
      dragging(false);
      if (kept && last !== null) void act('look', sizedTo(look, part, last)).then(() => setPx(null));
      else setPx(null);
    });
  };
  const nudge = (e: KeyboardEvent) => {
    const by = (flat ? { ArrowUp: -1, ArrowDown: 1 } : { ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key as 'ArrowUp'];
    if (!by) return;
    e.preventDefault();
    const wider = edge === 'left' || edge === 'top' ? by > 0 : by < 0;
    if (flat) return void act('look', part === 'tabs' ? { tabIcon: tabs_.icon + (wider ? 4 : -4) } : { icon: look.icon + (wider ? 4 : -4) });
    if (!wide) return void (wider && act('look', sizedTo(look, part, WIDTH.min)));
    void act('look', sizedTo(look, part, width <= WIDTH.min && !wider ? 0 : Math.max(WIDTH.min, width + (wider ? 20 : -20))));
  };
  /** To only icons, and back */
  const fold = () => act('look', flat ? (part === 'tabs' ? { tabNames: !tabs_.names } : { names: !look.names }) : sizedTo(look, part, wide ? 0 : width));
  // ⌘ and the wheel, or a pinch, which comes as Ctrl and the wheel. It adds up here, because many come before the first is drawn
  const scaled = useRef<{ tabs: boolean; icon: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const wheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) {
      const roll = (e.target as HTMLElement).closest<HTMLElement>('.roll');
      if (flat && !e.deltaX && roll) roll.scrollLeft += e.deltaY;
      return;
    }
    e.preventDefault();
    if (scaled.current) clearTimeout(scaled.current.timer);
    const step = Math.max(-4, Math.min(4, -e.deltaY * 0.2));
    // Over the tabs it is about them
    const tabs = scaled.current?.tabs ?? (part === 'tabs' || Boolean((e.target as HTMLElement).closest('.page, .page_new, .roll.pages')));
    const now = tabs ? tabs_.icon : look.icon;
    const [least, most] = tabs ? [TAB.min, TAB.max] : [ICON.min, ICON.max];
    const icon = Math.max(least, Math.min(most, (scaled.current?.icon ?? now) + step));
    scaled.current = { tabs, icon, timer: setTimeout(() => { scaled.current = null; }, 400) };
    if (Math.round(icon) !== now) void act('look', tabs ? { tabIcon: tabSize(icon) } : { icon: iconSize(icon) });
  };
  const reorder = (e: KeyboardEvent, i: number, id: string) => {
    const all = [...list.current!.children] as HTMLElement[];
    const row = flat ? 0 : all.filter((x) => x.offsetTop === all[0]!.offsetTop).length;
    const by = e.altKey ? ({ ...(row ? { ArrowUp: -row, ArrowDown: row } : {}), ...(row === 1 ? {} : { ArrowLeft: -1, ArrowRight: 1 }) }[e.key] ?? 0) : 0;
    if (!by || i + by < 0 || i + by >= w.apps.length) return;
    e.preventDefault();
    void act('moveApp', id, w.id, i + by);
  };
  const people = useContext(Identities);
  const as = (a: AppView) => { const x = people.find((y) => !y.main && y.id === a.login); return x ? `, as ${x.name}` : ''; };
  /** A tab is usually smaller than an app, and has its own way to close */
  const small = tabs_.icon;
  const text = (px: number) => `${Math.max(13, Math.min(18, 14 + (px - ICON.usual) / 10))}px`;
  const sized = { '--icon': `${small}px`, '--text': text(small / TAB.of) };
  const page = (t: TabView, i: number) => {
    const key = i < 9 ? keysFor('tabN').replace('1…9', String(i + 1)) : '';
    const tip = `${t.name}${t.secret ? ', private' : ''}${as(t)}`;
    return (
      <span key={t.id} class={`app page ${t.id === tab ? 'on' : ''} ${tabNames ? '' : 'only'}`} onAuxClick={(e) => { if (e.button === 1) void act('closeTab', t.id); }} onContextMenu={(e) => tabs.menu(t.id, besideOf(e, edge))}>
        <button class="open_" aria-label={`Tab ${tip}`} aria-current={t.id === tab} title={key ? `${tip} ${key}` : tip} onClick={() => tabs.open(t.id)}><AppTile app={t} size={small} />{tabNames && <span class="name cut">{t.name}</span>}{t.secret && <i class="mask" title="Private"><Icon name="lock" /></i>}</button>
        {held === 'tabs' && i < 9 && <Nth n={i + 1} />}{tabNames && <button class="shut_" aria-label={`Close the tab ${t.name}`} title={`Close ${keysFor('closeTab')}`} onClick={() => void act('closeTab', t.id)}><Icon name="close" /></button>}
      </span>
    );
  };
  const empty = (e: Event) => !(e.target as HTMLElement).closest('.app, .idle');

  return (
    <nav ref={nav} class={`apps ${edge} ${flat ? 'flat' : ''} of-${part}`} aria-label={hasApps ? 'Apps' : 'Tabs'} style={{ '--icon': `${tile}px`, '--text': text(tile), ...(flat ? {} : { width: `${wide ? width : Math.max(hasApps ? tile : 0, hasTabs ? small : 0) + 40}px` }) }} onWheel={wheel}
      onContextMenu={(e) => { if (empty(e)) layout({ x: e.clientX, y: e.clientY }); }}>
      <div class="list" onPointerDown={(e) => { if (empty(e)) move(e); }}>
        {hasApps && <>
        <button class={`app goes-home ${home ? 'on' : ''} ${said(names) ? '' : 'only'}`} aria-label="Home" aria-current={home} title={`Home ${keysFor('home')}`} onClick={goHome}><span class="house" aria-hidden="true" style={{ width: `${tile}px`, height: `${tile}px` }}><svg width="70%" height="70%" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M2.8 8.6 9 3.2l6.2 5.4M4.6 7.4v7.4h8.8V7.4" /></svg></span>{said(names) && <span class="name">Home</span>}{held === 'workspaces' && <Nth n={0} />}</button>
        <div ref={list} class={`roll ${wide && !flat && !names ? 'rows_of' : ''}`}>{w.apps.map((a: AppView, i) => {
          if (v.focusing && a.away) return null;
          const on = !covered && shown(w).includes(a.id);
          const tip = `${full(a)}${as(a)}${a.awake ? '' : ', asleep'}${a.badge ? `, ${a.badge} new` : ''}`;
          return (
            <button key={a.id} class={`app ${on ? 'on' : ''} ${names ? '' : 'only'}`} aria-label={tip} aria-current={on} title={names ? '' : tip} {...grab(a.id)} onKeyDown={(e) => reorder(e, i, a.id)}
              onClick={(e) => (e.metaKey || e.ctrlKey ? beside(a.id) : open(a.id))} onContextMenu={(e) => menu(a.id, besideOf(e, edge))}>
              <AppTile app={a} size={tile} />
              {names && <span class="grow"><span class="name cut">{a.name}</span>{a.label && <span class="sub cut">{a.label}</span>}</span>}
              {names && !a.awake && <Moon />}
              {a.badge > 0 && <span class="badge">{a.badge > 999 ? '999+' : a.badge}</span>}
              {held === 'apps' && seen.indexOf(a) < 9 && <Nth n={seen.indexOf(a) + 1} />}
            </button>
          );
        })}</div>
        <button class={`app ${catalogue ? 'on' : ''} ${said(names) ? '' : 'only'}`} aria-label="Add an app" title={said(names) ? '' : 'Add an app'} onClick={add}><span class="plus" aria-hidden="true" style={{ width: `${tile}px`, height: `${tile}px`, borderRadius: `${Math.round(tile / 4)}px`, fontSize: `${Math.round(tile * 0.56)}px` }}>+</span>{said(names) && <span class="name">Add an app</span>}</button>
        </>}
        {hasTabs && <>
          {hasApps && <hr class="split_" />}
          <div class={`roll pages ${wide && !flat && !tabNames ? 'rows_of' : ''}`} style={sized}>{w.tabs.map(page)}</div>
          <button class={`app page_new ${said(tabNames) ? '' : 'only'}`} style={sized} aria-label="Open a page" title={`Go to an address or search ${keysFor('address')}`} onClick={tabs.make}><span class="spot" aria-hidden="true" style={{ width: `${small}px`, height: `${small}px` }}><Icon name="web" /></span>{said(tabNames) && <span class="name">Open a page</span>}</button>
        </>}
      </div>
      <div class="foot">
        {hasApps && wide && look.count && w.apps.length > 0 && !(flat && narrow) && <><div class="count">{awake} awake, {w.apps.length - awake} asleep</div><button class="idle" onClick={() => void act('sleepIdle')}>Sleep apps not in view</button></>}
        <button class="grip" aria-label={hasApps ? 'Layout of the app list' : 'Layout of the tabs'} title={`Drag to move the ${hasApps ? 'list' : 'tabs'}, click for the layout`} onPointerDown={move} onClick={(e) => { if (wasMoved.current) wasMoved.current = false; else layout(e.detail ? { x: e.clientX, y: e.clientY } : undefined); }}>
          <svg aria-hidden="true" width="18" height="10" viewBox="0 0 18 10" fill="currentColor">{[3, 9, 15].flatMap((x) => [2, 8].map((y) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.6" />))}</svg>
        </button>
      </div>
      {(flat || !narrow) && <button class="resize" role="separator" aria-orientation={flat ? 'horizontal' : 'vertical'} aria-valuenow={!flat && wide ? width : hasApps ? tile : small} aria-valuemin={hasApps ? ICON.min : TAB.min} aria-valuemax={!flat && wide ? WIDTH.max : ICON.max} aria-label={`Resize the ${hasApps ? 'app list' : 'tabs'}. Use the arrow keys`} title="Drag to resize, double-click for only icons" onPointerDown={resize} onKeyDown={nudge} onDblClick={() => void fold()} />}
      {to && <div class="zones" aria-hidden="true">{(['left', 'right', 'top', 'bottom'] as const).map((e) => <span key={e} class={`zone ${e} ${e === to ? 'on' : ''}`} />)}</div>}
    </nav>
  );
}
