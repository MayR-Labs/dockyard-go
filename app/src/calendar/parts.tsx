import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Book } from '../main/dav.ts';
import type { TimedTask } from '../main/reminders.ts';
import type { AccountView } from '../shared/accounts.ts';
import type { Happening } from '../shared/calendar.ts';
import { type Ev, happens } from '../shared/events.ts';
import { momentOfWall, wallOf } from '../shared/remind.ts';

export interface All { events: Ev[]; accounts: AccountView[]; sync: boolean; tasks: TimedTask[]; links: { n: number; name: string; color: string }[]; h24: boolean; behind: boolean }
export interface Linked { all: (Happening & { link: number })[]; bad: number[] }
type Answer<T> = Promise<T | { error: string }>;
export const w = window as unknown as {
  calendar: {
    load(): Promise<All>; put(kind: 'events', e: unknown): Promise<void>; drop(kind: 'events', id: string | string[]): Promise<All>; bring(e: Ev[]): Answer<All>; save(name: string, text: string): Promise<string>; wanted(): Promise<{ at: number; id: string | null } | null>;
    tick(id: string): Promise<All>; links(from: number, to: number, again?: boolean): Promise<Linked>; link(text: string | null, drop?: number, look?: { name?: string; color?: string }): Answer<All>; call(id: string, look: { name?: string; color?: string }): Promise<All>; look(x: unknown): Answer<Book[]>; add(x: unknown, books: unknown[]): Answer<string>; forget(id: string, drop?: boolean): Promise<All>; again(id?: string, answer?: 'yes' | 'no'): Promise<All>;
  };
  docs: { link(url: string): Promise<void>; on(f: (x: string) => void): void };
};

export type Kind = 'day' | 'week' | 'month' | 'list';
/** Something on a day: an event, a task that has a time, or what is in the calendar of a link */
export interface Thing { key: string; kind: 'event' | 'task' | 'link'; title: string; where: string; from: number; to: number; all: boolean; /** Empty is the colour of Dockyard */ color: string; ev?: Ev; of?: string; done?: boolean; task?: string; /** It can only be looked at */ still?: boolean }

export const DAY = 86_400_000;
export const startOf = (t: number | Date): number => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** So many days on, also when the clocks change in between */
export const plus = (t: number, n: number): number => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
export const plusMonths = (t: number, n: number): number => { const d = new Date(t); const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate(); return new Date(d.getFullYear(), d.getMonth() + n, Math.min(last, d.getDate())).getTime(); };
/** Weeks begin on Monday, as on Home */
export const monday = (t: number): number => plus(t, -((new Date(t).getDay() + 6) % 7));
export const monthOf = (t: number): number => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export const sameDay = (a: number, b: number): boolean => startOf(a) === startOf(b);
export const daysFrom = (t: number, n: number): number[] => Array.from({ length: n }, (_, i) => plus(t, i));

