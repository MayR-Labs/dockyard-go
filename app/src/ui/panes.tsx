import { useEffect, useRef, useState } from 'preact/hooks';
import { RATIO } from '../shared/model.ts';
import type { AppView, FindResult, PassView, Size, WorkspaceView } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { DevBar } from './dev.tsx';
import { AskBar } from './pass.tsx';
import { act, Dots, focusOnce, full, Icon, keysFor, Moon } from './parts.tsx';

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

function Pane({ dev, safe, a, side, focus, split, roomy, bar, grow, away, finding, result, endFind, startSplit, settings }: { dev: Dev | null; safe: Safe; a: AppView; side: 0 | 1; focus: boolean; split: boolean; roomy: boolean; bar: boolean; grow: number; away: boolean; finding: boolean; result: FindResult | null; endFind: () => void; startSplit: () => void; settings: () => void }) {
  const live = a.awake && !a.failed && !away;
  const [room, hole] = useRoom();
  const size = dev?.sizes[a.id];
  const ask = live ? safe.v.asks.find((x) => x.app === a.id) : undefined;
  const scale = size ? Math.min(1, (room.w - 32) / size.w, (room.h - 32) / size.h) : 1;
  return (
    <section class={`pane ${focus ? 'focus' : ''}`} aria-label={full(a)} style={{ flex: `${grow} 1 0` }} onPointerDown={() => split && !focus && void act('side', side)}>
      {bar && <div class="bar">
        <i class="corner" style={{ left: 0 }} /><i class="corner" style={{ right: 0 }} />
        <button aria-label="Back" title="Back" disabled={!a.back} onClick={() => void act('back', a.id)}><Icon name="back" /></button>
        {roomy && <button aria-label="Forward" title="Forward" disabled={!a.forward} onClick={() => void act('forward', a.id)}><Icon name="forward" /></button>}
        <button aria-label={a.loading && live ? 'Stop' : 'Reload'} title={a.loading && live ? 'Stop' : 'Reload'} onClick={() => void act(a.loading && live ? 'stop' : 'reload', a.id)}><Icon name={a.loading && live ? 'stop' : 'reload'} /></button>
        <div class="title grow cut"><b>{a.name}</b>{a.label && <span style={{ marginLeft: '8px' }}>{a.label}</span>}{roomy && !finding && <span style={{ marginLeft: '14px', color: 'var(--ink2)' }}>{hostOf(a.address)}</span>}</div>
        {finding && live && <FindBar a={a} result={result} close={endFind} />}
        {live && a.keys !== null && <button class={a.keys ? 'has_' : ''} aria-label={safe.v.state === 'locked' ? 'Unlock passwords' : a.keys ? 'Sign in with a kept password' : 'Passwords for this page'} title={`${safe.v.state === 'locked' ? 'Unlock passwords' : a.keys ? 'Sign in with a kept password' : 'Passwords'} (${keysFor('key')})`} onClick={() => safe.key(a.id)}><Icon name="key" /></button>}
        <button aria-label={split ? 'Close this side' : 'Split view'} title={split ? 'Close this side' : 'Split view'} onClick={() => (split ? void act('closeSide', side) : startSplit())}><Icon name={split ? 'close' : 'split'} /></button>
        <button aria-label={`Settings of ${full(a)}`} title="App settings" onClick={settings}><Dots /></button>
        {a.loading && live && <span class="busy" />}
      </div>}
      {ask && <AskBar key={ask.site} ask={ask} locked={safe.v.state !== 'open'} unlock={(user) => safe.unlock(a.id, user)} />}
      {dev && live && <DevBar a={a} size={size} scale={scale} set={(s) => dev.size(a.id, s)} shot={dev.shot} />}
      <div class="hole" ref={hole}>
        {live && size ? <div class="device" data-page={a.id} data-size={`${size.w} ${size.h}`} style={{ width: `${Math.floor(size.w * scale)}px`, height: `${Math.floor(size.h * scale)}px` }} /> : live ? <div class="fill" data-page={a.id} /> : away ? (
          <div class="says"><h2>{full(a)} can wait</h2><p>You chose to have it out of sight while you focus. What it sends you is in Notifications afterwards.</p><button class="main" onClick={() => void act('focus', false)}>End focus mode</button></div>
        ) : (
          <div class="says">
            {a.failed ? <h2>{a.name} can’t be shown</h2> : <><span style={{ color: 'var(--accentInk)' }}><Moon size={72} /></span><h2>{full(a)} is asleep</h2></>}
            <p>{a.failed ?? 'Its page is closed to free memory. You stay signed in, but it can’t notify you until you wake it.'}</p>
            <button class="main" onClick={() => void act(a.failed ? 'reload' : 'wake', a.id)}>{a.failed ? 'Try again' : `Wake ${a.name}`}</button>
          </div>
        )}
      </div>
    </section>
  );
}

export function Panes({ dev, safe, w, focusing, down, bar, finding, result, endFind, dragging, startSplit, settings }: { dev: Dev | null; safe: Safe; w: WorkspaceView; focusing: boolean; down: boolean; bar: boolean; finding: string | null; result: FindResult | null; endFind: () => void; dragging: (on: boolean) => void; startSplit: () => void; settings: (id: string) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);
  const ends = useRef<(() => void) | null>(null);
  useEffect(() => () => ends.current?.(), []);
  const one = w.apps.find((a) => a.id === w.open);
  const two = w.apps.find((a) => a.id === w.second);
  if (!one) return null;
  const ratio = drag ?? w.ratio;

  const start = (e: PointerEvent) => {
    const handle = e.currentTarget as HTMLElement;
    const area = box.current!.getBoundingClientRect();
    handle.setPointerCapture(e.pointerId);
    dragging(true);
    let last = ratio;
    const move = (x: PointerEvent) => {
      const part = down ? (x.clientY - area.top) / (area.height - 10) : (x.clientX - area.left) / (area.width - 10);
      last = Math.max(RATIO.min, Math.min(RATIO.max, part * 100));
      setDrag(last);
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.removeEventListener('lostpointercapture', end);
      ends.current = null;
      dragging(false);
      void act('ratio', last).then(() => setDrag(null));
    };
    ends.current = end;
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('lostpointercapture', end);
  };
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[e.key];
    if (!by) return;
    e.preventDefault();
    void act('ratio', w.ratio + by);
  };
  const pane = (a: AppView, side: 0 | 1, grow: number) => <Pane key={side} dev={dev} safe={safe} a={a} side={side} grow={grow} away={focusing && a.away} split={Boolean(two)} focus={Boolean(two) && w.side === side} roomy={!two && !down} bar={bar || Boolean(dev) || Boolean(two) || finding === a.id} finding={finding === a.id} result={result} endFind={endFind} startSplit={startSplit} settings={() => settings(a.id)} />;
  return (
    <main ref={box} class={down ? 'down' : ''}>
      {pane(one, 0, two ? ratio : 1)}
      {two && <button class="divider" role="separator" aria-orientation={down ? 'horizontal' : 'vertical'} aria-valuenow={Math.round(ratio)} aria-valuemin={RATIO.min} aria-valuemax={RATIO.max} aria-label="Resize the split. Use the arrow keys" onPointerDown={start} onKeyDown={nudge}><span /></button>}
      {two && pane(two, 1, 100 - ratio)}
    </main>
  );
}
