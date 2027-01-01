import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useKeeper } from '../bills/keeper.tsx';
import { type Item, Menu, PLUS } from '../bills/parts.tsx';
import { changed, type Ev, here, keepEv, newEv, type Scope, without } from '../shared/events.ts';
import { toIcs } from '../shared/ical.ts';
import { list as listOf, newId, oneOf, rec } from '../shared/read.ts';
import { Glyph, Pick, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { deep, type Draft, draftOf, Edit, Look } from './form.tsx';
import { Bring, Calendars } from './more.tsx';
import { type All, type Choice, Choose, daysFrom, ICONS, isOn, type Kind, type Linked, longDay, many, monday, monthName, monthOf, plus, plusMonths, shortDay, startOf, type Thing, thingsOf, w, wallNow } from './parts.tsx';
import { Days, List, Month, Small } from './views.tsx';

const readKit = (raw: unknown) => { const k = rec(raw); return { view: oneOf(k.view, ['day', 'week', 'month', 'list'] as const, 'week') as Kind, hidden: listOf(k.hidden).filter((x): x is string => typeof x === 'string').slice(0, 60), /** Into which a new one goes */ home: typeof k.home === 'string' ? k.home : '' }; };
type Spot = { place: 'view' | 'calendars' } | { place: 'edit'; x: Thing | null; start: Draft } | { place: 'bring'; name: string; text: string };
const AHEAD = 60;

function Calendar() {
  const [ready, kit, keep] = useKit(readKit);
  const [spot, setSpot] = useState<Spot>({ place: 'view' });
  const [day, setDay] = useState(() => startOf(Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [seen, setSeen] = useState<Thing | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [linked, setLinked] = useState<Linked | null>(null);
  const [ahead, setAhead] = useState(AHEAD);
  const [side, setSide] = useState(false); // the calendars, in a narrow window
  const [wide, setWide] = useState(() => innerWidth);
  const [says, say] = useSays();
  const k = useKeeper<All, 'events'>({ line: w.calendar as never, start: () => ({ events: [], accounts: [], sync: true, tasks: [], links: [], h24: true, behind: true }), into: (x, _, y) => ({ ...x, events: keepEv(x.events, y) }), say });
  const { all, loaded, flush, ask, may, dirty } = k;
  const [own, setOwn] = useState<All | null>(null); // after many were changed at once, until the keeper has them
  const file = useRef<HTMLInputElement>(null);
  const at = own ?? all;
  useEffect(() => setOwn(null), [all]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); const f = () => setWide(innerWidth); window.addEventListener('resize', f); return () => { clearInterval(t); window.removeEventListener('resize', f); }; }, []);
  const fresh = async () => { await flush(); setOwn(await w.calendar.load()); };
  const view = kit?.view ?? 'week';
  const some = wide < 700 ? 3 : 7;
  const [from, until] = view === 'month' ? [monday(monthOf(day)), plus(monday(monthOf(day)), 42)] : view === 'week' ? (some === 7 ? [monday(day), plus(monday(day), 7)] : [day, plus(day, 3)]) : view === 'day' ? [day, plus(day, 1)] : [day, plus(day, ahead)];
  // The links are asked for what is in sight
  const ring = `${from} ${until} ${at.links.map((l) => l.name).join()} ${at.links.length}`;
  const last = useRef('');
  const askLinks = (again = false) => { last.current = ring; if (!at.links.length) return setLinked(null); void w.calendar.links(from, until, again).then((x) => { if (last.current === ring) setLinked(x); }, () => {}); };
  useEffect(() => { if (loaded) askLinks(); }, [ring, loaded]);
  const hidden = useMemo(() => new Set(kit?.hidden), [kit?.hidden]);
  const things = useMemo(() => thingsOf(at, linked, from, until, hidden), [at, linked, from, until, hidden]);
  const inMonth = useMemo(() => { const a = monday(monthOf(day)); return thingsOf(at, null, a, plus(a, 42), hidden); }, [at, monthOf(day), hidden]);

  const go = (to: Spot) => void may().then((yes) => { if (yes) { dirty(false); setSeen(null); setSide(false); setSpot(to); } });
  const show = (v: Kind) => { keep({ view: v }); setAhead(AHEAD); };
  const write = (t: number, whole: boolean) => {
    const near = new Date(); // the next whole hour, if only a day was chosen
    const begin = whole || startOf(t) !== t ? t : new Date(t).setHours(Math.min(23, near.getHours() + 1));
    const home = at.accounts.some((a) => a.id === kit?.home && a.way === 'both') ? kit!.home : '';
    go({ place: 'edit', x: null, start: { title: '', where: '', note: '', color: '', from: wallNow(begin), to: whole ? wallNow(begin) : wallNow(begin + 3_600_000), all: whole, zone: whole ? '' : here(), rule: '', mind: whole ? null : 10, home } });
  };
  const latest = useRef({ write, at, view });
  latest.current = { write, at, view };
  useEffect(() => {
    if (!loaded) return;
    const look = () => void w.calendar.wanted().then(async (x) => {
      if (!x) return;
      setDay(startOf(x.at));
      if (x.id === 'new') return latest.current.write(startOf(x.at) === startOf(Date.now()) ? Date.now() - (Date.now() % 3_600_000) + 3_600_000 : startOf(x.at) + 9 * 3_600_000, false);
      if (!(await may())) return;
      dirty(false);
      setSpot({ place: 'view' });
      const events = (await w.calendar.load());
      setOwn(events);
      const ev = events.events.find((e) => e.id === x.id);
      if (!ev) return setSeen(null);
      const t = thingsOf({ ...events, events: [ev], tasks: [] }, null, startOf(x.at), plus(startOf(x.at), 1), new Set());
      setSeen(t.find((y) => y.from === x.at) ?? t[0] ?? null);
    });
    look();
    w.docs.on((x) => { if (x === 'open') look(); });
  }, [loaded]);
  const step = (n: number) => setDay((d) => (view === 'month' ? plusMonths(d, n) : plus(d, n * (view === 'week' ? some : view === 'day' ? 1 : ahead))));
  const today = () => setDay(startOf(Date.now()));
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (spot.place !== 'view' || seen || choice || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, select, textarea, [role=menu], dialog')) return;
      const run = ({ d: () => show('day'), w: () => show('week'), m: () => show('month'), l: () => show('list'), t: today, n: () => write(day, false), PageUp: () => step(-1), PageDown: () => step(1) } as Record<string, () => void>)[e.key];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });
  if (!ready || !kit || !loaded) return null;

  const bring = async (put: Ev[], drop: string[] = []): Promise<boolean> => {
    await flush();
    try {
      if (put.length) { const x = await w.calendar.bring(put); if ('error' in x) { say({ text: x.error }); return false; } setOwn(x); }
      if (drop.length) setOwn(await w.calendar.drop('events', drop));
      return true;
    } catch (e) { console.error(e); say({ text: 'It couldn’t be kept. Is the disk full?' }); return false; }
  };
  const choose = (q: Omit<Choice, 'done'>): Promise<string | null> => new Promise((done) => setChoice({ ...q, done: (x) => { setChoice(null); done(x); } }));
  const SCOPES = { one: 'Only this one', rest: 'This one and those after it', all: 'All of them' } as const;
  const save = async (x: Thing | null, start: Draft, d: Draft) => {
    const { home, ...words } = d;
    const back = () => { dirty(false); setDay(startOf(new Date(`${d.from}:00`))); setSpot({ place: 'view' }); };
    if (!x?.ev) {
      if (!(await bring([newEv({ ...d, id: newId(), at: Date.now() })]))) return;
      if (home !== kit.home) keep({ home });
      say({ text: `${d.title} is in your calendar` });
      return back();
    }
    const ev = at.events.find((e) => e.id === x.ev!.id) ?? x.ev;
    let scope: Scope = 'all';
    if (ev.rule && x.of) {
      const options = (['one', 'rest', 'all'] as const).filter((s) => (s !== 'one' || !deep(start, d)) && (s !== 'rest' || x.of! > ev.from));
      const got = options.length === 1 ? options[0]! : await choose({ title: 'It happens more than once', text: deep(start, d) ? 'How it repeats, its reminder, colour and calendar can’t be different on one day only.' : 'What do you want to change?', options: options.map((s) => [s, SCOPES[s]] as const) });
      if (!got) return;
      scope = got as Scope;
    }
    const next = changed(ev, x.of ?? '', words, scope, newId);
    if (home !== ev.home) { const e = next.at(-1)!; next[next.length - 1] = { ...e, home }; }
    if (await bring(next)) { say({ text: 'It is saved' }); back(); }
  };
  const remove = async (x: Thing) => {
    const ev = x.ev!;
    const tells = ev.guests > 0 ? ' The calendar that it is in may tell those who are invited.' : '';
    let scope: Scope = 'all';
    if (ev.rule && x.of) {
      const got = await choose({ title: `Delete ${x.title}?`, text: `It happens more than once. This can’t be undone.${tells}`, options: (['one', 'rest', 'all'] as const).filter((s) => s !== 'rest' || x.of! > ev.from).map((s) => [s, SCOPES[s]] as const) });
      if (!got) return;
      scope = got as Scope;
    } else if (!(await ask({ title: `Delete ${x.title}?`, text: `This can’t be undone.${tells}`, yes: 'Delete' }))) return;
    const left = without(ev, x.of ?? '', scope);
    if (await (left ? bring([left]) : bring([], [ev.id]))) { setSeen(null); say({ text: 'It is deleted' }); }
  };
  const put = (name: string, some: Ev[]) => void w.calendar.save(`${name.replace(/[\\/:*?"<>|.]+/g, ' ').trim() || 'Event'}.ics`, toIcs(some)).then((f) => say({ text: `It is in your Downloads as ${f}`, file: true }), () => say({ text: 'It couldn’t be saved. Is the disk full?' }));
  const take = (f: File | undefined) => { if (!f) return; if (f.size > 60_000_000) return say({ text: 'That file is too large.' }); void f.text().then((text) => go({ place: 'bring', name: f.name, text })); };
  const tick = (id: string) => void w.calendar.tick(id).then(setOwn);
  const turn = (id: string) => keep({ hidden: hidden.has(id) ? kit.hidden.filter((x) => x !== id) : [...kit.hidden, id] });
  const menu: Item[] = [
    { text: 'Your calendars', sub: at.accounts.length ? at.accounts.map((a) => a.name).join(', ') : 'iCloud, Fastmail, links and others', go: () => go({ place: 'calendars' }) }, { text: 'Import a file', sub: 'An .ics file, from any calendar', go: () => file.current!.click() },
    ...(at.events.length ? [{ text: 'Save all as a file', sub: `${many(at.events.length)}, for other calendars (.ics)`, go: () => put('Calendar', at.events) }] : []), ...(at.links.length || at.accounts.length ? [{ text: 'Ask all calendars again', line: true, go: () => { askLinks(true); void w.calendar.again().then(setOwn); } }] : []),
  ];
  const week = daysFrom(from, view === 'day' ? 1 : some);
  const title = view === 'month' ? monthName(day) : view === 'day' ? longDay(day) : view === 'list' ? `From ${shortDay(day)}` : `${shortDay(week[0]!)} to ${shortDay(week.at(-1)!)}`;
  const does = { things, day, now, h24: at.h24, pick: setDay, open: setSeen, write, tick, look: (d: number) => { setDay(d); show('day'); } };
  const line = (id: string, name: string, color: string, sub: string) => <label key={id} class="cals-c"><input type="checkbox" checked={!hidden.has(id)} onChange={() => turn(id)} style={{ accentColor: color || 'var(--fill)' }} /><span><b class="cut_">{name}</b><small>{sub}</small></span></label>;
  const trouble = at.accounts.find((a) => a.doubt) ?? at.accounts.find((a) => a.error);
  const help = { all: at, fresh, say: (text: string) => say({ text }), back: () => go({ place: 'view' }), ask };
  return (
    <div class={`editor bills calendar_ ${ready.dark ? 'dark' : ''} ${side ? 'side-c' : ''}`} style={varsOf(ready)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer?.files[0]); }}>
      <input ref={file} id="calendar-file" type="file" class="gone" tabIndex={-1} aria-hidden="true" accept=".ics,.ical,.ifb,text/calendar" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; take(f); }} />
      <div class="under">
        <nav aria-label="Calendars">
          <div class="row"><button class="main" title="New event (N)" onClick={() => write(day, false)}><Glyph d={PLUS} />New event</button><span class="grow" /><Menu label="More" cls="calm" items={menu}>More</Menu></div>
          <Small day={day} now={now} pick={(d) => { setDay(d); if (spot.place !== 'view') go({ place: 'view' }); }} busy={(d) => inMonth.some((x) => isOn(x, d))} />
          <div class="lists-c">
            {line('own', 'Dockyard', '', 'You can change it')}
            {at.accounts.map((a) => line(a.id, a.name, a.color ?? '', a.way === 'both' ? 'You can change it' : 'Only to look at'))}
            {at.tasks.length > 0 && line('tasks', 'Tasks', '', 'Those with a time')}
            {at.links.map((l) => line(`link${l.n}`, l.name, '#6b7a86', linked?.bad.includes(l.n) ? 'It didn’t answer' : 'Only to look at'))}
            <button class="calm wide-c" onClick={() => go({ place: 'calendars' })}>Connect a calendar</button>
          </div>
        </nav>
        <main class={spot.place === 'view' ? 'main-c' : ''}>
          {spot.place === 'edit' ? <Edit key={spot.x?.key ?? 'new'} start={spot.start} name={spot.x ? 'Change the event' : 'New event'} all={at} dirty={dirty} save={(d) => void save(spot.x, spot.start, d)} cancel={() => go({ place: 'view' })} />
            : spot.place === 'calendars' ? <Calendars {...help} />
            : spot.place === 'bring' ? <Bring key={spot.text} {...help} name={spot.name} text={spot.text} add={async (x) => { const good = await bring(x); if (good) { say({ text: `${many(x.length)} ${x.length === 1 ? 'is' : 'are'} in your calendar` }); setSpot({ place: 'view' }); } return good; }} />
            : <>
              <header class="bar-c">
                <button type="button" class="icon open-c" aria-label="Calendars" aria-expanded={side} title="Calendars" onClick={() => setSide(!side)}><Glyph d={ICONS.side} /></button>
                <h1 aria-live="polite">{title}</h1>
                <button type="button" class="icon" aria-label="Before" title="Before (Page Up)" onClick={() => step(-1)}><Glyph d={ICONS.left} /></button><button type="button" class="calm soft_" title="Today (T)" onClick={today}>Today</button><button type="button" class="icon" aria-label="After" title="After (Page Down)" onClick={() => step(1)}><Glyph d={ICONS.right} /></button>
                <span class="grow" />
                <Pick label="How much is shown" value={view} options={[['day', 'Day'], ['week', some === 7 ? 'Week' : '3 days'], ['month', 'Month'], ['list', 'List']]} set={show} />
                <button type="button" class="main new-c" aria-label="New event" title="New event (N)" onClick={() => write(day, false)}><Glyph d={PLUS} /></button>
              </header>
              {trouble && <button type="button" class="warn-c" onClick={() => go({ place: 'calendars' })}><Glyph d={ICONS.cloud} /><span><b>{trouble.doubt ? `${trouble.name} has a question for you` : `${trouble.name} didn’t sync`}</b> {trouble.doubt ? 'Many events are gone at once.' : trouble.error}</span></button>}
              {view === 'month' ? <Month {...does} /> : view === 'list' ? <List {...does} until={until} more={() => setAhead(ahead + AHEAD)} /> : <Days {...does} days={week} />}
            </>}
        </main>
      </div>
      {seen && !choice && !k.asked && <Look x={seen} all={at} done={() => setSeen(null)} edit={() => { const x = seen; go({ place: 'edit', x, start: draftOf(x) }); }} drop={() => void remove(seen)} save={() => put(seen.title, [seen.ev!])} />}
      {choice && <Choose q={choice} />}
      {k.asked}
      {says}
    </div>
  );
}
render(<Calendar />, document.getElementById('root')!);
