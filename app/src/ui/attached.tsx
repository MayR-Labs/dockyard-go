import { createContext } from 'preact';
import { useContext, useState } from 'preact/hooks';
import type { View } from '../shared/view.ts';
import { act, Icon } from './parts.tsx';
import { failed } from './safe.tsx';

/** Their storage, for what is deep inside the window */
export const Stored = createContext<Pick<View, 'attached' | 'cloud' | 'off'> | null>(null);

/** Puts a file to a task or a note. It is only there with a storage */
export function Clip({ of, name, children }: { of: string; name: string; children?: string }) {
  const s = useContext(Stored);
  const [bad, setBad] = useState('');
  if (s?.cloud.state !== 'on' || s.off.includes('files')) return null;
  const add = () => void act('attach', of).then((x) => setBad(failed(x) ? x.error : ''));
  return <button type="button" class={children ? 'calm clip_' : 'take'} aria-label={`Attach a file to ${name}`} title={bad || 'Attach a file'} onClick={add}><Icon name={bad ? 'warn' : 'clip'} />{children}</button>;
}
/** The files of it, and those on their way */
export function Clips({ of }: { of: string }) {
  const s = useContext(Stored);
  const all = s?.attached[of] ?? [];
  const jobs = s?.cloud.jobs.filter((j) => j.of === of) ?? [];
  if (!all.length && !jobs.length) return null;
  return (
    <ul class="clips_" aria-label="Files">
      {all.map((f) => <li key={f.id}><button type="button" title={`Open ${f.name}`} onClick={() => void act('storedFile', f.id)}><Icon name="clip" /><span class="cut">{f.name}</span></button><button type="button" aria-label={`Take ${f.name} off. It goes in the bin`} title="Put it in the bin" onClick={() => void act('unattach', f.id)}><Icon name="close" /></button></li>)}
      {jobs.map((j) => <li key={j.id} class="on-its-way_"><span class="cut" title={j.trouble}>{j.name}{j.stuck ? `: ${j.trouble}` : '…'}</span></li>)}
    </ul>
  );
}
