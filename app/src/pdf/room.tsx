// What the windows of the newer tools share: their colours, their kept choices, a few controls, and what is said below

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export interface Ready { colors: Record<string, string>; dark: boolean; mac: boolean }
const w = window as unknown as {
  pdf: { ready(): Promise<Ready>; show(): Promise<void>; dirty(on: boolean): Promise<void> };
  room: { away(): Promise<void>; kit(): Promise<unknown>; keep(what: unknown): Promise<void>; copy(text: string): Promise<void>; data(text: string): Promise<void>; canLink(): Promise<boolean>; link(): Promise<string | null> };
};
/** Escape puts a tool that floats out of sight, unless something in it had a use for the key */
export const useEscape = () => useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setTimeout(() => { if (!e.defaultPrevented) void w.room.away(); }); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
export const showFile = () => void w.pdf.show();
export const varsOf = (r: Ready) => Object.fromEntries(Object.entries(r.colors).map(([k, x]) => [`--${k}`, x]));

/** What was chosen the last time. It is written down a moment after the last change, and when the window goes */
export function useKit<T extends object>(read: (raw: unknown) => T): [Ready | null, T | null, (x: Partial<T>) => void] {
  const [ready, setReady] = useState<Ready | null>(null);
  const [k, setK] = useState<T | null>(null);
  const now = useRef<T | null>(null);
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keep = () => { clearTimeout(later.current); later.current = undefined; if (now.current) void w.room.keep(now.current).catch(() => {}); };
  useEffect(() => {
    void Promise.all([w.pdf.ready(), w.room.kit()]).then(([r, x]) => { now.current = read(x); setK(now.current); setReady(r); });
    const gone = () => { if (later.current) keep(); };
    window.addEventListener('pagehide', gone);
    return () => window.removeEventListener('pagehide', gone);
  }, []);
  const set = (x: Partial<T>) => { now.current = { ...now.current!, ...x }; setK(now.current); clearTimeout(later.current); later.current = setTimeout(keep, 400); };
  return [ready, k, set];
}

export interface Says { text: string; file?: boolean }
export function useSays(): [ComponentChildren, (x: Says | null) => void] {
  const [says, say] = useState<Says | null>(null);
  useEffect(() => { if (!says) return; const t = setTimeout(() => say(null), 8000); return () => clearTimeout(t); }, [says]);
  return [says && <div class="says" role="status"><span>{says.text}</span>{says.file && <><button class="calm" onClick={showFile}>Show it</button><LinkIt say={say} /></>}<button class="icon" aria-label="Close" onClick={() => say(null)}><Glyph d="m5 5 8 8M13 5l-8 8" /></button></div>, say];
}
/** Beside “Show it”: a link to what was just saved, through the storage of the person */
export function LinkIt({ say }: { say: (x: Says) => void }) {
  const [on, set] = useState(false);
  useEffect(() => void w.room.canLink().then(set), []);
  return on ? <button class="calm" onClick={() => void w.room.link().then((bad) => say({ text: bad ?? 'The link is copied as soon as the file is in your storage.' }))}>Copy a link</button> : null;
}
export const copyText = (text: string) => w.room.copy(text);
/** On to the Data editor, as something new */
export const toData = (text: string): void => void w.room.data(text);

export const Glyph = ({ d, size = 18 }: { d: string; size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>;
/** One of a few, side by side */
export function Pick<T extends string>({ label, value, options, set }: { label: string; value: T; options: readonly (readonly [T, string])[]; set: (x: T) => void }) {
  return <div class="pick_" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" class={value === id ? 'on' : ''} aria-pressed={value === id} onClick={() => set(id)}>{name}</button>)}</div>;
}
export const Field = ({ label, children }: { label: string; children: ComponentChildren }) => <label class="named_"><span>{label}</span>{children}</label>;
/** A number that is taken once it is one. While it is typed it may be anything */
export function NumberIn({ value, set, min = 1, max = 12_000, label, step }: { value: number; set: (n: number) => void; min?: number; max?: number; label: string; step?: number }) {
  const [text, setText] = useState(String(value));
  const own = useRef(value);
  useEffect(() => { if (value !== own.current) { own.current = value; setText(String(value)); } }, [value]);
  return <input class="in_" type="number" inputMode="decimal" aria-label={label} min={min} max={max} step={step ?? 1} value={text} onInput={(e) => { setText(e.currentTarget.value); const n = e.currentTarget.valueAsNumber; if (Number.isFinite(n) && n >= min && n <= max) { own.current = n; set(n); } }} onBlur={() => setText(String(own.current))} />;
}
