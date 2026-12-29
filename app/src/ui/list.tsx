import { useEffect, useRef, useState } from 'preact/hooks';
import { type Edge, WIDTH, widthFor } from '../shared/model.ts';
import type { AppView, View, WorkspaceView } from '../shared/view.ts';
import { act, full, Moon, type Point, Tile } from './parts.tsx';

const TILE = { small: 24, medium: 32, large: 44 };

/** Follows the pointer from where it went down, until it is let go or Escape puts everything back */
function follow(e: PointerEvent, move: (at: Point) => void, end: (kept: boolean) => void): () => void {
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  const moved = (x: PointerEvent) => move({ x: x.clientX, y: x.clientY });
  const stop = (kept: boolean) => {
    el.removeEventListener('pointermove', moved);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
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
  v: View;
  w: WorkspaceView;
  /** The catalogue is in front, so no app is */
  catalogue: boolean;
  narrow: boolean;
  open: (id: string) => void;
  beside: (id: string) => void;
  add: () => void;
  settings: (id: string) => void;
  layout: (at?: Point) => void;
  mayDrop: (e: DragEvent) => void;
  drop: (e: DragEvent, index?: number) => void;
  /** While something is dragged, the window has to be over the pages */
  dragging: (on: boolean) => void;
}

export function AppList({ v, w, catalogue, narrow, open, beside, add, settings, layout, mayDrop, drop, dragging }: Props) {
  const look = v.profile.look;
  const [to, setTo] = useState<Edge | null>(null);
  const [px, setPx] = useState<number | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const wasMoved = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => () => cancel.current?.(), []);
  useEffect(() => list.current?.querySelector('.app.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), [w.open, w.second, w.side, look.list, look.names, look.size]);

  const flat = look.list === 'top' || look.list === 'bottom';
  const live = px === null ? look : { ...look, ...widthFor(px) };
  const names = live.names && (flat || !narrow);
  const tile = TILE[look.size];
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
      if (kept && side && side !== look.list) void act('look', { list: side });
    });
  };
  const resize = (e: PointerEvent) => {
    if (e.button !== 0) return;
    let last: number | null = null;
    dragging(true);
    cancel.current = follow(e, ({ x }) => {
      last = look.list === 'left' ? x : window.innerWidth - x;
      setPx(last);
    }, (kept) => {
      cancel.current = null;
      dragging(false);
      if (kept && last !== null) void act('look', widthFor(last)).then(() => setPx(null));
      else setPx(null);
    });
  };
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const wider = look.list === 'left' ? by > 0 : by < 0;
    if (!look.names) return void (wider && act('look', { names: true, width: WIDTH.min }));
    void act('look', look.width <= WIDTH.min && !wider ? { names: false } : { width: look.width + (wider ? 20 : -20) });
  };
  const reorder = (e: KeyboardEvent, i: number, id: string) => {
    const by = e.altKey ? ({ [flat ? 'ArrowLeft' : 'ArrowUp']: -1, [flat ? 'ArrowRight' : 'ArrowDown']: 1 }[e.key] ?? 0) : 0;
    if (!by || i + by < 0 || i + by >= w.apps.length) return;
    e.preventDefault();
    void act('moveApp', id, w.id, i + by);
  };
  const empty = (e: Event) => !(e.target as HTMLElement).closest('.app, .idle');

  return (
    <nav class={`apps ${look.list} ${flat ? 'flat' : ''} ${names ? '' : 'bare'} ${look.size}`} aria-label="Apps" style={flat || !names ? {} : { width: `${live.width}px` }}
      onContextMenu={(e) => { if (empty(e)) layout({ x: e.clientX, y: e.clientY }); }}>
      <div ref={list} class="list" onDragOver={mayDrop} onDrop={(e) => drop(e)} onPointerDown={(e) => { if (empty(e)) move(e); }}
        onWheel={(e) => { if (flat && !e.deltaX) e.currentTarget.scrollLeft += e.deltaY; }}>
        {w.apps.map((a: AppView, i) => {
          const on = !catalogue && (a.id === w.open || a.id === w.second);
          const tip = `${full(a)}${a.awake ? '' : ', asleep'}${a.badge ? `, ${a.badge} new` : ''}`;
          return (
            <button key={a.id} class={`app ${on ? 'on' : ''}`} aria-label={tip} aria-current={on} title={names ? '' : tip} draggable onDragStart={(e) => e.dataTransfer?.setData('dockyard/app', a.id)} onDragOver={mayDrop} onDrop={(e) => { e.stopPropagation(); drop(e, i); }} onKeyDown={(e) => reorder(e, i, a.id)}
              onClick={(e) => (e.metaKey || e.ctrlKey ? beside(a.id) : open(a.id))} onContextMenu={() => settings(a.id)}>
              <Tile app={a} size={tile} />
              {names && <span class="grow"><span class="name cut">{a.name}</span>{a.label && <span class="sub cut">{a.label}</span>}</span>}
              {names && !a.awake && <Moon />}
              {a.badge > 0 && <span class="badge">{a.badge > 999 ? '999+' : a.badge}</span>}
            </button>
          );
        })}
        <button class={`app ${catalogue ? 'on' : ''}`} aria-label="Add an app" title={names ? '' : 'Add an app'} onClick={add}><span class="plus" aria-hidden="true" style={{ width: `${tile}px`, height: `${tile}px` }}>+</span>{names && <span class="name">Add an app</span>}</button>
      </div>
      <div class="foot">
        {names && look.count && w.apps.length > 0 && !(flat && narrow) && <><div class="count">{awake} awake, {w.apps.length - awake} asleep</div><button class="idle" onClick={() => void act('sleepIdle')}>Sleep apps not in view</button></>}
        <button class="grip" aria-label="Layout of the app list" title="Drag to move the list, click for its layout" onPointerDown={move} onClick={(e) => { if (wasMoved.current) wasMoved.current = false; else layout(e.detail ? { x: e.clientX, y: e.clientY } : undefined); }}>
          <svg aria-hidden="true" width="18" height="10" viewBox="0 0 18 10" fill="currentColor">{[3, 9, 15].flatMap((x) => [2, 8].map((y) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.6" />))}</svg>
        </button>
      </div>
      {!flat && !narrow && <button class="resize" role="separator" aria-orientation="vertical" aria-valuenow={names ? live.width : 0} aria-valuemin={0} aria-valuemax={WIDTH.max} aria-label="Resize the app list. Use the arrow keys" title="Drag to resize, double-click for only icons" onPointerDown={resize} onKeyDown={nudge} onDblClick={() => void act('look', { names: !look.names })} />}
      {to && <div class="zones" aria-hidden="true">{(['left', 'right', 'top', 'bottom'] as const).map((e) => <span key={e} class={`zone ${e} ${e === to ? 'on' : ''}`} />)}</div>}
    </nav>
  );
}
