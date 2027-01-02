import { useMemo, useState } from 'preact/hooks';
import { CROSS, Head, Menu, PLUS } from '../bills/parts.tsx';
import type { Book } from '../main/dav.ts';
import { type AccountView, CAL_COLORS, CALENDARS, freshColor, type ProviderKind } from '../shared/accounts.ts';
import { idFrom } from '../shared/contacts.ts';
import type { Ev } from '../shared/events.ts';
import { agoText } from '../shared/devkit.ts';
import { fromIcs } from '../shared/ical.ts';
import { Field, Glyph } from '../pdf/room.tsx';
import { type All, fullDay, many, startOf, w } from './parts.tsx';

export interface Help { all: All; fresh: () => Promise<void>; say: (text: string) => void; back: () => void; ask: (q: { title: string; text: string; yes: string; no?: string }) => Promise<boolean> }
const Out = ({ to, children }: { to: string; children: string }) => <button type="button" class="link-c" onClick={() => void w.docs.link(to)}>{children}</button>;

/** The colour of a calendar, chosen from a few that are easy to tell apart */
function Tints({ label, value, set }: { label: string; value: string; set: (c: string) => void }) {
  const all = CAL_COLORS.includes(value as never) ? CAL_COLORS : [value, ...CAL_COLORS];
  const go = (e: KeyboardEvent, i: number) => { const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!by) return; e.preventDefault(); const n = (i + by + all.length) % all.length; set(all[n]!); ((e.currentTarget as HTMLElement).parentElement!.children[n] as HTMLElement).focus(); };
  return <div class="tints-c" role="radiogroup" aria-label={label}>{all.map((c, i) => <button key={c} type="button" role="radio" aria-checked={c === value} tabIndex={c === value ? 0 : -1} aria-label={`Colour ${i + 1}`} style={{ '--c': c }} onClick={() => set(c)} onKeyDown={(e) => go(e, i)} />)}</div>;
}
/** What a calendar is called here, and its colour */
function Called({ name, color, save, close }: { name: string; color: string; save: (x: { name: string; color: string }) => void; close: () => void }) {
  const [x, setX] = useState({ name, color });
  return <form class="called-c" onSubmit={(e) => { e.preventDefault(); save(x); }}><Field label="Call it"><input class="in_" maxLength={60} value={x.name} ref={(el) => { if (el && !el.dataset.was) { el.dataset.was = '1'; el.focus(); el.select(); } }} onInput={(e) => setX({ ...x, name: e.currentTarget.value })} /></Field><Tints label="Its colour" value={x.color} set={(c) => setX({ ...x, color: c })} /><div class="row"><button type="button" class="calm" onClick={close}>Cancel</button><button class="main">Save</button></div></form>;
}

