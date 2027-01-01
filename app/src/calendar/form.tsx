import { useMemo, useState } from 'preact/hooks';
import { BIN, Form, Head, PEN, useForm } from '../bills/parts.tsx';
import { between, type Ev, EVENT_COLOURS, here, later, MINDS, mindSays, movedRule, type Repeat, repeatOf, repeatSays, ruleOf, type Words } from '../shared/events.ts';
import { isWall } from '../shared/remind.ts';
import { Field, Glyph, NumberIn } from '../pdf/room.tsx';
import { type All, ICONS, Sheet, spanText, type Thing, w } from './parts.tsx';

export interface Draft extends Words { home: string }
/** What of it can't be different on one day only */
export const deep = (a: Draft, b: Draft): boolean => (['mind', 'color', 'zone', 'all', 'home'] as const).some((k) => a[k] !== b[k]) || (a.rule !== b.rule && movedRule(a.rule, a.from, b.from, b.zone, b.all) !== b.rule);

const zoneName = (z: string) => z.split('/').pop()!.replaceAll('_', ' ');
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const linked = (t: string) => t.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).map((x, i) => (i % 2 ? <button key={i} type="button" class="link-c" onClick={() => void w.docs.link(x)}>{x}</button> : x));

/** One that is looked at */
export function Look({ x, all, edit, drop, save, done }: { x: Thing; all: All; edit: () => void; drop: () => void; save: () => void; done: () => void }) {
  const { ev } = x;
  const home = all.accounts.find((a) => a.id === ev?.home);
  const zone = ev && !ev.all && ev.zone && ev.zone !== here() ? ev.zone : '';
  const swap = ev?.swaps.find((s) => s.of === x.of);
  const note = swap?.note ?? ev?.note ?? '';
  return (
    <Sheet name={x.title} done={done}>
      <h2>{x.title}</h2>
      <ul class="facts-c">
        <li><Glyph d={ICONS.clock} /><span>{spanText(x, all.h24, true)}{zone && <small>{new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: !all.h24 }).format(x.from)} in {zoneName(zone)}</small>}</span></li>
        {ev?.rule && <li><Glyph d={ICONS.again} /><span>{repeatSays(ev.rule, ev.from, ev.zone)}{swap && <small>This one is different from the others</small>}</span></li>}
        {x.where && <li><Glyph d={ICONS.map} /><span>{linked(x.where)}</span></li>}
        {ev && ev.mind !== null && <li><Glyph d={ICONS.bell} /><span>{mindSays(ev.mind, ev.all)}</span></li>}
        {ev && ev.guests > 0 && <li><Glyph d={ICONS.people} /><span>{ev.guests} invited<small>Who they are is in {home?.name ?? 'that calendar'}. If you change or delete this, that calendar may tell them.</small></span></li>}
        {note && <li><Glyph d={ICONS.note} /><span class="note-c">{linked(note)}</span></li>}
        <li><Glyph d={x.kind === 'link' ? ICONS.link : home ? ICONS.cloud : ICONS.calendar} /><span>{x.kind === 'link' ? 'From a link' : (home?.name ?? 'Dockyard')}{x.still && <small>{x.kind === 'link' ? 'A link can only be looked at. Change it where it comes from.' : 'You chose to only look at this calendar, or its owner did.'}</small>}</span></li>
      </ul>
      <div class="row">{ev && !x.still && <button type="button" class="icon" aria-label="Delete" title="Delete" onClick={drop}><Glyph d={BIN} /></button>}{ev && <button type="button" class="calm" onClick={save}>Save as a file</button>}<span class="grow" /><button type="button" class="calm" onClick={done}>Close</button>{ev && !x.still && <button type="button" class="main" autofocus onClick={edit}><Glyph d={PEN} />Change</button>}</div>
    </Sheet>
  );
}

