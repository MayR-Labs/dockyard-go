import { useEffect, useState } from 'preact/hooks';
import { type Clock, CLOCKS, COLONS, DATES, PARTS, SWEEPS, dateText, DIALS, LETTERS, SIZES, type Span, SPANS } from '../shared/clock.ts';
import { HOME_PARTS, type HomePart, LIMIT, type PhotoFrom } from '../shared/home.ts';
import type { Tool } from '../shared/model.ts';
import { nextDay, SEASON_IDS, type SeasonId, SEASONS } from '../shared/season.ts';
import type { View, WorkspaceView } from '../shared/view.ts';
import { ClockFace, useNow } from './clock.tsx';
import { act, Choice, Icon, NameField, Panel, Toggle } from './parts.tsx';
import { photoOf } from './picture.ts';
import { changeHome, changeMe, useHome } from './saved.ts';
import { CalendarLinks, PlaceField } from './widgets.tsx';

function Mine() {
  const [all, setAll] = useState<{ name: string; src: string }[]>([]);
  const [says, say] = useState('');
  const load = () => act('myPhotos').then((x) => setAll(x as typeof all));
  useEffect(() => void load(), []);
  const add = async (files: File[]) => {
    let bad = 0;
    for (const f of files) {
      const ok = await photoOf(f).then((x) => act('addPhoto', x)).catch(() => false);
      if (!ok) bad++;
    }
    say(bad ? `${bad === 1 ? 'One file' : `${bad} files`} couldn’t be added. Dockyard keeps up to ${LIMIT.photos} photos.` : '');
    await load();
    void changeMe({ photos: 'mine' });
  };
  return (
    <div class="mine" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...(e.dataTransfer?.files ?? [])]); }}>
      {all.map((p) => <span key={p.name} class="shot"><img src={p.src} alt="" /><button aria-label="Remove this photo" title="Remove" onClick={() => void act('removePhoto', p.name).then(load)}><Icon name="close" /></button></span>)}
      <label class="pick"><Icon name="plus" />Add photos<input type="file" class="gone" accept="image/*" multiple onChange={(e) => { const files = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void add(files); }} /></label>
      {says && <p class="hint">{says}</p>}
    </div>
  );
}

const FROM: readonly (readonly [string, PhotoFrom])[] = [['Dockyard’s', 'dockyard'], ['Online', 'online'], ['My own', 'mine'], ['None', 'none']];
const ABOUT: Record<PhotoFrom, string> = {
  dockyard: 'Twelve landscapes that come with Dockyard, another one each day. They work offline.',
  online: 'Each day one of the best landscapes on Wikimedia Commons, with the name of who took it. Dockyard gets it from Wikimedia, who see your internet address, as any site does.',
  mine: 'Your photos stay on this computer. A smaller copy is kept, and the original isn’t touched.',
  none: 'Only the colour of your theme.',
};

const TABS = [['What is on it', 'parts'], ['Clock', 'clock'], ['Holidays', 'days'], ['Photos', 'photos'], ['Words', 'words'], ['Weather', 'more']] as const;
type Tab = (typeof TABS)[number][1];

/** Home shows it for a moment, whatever the day is */
export const lookAt = (id: SeasonId) => window.dispatchEvent(new CustomEvent('look-at-season', { detail: id }));