/** Connects an account: who, the password, and which of its calendars */
function Connect({ done, close, again, sync, used }: { sync: boolean; /** The colours that are taken */ used: string[]; done: () => void; close: () => void; /** Only its password is new */ again?: AccountView | undefined }) {
  const [kind, setKind] = useState<ProviderKind | null>(again?.kind ?? null);
  const [google, setGoogle] = useState(false);
  const [x, setX] = useState({ user: again?.user ?? '', secret: '', url: '' });
  const [books, setBooks] = useState<(Book & { on: boolean; way: 'both' | 'in' })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  if (google) return <div class="card_"><h2>Google and Outlook</h2><p>Google and Microsoft let only some programs write in their calendars, and Dockyard isn’t one of them yet. You can look at them here with their private link, and change them on their own pages.</p><LinkHelp /><div class="row"><button class="calm" onClick={() => setGoogle(false)}>Back</button><button class="main" onClick={close}>Good</button></div></div>;
  if (!kind) return <div class="card_"><h2>Where is your calendar?</h2><div class="kinds-c">{(Object.keys(CALENDARS) as ProviderKind[]).map((k) => <button key={k} onClick={() => setKind(k)}><b>{CALENDARS[k]!.name}</b><small>{k === 'other' ? 'Any that speaks CalDAV' : k === 'nextcloud' ? 'Your own server' : 'Both ways'}</small></button>)}<button onClick={() => setGoogle(true)}><b>Google, Outlook</b><small>Only to look at, with a link</small></button></div><div class="row"><button class="calm" onClick={close}>Cancel</button></div></div>;
  const p = CALENDARS[kind]!;
  const free = kind === 'nextcloud' || kind === 'other';
  const look = async () => {
    if (busy) return;
    setBusy(true);
    setBad('');
    const got = await w.calendar.look({ kind, ...x });
    setBusy(false);
    if ('error' in got) return setBad(got.error);
    const taken = [...used];
    setBooks(got.map((b) => { const color = (b.known && b.color) || freshColor(taken); taken.push(color); return { ...b, color, on: !again || b.known === true, way: b.still ? 'in' : 'both' }; }));
  };
  const add = async () => { setBusy(true); const r = await w.calendar.add({ kind, ...x }, books!.filter((b) => b.on).map((b) => ({ book: b.url, name: b.name, color: b.color, way: b.way }))); setBusy(false); if (typeof r !== 'string') return setBad(r.error); done(); };
  const turn = (i: number, y: object) => setBooks(books!.map((b, n) => (n === i ? { ...b, ...y } : b)));
  return (
    <form class="card_ connect-c" onSubmit={(e) => { e.preventDefault(); void (books ? add() : look()); }}>
      <h2>{again ? `A new password for ${p.name}` : `Connect ${p.name}`}</h2>
      {!books ? <>
        <ol>{p.steps.map((s) => <li key={s}>{s}</li>)}{p.page && <li><Out to={p.page}>Open the page for it</Out></li>}<li>Type it here. It isn’t the password that you sign in with.</li></ol>
        {free && <Field label={kind === 'nextcloud' ? 'Address of your Nextcloud' : 'Address of CalDAV'}><input class="in_" spellcheck={false} placeholder="https://cloud.example.com" value={x.url} onInput={(e) => setX({ ...x, url: e.currentTarget.value })} /></Field>}
        <div class="two_"><Field label={p.user}><input class="in_" spellcheck={false} autocomplete="off" value={x.user} onInput={(e) => setX({ ...x, user: e.currentTarget.value })} /></Field><Field label="App password"><input class="in_" type="password" autocomplete="off" value={x.secret} onInput={(e) => setX({ ...x, secret: e.currentTarget.value })} /></Field></div>
      </> : <>
        <p>Choose which ones to show, and what to call them. What you change here in a calendar that goes both ways changes there too.</p>
        <ul class="books-c">{books.map((b, i) => <li key={b.url}><label class="check_"><input type="checkbox" checked={b.on} onChange={(e) => turn(i, { on: e.currentTarget.checked })} /><span class="gone_">{b.name}</span></label><u style={{ background: b.color }} /><input class="in_ name-c" aria-label={`What to call ${i + 1}`} maxLength={60} value={b.name} disabled={!b.on} onInput={(e) => turn(i, { name: e.currentTarget.value })} />{b.still ? <small>Only to look at</small> : <select class="in_" aria-label={`How ${b.name} is kept the same`} value={b.way} onChange={(e) => turn(i, { way: e.currentTarget.value })}><option value="both">Both ways</option><option value="in">Only to look at</option></select>}{b.on && <Tints label={`The colour of ${b.name}`} value={b.color!} set={(color) => turn(i, { color })} />}</li>)}</ul>
      </>}
      {bad && <p class="bad-c" role="alert">{bad}</p>}
      <p class="hint-c">{sync ? 'With your sync, the account goes along to your other computers, locked before it leaves this one.' : 'The password stays on this computer, in a file that only you can read.'} Dockyard speaks with {p.name === 'Another one' ? 'that server' : p.name} itself, and MLabs isn’t in between.</p>
      <div class="row"><button type="button" class="calm" disabled={busy} onClick={close}>Cancel</button><button class="main" disabled={busy || (books !== null && !books.some((b) => b.on))}>{busy ? 'One moment…' : books ? 'Connect' : 'Go on'}</button></div>
    </form>
  );
}
const LinkHelp = () => <dl class="help-c"><dt>Google</dt><dd>On a computer, open the settings of Google Calendar, choose your calendar, then Integrate calendar, and copy the “Secret address in iCal format”.</dd><dt>Outlook</dt><dd>Settings, Calendar, Shared calendars, Publish a calendar, then the ICS link.</dd><dt>iCloud</dt><dd>Share the calendar, turn on Public Calendar, then Copy Link.</dd></dl>;

