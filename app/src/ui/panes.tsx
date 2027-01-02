import { useEffect, useRef, useState } from 'preact/hooks';
import { DangerSays } from './links.tsx';
import { MOST_PANES, RATIO, shown } from '../shared/model.ts';
import type { AppView, FindResult, PassView, ReadView, Size, TabView, Toast, WorkspaceView } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { DevBar } from './dev.tsx';
import { AskBar } from './pass.tsx';
import { Spark } from './aibox.tsx';
import { act, Dots, focusOnce, full, Icon, keysFor, lazy, Moon, Toggle } from './parts.tsx';

const Source = lazy(() => import('./source.tsx').then((x) => x.Source));

function FindBar({ a, result, close }: { a: AppView; result: FindResult | null; close: () => void }) {
  const [text, setText] = useState('');
  const mine = result?.app === a.id && text ? result : null;
  return (
    <div class="findbar" role="search">
      <input aria-label="Find in page" placeholder="Find in page" value={text} ref={focusOnce}
        onInput={(e) => { setText(e.currentTarget.value); void act('find', a.id, e.currentTarget.value); }}
        onKeyDown={(e) => { if (e.key === 'Enter') void act('find', a.id, text, !e.shiftKey, true); if (e.key === 'Escape') close(); }} />
      <span aria-live="polite" style={{ minWidth: '52px', fontSize: '13px', color: 'var(--ink2)' }}>{mine ? (mine.of ? `${mine.at} of ${mine.of}` : 'None') : ''}</span>
      <button aria-label="Previous match" disabled={!mine?.of} onClick={() => void act('find', a.id, text, false, true)}><Icon name="up" /></button>
      <button aria-label="Next match" disabled={!mine?.of} onClick={() => void act('find', a.id, text, true, true)}><Icon name="down" /></button>
      <button aria-label="Close find" onClick={close}><Icon name="close" /></button>
    </div>
  );
}

/** How large an element is, also after it changed */
function useRoom(): [{ w: number; h: number }, (el: HTMLElement | null) => void] {
  const [room, set] = useState({ w: 0, h: 0 });
  const watch = useRef<ResizeObserver | null>(null);
  const ref = useRef((el: HTMLElement | null) => {
    watch.current?.disconnect();
    if (!el) return;
    watch.current = new ResizeObserver(() => set({ w: el.clientWidth, h: el.clientHeight }));
    watch.current.observe(el);
  });
  return [room, ref.current];
}

export interface Dev { sizes: Record<string, Size>; size: (id: string, s: Size | null) => void; shot: () => void }

/** What the panes need to know of the passwords */
export interface Safe { v: PassView; key: (app: string) => void; unlock: (app: string, user: string) => void }

/** What a page to read has above it, in place of what is for apps */
export interface Reading { done: boolean; finish: () => void; close: () => void }
/** What a browser tab has there */
export interface Tabbing { secret: boolean; address: () => void; keep: () => void; later: (() => void) | null; close: () => void }
/** What a link that somebody peeks at has there */
export interface Peeking { keep: () => void; later: (() => void) | null; close: () => void }
/** Whose source is shown, and what else a pane can open */
export interface More { /** The whole address of a page, to read */ address: (id: string) => void; /** What its site may do */ allowed: (id: string) => void; source: string | null; endSource: () => void; /** Something to do while there is no internet */ play: (() => void) | null; /** The AI beside the page, or the way to set one up */ ai: () => void; aiReady: boolean; aiOn: boolean; say: (t: Toast) => void; /** An app that sleeps wakes as soon as somebody turns to it */ wakes: boolean; /** What the button for leaving Dockyard says */ out: string }

/** Enter is enough, unless somebody is at something else */
const atHand = (el: HTMLElement | null): void => { if (el && !el.dataset.was && !document.querySelector('[role=dialog]')) { el.dataset.was = '1'; el.focus({ preventScroll: true }); } };

