import type { ComponentChildren, FunctionComponent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { iconOf } from '../shared/icons.ts';
import { keyCaps, type KeyId, keyText } from '../shared/keys.ts';
import { iconFrom } from './picture.ts';
import type { Edge } from '../shared/model.ts';
import type { AppView, Behind, Bridge } from '../shared/view.ts';

declare global {
  interface Window { dockyard: Bridge }
}

export const act = (name: string, ...args: unknown[]) => window.dockyard.act(name, ...args);

export const full = (a: { name: string; label: string }) => (a.label ? `${a.name}, ${a.label}` : a.name);

const pale = new Map<string, boolean>();
/** Whether an icon is white, as some sites make it for dark systems. It would not show on a white tile. */
function isPale(img: HTMLImageElement): boolean {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const draw = c.getContext('2d', { willReadFrequently: true })!;
  draw.drawImage(img, 0, 0, 16, 16);
  const px = draw.getImageData(0, 0, 16, 16).data;
  let seen = 0;
  let light = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3]! < 128) continue;
    seen++;
    if (Math.min(px[i]!, px[i + 1]!, px[i + 2]!) > 225) light++;
  }
  return seen > 0 && light / seen > 0.9;
}

export function Tile({ app, size = 32 }: { app: { name: string; color: string; url?: string; icon?: string | null; art?: string | null; awake?: boolean }; size?: number }) {
  const [, again] = useState(0);
  const look = (img: HTMLImageElement) => {
    if (pale.has(img.src)) return;
    pale.set(img.src, isPale(img));
    again((n) => n + 1);
  };
  const ours = app.url && iconOf(app.name, app.url);
  return (
    <span aria-hidden="true" class={`tile ${app.art ? 'own' : ours ? 'art' : ''} ${app.awake === false ? 'asleep' : ''}`} style={{ width: `${size}px`, height: `${size}px`, borderRadius: `${Math.round(size / 4)}px`, background: app.art ? 'transparent' : app.color, fontSize: `${Math.round(size * 0.47)}px` }}>
      {app.art ? <img src={app.art} alt="" /> : ours ? <img src={`icons/${ours}.webp`} alt="" loading="lazy" decoding="async" /> : app.icon ? <img src={app.icon} alt="" style={pale.get(app.icon) ? { background: 'transparent' } : {}} onLoad={(e) => look(e.currentTarget)} /> : ([...app.name][0] ?? '?').toUpperCase()}
    </span>
  );
}

/** Chooses a picture as the icon of an app */
export function ArtField({ app, set, none }: { app: { name: string; color: string; url?: string; icon?: string | null; art: string | null }; set: (art: string | null) => void; none: string }) {
  const [bad, setBad] = useState(false);
  return (
    <div class="artfield">
      <Tile app={app} size={52} />
      <div class="grow">
        <div class="row"><label class="calm file">Choose a picture<input type="file" class="gone" accept="image/*" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void iconFrom(f).then((a) => { setBad(false); set(a); }, () => setBad(true)); }} /></label>{app.art && <button type="button" class="calm" onClick={() => set(null)}>Use the usual one</button>}</div>
        <p class="hint">{bad ? 'That file isn’t a picture that Dockyard can read.' : app.art ? 'A small copy is kept in Dockyard.' : none}</p>
      </div>
    </div>
  );
}