/** Which calendars there are, and what can be done with each */
export function Calendars({ all, fresh, say, back, ask }: Help) {
  const [form, setForm] = useState<{ again?: AccountView } | null>(null);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [bad, setBad] = useState('');
  /** Which one gets another name: an account, or a link by its number */
  const [call, setCall] = useState<string | number | null>(null);
  const again = (id: string, answer?: 'yes' | 'no') => { const x = w.calendar.again(id, answer).then(fresh); void fresh(); return x; };
  const link = async () => { const r = await w.calendar.link(text, undefined, name.trim() ? { name: name.trim() } : {}); if ('error' in r) return setBad(r.error); setText(''); setName(''); setBad(''); void fresh(); };
  const one = (a: AccountView) => (
        <div key={a.id} class="card_ cal-c">
          <div><u style={{ background: a.color ?? 'var(--fill)' }} /><span><b>{a.name}</b><small>{a.user}. {many(a.count)}, {a.way === 'both' ? 'both ways' : 'only to look at'}. {a.busy ? 'They are on their way.' : a.at ? (Date.now() - a.at < 90_000 ? 'Synced just now.' : `Synced ${agoText(a.at)}.`) : ''}</small></span>
            <button class="calm soft_" disabled={a.busy} onClick={() => void again(a.id)}>{a.busy ? 'One moment…' : 'Sync now'}</button>
            <Menu label={`More for ${a.name}`} cls="calm" items={[{ text: 'Name and colour', go: () => setCall(a.id) }, { text: 'New password', go: () => setForm({ again: a }) }, { text: 'Disconnect, and keep its events', sub: 'They are in Dockyard’s own calendar then', line: true, go: () => void w.calendar.forget(a.id).then(fresh) }, { text: 'Disconnect, and take its events away here', sub: 'They stay where they came from', go: () => void ask({ title: `Take ${a.name} away?`, text: `Its ${many(a.count)} go from here, and from your other computers. They stay in your account.`, yes: 'Take away' }).then((yes) => { if (yes) void w.calendar.forget(a.id, true).then(fresh); }) }]}>More</Menu></div>
          {call === a.id && <Called name={a.name} color={a.color ?? CAL_COLORS[0]} close={() => setCall(null)} save={(x) => { setCall(null); void w.calendar.call(a.id, x).then(fresh); }} />}
          {a.error && <p class="bad-c">{a.error}</p>}
          {a.doubt && <div class="doubt-c"><b>{a.doubt.where === 'here' ? `${many(a.doubt.n)} ${a.doubt.n === 1 ? 'is' : 'are'} gone in ${a.name}.` : `${many(a.doubt.n)} of ${a.name} ${a.doubt.n === 1 ? 'is' : 'are'} gone here.`}</b><p>That is a lot at once, so nothing was deleted yet.</p><div class="row"><button class="calm" onClick={() => void again(a.id, 'yes')}>{a.doubt.where === 'here' ? 'Delete them here too' : `Delete them in ${a.name} too`}</button><button class="main" onClick={() => void again(a.id, 'no')}>{a.doubt.where === 'here' ? `Put them back in ${a.name}` : 'Bring them back here'}</button></div></div>}
        </div>
  );
  return (
    <div class="page_ slim_">
      <Head title="Your calendars" sub="Which ones you can change, and which you only look at" back={{ to: 'Calendar', go: back }}>{!form && <button class="main" onClick={() => setForm({})}><Glyph d={PLUS} />Connect one</button>}</Head>
      {form && <Connect key={form.again?.id} sync={all.sync} used={[...all.accounts.flatMap((a) => a.color ?? []), ...all.links.map((l) => l.color)]} again={form.again} close={() => setForm(null)} done={() => { setForm(null); void fresh(); say('It is connected. Its events are on their way'); }} />}
      <h2>You can change these</h2>
      <div class="card_ cal-c"><div><u style={{ background: 'var(--fill)' }} /><span><b>Dockyard</b><small>{many(all.events.filter((e) => !all.accounts.some((a) => a.id === e.home)).length)}. {all.sync ? 'It goes along to your other computers.' : 'It is on this computer. With sync it goes along to your others.'}</small></span></div></div>
      {all.accounts.filter((a) => a.way === 'both').map(one)}
      <h2>You only look at these</h2>
      {all.accounts.filter((a) => a.way === 'in').map(one)}
      <div class="card_ links-c">
        {all.links.map((l) => <div key={l.n} class={call === l.n ? 'open-l' : ''}><u style={{ background: l.color }} /><b class="cut_">{l.name}</b><button class="calm" aria-label={`Name and colour of ${l.name}`} aria-expanded={call === l.n} onClick={() => setCall(call === l.n ? null : l.n)}>Name and colour</button><button class="icon" aria-label={`Remove the link of ${l.name}`} title="Remove" onClick={() => void w.calendar.link(null, l.n).then(fresh)}><Glyph d={CROSS} size={16} /></button>{call === l.n && <Called name={l.name} color={l.color} close={() => setCall(null)} save={(x) => { setCall(null); void w.calendar.link(null, l.n, x).then(fresh); }} />}</div>)}
        <form onSubmit={(e) => { e.preventDefault(); void link(); }}><input class="in_" aria-label="Private link of a calendar" placeholder="Paste a calendar’s private link" value={text} spellcheck={false} autocomplete="off" onInput={(e) => { setText(e.currentTarget.value); setBad(''); }} /><input class="in_ name-c" aria-label="What to call it" placeholder="Call it, such as Work" maxLength={60} value={name} onInput={(e) => setName(e.currentTarget.value)} /><button class="calm soft_" disabled={!text.trim()}>Add</button></form>
        {bad && <p class="bad-c" role="alert">{bad}</p>}
        <p class="hint-c">Whoever has such a link can read that calendar, so don’t give it to others. Events from links don’t remind you.</p>
        <LinkHelp />
      </div>
    </div>
  );
}