function Pane({ read, tab, peek, more, dev, safe, a, side, focus, split, roomy, bar, grow, away, finding, result, endFind, startSplit, settings }: { read?: Reading; tab?: Tabbing; peek?: Peeking; more: More; dev: Dev | null; safe: Safe; a: AppView; side: number; focus: boolean; split: boolean; roomy: boolean; bar: boolean; grow: number; away: boolean; finding: boolean; result: FindResult | null; endFind: () => void; /** Null when no more fit */ startSplit: (() => void) | null; settings: () => void }) {
  const live = a.awake && !a.failed && !away;
  const source = live && more.source === a.id;
  /** An app, and not a page or a tab: those come back by themselves */
  const asleep = !a.awake && !a.failed && !tab && !read && !peek;
  const [fetching, setFetching] = useState(false);
  const edit = () => { setFetching(true); void act('editFile', a.id).finally(() => setFetching(false)); };
  const [room, hole] = useRoom();
  const size = dev?.sizes[a.id];
  const ask = live ? safe.v.asks.find((x) => x.app === a.id) : undefined;
  const scale = size ? Math.min(1, (room.w - 32) / size.w, (room.h - 32) / size.h) : 1;
  return (
    <section class={`pane ${focus ? 'focus' : ''}`} aria-label={full(a)} style={{ flex: `${grow} 1 0` }} onPointerDown={() => split && !focus && void act('side', side)}>
      {bar && <div class="bar">
        <i class="corner" style={{ left: 0 }} /><i class="corner" style={{ right: 0 }} />
        <button aria-label="Back" title="Back" disabled={!a.back} onClick={() => void act('back', a.id)}><Icon name="back" /></button>
        {roomy && !(room.w && room.w < 480) && <button aria-label="Forward" title="Forward" disabled={!a.forward} onClick={() => void act('forward', a.id)}><Icon name="forward" /></button>}
        <button aria-label={a.loading && live ? 'Stop' : 'Reload'} title={a.loading && live ? 'Stop' : 'Reload'} onClick={() => void act(a.loading && live ? 'stop' : 'reload', a.id)}><Icon name={a.loading && live ? 'stop' : 'reload'} /></button>
        {tab ? <button class="address_ grow" title={`Go somewhere else ${keysFor('address')}`} aria-label={`Address: ${a.address}`} onClick={tab.address}>{tab.secret && <span class="mask"><Icon name="lock" />Private</span>}<b>{hostOf(a.address)}</b>{!finding && <span class="cut">{a.name}</span>}</button> : <button class="title address_ grow" title="The whole address" aria-label={`Address of ${full(a)}: ${a.address}`} onClick={() => more.address(a.id)}><b>{a.name}</b>{a.label && <span>{a.label}</span>}{!finding && <span class="cut">{hostOf(a.address)}</span>}</button>}
        {live && !finding && <button aria-label="Permissions of this site" title="What this site may do" onClick={() => more.allowed(a.id)}><Icon name="tune" /></button>}
        {finding && live && <FindBar a={a} result={result} close={endFind} />}
        {live && a.shows && <button class="read_ done" disabled={fetching} title={a.shows === 'pdf' ? 'Write on it, sign it, or move its pages, in a copy' : 'Make it smaller, cut it, turn it, or save it as another kind of file'} onClick={edit}><Icon name={a.shows === 'pdf' ? 'edit' : 'image'} />{fetching ? 'Opening' : a.shows === 'pdf' ? 'Edit PDF' : 'Image tools'}</button>}
        {live && a.keys !== null && <button class={a.keys ? 'has_' : ''} aria-label={safe.v.state === 'locked' ? 'Unlock passwords' : a.keys ? 'Sign in with a kept password' : 'Passwords for this page'} title={`${safe.v.state === 'locked' ? 'Unlock passwords' : a.keys ? 'Sign in with a kept password' : 'Passwords'} (${keysFor('key')})`} onClick={() => safe.key(a.id)}><Icon name="key" /></button>}
        {live && a.video !== 'none' && <button class={a.video === 'small' ? 'has_' : ''} aria-pressed={a.video === 'small'} aria-label="Picture in picture" title={a.video === 'small' ? 'Put the video back in its page' : 'The video in a small window that stays on top'} onClick={() => void act('pip', a.id)}><Icon name="pip" /></button>}
        {live && !tab?.secret && <button class={more.aiOn ? 'has_' : ''} aria-pressed={more.aiReady ? more.aiOn : undefined} aria-label={more.aiReady ? 'Ask AI about this page' : 'Set up an AI'} title={more.aiReady ? 'Ask AI about this page' : 'Set up an AI. Some are free'} onClick={more.ai}><Spark /></button>}
        {peek ? <>
          {peek.later && <button aria-label="Read this page later" title="Keep it for later" onClick={peek.later}><Icon name="note" /></button>}
          <button aria-label={more.out} title={more.out} onClick={() => void act('outside', a.id)}><Icon name="out" /></button>
          <button class="read_" title="It stays open, as a tab" onClick={peek.keep}><Icon name="plus" />Open as a tab</button>
          <button aria-label="Close the peek" title="Close (Esc)" onClick={peek.close}><Icon name="close" /></button>
        </> : tab ? <>
          {tab.later && <button aria-label="Read this page later" title="Keep it for later, and close the tab" onClick={tab.later}><Icon name="note" /></button>}
          <button aria-label={more.out} title={more.out} onClick={() => void act('outside', a.id)}><Icon name="out" /></button>
          {!tab.secret && <button class="read_ done" title="It stays in the list, with its login" onClick={tab.keep}><Icon name="plus" />Keep as app</button>}
          <button aria-label="Close this tab" title={`Close ${keysFor('closeTab')}`} onClick={tab.close}><Icon name="close" /></button>
        </> : read ? <>
          <button aria-label={more.out} title={more.out} onClick={() => void act('outside', a.id)}><Icon name="out" /></button>
          <button class={`read_ ${read.done ? 'done' : ''}`} aria-pressed={read.done} title={read.done ? 'Put it back on the list' : 'It is done, and its tab closes'} onClick={read.finish}><Icon name="check" />{read.done ? 'Read' : 'Mark as read'}</button>
          <button aria-label="Close this page" title="Close it. It stays on the list" onClick={read.close}><Icon name="close" /></button>
        </> : <>{startSplit && <button aria-label={split ? 'Another one beside it' : 'Split view'} title={split ? 'Another one beside it' : 'Split view'} onClick={startSplit}><Icon name="split" /></button>}
        <button aria-label={`Settings of ${full(a)}`} title="App settings" onClick={settings}><Dots /></button>
        {split && <button aria-label="Close this side" title="Close this side" onClick={() => void act('closeSide', side)}><Icon name="close" /></button>}</>}
        {a.loading && live && <span class="busy" />}
      </div>}
      {ask && <AskBar key={ask.site} ask={ask} locked={safe.v.state !== 'open'} unlock={(user) => safe.unlock(a.id, user)} />}
      {dev && (live || (a.look?.line && a.awake && !away)) && <DevBar a={a} size={size} scale={scale} set={(s) => dev.size(a.id, s)} shot={dev.shot} />}
      <div class="hole" ref={hole}>
        {source ? <Source key={a.address} a={a} close={more.endSource} say={more.say} /> : live && size ? <div class="device" data-page={a.id} data-size={`${size.w} ${size.h}`} style={{ width: `${Math.floor(size.w * scale)}px`, height: `${Math.floor(size.h * scale)}px` }} /> : live ? <div class="fill" data-page={a.id} /> : away ? (
          <div class="says"><h2>{full(a)} can wait</h2><p>You chose to have it out of sight while you focus. What it sends you is in Notifications afterwards.</p><button class="main" onClick={() => void act('focus', false)}>End focus mode</button></div>
        ) : a.danger ? <DangerSays id={a.id} host={a.danger} why={a.failed ?? ''} /> : (
          <div class="says">
            {a.offline ? <h2>{a.name} needs the internet</h2> : a.failed ? <h2>{a.name} can’t be shown</h2> : <><span style={{ color: 'var(--accentInk)' }}><Moon size={72} /></span><h2>{full(a)} is asleep</h2></>}
            <p>{a.offline ? 'This computer is offline. The page comes back by itself once there is a connection.' : a.failed ?? (tab ? 'Its page is closed to free memory.' : 'Its page is closed to free memory. You stay signed in, but it can’t notify you until you wake it.')}</p>
            <button class="main" ref={asleep && (focus || !split) ? atHand : null} onClick={() => void act(a.failed ? 'reload' : 'wake', a.id)}>{a.failed ? 'Try again' : `Wake ${a.name}`}</button>
            {asleep && <div class="always_"><Toggle title="Always wake apps when I open them" on={more.wakes} set={(on) => void act('wakes', on)} /></div>}
            {a.offline && more.play && <button class="calm" onClick={more.play}>Play a game while you wait</button>}
          </div>
        )}
      </div>
    </section>
  );
}