const PATHS = {
  cloud: 'M5.500 14a3.300 3.300 0 0 1-.4-6.600 4.300 4.300 0 0 1 8.200.9A2.900 2.900 0 0 1 13 14z',
  star: 'M9 2.600 10.900 6.700 15.400 7.200 12.100 10.300 13 14.800 9 12.500 5 14.800 5.900 10.300 2.600 7.200 7.100 6.700Z',
  grid: 'M3 3h4.800v4.800H3zM10.200 3H15v4.800h-4.800zM3 10.200h4.800V15H3zM10.200 10.200H15V15h-4.800z',
  tune: 'M2.500 5.500h6.500M13 5.500h2.500M11 3.500v4M2.500 12.500H5M9 12.500h6.500M7 10.500v4',
  image: 'M2.500 4h13v10h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M11.500 7h.01',
  pip: 'M2.500 3.500h13v11h-13zM9 9h4.500v3.500H9z',
  panel: 'M2.500 3.500h13v11h-13zM10.500 3.500v11',
  back: 'M11 4 6 9l5 5', forward: 'm7 4 5 5-5 5', reload: 'M14 6.5A5.5 5.5 0 1 0 14.5 10M14.5 3v4h-4', stop: 'm5 5 8 8m0-8-8 8', close: 'm4.5 4.5 9 9m0-9-9 9',
  split: 'M3 3.5h12v11H3zM9 3.5v11', edit: 'm3.5 14.5 .8-3.3L12 3.5l2.5 2.5-7.7 7.7-3.3.8ZM10.5 5l2.5 2.5', up: 'm4.5 11 4.5-4.5 4.5 4.5', down: 'm4.5 7 4.5 4.5L13.5 7', chevron: 'm5 7 4 4 4-4', check: 'm3.5 9.5 3.5 3.5 7.5-8', plus: 'M9 3.5v11M3.5 9h11', note: 'M4 2.5h10v9l-4 4H4zM14 11.5h-4v4M6.5 6h5M6.5 9h3',
  game: 'M5.6 5h6.800a3.600 3.600 0 0 1 3.500 3l.7 4a1.900 1.900 0 0 1-3.300 1.500L11.600 11.500H6.400L4.700 13.500A1.900 1.900 0 0 1 1.400 12l.7-4a3.600 3.600 0 0 1 3.500-3ZM6.300 6.800v2.600M5 8.100h2.600M11.800 7.400h.01M13 9h.01',
  loud: 'M3 7h2.500L9 4v10L5.500 11H3zM11.500 6.500a3.500 3.500 0 0 1 0 5M13.500 4.500a6.400 6.400 0 0 1 0 9', mute: 'M3 7h2.500L9 4v10L5.500 11H3zM12 7l4 4m0-4-4 4', bin: 'M3.500 5h11M7 5V3.200h4V5M5 5l.7 9.800h6.600L13 5', find: 'M8 3.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11.300 11.300l3.500 3.500', photo: 'M2.500 4h13v10h-13zM2.700 12.500l3.800-4 3 3 2-2 3.800 3.500M11.800 7h.01',
  key: 'M3 12.200a3.200 3.200 0 1 0 6.400 0a3.200 3.200 0 1 0-6.400 0M8.500 10 15 3.500M12 6.500l2.200 2.200M14 4.500l1.300 1.300',
  past: 'M9 5v4.2l2.800 1.700M2.600 9a6.400 6.400 0 1 0 12.800 0a6.400 6.400 0 1 0-12.800 0', web: 'M2.600 9a6.400 6.400 0 1 0 12.800 0a6.400 6.400 0 1 0-12.800 0M2.800 9h12.400M9 2.600c4 4 4 8.800 0 12.800M9 2.600c-4 4-4 8.800 0 12.800', lock: 'M4.500 8.200h9v6.500h-9zM6.300 8V6a2.700 2.700 0 0 1 5.400 0v2',
  pin: 'M6.300 2.800h5.400M7.200 2.800v4.400L4.800 10.200h8.400L10.800 7.200V2.800M9 10.200v5',
  copy: 'M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3',
  eye: 'M1.800 9S4.500 4.200 9 4.200 16.200 9 16.200 9 13.500 13.800 9 13.800 1.800 9 1.800 9ZM9 6.900a2.100 2.100 0 1 0 0 4.200 2.100 2.100 0 0 0 0-4.200Z',
  glass: 'M4.500 2.500h9M4.500 15.500h9M5.500 2.500v2.300C5.500 7 9 7.800 9 9s-3.500 2-3.500 4.200v2.300M12.500 2.500v2.300C12.500 7 9 7.800 9 9s3.500 2 3.500 4.200v2.300',
  clip: 'M13.500 8.500 8.700 13.300a3 3 0 0 1-4.300-4.300l5.300-5.200a2 2 0 0 1 2.900 2.900l-5.200 5.200a1 1 0 0 1-1.500-1.500l4.600-4.500', warn: 'M9 3 16 15H2zM9 7.500v3.500M9 13h.01',
  bell: 'M4.500 12.500V8a4.500 4.500 0 0 1 9 0v4.500l1.300 1.300H3.200zM7.500 15.800h3',
  home: 'M2.8 8.6 9 3.2l6.2 5.4M4.6 7.4v7.4h8.8V7.4',
  out: 'M7.5 4H4v10h10v-3.5M10 3.5h4.500V8M14.500 3.5l-6 6',
  info: 'M9 8.2v4.6M9 5.2v.9M2.4 9a6.6 6.6 0 1 0 13.2 0a6.6 6.6 0 1 0-13.2 0',
};
export type IconId = keyof typeof PATHS;
export function Icon({ name }: { name: IconId }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8"><path d={PATHS[name]} /></svg>;
}
/** The number that goes with ⌘ or ⌥⌘, over what it opens */
export const Nth = ({ n }: { n: number }) => <span class="nth" aria-hidden="true">{n}</span>;
export const Dots = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><circle cx="4" cy="9" r="1.5" /><circle cx="9" cy="9" r="1.5" /><circle cx="14" cy="9" r="1.5" /></svg>;
export const Moon = ({ size = 16 }: { size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3Z" /></svg>;

export function Choice<T>({ title, value, options, hint, pick }: { title: string; value: T; options: readonly (readonly [string, T])[]; hint?: string | undefined; pick: (v: T) => void }) {
  return (
    <section role="group" aria-label={title}>
      <h3>{title}</h3>
      <div class="choice">{options.map(([label, v]) => <button key={label} class={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => pick(v)}>{label}</button>)}</div>
      {hint && <p class="hint">{hint}</p>}
    </section>
  );
}

export const Toggle = ({ title, on, set }: { title: string; on: boolean; set: (on: boolean) => void }) => <button type="button" class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => set(!on)}><span><b>{title}</b></span><span class="knob" /></button>;
export const Switch = ({ title, text, on, set }: { title: string; text: string; on: boolean; set: (on: boolean) => void }) => <button type="button" class={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => set(!on)}><span><b>{title}</b><small>{text}</small></span><span class="knob" /></button>;

const mac = navigator.platform.startsWith('Mac');
/** The keys of a shortcut, each on a cap of its own */
export const Keys = ({ id }: { id: KeyId }) => <span class="caps">{keyCaps(id, mac).map((k) => <kbd key={k}>{k}</kbd>)}</span>;
export const keysFor = (id: KeyId) => keyText(id, mac);

/** Something that is only loaded when it is first shown, so that Dockyard starts without it */
export function lazy<P extends object>(load: () => Promise<FunctionComponent<P>>): FunctionComponent<P> {
  let Part: FunctionComponent<P> | null = null;
  return function Lazy(p: P) {
    const [, again] = useState(0);
    // Not `useEffect`: that waits for a frame, and a window that is still out of sight has none for up to a second
    useLayoutEffect(() => {
      if (!Part) void load().then((x) => { Part = x; again((n) => n + 1); });
    }, []);
    return Part ? <Part {...p} /> : null;
  };
}

export interface Point { x: number; y: number }

/**
 * What makes a panel look like glass. Over Dockyard's own things, CSS does it. A page of an app is
 * a view that CSS can't reach, so there it is a small picture of the page, blurred, in the same place.
 */
const NEAR = 80;
export function Glass() {
  const box = useRef<HTMLDivElement>(null);
  const [over] = useState(() => Boolean(document.querySelector('[data-page]')));
  const [all, set] = useState<Behind[]>([]);
  /** It is asked for anew when the panel is larger, or was moved */
  const [size, setSize] = useState('');
  useEffect(() => {
    if (!over) return;
    let gone = false;
    // A page that has only just come has no picture yet
    // Only what is near it: a whole page on a large screen is a lot to copy, and that would hold up the panel itself
    const near = () => { const r = box.current!.getBoundingClientRect(); return { x: r.x - NEAR, y: r.y - NEAR, width: r.width + 2 * NEAR, height: r.height + 2 * NEAR }; };
    const ask = (left: number) => box.current && void act('behind', near()).then((x) => {
      if (gone) return;
      if ((x as Behind[]).length || !left) set(x as Behind[]);
      else setTimeout(() => ask(left - 1), 200);
    }, () => {});
    // The panel comes first, and what is behind it a moment later
    const t = setTimeout(() => ask(5), 60);
    return () => { gone = true; clearTimeout(t); };
  }, [size]);
  const place = () => {
    const el = box.current;
    const far = el?.firstElementChild?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !far) return;
    const r = el.getBoundingClientRect();
    far.style.translate = `${NEAR - r.left}px ${NEAR - r.top}px`;
  };
  useLayoutEffect(place);
  useEffect(() => {
    if (!over) return;
    const first = box.current!.getBoundingClientRect();
    const o = new ResizeObserver(() => { place(); const r = box.current!.getBoundingClientRect(); if (r.width > first.width + 40 || r.height > first.height + 40) setSize(`${Math.ceil(r.width / 200)} ${Math.ceil(r.height / 200)}`); });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={box} class={`glass ${over ? 'far_' : ''}`} aria-hidden="true">
      {over && <div><div style={{ width: `${window.innerWidth}px`, height: `${window.innerHeight}px` }}>{all.map((b, i) => <img key={i} src={b.src} alt="" style={{ left: `${b.rect.x}px`, top: `${b.rect.y}px`, width: `${b.rect.width}px`, height: `${b.rect.height}px` }} />)}</div></div>}
    </div>
  );
}

let spot: Point | null = null;
/**
 * A frame over the page that a tool is about, with the page of that tool in it, which has to follow. It can be moved by its top,
 * and stays there until Dockyard ends. Escape closes it. The small windows that stay have another one, in afloat.tsx.
 */
export function Float({ name, width, height, close, moved, children }: { name: string; width: number; height: number; close: () => void; moved: () => void; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  const [at, setAt] = useState<Point | null>(spot);
  const [W, H] = [window.innerWidth, window.innerHeight];
  const [w, h] = [Math.min(width, W - 32), Math.min(height, H - 56 - 28)];
  const fit = (v: number, low: number, high: number) => Math.round(Math.max(low, Math.min(high, v)));
  const x = fit(at?.x ?? (W - w) / 2, 8, W - w - 8);
  const y = fit(at?.y ?? 56 + (H - 56 - h) * 0.42, 60, H - h - 8);
  const shut = useRef(close);
  shut.current = close;
  useLayoutEffect(() => moved(), [x, y, w, h]);
  useLayoutEffect(() => {
    let gone = false;
    if (!box.current!.contains(document.activeElement)) box.current!.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setTimeout(() => { if (!e.defaultPrevented && !gone) shut.current(); }); };
    window.addEventListener('keydown', key);
    return () => { gone = true; window.removeEventListener('keydown', key); };
  }, []);
  const hold = (e: PointerEvent) => {
    const on = e.target as HTMLElement;
    if (e.button !== 0 || !on.closest('.top') || on.closest('button, input, select, a, .choice')) return;
    e.preventDefault();
    const el = box.current!;
    el.setPointerCapture(e.pointerId);
    const [dx, dy] = [e.clientX - x, e.clientY - y];
    const move = (m: PointerEvent) => { spot = { x: m.clientX - dx, y: m.clientY - dy }; setAt(spot); };
    const end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  return (
    <>
      <button class="scrim low" aria-label="Close" tabIndex={-1} onClick={close} />
      <section ref={box} role="dialog" aria-label={name} tabIndex={-1} class="float pane tool_ hung_" style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }} onPointerDown={hold}>
        {children}
      </section>
    </>
  );
}