/** What is in a file, before it is kept */
export function Bring({ all, name, text, back, add }: Help & { name: string; text: string; add: (x: Ev[]) => Promise<boolean> }) {
  const got = useMemo(() => fromIcs(text, (uid) => idFrom(`file ${uid}`)), [text]);
  const [home, setHome] = useState('');
  const old = useMemo(() => new Map(all.events.filter((e) => e.uid).map((e) => [e.uid, e])), []);
  const fresh = got.filter((e) => !old.has(e.uid) && !all.events.some((x) => x.id === e.id));
  const both = got.filter((e) => !fresh.includes(e));
  const [over, setOver] = useState(false);
  const into = all.accounts.filter((a) => a.way === 'both');
  const go = () => void add([...fresh.map((e) => ({ ...e, home })), ...(over ? both.flatMap((e) => { const was = old.get(e.uid) ?? all.events.find((x) => x.id === e.id); return was ? [{ ...e, id: was.id, home: was.home, color: was.color }] : []; }) : [])]);
  const n = fresh.length + (over ? both.length : 0);
  return (
    <div class="page_ slim_">
      <Head title={name} sub={got.length ? `${many(fresh.length)} new${both.length ? `, ${both.length} here already` : ''}` : 'There is nothing in it'} back={{ to: 'Calendar', go: back }} />
      <div class="card_">
        {got.length ? <ul class="bring-c">{[...fresh, ...both].slice(0, 8).map((e) => <li key={e.id}><b class="cut_">{e.title}</b><small>{fullDay(startOf(new Date(`${e.from}:00`)))}{e.rule ? ', it repeats' : ''}</small></li>)}{got.length > 8 && <li><small>And {got.length - 8} more</small></li>}</ul> : <p>Dockyard found no events in this file. It has to be the file of a calendar, which ends in .ics.</p>}
        {into.length > 0 && fresh.length > 0 && <Field label="Put the new ones in"><select class="in_" value={home} onChange={(e) => setHome(e.currentTarget.value)}><option value="">Dockyard</option>{into.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.user}</option>)}</select></Field>}
        {both.length > 0 && <label class="check_"><input type="checkbox" checked={over} onChange={(e) => setOver(e.currentTarget.checked)} />Change those that are here already to how they are in the file</label>}
        <div class="row"><button class="calm" onClick={back}>Cancel</button><button class="main" disabled={!n} onClick={go}>Add {n || ''}</button></div>
      </div>
    </div>
  );
}
