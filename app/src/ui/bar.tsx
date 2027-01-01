import type { KeyId } from '../shared/keys.ts';
import { FADES, LEAVES } from '../shared/bar.ts';
import { type Pin, PINS, type Tool, toolOf, TOOLS, USUAL_PINS } from '../shared/model.ts';
import type { View } from '../shared/view.ts';
import { Drawing } from './art.tsx';
import { act, Icon, keysFor, Panel, type Point, Switch } from './parts.tsx';
import { put as putBefore, useSort } from './sort.ts';
import { CountPill } from './count.tsx';
import { Pill } from './timer.tsx';

const KEY: Partial<Record<Pin, KeyId>> = { home: 'home', tabs: 'address', timer: 'timer', count: 'count', tasks: 'tasks', jots: 'jots', typing: 'typing', games: 'games', notifications: 'notifications', shot: 'shot', print: 'print', calc: 'calc', focus: 'focus', catalogue: 'catalogue', layout: 'layout', theme: 'theme' };
const put = (pins: Pin[]) => void act('look', { pins });
/** The ones whose tool isn't put away */
export const inUse = (pins: Pin[], off: Tool[]) => pins.filter((p) => { const t = toolOf(p); return !t || !off.includes(t); });
const moved = (pins: Pin[], p: Pin, to: number) => pins.filter((x) => x !== p).toSpliced(Math.max(0, to), 0, p);

/** What the person has in the bar. It can be dragged to another place there, and a right-click changes it. */
export function Pins({ v, room, on, aloft, open, run, change, menu, shut }: { v: View; /** How many fit */ room: number; on: Pin | null; /** Small windows over the apps */ aloft: Pin[]; /** The tools that are open. They are here until somebody closes them, also if they aren't in the bar */ open: Pin[]; run: (p: Pin) => void; change: (at: Point) => void; menu: (p: Pin, at: Point) => void; shut: (p: Pin) => void }) {
  const { pins } = v.profile.look;
  const mine = inUse(pins, v.off);
  // What is open is always in sight, so it takes the place of the last ones if there is no room
  const shown = mine.filter((p) => open.includes(p) || mine.filter((x) => !open.includes(x)).indexOf(p) < room - open.length);
  const guests = open.filter((p) => !shown.includes(p));
  const side = v.profile.look.hidden ? null : v.profile.look.list;
  const line = (p: Pin) => {
    const news = p === 'notifications' && v.notes.length > 0 && !v.dnd;
    const name = p === 'notifications' ? `Notifications${v.dnd ? ', do not disturb is on' : news ? `, ${v.notes.length} new` : ''}` : PINS[p];
    const pressed = p === 'focus' ? v.focusing : p === on || aloft.includes(p);
    const active = open.includes(p);
    const days = v.idle[p] ?? 0;
    const faded = !active && days >= FADES;
    const more = active ? ', open' : faded ? `, not used for ${days} days. It leaves the bar after ${LEAVES}` : '';
    return (
      <button class={`icon ${pressed ? 'on' : ''} ${active ? 'live_' : ''} ${faded ? 'faded_' : ''}`} aria-label={`${name}${active ? ', open' : ''}`} aria-pressed={p === 'focus' ? v.focusing : undefined} title={`${PINS[p]}${KEY[p] ? ` ${keysFor(KEY[p])}` : ''}${more}`} onClick={() => run(p)}
        onAuxClick={(e) => { if (active && e.button === 1) shut(p); }} onContextMenu={(e) => { if (!active) return; e.preventDefault(); e.stopPropagation(); menu(p, { x: e.clientX, y: 58 }); }}>
        <Drawing of={p} size={27} side={side} off={p === 'notifications' && v.dnd} />{news && <span class="dot" />}
      </button>
    );
  };
  const { box, grab } = useSort<HTMLDivElement>({ flat: true, items: shown, drop: (p, before) => put([...(putBefore(shown, p, before) as Pin[]), ...pins.filter((x) => !shown.includes(x))]) });
  return (
    <div ref={box} class="pins" onContextMenu={(e) => { e.stopPropagation(); change({ x: e.clientX, y: 58 }); }}>
      {/* The time of a round is there while one runs, also for those who have put its button away */}
      {!shown.includes('timer') && (v.timer || v.focusing) && <Pill v={v} open={() => run('timer')} />}
      {!shown.includes('count') && v.count && <CountPill v={v} open={() => run('count')} />}
      {shown.map((p) => (
        <span key={p} {...grab(p)} class={(p === 'timer' || p === 'count') && (v.idle[p] ?? 0) >= FADES ? 'faded_' : ''}>
          {p === 'timer' ? <Pill v={v} open={() => run('timer')} /> : p === 'count' ? <CountPill v={v} open={() => run('count')} /> : line(p)}
        </span>
      ))}
      {guests.length > 0 && <>{shown.length > 0 && <span class="between" aria-hidden="true" />}{guests.map((p) => <span key={p}>{line(p)}</span>)}</>}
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
            <span class="hold" aria-hidden="true" /><Drawing of={p} size={28} side={v.profile.look.list} /><b class="grow">{PINS[p]}</b>
            <button class="take" aria-label={`Move ${PINS[p]} to the left`} disabled={!i} onClick={() => step(p, -1)}><Icon name="up" /></button>
            <button class="take" aria-label={`Move ${PINS[p]} to the right`} disabled={i === pins.length - 1} onClick={() => step(p, 1)}><Icon name="down" /></button>
            <button class="take" aria-label={`Take ${PINS[p]} out of the bar`} title="Take it out" onClick={() => put(pins.filter((x) => x !== p))}><Icon name="close" /></button>
          </li>
        ))}
      </ul>
      {rest.length > 0 && <><h3>More to put there</h3><div class="addpins">{rest.map((p) => <button key={p} aria-label={`Put ${PINS[p]} in the bar`} onClick={() => put([...pins, p])}><Drawing of={p} size={26} side={v.profile.look.list} />{PINS[p]}</button>)}</div></>}
      <Switch title="Let it put itself in order" text={`What you haven’t used for ${FADES} days fades, and after ${LEAVES} it leaves the bar. Only days on which you use Dockyard count.`} on={v.profile.look.tidy} set={(tidy) => void act('look', { tidy })} />
      <div class="row end"><button class="calm" disabled={same} onClick={() => put([...USUAL_PINS])}>Back to how it was at first</button></div>
      <h2 style={{ marginTop: '18px' }}>Tools</h2>
      <p class="lead">Turn off what you don’t use, and it is out of the way everywhere. What is in it stays.</p>
      {(Object.keys(TOOLS) as Tool[]).map((t) => { const on = !v.off.includes(t); return <button key={t} class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => void act('tool', t, !on)}><span><b>{TOOLS[t]}</b></span><span class="knob" /></button>; })}
    </Panel>
  );
}