/** Something over the pages. Escape and a click beside it close it, and the keyboard stays in it. */
export function Panel({ name, place, at, close, dim, children }: { name: string; place: string; /** Where the pointer was, for one that opens there */ at?: Point | undefined; close: () => void; dim?: boolean; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!at) return;
    const el = box.current!;
    const fit = (v: number, size: number, room: number) => Math.max(12, Math.min(v, room - size - 12));
    // From the right half of the window it opens to the left, as long as there is room
    const left = at.x > window.innerWidth / 2 && at.x + el.offsetWidth + 12 > window.innerWidth ? at.x - el.offsetWidth : at.x;
    const place = () => Object.assign(el.style, { right: 'auto', transform: 'none', left: `${fit(left, el.offsetWidth, window.innerWidth)}px`, top: `${fit(at.y, el.offsetHeight, window.innerHeight)}px` });
    place();
    el.style.transformOrigin = `${at.x - el.offsetLeft}px ${at.y - el.offsetTop}px`;
    // What is in it may get longer, and stays in the window
    const o = new ResizeObserver(place);
    o.observe(el);
    return () => o.disconnect();
  }, [at]);
  // At once, so that not even a quick Escape is lost
  useLayoutEffect(() => {
    const el = box.current!;
    (el.querySelector<HTMLElement>('[data-first]') ?? el).focus();
  }, []);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
    if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href]')];
    const [first, last] = [all[0], all.at(-1)];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };
  // A button that goes away when it is clicked takes the keyboard with it. The next key brings it back to the panel on top
  const last = useRef(key);
  last.current = key;
  useEffect(() => {
    const lost = (e: KeyboardEvent) => {
      if (document.activeElement !== document.body || [...document.querySelectorAll('.panel')].at(-1) !== box.current) return;
      box.current!.focus();
      last.current(e);
    };
    window.addEventListener('keydown', lost);
    return () => window.removeEventListener('keydown', lost);
  }, []);
  return (
    <>
      <button class={`scrim ${dim ? 'dim' : 'low'}`} aria-label="Close" tabIndex={-1} onClick={close} />
      <section ref={box} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1} class={`panel ${place}`} onKeyDown={key}><Glass /><div class="in">{children}</div></section>
    </>
  );
}

