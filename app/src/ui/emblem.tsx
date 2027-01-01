import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { type Drawn, EMBLEM_COLORS, EMBLEM_GROUPS, emblemOf, EMBLEMS, findEmblems } from '../shared/emblems.ts';
import type { Emblem } from '../shared/model.ts';
import { contrast } from '../shared/theme.ts';
import type { WorkspaceView } from '../shared/view.ts';
import { Colour } from './colour.tsx';
import { act, Panel, type Point } from './parts.tsx';

const Lines = ({ d, size }: { d: string; size: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>;

/** The icon of a workspace, in its colour. Nothing if it has none, or one that only a newer Dockyard can draw */
export function EmblemIcon({ of, size = 24 }: { of: Emblem | null; size?: number }) {
  const x = of && emblemOf(of.name);
  if (!x) return null;
  return <span aria-hidden="true" class="emblem" style={{ width: `${size}px`, height: `${size}px`, borderRadius: `${Math.round(size * 0.29)}px`, background: of.color, color: contrast(of.color, '#ffffff') < 2.6 ? '#1a1d1f' : '#ffffff' }}><Lines d={x.d} size={Math.round(size * 0.66)} /></span>;
}

/** Chooses an icon from a grid that can be searched, and its colour */
export function EmblemField({ value, set }: { value: Emblem | null; set: (to: Emblem | null) => void }) {
  const [q, setQ] = useState('');
  const [color, setColor] = useState<string>(value?.color ?? EMBLEM_COLORS[0][1]);
  const grid = useRef<HTMLDivElement>(null);
  const found = findEmblems(q);
  const pick = (x: Drawn) => set({ name: x.id, color });
  const paint = (c: string) => { setColor(c); if (value) set({ ...value, color: c }); };
  useLayoutEffect(() => { const on = grid.current!.querySelector<HTMLElement>('.on'); if (on) grid.current!.scrollTop = on.offsetTop - grid.current!.clientHeight / 2; }, []);
  /** Tab goes past the grid in one step, and the arrows go through it */
  const entry = found.find((x) => x.id === value?.name) ?? found[0];
  const move = (e: KeyboardEvent) => {
    const all = [...grid.current!.querySelectorAll<HTMLElement>('button')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const [x, y] = [all[i]!.offsetLeft, all[i]!.offsetTop];
    /** The closest in the row above or below. A group may end with a short row */
    const row = (way: number) => {
      const there = all.filter((b) => (b.offsetTop - y) * way > 0);
      const next = there.length && (way > 0 ? there[0]! : there.at(-1)!).offsetTop;
      return there.filter((b) => b.offsetTop === next).sort((a, b) => Math.abs(a.offsetLeft - x) - Math.abs(b.offsetLeft - x))[0];
    };
    const to = { ArrowRight: () => all[i + 1], ArrowLeft: () => all[i - 1], ArrowDown: () => row(1), ArrowUp: () => row(-1), Home: () => all[0], End: () => all.at(-1) }[e.key];
    if (!to) return;
    e.preventDefault();
    to()?.focus();
  };
  const cell = (x: Drawn) => <button key={x.id} type="button" aria-label={x.name} title={x.name} aria-pressed={x.id === value?.name} tabIndex={x === entry ? 0 : -1} class={x.id === value?.name ? 'on' : ''} style={x.id === value?.name ? { background: color, color: contrast(color, '#ffffff') < 2.6 ? '#1a1d1f' : '#ffffff' } : {}} onClick={() => (x.id === value?.name ? set(null) : pick(x))}><Lines d={x.d} size={22} /></button>;
  return (
    <div class="emblems">
      <div class="dots" role="group" aria-label="Colour of the icon">
        {EMBLEM_COLORS.map(([name, c]) => <button key={c} type="button" aria-label={name} title={name} aria-pressed={c === color} class={c === color ? 'on' : ''} style={{ background: c }} onClick={() => paint(c)} />)}
        <Colour name="A colour of your own" value={color} set={paint} />
      </div>
      <input data-first class="field" aria-label="Search the icons" placeholder={`Search ${EMBLEMS.length} icons, such as law or travel`} value={q} spellcheck={false} autocomplete="off" onInput={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing && q.trim() && found[0]) { e.preventDefault(); pick(found[0]); } if (e.key === 'ArrowDown') { e.preventDefault(); grid.current?.querySelector<HTMLElement>('button')?.focus(); } }} />
      <div class="sea_" ref={grid} onKeyDown={move}>
        {q.trim() ? (found.length ? <div class="cells">{found.map(cell)}</div> : <p class="hint" role="status">No icon for that. Try another word, such as money, home or code.</p>)
          : EMBLEM_GROUPS.map((g) => <div key={g} role="group" aria-label={g}><h3>{g}</h3><div class="cells">{found.filter((x) => x.group === g).map(cell)}</div></div>)}
      </div>
    </div>
  );
}

export function EmblemPanel({ w, at, close }: { w: WorkspaceView; at?: Point | undefined; close: () => void }) {
  const set = (to: Emblem | null) => void act('workspaceIcon', w.id, to);
  return (
    <Panel name="Icon of the workspace" place="left icons_" at={at} close={close}>
      <div class="row with_icon"><EmblemIcon of={w.emblem} size={34} /><h2 class="cut">Icon of {w.name}</h2></div>
      <EmblemField value={w.emblem} set={set} />
      <div class="row end"><button class="calm" disabled={!w.emblem} onClick={() => set(null)}>No icon</button><button class="main" onClick={close}>Done</button></div>
    </Panel>
  );
}
