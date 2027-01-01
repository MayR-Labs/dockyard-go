import { type DevLook, isPlain, LINES, PLAIN, SCHEMES, SEEN } from '../shared/devlook.ts';
import type { AppView, Size } from '../shared/view.ts';
import { act, Icon, keysFor } from './parts.tsx';

const SIZES: readonly (readonly [string, number, number])[] = [['Phone', 390, 844], ['Small phone', 360, 640], ['Large phone', 440, 956], ['Tablet', 820, 1180], ['Laptop', 1280, 800], ['Desktop', 1920, 1080]];

/** For people who make sites: under the bar of a page, in developer mode */
export function DevBar({ a, size, scale, set, shot }: { a: AppView; size: Size | undefined; scale: number; set: (s: Size | null) => void; shot: () => void }) {
  const known = size && SIZES.find(([, w, h]) => (w === size.w && h === size.h) || (h === size.w && w === size.h));
  const look = a.look ?? PLAIN;
  const tell = (x: Partial<DevLook>) => void act('devLook', a.id, x);
  const pick = <K extends 'scheme' | 'seen' | 'line'>(k: K, label: string, all: Record<DevLook[K], string>) => (
    <select class={`field pick ${look[k] ? 'set_' : ''}`} aria-label={label} title={label} value={look[k]} onChange={(e) => tell({ [k]: e.currentTarget.value })}>{(Object.entries(all) as [string, string][]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
  );
  return (
    <div class="devbar" role="toolbar" aria-label="Developer tools">
      <select class={`field pick ${size ? 'set_' : ''}`} aria-label="Size of the page" title="Size of the page" value={known?.[0] ?? ''} onChange={(e) => { const s = SIZES.find((x) => x[0] === e.currentTarget.value); set(s ? { w: s[1], h: s[2] } : null); }}>
        <option value="">Fits the window</option>
        {SIZES.map(([name, w, h]) => <option key={name} value={name}>{name}, {w} × {h}</option>)}
      </select>
      {size && <><button aria-label="Turn it" title="Turn it" onClick={() => set({ w: size.h, h: size.w })}><Icon name="reload" /></button><span class="note_">{size.w} × {size.h}{scale < 1 && `, shown at ${Math.round(scale * 100)}%`}</span></>}
      {pick('scheme', 'Light or dark', SCHEMES)}
      {pick('seen', 'How it is seen', SEEN)}
      {pick('line', 'Its connection', LINES)}
      <button aria-pressed={look.boxes} title="Draw a line around everything" onClick={() => tell({ boxes: !look.boxes })}>Outlines</button>
      <button aria-pressed={look.type} title="Type over the words of the page, to try others. Nobody else sees it" onClick={() => tell({ type: !look.type })}>Edit text</button>
      {(size || !isPlain(look)) && <button onClick={() => { set(null); tell(PLAIN); }}>Back to normal</button>}
      <span class="grow" />
      <button onClick={() => void act('inspect', a.id)} title={keysFor('inspect')}>Inspect</button>
      <button onClick={() => void act('reload', a.id, true)} title="Without the cache">Full reload</button>
      <button onClick={() => void act('clearSite', a.id)}>Clear site data</button>
      <button onClick={shot} title={keysFor('shot')}>Screenshot</button>
    </div>
  );
}
