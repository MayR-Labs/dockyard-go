import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Glyph } from '../pdf/room.tsx';
import { lanes } from '../shared/events.ts';
import { clock, DAY, daysFrom, ICONS, isOn, longDay, monday, monthOf, plus, sameDay, shortDay, spanText, startOf, type Thing, weekDay } from './parts.tsx';

export interface Does { things: Thing[]; day: number; now: number; h24: boolean; pick: (day: number) => void; open: (x: Thing) => void; /** A new one, at a time or on a whole day */ write: (at: number, all: boolean) => void; tick: (id: string) => void; look: (day: number) => void }
const tint = (x: Thing): CSSProperties => ({ '--c': x.color || 'var(--fill)' }) as CSSProperties;

/** One of them, small: in a month, among whole days, or in the list */
export function Chip({ x, h24, open, tick, day, children }: { x: Thing; h24: boolean; open: (x: Thing) => void; tick: (id: string) => void; day?: number; children?: ComponentChildren }) {
  const time = x.all ? '' : day !== undefined && x.from < day ? '' : clock(x.from, h24);
  if (x.kind === 'task') return <label class={`ev-c task-c ${x.done ? 'done-c' : ''}`} title={x.title}><input type="checkbox" checked={x.done ?? false} aria-label={`${x.title}, task in ${x.where}, ${clock(x.from, h24)}`} onChange={() => tick(x.task!)} /><span class="cut_">{time && <i>{time}</i>}{x.title}</span>{children}</label>;
  return <button type="button" class={`ev-c ${x.all ? 'all-c' : ''} ${x.still ? 'still-c' : ''}`} style={tint(x)} title={x.title} aria-label={`${x.title}, ${spanText(x, h24)}${x.where ? `, ${x.where}` : ''}`} onClick={(e) => { e.stopPropagation(); open(x); }}>{!x.all && <u />}<span class="cut_">{time && <i>{time}</i>}{x.title}</span>{children}</button>;
}

/** The arrows go from day to day, in all views that have days beside each other */
const arrows = (day: number, pick: (d: number) => void, down = 7) => (e: KeyboardEvent) => {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -down, ArrowDown: down }[e.key];
  if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  const to = plus(day, by);
  pick(to);
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`.view-c [data-day="${to}"]`)?.focus());
};

