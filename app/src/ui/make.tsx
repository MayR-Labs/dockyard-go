import { useState } from 'preact/hooks';
import type { Mine } from '../shared/model.ts';
import { addressFrom, hostOf, nameFrom, onTheWeb } from '../shared/web.ts';
import { APPS, type Entry } from './catalogue.tsx';
import { act, ArtField, Panel } from './parts.tsx';

const CATEGORIES = [...new Set(APPS.map((a) => a.category))].sort();
const COLORS = ['#26323a', '#12557a', '#1c6b4a', '#6b3a78', '#9c3b2e', '#7a5a10', '#a03060', '#4338ca'];

/** An app that isn't in the catalogue, with a name and an icon of its own */
export function Make({ from, place, close, add }: { from: Partial<Mine>; place: string; close: () => void; add: (e: Entry) => void }) {
  const [x, set] = useState({ name: from.name ?? '', url: from.url ?? '', category: from.category ?? 'Productivity', color: from.color ?? COLORS[0]!, art: from.art ?? null });
  const [says, say] = useState('');
  const change = (y: Partial<typeof x>) => { set({ ...x, ...y }); say(''); };
  const url = addressFrom(x.url);
  const name = x.name.trim() || (url ? nameFrom(url) : '');
  const save = async () => {
    if (!url) return void say('That doesn’t look like a web address. Try something like tools.example.com.');
    const made = (await act('saveMine', { ...(from.id ? { id: from.id } : {}), ...x, name, url })) as Mine;
    return made;
  };
  return (
    <Panel name={from.id ? `Change ${from.name}` : 'Make your own app'} place="middle tall" close={close} dim>
      <h2>{from.id ? `Change ${from.name}` : 'Make your own app'}</h2>
      <p class="lead">For a site that isn’t in the catalogue. You find it under My apps, in all your profiles. It isn’t sent to us.</p>
      <label for="mk-url">Address</label>
      <input id="mk-url" {...(from.url ? {} : { 'data-first': true })} class="field" value={x.url} placeholder="tools.example.com" spellcheck={false} autocomplete="off" onInput={(e) => change({ url: e.currentTarget.value })} />
      <label for="mk-name">Name</label>
      <input id="mk-name" {...(from.url ? { 'data-first': true } : {})} class="field" value={x.name} maxLength={40} placeholder={url ? nameFrom(url) : 'Shop admin'} onInput={(e) => change({ name: e.currentTarget.value })} />
      <label for="mk-cat">Category</label>
      <select id="mk-cat" class="field" value={x.category} onChange={(e) => change({ category: e.currentTarget.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      <h3>Icon</h3>
      <ArtField app={{ name: name || '?', color: x.color, url: url ?? '', art: x.art }} set={(art) => change({ art })} none="Without a picture, the icon of the site shows once you have opened it." />
      {!x.art && <div class="dots" role="group" aria-label="Colour behind the letter">{COLORS.map((c) => <button key={c} aria-label={c} aria-pressed={c === x.color} class={c === x.color ? 'on' : ''} style={{ background: c }} onClick={() => change({ color: c })} />)}</div>}
      {says && <p class="hint" role="alert" style={{ color: 'var(--danger)' }}>{says}</p>}
      <div class="row end">
        {from.id && <button class="stop" style={{ marginRight: 'auto' }} onClick={() => { close(); void act('removeMine', from.id); }}>Delete</button>}
        <button class={from.id ? 'main' : 'calm'} onClick={() => void save().then((m) => m && close())}>Save</button>
        <button class={from.id ? 'calm' : 'main'} onClick={() => void save().then((m) => m && add(m))}>Save and add to {place}</button>
      </div>
      <div class="suggest">
        <b>Would others use it too?</b>
        <p>{!url || onTheWeb(url) ? <>Suggest it for the catalogue. On GitHub, the name, the category and {url ? <b>{hostOf(url)}</b> : 'the address'} are filled in, and you need an account there. The form is for everybody else. Both open in your browser, and you send it from there.</> : 'Only sites that anybody can open can be in the catalogue, and this one is on your own network.'}</p>
        <button class="calm" disabled={!url || !onTheWeb(url)} onClick={() => void act('suggest', { name, url, category: x.category })}>Suggest it on GitHub</button>
        <button class="calm" style={{ marginLeft: 0 }} disabled={Boolean(url) && !onTheWeb(url!)} onClick={() => void act('tellUs', 'app')}>Use the form</button>
      </div>
    </Panel>
  );
}