const ZONES = Intl.supportedValuesOf('timeZone');
export function Edit({ start, name, all, dirty, save, cancel }: { start: Draft; name: string; all: All; dirty: (on: boolean) => void; save: (x: Draft) => void; cancel: () => void }) {
  const { x, set, changed } = useForm<Draft>(() => start, dirty);
  const [own, setOwn] = useState(false);
  const zone = x.all ? '' : x.zone;
  const rep = useMemo(() => (x.rule ? repeatOf(x.rule, x.from, zone) : null), [x.rule, x.from, zone]);
  const given = useMemo(() => { try { return [...new Set([here(), ...ZONES])]; } catch { return [here()]; } }, []);
  /** The end goes along. So does the day of the week, or of the month, on which it repeats */
  const from = (at: string) => {
    if (!isWall(at)) return;
    set({ from: at, to: later(at, between(x.from, x.to)), rule: movedRule(x.rule, x.from, at, zone, x.all) });
  };
  const to = (at: string) => { if (isWall(at)) set({ to: at }); };
  const repeat = (r: Repeat) => set({ rule: ruleOf(r, x.from, zone, x.all) });
  const plain: Repeat = { every: 1, unit: 'week', days: [], by: 'date', until: '', count: 0 };
  const day = new Date(`${x.from}Z`).getUTCDay();
  const usual: [string, string][] = (() => {
    const of = (r: Partial<Repeat>) => ruleOf({ ...plain, ...r }, x.from, zone, x.all);
    const date = Number(x.from.slice(8, 10));
    return [{ unit: 'day' as const }, { unit: 'week' as const, days: [1, 2, 3, 4, 5] }, { unit: 'week' as const, days: [day] }, { unit: 'month' as const }, ...(date <= 28 ? [{ unit: 'month' as const, by: 'nth' as const }] : []), { unit: 'year' as const }].map((r) => { const rule = of(r); return [rule, repeatSays(rule, x.from, zone)]; });
  })();
  const isUsual = !x.rule || usual.some(([r]) => r === x.rule);
  const showOwn = Boolean(x.rule) && (own || !isUsual) && rep;
  const minds = x.all ? [-540, 900, 2340, 9540] : [...MINDS];
  const homes = all.accounts.filter((a) => a.way === 'both' || a.id === x.home);
  const wrong = !x.title.trim() ? 'Give it a title.' : x.to < x.from ? 'It ends before it begins.' : '';
  return (
    <div class="page_ slim_">
      <Head title={name} back={{ to: 'Calendar', go: cancel }} />
      <Form name={name} wrong={wrong} save={() => save({ ...x, title: x.title.trim(), zone })} still={!changed && name !== 'New event'} cancel={cancel}>
        <Field label="Title"><input class="in_" data-first value={x.title} maxLength={300} onInput={(e) => set({ title: e.currentTarget.value })} /></Field>
        <label class="check_"><input type="checkbox" checked={x.all} onChange={(e) => { const on = e.currentTarget.checked; set(on ? { all: true, from: `${x.from.slice(0, 10)}T00:00`, to: `${x.to.slice(0, 10)}T00:00`, zone: '', mind: x.mind === null ? null : -540 } : { all: false, from: `${x.from.slice(0, 10)}T09:00`, to: `${x.to.slice(0, 10)}T10:00`, zone: here(), mind: x.mind === null ? null : 10 }); }} />All day</label>
        <div class="whens-c">
          <fieldset><legend>Begins</legend><input class="in_" type="date" aria-label="First day" value={x.from.slice(0, 10)} onInput={(e) => from(`${e.currentTarget.value}${x.from.slice(10)}`)} />{!x.all && <input class="in_" type="time" aria-label="Begins at" value={x.from.slice(11)} onInput={(e) => from(`${x.from.slice(0, 11)}${e.currentTarget.value.slice(0, 5)}`)} />}</fieldset>
          <fieldset><legend>Ends</legend><input class="in_" type="date" aria-label="Last day" value={x.to.slice(0, 10)} onInput={(e) => to(`${e.currentTarget.value}${x.to.slice(10)}`)} />{!x.all && <input class="in_" type="time" aria-label="Ends at" value={x.to.slice(11)} onInput={(e) => to(`${x.to.slice(0, 11)}${e.currentTarget.value.slice(0, 5)}`)} />}</fieldset>
        </div>
        {!x.all && <Field label="Time zone"><select class="in_" value={x.zone} onChange={(e) => set({ zone: e.currentTarget.value })}><option value="">Wherever I am</option>{given.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}{z === here() ? ' (here)' : ''}</option>)}{x.zone && !given.includes(x.zone) && <option value={x.zone}>{x.zone}</option>}</select></Field>}
        <Field label="Repeats"><select class="in_" value={!x.rule ? '' : showOwn || !isUsual ? 'own' : x.rule} onChange={(e) => { const v = e.currentTarget.value; setOwn(v === 'own'); if (v !== 'own') set({ rule: v }); else if (!rep) set({ rule: ruleOf({ ...plain, days: [day] }, x.from, zone, x.all) }); }}><option value="">Once</option>{usual.map(([r, s]) => <option key={r} value={r}>{s}</option>)}<option value="own">{x.rule && !rep ? 'In its own way, as it is now' : 'Another way'}</option></select></Field>
        {showOwn && <div class="own-c">
          <div class="row"><span>Every</span><NumberIn label="Every how many" value={rep.every} min={1} max={99} set={(every) => repeat({ ...rep, every })} /><select class="in_" aria-label="Days, weeks, months or years" value={rep.unit} onChange={(e) => { const unit = e.currentTarget.value as Repeat['unit']; repeat({ ...rep, unit, by: 'date', days: unit === 'week' ? [day] : [] }); }}><option value="day">{rep.every === 1 ? 'day' : 'days'}</option><option value="week">{rep.every === 1 ? 'week' : 'weeks'}</option><option value="month">{rep.every === 1 ? 'month' : 'months'}</option><option value="year">{rep.every === 1 ? 'year' : 'years'}</option></select></div>
          {rep.unit === 'week' && <div class="row" role="group" aria-label="On which days">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = rep.days.includes(d); return <button key={d} type="button" class={`wd-c ${on ? 'on' : ''}`} aria-pressed={on} aria-label={NAMES[d]} disabled={d === day} title={d === day ? 'It begins on this day' : NAMES[d]} onClick={() => repeat({ ...rep, days: on ? rep.days.filter((y) => y !== d) : [...rep.days, d] })}>{LETTERS[d]}</button>; })}</div>}
          {rep.unit === 'month' && <select class="in_" aria-label="On which day of the month" value={rep.by} onChange={(e) => repeat({ ...rep, by: e.currentTarget.value as Repeat['by'] })}>{(['date', 'nth', 'last'] as const).filter((by) => by === 'date' || (by === 'last' ? Number(x.from.slice(8, 10)) + 7 > new Date(Date.UTC(Number(x.from.slice(0, 4)), Number(x.from.slice(5, 7)), 0)).getUTCDate() : Number(x.from.slice(8, 10)) <= 28)).map((by) => <option key={by} value={by}>{repeatSays(ruleOf({ ...plain, unit: 'month', by }, x.from, zone, x.all), x.from, zone).replace(/^Every month o/, 'O')}</option>)}</select>}
          <div class="row"><select class="in_" aria-label="When it ends" value={rep.until ? 'until' : rep.count ? 'count' : ''} onChange={(e) => { const v = e.currentTarget.value; repeat({ ...rep, until: v === 'until' ? later(x.from, 90 * 1440).slice(0, 10) : '', count: v === 'count' ? 10 : 0 }); }}><option value="">It doesn’t end</option><option value="until">Until a day</option><option value="count">After so many times</option></select>{rep.until && <input class="in_" type="date" aria-label="Until" value={rep.until} min={x.from.slice(0, 10)} onInput={(e) => { const u = e.currentTarget.value; if (isWall(`${u}T00:00`) && u >= x.from.slice(0, 10)) repeat({ ...rep, until: u }); }} />}{rep.count > 0 && <NumberIn label="How many times" value={rep.count} min={1} max={999} set={(count) => repeat({ ...rep, count })} />}</div>
          <p>{repeatSays(x.rule, x.from, zone)}</p>
        </div>}
        <Field label="Where"><input class="in_" value={x.where} maxLength={500} placeholder="A place, or the link of a call" onInput={(e) => set({ where: e.currentTarget.value })} /></Field>
        <Field label="Remind me"><select class="in_" value={x.mind === null ? '' : String(x.mind)} onChange={(e) => set({ mind: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}><option value="">No</option>{[...new Set([...minds, ...(x.mind === null ? [] : [x.mind])])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{mindSays(m, x.all)}</option>)}</select></Field>
        {x.mind !== null && !all.behind && <p class="hint-c">It can only be said while Dockyard is open. In Settings, You, it can stay on in the background.</p>}
        {(homes.length > 0 || x.home) && <Field label="Calendar"><select class="in_" value={homes.some((a) => a.id === x.home) ? x.home : ''} onChange={(e) => set({ home: e.currentTarget.value })}><option value="">Dockyard</option>{homes.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.user}</option>)}</select></Field>}
        <div class="named_"><span id="c-colour">Colour</span><div class="inks_" role="group" aria-labelledby="c-colour"><button type="button" class={`none-c ${x.color ? '' : 'on'}`} aria-pressed={!x.color} aria-label="The colour of its calendar" title="The colour of its calendar" onClick={() => set({ color: '' })} />{EVENT_COLOURS.map((c, i) => <button key={c} type="button" class={x.color === c ? 'on' : ''} style={{ background: c }} aria-pressed={x.color === c} aria-label={['Blue', 'Teal', 'Green', 'Yellow', 'Orange', 'Red', 'Purple', 'Indigo'][i]} title={['Blue', 'Teal', 'Green', 'Yellow', 'Orange', 'Red', 'Purple', 'Indigo'][i]} onClick={() => set({ color: c })} />)}</div></div>
        <Field label="Note"><textarea class="in_" rows={4} value={x.note} maxLength={20_000} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div>
  );
}
export const draftOf = (x: Thing): Draft => {
  const ev = x.ev as Ev;
  const swap = ev.swaps.find((s) => s.of === x.of);
  const from = swap?.from ?? (x.of || ev.from);
  return { title: x.title, where: x.where, note: swap?.note ?? ev.note, color: ev.color, from, to: swap?.to ?? later(from, between(ev.from, ev.to)), all: ev.all, zone: ev.zone, rule: ev.rule, mind: ev.mind, home: ev.home };
};
