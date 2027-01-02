import { useEffect, useState } from 'preact/hooks';
import type { JobView } from '../shared/cloud.ts';
import { sizeOf } from '../shared/cloud.ts';
import type { Attached } from '../shared/view.ts';
import { Glyph } from '../pdf/room.tsx';
import { BIN, PLUS } from './parts.tsx';

interface Now { on: boolean; all: Record<string, Attached[]>; jobs: JobView[] }
const w = window as unknown as { attach: { load(): Promise<Now>; open(id: string): Promise<void>; drop(id: string): Promise<void>; add(of: string): Promise<number | { error: string }>; take(of: string, files: File[]): Promise<number | { error: string }> }; docs: { on(run: (what: string) => void): void } };

const ears = new Set<() => void>();
w.docs.on((what) => { if (what === 'stored') for (const f of ears) f(); });

/** The files of an invoice or an expense, such as the receipt. Without a storage there is nothing to see */
export function Clips({ of, say }: { of: string; say: (t: string) => void }) {
  const [x, set] = useState<Now | null>(null);
  useEffect(() => { const load = () => void w.attach.load().then(set); load(); ears.add(load); return () => void ears.delete(load); }, []);
  const all = x?.all[of] ?? [];
  if (!x || (!x.on && !all.length)) return null;
  const told = (p: Promise<number | { error: string }>) => void p.then((y) => { if (typeof y === 'object') say(y.error); });
  return (
    <section class="clips-b" aria-label="Files" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); const files = [...(e.dataTransfer?.files ?? [])]; if (files.length && x.on) told(w.attach.take(of, files)); }}>
      <h2>Files</h2>
      <ul class="steps_">{all.map((f) => <li key={f.id}><span><b>{f.name}</b><small>{sizeOf(f.size)}</small></span><button type="button" class="calm" aria-label={`Open ${f.name}`} onClick={() => void w.attach.open(f.id)}>Open</button><button type="button" class="icon" aria-label={`Put ${f.name} in the bin`} title="Put it in the bin" onClick={() => void w.attach.drop(f.id)}><Glyph d={BIN} /></button></li>)}
        {x.jobs.filter((j) => j.of === of).map((j) => <li key={j.id}><span><b>{j.name}</b><small>{j.trouble || 'On its way'}</small></span></li>)}</ul>
      {x.on && <button type="button" class="calm wide_" onClick={() => told(w.attach.add(of))}><Glyph d={PLUS} />Attach a file</button>}
    </section>
  );
}
