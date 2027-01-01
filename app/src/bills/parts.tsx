// What the screens of a business share

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { type Bill, dayOf } from '../shared/bills.ts';
import { Field, Glyph } from '../pdf/room.tsx';
import type { Shop, ShopKind } from '../shared/shop.ts';

export const today = () => dayOf(new Date());
const MONEY = ['USD', 'EUR', 'GBP', 'NGN', 'GHS', 'KES', 'ZAR', 'CAD', 'AUD', 'AED', 'INR', 'XOF'];
const CURRENCIES = [...MONEY, ...Intl.supportedValuesOf('currency').filter((c) => !MONEY.includes(c))];
const naming = new Intl.DisplayNames('en', { type: 'currency' });
export const Currency = ({ value, set, label = 'Currency' }: { value: string; set: (c: string) => void; label?: string }) => <Field label={label}><select class="in_" value={value} onChange={(e) => set(e.currentTarget.value)}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}, {naming.of(c)}</option>)}</select></Field>;
/** The currency of the country that the computer is set to, as a first guess */
export const guessed = (): string => { const c: Record<string, string> = { NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', IN: 'INR', AE: 'AED', SN: 'XOF', CI: 'XOF', BJ: 'XOF', TG: 'XOF', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR' }; return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Lagos' ? 'NGN' : c[new Intl.Locale(navigator.language).region ?? ''] ?? 'USD'; };

export const PLUS = 'M9 3.500v11M3.500 9h11';
export const CROSS = 'm5 5 8 8M13 5l-8 8';
export const Plus = ({ children, go, wide = true }: { children: ComponentChildren; go: () => void; wide?: boolean }) => <button type="button" class={`calm ${wide ? 'wide_' : ''}`} onClick={go}><Glyph d={PLUS} />{children}</button>;

/** Where somebody is. `at` is one of the list, or `new` for one that isn't there yet. Without it the list is shown */
export type Place = 'front' | 'bills' | 'clients' | 'goods' | 'costs' | 'brand' | 'all' | 'begin';
export interface Spot { place: Place; at?: string | null; edit?: boolean }
export interface Question { title: string; text: string; yes: string; no?: string }

/** What all of them may do */
export interface Does {
  s: Shop;
  put: <K extends ShopKind>(kind: K, x: Shop[K][number]) => void;
  drop: (kind: ShopKind, id: string) => Promise<boolean>;
  say: (text: string) => void;
  open: (b: Bill) => void;
  /** Goes there. What isn't saved is asked about first */
  go: (to: Spot) => void;
  ask: (q: Question) => Promise<boolean>;
  /** Whether something is typed that isn't saved */
  dirty: (on: boolean) => void;
}

// ---------- asking, and choosing ----------

/** Over everything else. Escape and a click beside it close it, and the keyboard stays in it */
export function Dialog({ q, done }: { q: Question; done: (yes: boolean) => void }) {
  const el = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const d = el.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={el} class="dialog_" aria-labelledby="q-title" onCancel={(e) => { e.preventDefault(); done(false); }} onClick={(e) => { if (e.target === el.current) done(false); }}>
      <div><h2 id="q-title">{q.title}</h2><p>{q.text}</p><div class="row"><button type="button" class="calm" autofocus onClick={() => done(false)}>{q.no ?? 'Cancel'}</button><button type="button" class="main stop_" onClick={() => done(true)}>{q.yes}</button></div></div>
    </dialog>
  );
}
export interface Item { text: string; sub?: string; art?: ComponentChildren; on?: boolean; /** A line above it */ line?: boolean; go: () => void }
export function Menu({ label, cls, items, children }: { label: string; cls: string; items: Item[]; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const all = () => [...(box.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])];
  const shut = () => { setOpen(false); box.current?.querySelector<HTMLElement>('button')?.focus(); };
  useLayoutEffect(() => {
    if (!open) return;
    (all().find((x) => x.ariaChecked === 'true') ?? all()[0])?.focus();
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    const list = all();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
    if (to !== undefined) { e.preventDefault(); list.at(to % list.length)?.focus(); } else if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Tab') setOpen(false);
  };
  return (
    <div class="menu_" ref={box} onKeyDown={keys}>
      <button type="button" class={cls} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{children}</button>
      {open && <div class="list-menu_" role="menu" aria-label={label}>{items.map((x, i) => <button key={i} type="button" role={x.on === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={x.on} tabIndex={-1} class={x.line ? 'line_' : ''} onClick={() => { shut(); x.go(); }}>{x.art}<span><b>{x.text}</b>{x.sub && <small>{x.sub}</small>}</span>{x.on && <Glyph d={CHECK} />}</button>)}</div>}
    </div>
  );
}

// ---------- pages ----------

export const CHECK = 'm3.500 9.500 3.500 3.500 7.500-8';
export const DOWN = 'm5 7 4 4 4-4';
export const BACK = 'M11 4 6 9l5 5';
export const PEN = 'm3.500 14.500.8-3.300L12 3.500l2.500 2.500-7.700 7.700zM10.500 5 13 7.500';
export const BIN = 'M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10';

const TINTS = ['#0c6485', '#0b7a56', '#8a3ffc', '#b4431f', '#a3165d', '#1d3fb8', '#7a5a00', '#3d5a40'];
/** Its logo, or its first letters on a colour that stays the same */
export function Face({ name, logo = '', size = 32 }: { name: string; logo?: string; size?: number }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0] ?? '').join('').toUpperCase() || '?';
  const tint = TINTS[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % TINTS.length];
  const box = { width: `${size}px`, height: `${size}px`, borderRadius: `${Math.round(size * 0.3)}px`, fontSize: `${Math.round(size * 0.4)}px` };
  return logo ? <span class="face_ logo" style={box} aria-hidden="true"><img src={logo} alt="" /></span> : <span class="face_" style={{ ...box, background: tint }} aria-hidden="true">{letters}</span>;
}
/** The top of each page: the way back, what it is, and what can be done */
export const Head = ({ title, sub, back, face, children }: { title: string; sub?: ComponentChildren; back?: { to: string; go: () => void }; face?: ComponentChildren; children?: ComponentChildren }) => (
  <div class="top_">
    {back && <button type="button" class="calm back_" onClick={back.go}><Glyph d={BACK} />{back.to}</button>}
    <div class="title_">{face}<div class="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div class="can_">{children}</div></div>
  </div>
);

