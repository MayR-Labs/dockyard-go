// The tools that are screens of the window. Each is a page of its own, and lies over the hole that is left for it here

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { MANY, type Pin, pinOf, PINS, type RoomId } from '../shared/model.ts';
import type { ToolView } from '../shared/view.ts';
import { Drawing } from './art.tsx';
import { act, Float, Icon, type Item, Menu, type Point } from './parts.tsx';

/** What the one more is called */
const MORE: Partial<Record<RoomId, string>> = { pdf: 'Another PDF', image: 'More pictures', data: 'Another file', seo: 'Another page', preview: 'Another page' };
const EMPTY: Partial<Record<RoomId, string>> = { pdf: 'New PDF', image: 'Pictures', data: 'New file', seo: 'Audit', preview: 'Preview' };

export const nameOf = (t: ToolView, all: ToolView[]): string => {
  if (t.title) return t.title;
  const usual = EMPTY[t.room] ?? PINS[pinOf(t.room)];
  const same = all.filter((x) => x.room === t.room && !x.title);
  return same.length > 1 ? `${usual} ${same.indexOf(t) + 1}` : usual;
};

interface Shown { t: ToolView; tools: ToolView[]; show: (id: string) => void; shut: (t: ToolView) => void }
/** Its name, what is open in it, and what closes it */
function ToolBar({ t, tools, show, shut, children }: Shown & { children?: ComponentChildren }) {
  const here = tools.filter((x) => x.room === t.room && !x.own);
  const name = PINS[pinOf(t.room)];
  const many = MANY.includes(t.room);
  return (
    <div class="bar top">
      <span class="what_"><Drawing of={pinOf(t.room)} size={24} /><b>{name}</b></span>
      <div class="files_" role="group" aria-label={`Open in ${name}`}>
        {many && here.map((x) => (
          <span key={x.id} class={`file_ ${x === t ? 'on' : ''}`} onAuxClick={(e) => { if (e.button === 1) shut(x); }}>
            <button class="open_" aria-current={x === t} title={nameOf(x, here)} onClick={() => show(x.id)}><span class="cut">{nameOf(x, here)}</span>{x.dirty && <i class="dirty_" title="Not saved yet" />}</button>
            {here.length > 1 && <button class="shut_" aria-label={`Close ${nameOf(x, here)}`} onClick={() => shut(x)}><Icon name="close" /></button>}
          </span>
        ))}
        {many && <button class="more_" aria-label={MORE[t.room]} title={MORE[t.room]} onClick={() => void act('openTool', t.room, true)}>+</button>}
      </div>
      {children}
      <button aria-label="Open in a window of its own" title="Open in a window of its own" onClick={() => void act('toolApart', t.id)}><Icon name="out" /></button>
      <button aria-label={`Close ${name}`} title={`Close ${name}`} onClick={() => shut(t)}><Icon name="close" /></button>
    </div>
  );
}

export const ToolPane = (p: Shown) => (
  <section class="pane tool_" style={{ flex: 1 }} aria-label={PINS[pinOf(p.t.room)]}>
    <ToolBar {...p} />
    <div class="hole" data-page={p.t.id} />
  </section>
);

/** As large as the window lets it, until Dockyard ends */
let large = false;
/** One that floats over the page it is about. A click beside it puts it away, and it stays open */
export function ToolFloat({ away, moved, ...p }: Shown & { away: () => void; moved: () => void }) {
  const [big, setBig] = useState(large);
  const name = PINS[pinOf(p.t.room)];
  return (
    <Float name={name} width={big ? 4000 : 1000} height={big ? 4000 : 720} close={away} moved={moved}>
      <ToolBar {...p}><button aria-label={big ? 'Make it smaller' : 'Make it larger'} title={big ? 'Make it smaller' : 'Make it larger'} aria-pressed={big} onClick={() => { large = !big; setBig(large); }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={big ? 'M8 3.500V8H3.500M10 14.500V10h4.500M8 8 3 3M10 10l5 5' : 'M10.500 3H15v4.500M7.500 15H3v-4.500M15 3l-5 5M3 15l5-5'} /></svg></button></ToolBar>
      <div class="hole" data-page={p.t.id} />
    </Float>
  );
}

/** A right-click on a tool of the bar that is open */
export function ToolMenu({ pin, tools, at, close, show, shut, bar, own }: { /** It has a screen here, and no page */ own: { /** Null: it is in sight anyway */ show: (() => void) | null; shut: () => void; lock: (() => void) | null } | null; pin: Pin; tools: ToolView[]; at: Point; close: () => void; show: (id: string) => void; shut: (t: ToolView) => void; bar: () => void }) {
  const mine = tools.filter((t) => pinOf(t.room) === pin);
  const last = mine.toSorted((a, b) => b.used - a.used)[0];
  const items: Item[] = own ? [...(own.show ? [{ name: 'Show it', run: own.show }] : []), ...(own.lock ? [{ name: 'Lock them now', run: own.lock }] : []), { name: 'Close it', run: own.shut }, null, { name: 'Change the top bar', run: bar, keep: true }] : [
    ...mine.map((t): Item => ({ name: mine.length > 1 ? nameOf(t, mine) : 'Show it', run: () => show(t.id), ...(t.own ? { note: 'Own window' } : {}) })),
    null,
    ...(last ? [last.own ? { name: 'Bring it back into this window', run: () => void act('toolBack', last.id) } : { name: 'Open in a window of its own', run: () => void act('toolApart', last.id) }] : []),
    { name: mine.length > 1 ? `Close all ${mine.length}` : 'Close it', run: () => { for (const t of mine) shut(t); } },
    null,
    { name: 'Change the top bar', run: bar, keep: true },
  ];
  return <Menu name={PINS[pin]} title={<b>{PINS[pin]}</b>} at={at} items={items} close={close} />;
}
