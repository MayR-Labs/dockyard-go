import type { ComponentChildren, FunctionComponent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { iconOf } from '../shared/icons.ts';
import { keyCaps, type KeyId, keyText } from '../shared/keys.ts';
import { iconFrom } from './picture.ts';
import type { AppView, Bridge } from '../shared/view.ts';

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
  back: 'M11 4 6 9l5 5', forward: 'm7 4 5 5-5 5', reload: 'M14 6.5A5.5 5.5 0 1 0 14.5 10M14.5 3v4h-4', stop: 'm5 5 8 8m0-8-8 8', close: 'm4.5 4.5 9 9m0-9-9 9',
  split: 'M3 3.5h12v11H3zM9 3.5v11', edit: 'm3.5 14.5 .8-3.3L12 3.5l2.5 2.5-7.7 7.7-3.3.8ZM10.5 5l2.5 2.5', up: 'm4.5 11 4.5-4.5 4.5 4.5', down: 'm4.5 7 4.5 4.5L13.5 7', chevron: 'm5 7 4 4 4-4', check: 'm3.5 9.5 3.5 3.5 7.5-8', plus: 'M9 3.5v11M3.5 9h11', note: 'M4 2.5h10v9l-4 4H4zM14 11.5h-4v4M6.5 6h5M6.5 9h3',
  game: 'M5.6 5h6.800a3.600 3.600 0 0 1 3.500 3l.7 4a1.900 1.900 0 0 1-3.300 1.500L11.600 11.500H6.400L4.700 13.500A1.900 1.900 0 0 1 1.400 12l.7-4a3.600 3.600 0 0 1 3.500-3ZM6.300 6.800v2.600M5 8.100h2.600M11.800 7.400h.01M13 9h.01',
  home: 'M2.8 8.6 9 3.2l6.2 5.4M4.6 7.4v7.4h8.8V7.4',
};
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8"><path d={PATHS[name]} /></svg>;
}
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

const mac = navigator.platform.startsWith('Mac');
/** The keys of a shortcut, each on a cap of its own */
export const Keys = ({ id }: { id: KeyId }) => <span class="caps">{keyCaps(id, mac).map((k) => <kbd key={k}>{k}</kbd>)}</span>;
export const keysFor = (id: KeyId) => keyText(id, mac);

/** Something that is only loaded when it is first shown, so that Dockyard starts without it */
export function lazy<P extends object>(load: () => Promise<FunctionComponent<P>>): FunctionComponent<P> {
  let Part: FunctionComponent<P> | null = null;
  return function Lazy(p: P) {
    const [, again] = useState(0);
    useEffect(() => {
      if (!Part) void load().then((x) => { Part = x; again((n) => n + 1); });
    }, []);
    return Part ? <Part {...p} /> : null;
  };
}

export interface Point { x: number; y: number }

/** Something over the pages. Escape and a click beside it close it, and the keyboard stays in it. */
export function Panel({ name, place, at, close, dim, children }: { name: string; place: string; /** Where the pointer was, for one that opens there */ at?: Point | undefined; close: () => void; dim?: boolean; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!at) return;
    const el = box.current!;
    const fit = (v: number, size: number, room: number) => `${Math.max(12, Math.min(v, room - size - 12))}px`;
    Object.assign(el.style, { right: 'auto', left: fit(at.x, el.offsetWidth, window.innerWidth), top: fit(at.y, el.offsetHeight, window.innerHeight) });
  }, [at]);
  useEffect(() => {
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
  return (
    <>
      <button class={`scrim ${dim ? 'dim' : ''}`} aria-label="Close" tabIndex={-1} onClick={close} />
      <section ref={box} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1} class={`panel ${place}`} onKeyDown={key}>{children}</section>
    </>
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
