import { useEffect, useRef, useState } from 'preact/hooks';
import type { Cloud, CloudView, Filed } from '../shared/cloud.ts';
import { looksOf } from '../shared/cloud.ts';
import { Sheet } from '../calendar/parts.tsx';

/** What opens a file never comes to a page */
export type Line = Omit<Filed, 'key' | 'obj'>;
export interface All extends Omit<Cloud, 'files'> { files: Line[]; view: CloudView; /** What the attachments belong to */ home: Record<string, string> }
type Answer<T = 'ok'> = Promise<T | { error: string }>;
export const w = window as unknown as {
  files: {
    load(): Promise<All>; wanted(): Promise<{ file?: string; place?: string }>; add(folder: string, dirs: boolean): Answer<number>; drop(folder: string, files: File[]): Answer<number>; folder(name: string, folder: string): Answer<{ id: string }>; name(id: string, name: string): Answer; move(ids: string[], folder: string): Answer; bin(ids: string[], put: boolean): Answer; purge(ids: string[]): Answer<number>;
    cancel(id: string): Answer; again(): Answer; here(id: string, yes: boolean): Answer; save(id: string): Answer<{ file: string; name: string }>; show(file: string): Answer; text(id: string): Answer<{ text: string; more: boolean }>; pdf(id: string): Answer; share(id: string, time: string): Answer; unshare(id: string): Answer; unpublish(id: string, forget: boolean): Answer; copy(id: string): Answer; visit(id: string): Answer; settings(): Answer; leftovers(): Answer<{ n: number; size: number }>;
  };
  docs: { on(run: (what: string) => void): void };
};
export const ICONS = {
  folder: 'M2.500 5v8.500h13V6.200H8.800L7.300 4.500H3z', file: 'M5 2.500h5.500L14 6v9.500H5zM10.300 2.700V6.200H14', image: 'M3 3.500h12v11H3zM3.500 12.500 7 9l3 3 2-1.800 3 2.600M11.300 7h.01', video: 'M2.500 4.500h9v9h-9zM11.500 8l4-2.200v6.400l-4-2.200', audio: 'M6.500 13V4.500l7-1.500v8.500M6.500 13a1.800 1.800 0 1 1-3.600 0 1.800 1.800 0 0 1 3.600 0ZM13.500 11.500a1.800 1.800 0 1 1-3.600 0 1.800 1.800 0 0 1 3.600 0Z', pdf: 'M5 2.500h5.500L14 6v9.500H5zM10.300 2.700V6.200H14M7.200 9.500h4.600M7.200 12h3', text: 'M5 2.500h5.500L14 6v9.500H5zM7.200 7.500h2M7.200 10h4.600M7.200 12.500h4.600',
  bin: 'M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10', link: 'M7.500 10.500 10.500 7.500M8 5.500l1.300-1.300a3.100 3.100 0 0 1 4.500 4.500L12.500 10M10 12.500l-1.300 1.300a3.100 3.100 0 0 1-4.500-4.500L5.500 8', clip: 'M13.500 8.500 8.700 13.300a3 3 0 0 1-4.300-4.300l5.300-5.200a2 2 0 0 1 2.900 2.900l-5.200 5.200a1 1 0 0 1-1.500-1.500l4.600-4.500', here: 'M3 4h12v8H3zM7 15h4M9 12v3', cloud: 'M5.500 13.500a3 3 0 0 1-.3-6 4 4 0 0 1 7.700-.5 3.300 3.300 0 0 1-.4 6.500z', save: 'M9 3v8M5.800 8 9 11.200 12.200 8M3.500 14.500h11', page: 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM2.800 9h12.400M9 2.500c2.300 2 2.300 11 0 13M9 2.500c-2.300 2-2.300 11 0 13',
};
export const artOf = (name: string): string => ICONS[looksOf(name) || 'file'];
export const when = (t: number): string => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) : '');
export const moment = (t: number): string => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const many = (n: number, what: string): string => `${n.toLocaleString('en-GB')} ${what}${n === 1 ? '' : 's'}`;

/** One line to type, such as a new name. What comes before the ending is chosen already */
export function Ask({ title, word, value, done }: { title: string; word: string; value: string; done: (x: string | null) => void }) {
  const [x, set] = useState(value);
  const el = useRef<HTMLInputElement>(null);
  useEffect(() => { const i = el.current!; i.focus(); const dot = value.lastIndexOf('.'); i.setSelectionRange(0, dot > 0 ? dot : value.length); }, []);
  return <Sheet name={title} done={() => done(null)}><form onSubmit={(e) => { e.preventDefault(); if (x.trim()) done(x.trim()); }}><h2>{title}</h2><input ref={el} class="in_" aria-label="Name" maxLength={180} autocomplete="off" spellcheck={false} value={x} onInput={(e) => set(e.currentTarget.value)} /><div class="row"><button type="button" class="calm" onClick={() => done(null)}>Cancel</button><button class="main" disabled={!x.trim()}>{word}</button></div></form></Sheet>;
}