/** A browser tab */
export const TabPane = ({ a, tab, more, dev, safe, finding, result, endFind }: { a: TabView; tab: Tabbing; more: More; dev: Dev | null; safe: Safe; finding: boolean; result: FindResult | null; endFind: () => void }) => <main><Pane tab={tab} more={more} dev={dev} safe={safe} a={a} side={0} grow={1} away={false} split={false} focus={false} roomy bar finding={finding} result={result} endFind={endFind} startSplit={null} settings={() => {}} /></main>;

/** A look at a link, over the page that it is on. The shadow is around it, and not under it: its own page may lie below this one */
export function PeekPane({ a, peek, more, dev, safe, finding, result, endFind }: { a: TabView; peek: Peeking; more: More; dev: Dev | null; safe: Safe; finding: boolean; result: FindResult | null; endFind: () => void }) {
  return (
    <div class="peek" role="dialog" aria-label={`Peek at ${a.name}`} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); peek.close(); } }}>
      <button class="scrim" aria-label="Back to the page" tabIndex={-1} onClick={peek.close} />
      <Pane peek={peek} more={more} dev={dev} safe={safe} a={a} side={0} grow={1} away={false} split={false} focus={false} roomy bar finding={finding} result={result} endFind={endFind} startSplit={null} settings={() => {}} />
    </div>
  );
}