export const clock = (t: number, h24: boolean): string => { const d = new Date(t); const m = String(d.getMinutes()).padStart(2, '0'); return h24 ? `${String(d.getHours()).padStart(2, '0')}:${m}` : `${d.getHours() % 12 || 12}${m === '00' ? '' : `:${m}`} ${d.getHours() < 12 ? 'am' : 'pm'}`; };
const said = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-GB', o); return (t: number) => f.format(t); };
export const longDay = said({ weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = said({ weekday: 'short', day: 'numeric', month: 'short' });
export const fullDay = said({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const monthName = said({ month: 'long', year: 'numeric' });
export const weekDay = said({ weekday: 'short' });
/** “14:00 to 15:00”, “All day”, “Friday 3 May 22:00 to Saturday 4 May 01:00” */
export function spanText(x: Pick<Thing, 'from' | 'to' | 'all'>, h24: boolean, day = false): string {
  const last = x.all ? plus(x.to, -1) : x.to;
  const one = sameDay(x.from, last) || (!x.all && x.to === plus(x.from, 1));
  if (x.all) return one ? (day ? fullDay(x.from) : 'All day') : `${day ? longDay(x.from) : shortDay(x.from)} to ${day ? fullDay(last) : shortDay(last)}`;
  if (one) return `${day ? `${fullDay(x.from)}, ` : ''}${clock(x.from, h24)}${x.to > x.from ? ` to ${clock(x.to, h24)}` : ''}`;
  return `${shortDay(x.from)} ${clock(x.from, h24)} to ${shortDay(x.to)} ${clock(x.to, h24)}`;
}

/** All that is on between two moments, without what is hidden */
export function thingsOf(all: All, linked: Linked | null, a: number, b: number, hidden: ReadonlySet<string>): Thing[] {
  const by = new Map(all.accounts.map((x) => [x.id, x]));
  const out: Thing[] = [];
  for (const ev of all.events) {
    const home = by.get(ev.home);
    if (hidden.has(home ? home.id : 'own')) continue;
    for (const h of happens(ev, a, b)) out.push({ key: `${ev.id} ${h.of}`, kind: 'event', title: h.title, where: h.where, from: h.from, to: h.to, all: h.all, color: ev.color || home?.color || '', ev, of: h.of, ...(home?.way === 'in' ? { still: true } : {}) });
  }
  if (!hidden.has('tasks')) for (const t of all.tasks) { const at = momentOfWall(t.at); if (at >= a && at < b) out.push({ key: `task ${t.id}`, kind: 'task', title: t.text, where: t.where, from: at, to: at, all: false, color: '', done: t.done, task: t.id }); }
  if (linked) linked.all.forEach((h, i) => { if (!hidden.has(`link${h.link}`) && h.from < b && Math.max(h.to, h.from + 1) > a) out.push({ key: `link ${h.link} ${i}`, kind: 'link', title: h.title, where: h.where, from: h.from, to: h.to, all: h.all, color: all.links.find((l) => l.n === h.link)?.color ?? '#6b7a86', still: true }); });
  return out.sort((x, y) => Number(y.all) - Number(x.all) || x.from - y.from || y.to - x.to || x.title.localeCompare(y.title));
}
export const isOn = (x: Pick<Thing, 'from' | 'to'>, day: number): boolean => x.from < plus(day, 1) && Math.max(x.to, x.from + 1) > day;

export const ICONS = {
  calendar: 'M3 4.500h12v10.500H3zM3 8h12M6 2.500v3.500M12 2.500v3.500', map: 'M9 15.500S4 10.800 4 7.200a5 5 0 0 1 10 0C14 10.800 9 15.500 9 15.500ZM9 8.800a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400Z', bell: 'M4.500 12.500V8a4.500 4.500 0 0 1 9 0v4.500l1 1.500h-11zM7.500 15.800h3', again: 'M3.500 8.500a5.500 5.500 0 0 1 9.800-3M14.500 9.500a5.500 5.500 0 0 1-9.800 3M13.500 2.500v3h-3M4.500 15.500v-3h3',
  people: 'M7 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM2.500 14.500c.4-2.500 2-4 4.500-4s4.100 1.500 4.500 4M11.500 3.800a2.400 2.400 0 0 1 0 4.600M13 10.800c1.500.5 2.300 1.800 2.500 3.700', note: 'M4 2.500h10v13H4zM6.500 6h5M6.500 9h5M6.500 12h3', cloud: 'M5.500 14a3.300 3.300 0 0 1-.4-6.600 4.300 4.300 0 0 1 8.200.9A2.900 2.900 0 0 1 13 14z', link: 'M7.500 10.500a2.800 2.800 0 0 0 4 0l2.500-2.500a2.800 2.800 0 0 0-4-4l-.8.8M10.500 7.500a2.800 2.800 0 0 0-4 0L4 10a2.800 2.800 0 0 0 4 4l.8-.8', clock: 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM9 5.500V9l2.500 1.500', left: 'M11 4 6 9l5 5', right: 'm7 4 5 5-5 5', globe: 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM2.500 9h13M9 2.500c2 2 2.800 4 2.800 6.500S11 13.500 9 15.500C7 13.500 6.200 11.500 6.200 9S7 4.500 9 2.500Z', side: 'M2.500 3.500h13v11h-13zM7 3.500v11',
} as const;

/** Over everything else, as the questions are. Escape and a click beside it close it */
export function Sheet({ name, done, children }: { name: string; done: () => void; children: ComponentChildren }) {
  const el = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const d = el.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={el} class="dialog_ sheet-c" aria-label={name} onCancel={(e) => { e.preventDefault(); done(); }} onClick={(e) => { if (e.target === el.current) done(); }}><div>{children}</div></dialog>;
}
export interface Choice { title: string; text: string; options: readonly (readonly [string, string])[]; done: (x: string | null) => void }
export const Choose = ({ q }: { q: Choice }) => <Sheet name={q.title} done={() => q.done(null)}><h2>{q.title}</h2><p>{q.text}</p><div class="picks-c">{q.options.map(([id, name]) => <button key={id} type="button" class="calm soft_" onClick={() => q.done(id)}>{name}</button>)}</div><div class="row"><button type="button" class="calm" onClick={() => q.done(null)}>Cancel</button></div></Sheet>;
export const wallNow = (t: number): string => wallOf(new Date(t));
export const many = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'event' : 'events'}`;