/** Where something opens that belongs to a thing: right beside it, on the side where there is room */
export function beside(e: MouseEvent, edge: Edge | 'under'): Point {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  // With names, a thing is wide, and the pointer is closer than its end
  const x = e.clientX || r.left + 20;
  if (edge === 'under') return { x: r.left, y: r.bottom + 6 };
  if (edge === 'top') return { x: Math.max(r.left, x - 40), y: r.bottom + 4 };
  if (edge === 'bottom') return { x: Math.max(r.left, x - 40), y: r.top - 4 };
  return { x: edge === 'left' ? Math.min(r.right + 6, x + 60) : Math.max(r.left - 6, x - 60), y: r.top };
}

export type Item = null | { name: string; run: () => void; key?: KeyId; note?: string; stop?: boolean; off?: boolean; keep?: boolean };
/** What can be done with a thing, where the pointer is. `null` is a line between two groups */
export function Menu({ name, title, at, items, close }: { name: string; title?: ComponentChildren; at: Point; items: Item[]; close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('.hit:not(:disabled)')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = ({ ArrowDown: i + 1, ArrowUp: i < 0 ? -1 : i - 1, Home: 0, End: -1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all.at(to % all.length)?.focus();
  };
  return (
    <Panel name={name} place="menu here" at={at} close={close}>
      <div ref={box} role="menu" aria-label={name} onKeyDown={key} onContextMenu={(e) => e.preventDefault()}>
        {title && <div class="whose">{title}</div>}
        {items.map((i, n) => (i ? <button key={i.name} role="menuitem" class={`hit ${i.stop ? 'stops' : ''}`} disabled={i.off} onClick={() => { if (!i.keep) close(); i.run(); }}><span class="grow cut">{i.name}</span>{(i.key || i.note) && <span class="where">{i.key ? keysFor(i.key) : i.note}</span>}</button> : <hr key={n} />))}
      </div>
    </Panel>
  );
}

/** A field that keeps what is typed until it is left, or Enter */
export function NameField({ id, value, placeholder, save }: { id: string; value: string; placeholder?: string; save: (v: string) => void }) {
  return <input id={id} class="field" defaultValue={value} key={`${id} ${value}`} placeholder={placeholder ?? ''} maxLength={40} onBlur={(e) => e.currentTarget.value !== value && save(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}

export const ago = (at: number) => {
  const m = Math.round((Date.now() - at) / 60_000);
  return m < 1 ? 'now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(at).toLocaleDateString();
};
export type { AppView };

/** Puts the keyboard in a field when it appears, and only then */
export const focusOnce = (el: HTMLInputElement | null): void => {
  if (!el || el.dataset.once) return;
  el.dataset.once = '1';
  el.focus();
};
