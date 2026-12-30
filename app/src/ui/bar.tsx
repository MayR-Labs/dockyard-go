import type { ComponentChildren } from 'preact';
import type { KeyId } from '../shared/keys.ts';
import { type Edge, type Pin, PINS, type Tool, toolOf, TOOLS, USUAL_PINS } from '../shared/model.ts';
import type { View } from '../shared/view.ts';
import { act, Icon, keysFor, Panel, type Point } from './parts.tsx';
import { put as putBefore, useSort } from './sort.ts';
import { Pill } from './timer.tsx';

const LIST: Record<Edge | 'none', string> = { left: 'M7.5 3.5v13', right: 'M12.5 3.5v13', top: 'M2.5 8h15', bottom: 'M2.5 12h15', none: '' };
const DRAWN: Record<Pin, ComponentChildren> = {
  home: <path d="M3.200 9.300 10 3.500l6.800 5.800M5 8v8.500h10V8" />,
  timer: <><circle cx="10" cy="11.200" r="6.300" /><path d="M10 7.800v3.600l2.200 1.500M8 2.400h4" /></>,
  tasks: <path d="m3 5.500 1.600 1.600L7.500 4M3 13.500l1.600 1.600 2.900-3.100M10.500 6H17M10.500 14H17" />,
  jots: <path d="M4.500 3h11v9.500l-4.500 4.500H4.500zM15.500 12.500H11V17M7.500 7h5M7.500 10h3" />,
  typing: <path d="M2.500 5.500h15v9.500h-15zM5.500 8.500h.01M8.500 8.500h.01M11.500 8.500h.01M14.500 8.500h.01M6.500 12h7" />,
  games: <path d="M6.300 5.500h7.400a4 4 0 0 1 3.900 3.300l.7 4.300a2.100 2.100 0 0 1-3.700 1.700L12.700 12.500H7.300l-1.900 2.300a2.100 2.100 0 0 1-3.700-1.700l.7-4.300a4 4 0 0 1 3.900-3.300ZM7 7.500v3M5.500 9h3M13 8.200h.01M14.500 9.800h.01" />,
  notifications: <><path d="M5 8a5 5 0 0 1 10 0c0 4 1.500 5 1.500 5h-13S5 12 5 8Z" /><path d="M8.300 16a2 2 0 0 0 3.400 0" /></>,
  shot: <><path d="M2.500 6h3.300l1.500-2h5.400l1.500 2h3.300v10h-15z" /><circle cx="10" cy="10.700" r="2.900" /></>,
  pdf: <><path d="M5 2.500h7L16 6.500v11H5z" /><path d="M12 2.500v4h4M7.800 13.800l4.600-4.600 1.300 1.300-4.600 4.600H7.800z" /></>,
  print: <><path d="M6 7.500v-5h8v5M6 14H3.500a1 1 0 0 1-1-1V8.500a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H14" /><path d="M6 11.500h8v6H6z" /></>,
  qr: <path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h2.500v2.500H12zM17 12v1M17 16v1h-1M12 17h1M5.500 5.500h.01M14.500 5.500h.01M5.500 14.500h.01" />,
  draw: <path d="M3.500 16.500l1-3.800L13 4.200a2 2 0 0 1 2.800 2.800L7.300 15.500zM11.300 5.900l2.800 2.800M11 16.500h5.500" />,
  ads: <><path d="M10 2.500 16.500 5v4.500c0 4-2.800 6.700-6.500 8-3.700-1.300-6.500-4-6.500-8V5z" /><path d="m7.500 7.500 5 5M12.500 7.500l-5 5" /></>,
  json: <><rect x="2.500" y="3.500" width="15" height="13" rx="2.500" /><path d="M2.500 8h15M8 8v8.500M2.500 12.200h15" /></>,
  seo: <><circle cx="8.500" cy="8.500" r="5.500" /><path d="m12.500 12.500 5 5M6 9.500l2-2 1.300 1.300L11.500 6.500" /></>,
  docs: <><rect x="2" y="4.500" width="16" height="11" rx="2" /><path d="M5 12.500v-5l2.300 2.700 2.300-2.700v5M13.500 7.500v5M11.700 10.800l1.800 1.900 1.800-1.900" /></>,
  fill: <><path d="M11 16.500H4.500a1.500 1.500 0 0 1-1.500-1.500V5a1.500 1.500 0 0 1 1.500-1.500h8.500a1.500 1.500 0 0 1 1.500 1.500v3M6 7h5.500M6 10.500h3" /><path d="m14.500 10.500.9 2.200 2.200.9-2.200.9-.9 2.200-.9-2.200-2.200-.9 2.200-.9z" /></>,
  calc: <><rect x="4" y="2.500" width="12" height="15" rx="2" /><path d="M7 6h6M7.200 10h.01M10 10h.01M12.800 10h.01M7.200 13.500h.01M10 13.500h.01M12.800 13.500h.01" /></>,
  pass: <><circle cx="6.500" cy="13.500" r="3.700" /><path d="m9.200 10.800 7.300-7.300M13 7l2.500 2.500M15.500 4.500 17 6" /></>,
  focus: <><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="2.600" /></>,
  catalogue: <path d="M3.500 3.500h5v5h-5zM11.500 3.500h5v5h-5zM3.500 11.500h5v5h-5zM14 11.500v5M11.500 14h5" />,
  layout: null,
  theme: <><circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" /></>,
};
export const PinIcon = ({ pin, side = 'left', off = false }: { pin: Pin; side?: Edge | null | undefined; off?: boolean }) => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
    {pin === 'layout' ? <><rect x="2.500" y="3.500" width="15" height="13" rx="2" /><path d={LIST[side ?? 'none']} /></> : DRAWN[pin]}
    {off && <path d="m3 3 14 14" />}
  </svg>
);
const KEY: Partial<Record<Pin, KeyId>> = { home: 'home', timer: 'timer', tasks: 'tasks', jots: 'jots', typing: 'typing', games: 'games', notifications: 'notifications', shot: 'shot', print: 'print', calc: 'calc', focus: 'focus', catalogue: 'catalogue', layout: 'layout', theme: 'theme' };
const put = (pins: Pin[]) => void act('look', { pins });
/** The ones whose tool isn't put away */
export const inUse = (pins: Pin[], off: Tool[]) => pins.filter((p) => { const t = toolOf(p); return !t || !off.includes(t); });
const moved = (pins: Pin[], p: Pin, to: number) => pins.filter((x) => x !== p).toSpliced(Math.max(0, to), 0, p);