export function HomePanel({ v, w, close }: { v: View; w: WorkspaceView; close: () => void }) {
  const at = useHome(w.id);
  const now = useNow(true);
  const [tab, setTab] = useState<Tab>('parts');
  if (!at) return null;
  const { home, me } = at;
  const { clock, seasons } = me;
  const set = (x: Partial<Clock>) => void changeMe({ clock: { ...clock, ...x } });
  const flip = (s: Span) => set({ spans: (Object.keys(SPANS) as Span[]).filter((x) => clock.spans.includes(x) !== (x === s)) });
  const choose = (on: SeasonId[]) => void changeMe({ seasons: { on, asked: true } });
  /** Each choice is shown as it would look */
  const faces = (name: string, all: readonly (readonly [string, string])[], is: string, look: (x: string) => Clock, pick: (x: string) => void) => (
    <section role="group" aria-label={name}><h3>{name}</h3><div class="looks_">{all.map(([t, x]) => <button key={x} class={x === is ? 'on' : ''} aria-pressed={x === is} aria-label={t} onClick={() => pick(x)}><span aria-hidden="true"><ClockFace d={now} clock={look(x)} h24={me.h24} /></span>{t}</button>)}</div></section>
  );
  const few = { ...clock, seconds: false, ampm: false };
  return (
    <Panel name="Change Home" place="right homepanel" close={close}>
      <h2>Home</h2>
      <div class="cats" role="group" aria-label="What to change">{TABS.map(([t, x], i) => <button key={x} {...(i ? {} : { 'data-first': true })} class={tab === x ? 'on' : ''} aria-pressed={tab === x} onClick={() => setTab(x)}>{t}</button>)}</div>

      {tab === 'parts' && <>
        <p class="lead">These are for {w.name}. Everything else is the same in every workspace.</p>
        <Toggle title="Show Home when this workspace opens" on={home.first} set={(first) => void changeHome(w.id, { first })} />
        <h3>What is on it</h3>
        {(Object.entries(HOME_PARTS) as [HomePart, string][]).filter(([k]) => !v.off.includes(k as Tool)).map(([k, name]) => <Toggle key={k} title={name} on={home.show[k]} set={(on) => { void changeHome(w.id, { show: { ...home.show, [k]: on } }); if (k === 'mantra' && on && !me.mantra.trim()) setTab('words'); }} />)}
      </>}

      {tab === 'clock' && <>
        {!home.show.clock && <div class="row"><p class="hint grow">The clock isn’t on this Home.</p><button class="calm" onClick={() => void changeHome(w.id, { show: { ...home.show, clock: true } })}>Show it</button></div>}
        {faces('Kind of clock', CLOCKS, clock.kind, (kind) => ({ ...few, kind: kind as Clock['kind'] }), (kind) => set({ kind: kind as Clock['kind'] }))}
        {clock.kind === 'analogue' && faces('Dial', DIALS, clock.dial, (dial) => ({ ...clock, dial: dial as Clock['dial'] }), (dial) => set({ dial: dial as Clock['dial'] }))}
        {clock.kind === 'percent' && faces('Percentage', PARTS, clock.part, (part) => ({ ...few, part: part as Clock['part'] }), (part) => set({ part: part as Clock['part'] }))}
        {clock.kind !== 'analogue' && !(clock.kind === 'percent' && clock.part === 'circle') && faces('Letters', LETTERS, clock.letters, (letters) => ({ ...few, letters: letters as Clock['letters'] }), (letters) => set({ letters: letters as Clock['letters'] }))}
        <Choice title="Size" value={clock.size} options={SIZES} pick={(size) => set({ size })} />
        {clock.kind === 'digital' && <>
          <Choice title="Hours" value={me.h24} options={[['24 hours', true], ['12 hours', false]]} pick={(h24) => void changeMe({ h24 })} />
          {!me.h24 && <Toggle title="AM and PM" on={clock.ampm} set={(ampm) => set({ ampm })} />}
        </>}
        {clock.kind !== 'words' && !(clock.kind === 'percent' && clock.part === 'circle') && <Toggle title={clock.kind === 'percent' ? 'One more figure' : clock.kind === 'analogue' ? 'Second hand' : 'Seconds'} on={clock.seconds} set={(seconds) => set({ seconds })} />}
        {clock.kind === 'digital' && <Choice title="The : between the figures" value={clock.colon} options={COLONS} pick={(colon) => set({ colon })} />}
        {clock.kind === 'analogue' && clock.seconds && <Choice title="How it moves" value={clock.sweep} options={SWEEPS} pick={(sweep) => set({ sweep })} />}
        <label for="me-date">Date</label>
        <select id="me-date" class="field" value={clock.date} onChange={(e) => set({ date: e.currentTarget.value as Clock['date'] })}>{DATES.map(([, x]) => <option key={x} value={x}>{x === 'none' ? 'No date' : dateText(now, x)}</option>)}</select>
        <h3>How much is over</h3>
        <Toggle title="Show it on this Home" on={home.show.progress} set={(progress) => void changeHome(w.id, { show: { ...home.show, progress } })} />
        {home.show.progress && <div class="choice" role="group" aria-label="Of what">{(Object.entries(SPANS) as [Span, string][]).map(([s, t]) => <button key={s} class={clock.spans.includes(s) ? 'on' : ''} aria-pressed={clock.spans.includes(s)} onClick={() => flip(s)}>{t}</button>)}</div>}
      </>}

      {tab === 'days' && <>
        <p class="lead">On the days that you choose, something drifts behind what is on Home, and it greets you for the day.</p>
        <div class="row" style={{ margin: '0 0 10px' }}><button class="calm" disabled={seasons.on.length === SEASON_IDS.length} onClick={() => choose([...SEASON_IDS])}>All of them</button><button class="calm" disabled={!seasons.on.length} onClick={() => choose([])}>None</button></div>
        {SEASON_IDS.map((id) => {
          const [s, on, next] = [SEASONS[id], seasons.on.includes(id), nextDay(id, now)];
          return (
            <div key={id} class="season_">
              <button class={`switch slim ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => choose(SEASON_IDS.filter((x) => seasons.on.includes(x) !== (x === id)))}><span><b>{s.name}</b><small>{s.about}.{!next ? '' : next <= now ? ' It is on now' : ` Next: ${next.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`}</small></span><span class="knob" /></button>
              <button class="take" aria-label={`See ${s.name}`} title="See it" onClick={() => lookAt(id)}><Icon name="eye" /></button>
            </div>
          );
        })}
      </>}

      {tab === 'photos' && <>
        <Choice<PhotoFrom> title="Photos" value={me.photos} options={FROM} pick={(photos) => void changeMe({ photos })} hint={ABOUT[me.photos]} />
        {me.photos === 'mine' && <Mine />}
      </>}

      {tab === 'words' && <>
        <label for="me-name">Your name, for the greeting</label>
        <NameField id="me-name" value={me.name} save={(name) => void changeMe({ name, asked: true })} />
        <label for="me-mantra">Your mantra</label>
        <textarea id="me-mantra" class="field quotes" maxLength={LIMIT.mantra} defaultValue={me.mantra} placeholder="One thing at a time" onBlur={(e) => e.currentTarget.value !== me.mantra && void changeMe({ mantra: e.currentTarget.value })} />
        <p class="hint">It is under the greeting. With several, one on each line, every day has another one.</p>
        <label for="me-quotes">Your own quotes</label>
        <textarea id="me-quotes" class="field quotes" maxLength={LIMIT.quotes} defaultValue={me.quotes} placeholder={'One on each line — and who said it'} onBlur={(e) => e.currentTarget.value !== me.quotes && void changeMe({ quotes: e.currentTarget.value })} />
        <p class="hint">Leave it empty for the ones that come with Dockyard.</p>
      </>}

      {tab === 'more' && <>
        <h3>Weather</h3>
        <PlaceField me={me} />
        <h3>Calendars</h3>
        <CalendarLinks me={me} />
      </>}
    </Panel>
  );
}