const ROW = 24;
export function Month({ things, day, now, h24, pick, open, write, tick, look }: Does) {
  const first = monday(monthOf(day));
  const all = daysFrom(first, 42);
  const weeks = monthOf(all[35]!) === monthOf(day) ? 6 : 5;
  const box = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(3);
  useLayoutEffect(() => {
    const el = box.current!;
    const see = () => setFits(Math.max(1, Math.floor((el.clientHeight / weeks - 38) / ROW)));
    see();
    const o = new ResizeObserver(see);
    o.observe(el);
    return () => o.disconnect();
  }, [weeks]);
  return (
    <div class="month-c view-c">
      <div class="heads-c" aria-hidden="true">{all.slice(0, 7).map((d) => <span key={d}>{weekDay(d)}</span>)}</div>
      <div class="cells-c" ref={box} role="group" aria-label="Days" style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }} onKeyDown={arrows(day, pick)}>
        {all.slice(0, weeks * 7).map((d) => {
          const on = things.filter((x) => isOn(x, d));
          const shown = on.length > fits ? on.slice(0, Math.max(0, fits - 1)) : on;
          return (
            <div key={d} class={`${monthOf(d) === monthOf(day) ? '' : 'other-c'} ${sameDay(d, now) ? 'today-c' : ''} ${d === day ? 'on-c' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) { pick(d); write(d, true); } }}>
              <button type="button" class="num-c" data-day={d} tabIndex={d === day ? 0 : -1} aria-current={sameDay(d, now) ? 'date' : undefined} aria-label={`${longDay(d)}${on.length ? `, ${on.length} on it` : ''}`} onFocus={() => { if (d !== day) pick(d); }} onClick={() => look(d)}>{new Date(d).getDate()}</button>
              {shown.map((x) => <Chip key={x.key} x={x} h24={h24} open={open} tick={tick} day={d} />)}
              {on.length > shown.length && <button type="button" class="more-c" aria-label={`${on.length - shown.length} more on ${longDay(d)}`} onClick={() => look(d)}>{on.length - shown.length} more</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const HOUR = 52;
/** One day, or some beside each other, with their hours */
export function Days({ things, day, now, h24, pick, open, write, tick, look, days }: Does & { days: number[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const early = Math.min(...things.filter((x) => !x.all && x.from >= days[0]!).map((x) => new Date(x.from).getHours()), 8); box.current!.scrollTop = Math.max(0, (days.some((d) => sameDay(d, now)) ? Math.min(early, new Date(now).getHours() - 1) : early) * HOUR - 14); }, [days[0], days.length]);
  const whole = things.filter((x) => x.all || x.to - x.from >= DAY);
  const rest = things.filter((x) => !whole.includes(x));
  const at = (t: number) => { const d = new Date(t); return ((d.getHours() * 60 + d.getMinutes()) / 60) * HOUR; };
  const cols = { gridTemplateColumns: `58px repeat(${days.length}, minmax(0, 1fr))` };
  return (
    <div class="days-c view-c" onKeyDown={(e) => { if ((e.target as HTMLElement).dataset.day) arrows(day, pick, 7)(e); }}>
      <div class="tops-c" style={cols}><span />{days.map((d) => <button key={d} type="button" class={`${sameDay(d, now) ? 'today-c' : ''} ${d === day ? 'on-c' : ''}`} data-day={d} tabIndex={d === day ? 0 : -1} aria-label={longDay(d)} onClick={() => look(d)}><small>{weekDay(d)}</small><b>{new Date(d).getDate()}</b></button>)}</div>
      <div class="whole-c" style={cols}><small>All day</small>{days.map((d) => <div key={d} onClick={(e) => { if (e.target === e.currentTarget) write(d, true); }}>{whole.filter((x) => isOn(x, d)).map((x) => <Chip key={x.key} x={x} h24={h24} open={open} tick={tick} day={d} />)}</div>)}</div>
      <div class="scroll-c" ref={box} tabIndex={-1}>
        <div class="grid-c" style={{ ...cols, height: `${24 * HOUR}px`, '--hour': `${HOUR}px` } as CSSProperties}>
          <div class="hours-c" aria-hidden="true">{Array.from({ length: 23 }, (_, i) => <small key={i} style={{ top: `${(i + 1) * HOUR}px` }}>{h24 ? `${String(i + 1).padStart(2, '0')}:00` : `${(i + 1) % 12 || 12} ${i + 1 < 12 ? 'am' : 'pm'}`}</small>)}</div>
          {days.map((d) => {
            const end = plus(d, 1);
            const on = rest.filter((x) => isOn(x, d)).map((x) => ({ x, from: Math.max(x.from, d), to: Math.min(x.to, end) }));
            return (
              <div key={d} class="col-c" aria-label={longDay(d)} role="group" onClick={(e) => { if (e.target !== e.currentTarget) return; const y = e.clientY - e.currentTarget.getBoundingClientRect().top; const half = Math.min(47, Math.floor((y / HOUR) * 2)); const t = new Date(d); t.setHours(Math.floor(half / 2), (half % 2) * 30); write(t.getTime(), false); }}>
                {sameDay(d, now) && <div class="now-c" style={{ top: `${at(now)}px` }} />}
                {lanes(on).map(({ x: { x, from, to }, lane, of }) => {
                  const tall = Math.max(22, (to >= end ? 24 * HOUR : at(to)) - at(from) - 2);
                  const style = { ...tint(x), top: `${at(from)}px`, height: `${tall}px`, left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 5px)` } as CSSProperties;
                  return x.kind === 'task' ? <div key={x.key} class="at-c" style={style}><Chip x={x} h24={h24} open={open} tick={tick} /></div>
                    : <button key={x.key} type="button" class={`block-c ${x.still ? 'still-c' : ''} ${tall < 40 ? 'low-c' : ''}`} style={style} title={x.title} aria-label={`${x.title}, ${spanText(x, h24)}${x.where ? `, ${x.where}` : ''}`} onClick={() => open(x)}><b>{x.title}</b><small>{clock(x.from, h24)}{tall > 62 && x.where ? <><br />{x.where}</> : ''}</small></button>;
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** What comes, one day below the other */
export function List({ things, day, now, h24, open, tick, write, until, more }: Does & { until: number; more: () => void }) {
  const days: number[] = [];
  for (let d = startOf(day); d < until; d = plus(d, 1)) if (things.some((x) => isOn(x, d))) days.push(d);
  return (
    <div class="list-c view-c">
      {days.map((d) => (
        <section key={d} aria-label={longDay(d)}>
          <h2 class={sameDay(d, now) ? 'today-c' : ''}>{sameDay(d, now) ? 'Today' : sameDay(d, plus(startOf(now), 1)) ? 'Tomorrow' : longDay(d)}{new Date(d).getFullYear() === new Date(now).getFullYear() ? '' : ` ${new Date(d).getFullYear()}`}</h2>
          <ul>{things.filter((x) => isOn(x, d)).map((x) => <li key={x.key} class={!x.all && x.kind !== 'task' && x.to < now ? 'over-c' : ''}>
            {x.kind === 'task' ? <label class={`line-c ${x.done ? 'done-c' : ''}`}><span>{clock(x.from, h24)}</span><input type="checkbox" checked={x.done ?? false} aria-label={`${x.title}, task in ${x.where}`} onChange={() => tick(x.task!)} /><div><b>{x.title}</b><small>Task in {x.where}</small></div></label>
              : <button type="button" class="line-c" style={tint(x)} onClick={() => open(x)}><span>{x.all ? 'All day' : x.from < d ? 'Goes on' : clock(x.from, h24)}</span><u /><div><b>{x.title}</b>{(x.where || !x.all) && <small>{[x.all ? '' : spanText(x, h24), x.where].filter(Boolean).join(', ')}</small>}</div></button>}
          </li>)}</ul>
        </section>
      ))}
      {!days.length && <p class="empty-c">Nothing from {shortDay(day)} to {shortDay(plus(until, -1))}.</p>}
      <div class="row"><button type="button" class="calm soft_" onClick={more}>Look further ahead</button>{!days.length && <button type="button" class="calm soft_" onClick={() => write(day, false)}><Glyph d={ICONS.calendar} />New event</button>}</div>
    </div>
  );
}

/** The month at the side, to go to a day */
export function Small({ day, now, pick, busy }: { day: number; now: number; pick: (d: number) => void; busy: (d: number) => boolean }) {
  const [month, setMonth] = useState(() => monthOf(day));
  useEffect(() => setMonth(monthOf(day)), [monthOf(day)]);
  const go = (n: number) => { const d = new Date(month); setMonth(new Date(d.getFullYear(), d.getMonth() + n, 1).getTime()); };
  return (
    <div class="small-c">
      <div class="row"><b aria-live="polite">{new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(month)}</b><button type="button" class="icon" aria-label="The month before" onClick={() => go(-1)}><Glyph d={ICONS.left} size={16} /></button><button type="button" class="icon" aria-label="The month after" onClick={() => go(1)}><Glyph d={ICONS.right} size={16} /></button></div>
      <div>{daysFrom(monday(month), 42).map((d) => <button key={d} type="button" tabIndex={-1} class={`${monthOf(d) === month ? '' : 'other-c'} ${sameDay(d, now) ? 'today-c' : ''} ${d === day ? 'on-c' : ''}`} aria-label={longDay(d)} aria-pressed={d === day} onClick={() => pick(d)}>{new Date(d).getDate()}{busy(d) && <i />}</button>)}</div>
    </div>
  );
}