/** What the person has in the bar. It can be dragged to another place there, and a right-click changes it. */
export function Pins({ v, room, on, run, change }: { v: View; /** How many fit */ room: number; on: Pin | null; run: (p: Pin) => void; change: (at: Point) => void }) {
  const { pins } = v.profile.look;
  const shown = inUse(pins, v.off).slice(0, room);
  const side = v.profile.look.hidden ? null : v.profile.look.list;
  const line = (p: Pin) => {
    const news = p === 'notifications' && v.notes.length > 0 && !v.dnd;
    const name = p === 'notifications' ? `Notifications${v.dnd ? ', do not disturb is on' : news ? `, ${v.notes.length} new` : ''}` : PINS[p];
    const pressed = p === 'focus' ? v.focusing : p === on;
    return (
      <button class={`icon ${pressed ? 'on' : ''}`} aria-label={name} aria-pressed={p === 'focus' ? v.focusing : undefined} title={`${PINS[p]}${KEY[p] ? ` ${keysFor(KEY[p])}` : ''}`} onClick={() => run(p)}>
        <PinIcon pin={p} side={side} off={p === 'notifications' && v.dnd} />{news && <span class="dot" />}
      </button>
    );
  };
  const { box, grab } = useSort<HTMLDivElement>({ flat: true, items: shown, drop: (p, before) => put([...(putBefore(shown, p, before) as Pin[]), ...pins.filter((x) => !shown.includes(x))]) });
  return (
    <div ref={box} class="pins" onContextMenu={(e) => { e.stopPropagation(); change({ x: e.clientX, y: 58 }); }}>
      {/* The time of a round is there while one runs, also for those who have put its button away */}
      {!shown.includes('timer') && (v.timer || v.focusing) && <Pill v={v} open={() => run('timer')} />}
      {shown.map((p) => (
        <span key={p} {...grab(p)}>
          {p === 'timer' ? <Pill v={v} open={() => run('timer')} /> : line(p)}
        </span>
      ))}
    </div>
  );
}

/** Chooses what is in the bar */
export function BarPanel({ v, at, close }: { v: View; at?: Point | undefined; close: () => void }) {
  const pins = inUse(v.profile.look.pins, v.off);
  const { box, grab } = useSort<HTMLUListElement>({ flat: false, items: pins, drop: (p, before) => put(putBefore(pins, p, before) as Pin[]) });
  const rest = inUse((Object.keys(PINS) as Pin[]).filter((p) => !pins.includes(p)), v.off);
  const same = pins.join() === inUse([...USUAL_PINS], v.off).join();
  const step = (p: Pin, by: number) => {
    const to = pins.indexOf(p) + by;
    if (to >= 0 && to < pins.length) put(moved(pins, p, to));
  };
  return (
    <Panel name="Top bar and tools" place="right" at={at} close={close}>
      <h2>Top bar</h2>
      <p class="lead">Drag them into the order you like. What you take out is still under the three dots.</p>
      <ul ref={box} class="pinlist">
        {pins.map((p, i) => (
          <li key={p} data-sort={p} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button')) grab(p).onPointerDown(e); }}>
            <span class="hold" aria-hidden="true" /><PinIcon pin={p} /><b class="grow">{PINS[p]}</b>
            <button class="take" aria-label={`Move ${PINS[p]} to the left`} disabled={!i} onClick={() => step(p, -1)}><Icon name="up" /></button>
            <button class="take" aria-label={`Move ${PINS[p]} to the right`} disabled={i === pins.length - 1} onClick={() => step(p, 1)}><Icon name="down" /></button>
            <button class="take" aria-label={`Take ${PINS[p]} out of the bar`} title="Take it out" onClick={() => put(pins.filter((x) => x !== p))}><Icon name="close" /></button>
          </li>
        ))}
      </ul>
      {rest.length > 0 && <><h3>More to put there</h3><div class="addpins">{rest.map((p) => <button key={p} aria-label={`Put ${PINS[p]} in the bar`} onClick={() => put([...pins, p])}><PinIcon pin={p} />{PINS[p]}</button>)}</div></>}
      <div class="row end"><button class="calm" disabled={same} onClick={() => put([...USUAL_PINS])}>Back to how it was at first</button></div>
      <h2 style={{ marginTop: '18px' }}>Tools</h2>
      <p class="lead">Turn off what you don’t use, and it is out of the way everywhere. What is in it stays.</p>
      {(Object.keys(TOOLS) as Tool[]).map((t) => { const on = !v.off.includes(t); return <button key={t} class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => void act('tool', t, !on)}><span><b>{TOOLS[t]}</b></span><span class="knob" /></button>; })}
    </Panel>
  );
}