/** A page to read, in a tab of its own */
export const ReadPane = ({ a, read, more, dev, safe, finding, result, endFind }: { a: ReadView; read: Reading; more: More; dev: Dev | null; safe: Safe; finding: boolean; result: FindResult | null; endFind: () => void }) => <main><Pane read={read} more={more} dev={dev} safe={safe} a={a} side={0} grow={1} away={false} split={false} focus={false} roomy bar finding={finding} result={result} endFind={endFind} startSplit={null} settings={() => {}} /></main>;

export function Panes({ more, dev, safe, w, focusing, down, bar, finding, result, endFind, dragging, startSplit, settings }: { more: More; dev: Dev | null; safe: Safe; w: WorkspaceView; focusing: boolean; down: boolean; bar: boolean; finding: string | null; result: FindResult | null; endFind: () => void; dragging: (on: boolean) => void; startSplit: () => void; settings: (id: string) => void }) {
  const [drag, setDrag] = useState<{ ratio?: number; low?: number }>({});
  const box = useRef<HTMLElement>(null);
  const ends = useRef<(() => void) | null>(null);
  useEffect(() => () => ends.current?.(), []);
  const all = shown(w).map((id) => w.apps.find((a) => a.id === id)).filter((a): a is AppView => a !== undefined);
  if (!all.length) return null;
  const { ratio, low } = { ratio: w.ratio, low: w.low, ...drag };

  /** `flat` is a divider that lies, and moves up and down */
  const start = (of: 'ratio' | 'low', flat: boolean) => (e: PointerEvent) => {
    const handle = e.currentTarget as HTMLElement;
    const area = box.current!.getBoundingClientRect();
    handle.setPointerCapture(e.pointerId);
    dragging(true);
    let last = of === 'low' ? low : ratio;
    const move = (x: PointerEvent) => {
      const part = flat ? (x.clientY - area.top) / (area.height - 10) : (x.clientX - area.left) / (area.width - 10);
      last = Math.max(RATIO.min, Math.min(RATIO.max, part * 100));
      setDrag({ [of]: last });
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.removeEventListener('lostpointercapture', end);
      ends.current = null;
      dragging(false);
      void act('ratio', last, of).then(() => setDrag({}));
    };
    ends.current = end;
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('lostpointercapture', end);
  };
  const nudge = (of: 'ratio' | 'low') => (e: KeyboardEvent) => {
    const by = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[e.key];
    if (!by) return;
    e.preventDefault();
    void act('ratio', w[of] + by, of);
  };
  const split = all.length > 1;
  const divider = (of: 'ratio' | 'low', flat: boolean, name: string) => <button class="divider" role="separator" aria-orientation={flat ? 'horizontal' : 'vertical'} aria-valuenow={Math.round(of === 'low' ? low : ratio)} aria-valuemin={RATIO.min} aria-valuemax={RATIO.max} aria-label={`${name}. Use the arrow keys`} onPointerDown={start(of, flat)} onKeyDown={nudge(of)}><span /></button>;
  const pane = (side: number, grow: number) => { const a = all[side]!; return <Pane key={side} more={more} dev={dev} safe={safe} a={a} side={side} grow={grow} away={focusing && a.away} split={split} focus={split && w.side === side} roomy={!split && !down} bar={bar || Boolean(dev) || split || finding === a.id || (a.awake && a.shows !== null)} finding={finding === a.id} result={result} endFind={endFind} startSplit={all.length < MOST_PANES ? startSplit : null} settings={() => settings(a.id)} />; };
  /** One side of the window: one app, or two over each other. In a narrow window they are next to each other, and the sides over each other */
  const half = (first: number, under: number, grow: number) => all[under] ? <div class={`half ${down ? '' : 'down'}`} style={{ flex: `${grow} 1 0` }}>{pane(first, low)}{divider('low', !down, first ? 'Resize the upper and the lower one' : 'Resize the ones on this side')}{pane(under, 100 - low)}</div> : pane(first, grow);
  // The fourth goes under the first, so that the others stay where they are
  return (
    <main ref={box} class={down ? 'down' : ''}>
      {half(0, 3, split ? ratio : 1)}
      {split && divider('ratio', down, 'Resize the split')}
      {split && half(1, 2, 100 - ratio)}
    </main>
  );
}