export interface Column<T> { title: string; cell: (x: T) => ComponentChildren; num?: boolean; /** Left out first where there is little room */ less?: boolean }
const SHOWN = 100;
/** A list as a table. The first column opens one, and the last has what can be done with it */
export function Table<T extends { id: string }>({ name, rows, columns, called, open, edit, drop }: { name: string; rows: T[]; columns: Column<T>[]; called: (x: T) => string; open: (x: T) => void; edit?: (x: T) => void; drop?: (x: T) => void }) {
  const [most, setMost] = useState(SHOWN);
  return (
    <>
      <table class="table_" aria-label={name}>
        <thead><tr>{columns.map((c) => <th key={c.title} scope="col" class={`${c.num ? 'num' : ''} ${c.less ? 'less' : ''}`}>{c.title}</th>)}{(edit || drop) && <th scope="col" class="acts"><span class="gone">What to do</span></th>}</tr></thead>
        <tbody>{rows.slice(0, most).map((x) => (
          <tr key={x.id} onClick={() => open(x)}>
            {columns.map((c, i) => <td key={c.title} class={`${c.num ? 'num' : ''} ${c.less ? 'less' : ''}`}>{i ? c.cell(x) : <button type="button" class="open_" onClick={(e) => { e.stopPropagation(); open(x); }}>{c.cell(x)}</button>}</td>)}
            {(edit || drop) && <td class="acts" onClick={(e) => e.stopPropagation()}>{edit && <button type="button" class="icon" aria-label={`Edit ${called(x)}`} title="Edit" onClick={() => edit(x)}><Glyph d={PEN} /></button>}{drop && <button type="button" class="icon" aria-label={`Delete ${called(x)}`} title="Delete" onClick={() => drop(x)}><Glyph d={BIN} /></button>}</td>}
          </tr>))}</tbody>
      </table>
      {rows.length > most && <button type="button" class="calm wide_" onClick={() => setMost(most + SHOWN)}>Show more, {rows.length - most} are left</button>}
    </>
  );
}
export const Search = ({ value, set, what }: { value: string; set: (x: string) => void; what: string }) => <label class="find_"><Glyph d="M8 3.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11.300 11.300l3.500 3.500" /><input type="search" aria-label="Search" placeholder={`Search ${what}`} value={value} onInput={(e) => set(e.currentTarget.value)} /></label>;
/** Nothing is there yet, and what to do about it */
export const Empty = ({ d, title, children }: { d: string; title: string; children: ComponentChildren }) => <div class="none_"><div class="leaf" aria-hidden="true"><Glyph d={d} size={30} /></div><h2>{title}</h2>{children}</div>;
export const Nothing = ({ clear }: { clear: () => void }) => <div class="none_"><h2>Nothing like that</h2><p>Nothing here fits what you are looking for.</p><button type="button" class="calm soft_" onClick={clear}>Show all of them</button></div>;
export const Fact = ({ name, children }: { name: string; children: ComponentChildren }) => <div><dt>{name}</dt><dd>{children || <span class="no_">Not given</span>}</dd></div>;

// ---------- forms ----------

/** What is typed stays here until it is saved */
export function useForm<T extends object>(start: () => T, dirty: (on: boolean) => void): { x: T; set: (y: Partial<T>) => void; changed: boolean; /** What is typed is saved, and it stays on the screen */ kept: () => void } {
  const [first, setFirst] = useState(start);
  const [x, setX] = useState(first);
  const changed = JSON.stringify(x) !== JSON.stringify(first);
  useLayoutEffect(() => { dirty(changed); return () => dirty(false); }, [changed]); // at once, or a quick click gets past the question
  return { x, set: (y) => setX((z) => ({ ...z, ...y })), changed, kept: () => setFirst(x) };
}
/** A form with its two buttons, which stay in sight. `wrong` is what has to be put right first, and is said once somebody tries */
export function Form({ name, wrong, save, word = 'Save', still = false, cancel, more, children }: { name: string; wrong: string; save: () => void; word?: string; /** There is nothing to save */ still?: boolean; cancel: () => void; more?: ComponentChildren; children: ComponentChildren }) {
  const [tried, setTried] = useState(false);
  const el = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => { el.current?.querySelector<HTMLElement>('[data-first]')?.focus(); }, []);
  return (
    <form ref={el} class="form_" aria-label={name} noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (!wrong) save(); else el.current?.querySelector<HTMLElement>('[data-first]')?.focus(); }}>
      <div class="card_">{children}</div>
      <div class="foot_">{more}<p role="alert">{tried && wrong}</p>{!still && <button type="button" class="calm" onClick={cancel}>Cancel</button>}<button class="main" disabled={still}>{word}</button></div>
    </form>
  );
}
export const isMail = (x: string): boolean => !x.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.trim());
