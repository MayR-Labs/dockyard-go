import { useEffect, useState } from 'preact/hooks';
import { leftText, sizeText } from '../shared/loads.ts';
import type { LoadView, View } from '../shared/view.ts';
import { type Pin } from '../shared/model.ts';
import { act, ago, Icon, Panel } from './parts.tsx';
import { Ring } from './timer.tsx';

/** In the frame while something is downloaded */
export function LoadPill({ v, open }: { v: View; open: () => void }) {
  const { on, part } = v.loads;
  const says = part === null ? String(on) : `${Math.floor(part * 100)}%`;
  return <button class="pill" aria-label={`Downloads, ${on === 1 ? 'one runs' : `${on} run`}${part === null ? '' : `, ${says}`}`} title="Downloads" onClick={open}><Ring part={part ?? 0.25} size={18} line={3} /><span>{says}</span></button>;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function Line({ x, go }: { x: LoadView; go: (how: string) => void }) {
  const on = x.state === 'going' || x.state === 'paused' || x.state === 'lost';
  const part = x.size ? Math.min(1, x.got / x.size) : null;
  const size = x.size ? `${sizeText(x.got)} of ${sizeText(x.size)}` : sizeText(x.got);
  const says = x.state === 'going' ? [size, x.speed ? `${sizeText(x.speed)} a second` : '', leftText(x.got, x.size, x.speed)].filter(Boolean).join(', ')
    : x.state === 'paused' ? `Paused, ${size}` : x.state === 'lost' ? `The connection was lost, ${size}` : x.state === 'failed' ? 'It didn’t arrive' : x.state === 'stopped' ? 'You stopped it'
    : x.gone ? 'The file isn’t there any more' : sizeText(x.size);
  const b = (how: string, name: string) => <button class="calm soft_" aria-label={`${name}: ${x.name}`} onClick={() => go(how)}>{name}</button>;
  return (
    <li class={x.gone || x.state === 'failed' || x.state === 'stopped' ? 'dl-gone' : ''}>
      <div class="dl-head"><b>{x.name}</b>{!on && <button class="icon" aria-label={`Take ${x.name} off the list`} title="Take it off the list. The file stays" onClick={() => go('remove')}><Icon name="close" /></button>}</div>
      <small>{says}</small><small>{[x.site, ago(x.at)].filter(Boolean).join(', ')}</small>
      {on && <div class="dl-bar" role="progressbar" aria-label={x.name} aria-valuemin={0} aria-valuemax={100} {...(part === null ? {} : { 'aria-valuenow': Math.round(part * 100) })}><i style={{ width: `${(part ?? 0.3) * 100}%` }} /></div>}
      <div class="row">
        {x.state === 'going' && b('pause', 'Pause')}{(x.state === 'paused' || x.state === 'lost') && b('resume', 'Go on')}{on && b('cancel', 'Stop')}
        {x.again && b('again', 'Try again')}
        {x.state === 'done' && !x.gone && <>{b('open', 'Open')}{x.tool && b(x.tool, x.tool === 'pdf' ? 'Edit' : 'Look at it')}{b('show', 'Show')}{b('trash', 'Delete the file')}</>}
      </div>
    </li>
  );
}

export function DownloadsPanel({ v, close, settings }: { v: View; close: () => void; settings: () => void }) {
  const [all, setAll] = useState<LoadView[] | null>(null);
  const [q, setQ] = useState('');
  const pins: Pin[] = v.profile.look.pins;
  const pinned = pins.includes('downloads');
  const load = () => act('loads').then((x) => setAll(x as LoadView[]));
  useEffect(() => void load(), [v.loads.turn]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const some = (all ?? []).filter((x) => words.every((w) => plain(`${x.name} ${x.site}`).includes(w)));
  const go = (x: LoadView) => (how: string) => { if (how === 'pdf' || how === 'data') { close(); void act(how, x.file); } else void act('load', how, x.id).then(load); };
  return (
    <Panel name="Downloads" place="right" close={close}>
      <div class="row" style={{ justifyContent: 'space-between' }}><h2>Downloads</h2><button class="calm" disabled={!all?.some((x) => x.state === 'done' || x.state === 'failed' || x.state === 'stopped')} title="Only the list. The files stay" onClick={() => void act('load', 'clear', '').then(load)}>Clear the list</button></div>
      {all && all.length > 0 && <input class="field" data-first type="search" aria-label="Search the downloads" placeholder="Search by name or site" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
      {all && !all.length && <p class="lead" style={{ margin: '12px 0' }}>What your apps download shows here. The list stays on this computer, and nothing from a private tab is in it.</p>}
      {all && all.length > 0 && !some.length && <p class="lead" style={{ margin: '12px 0' }}>Nothing is called that.</p>}
      <ul class="dl-list">{some.map((x) => <Line key={x.id} x={x} go={go(x)} />)}</ul>
      <div class="dl-foot"><button class="link" onClick={settings}>Where they go</button>{!v.off.includes('downloads' as never) && <button class="link" aria-pressed={pinned} onClick={() => void act('look', { pins: pinned ? pins.filter((p) => p !== 'downloads') : [...pins, 'downloads'] })}>{pinned ? 'Take it out of the top bar' : 'Keep it in the top bar'}</button>}</div>
    </Panel>
  );
}
