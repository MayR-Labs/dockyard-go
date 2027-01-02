import { useEffect, useMemo, useState } from 'preact/hooks';
import { type AccountView, KINDS, PROVIDERS, type ProviderKind } from '../shared/accounts.ts';
import { type Contact, join, known, nameOf, newContact, pairOf, sameCard, sayOf } from '../shared/contacts.ts';
import { readContactFile } from '../shared/contactfile.ts';
import { agoText } from '../shared/devkit.ts';
import { Face, Head, Menu, PLUS } from '../bills/parts.tsx';
import { Field, Glyph, Pick } from '../pdf/room.tsx';
import type { Book } from '../main/dav.ts';
import { type Does, ICONS, Note, people, w } from './parts.tsx';

/** What is in a file, before any of it is kept */
export function Bring({ name, text, all, go, say, bring }: Does & { name: string; text: string }) {
  const got = useMemo(() => readContactFile(text), [text]);
  const same = useMemo(() => (typeof got === 'string' ? [] : known(all.contacts, got.map((g) => g.card))), [got]);
  const [fill, setFill] = useState(true);
  const [label, setLabel] = useState(`Imported ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())}`);
  const [tag, setTag] = useState(true);
  const [home, setHome] = useState('');
  const [busy, setBusy] = useState(false);
  if (typeof got === 'string') return <div class="page_ slim_"><Head title="That didn’t work" back={{ to: 'Contacts', go: () => go({ place: 'front' }) }} /><Note bad>{name}: {got}</Note><p class="note__">Dockyard reads cards (.vcf) and tables (.csv), as Google, Apple, Outlook and phones save them.</p></div>;
  const fresh = got.filter((_, i) => !same[i]);
  const there = got.length - fresh.length;
  const save = async () => {
    setBusy(true);
    const labels = tag && label.trim() ? [label.trim()] : [];
    const add = fresh.map((g) => newContact({ ...g.card, labels: [...g.card.labels, ...labels], star: g.star, home }));
    // One of the file may be the same as another one that is here. Each is filled in with all of its own
    const into = new Map<string, Contact>();
    if (fill) got.forEach((g, i) => { const c = same[i]; if (!c) return; const was = into.get(c.id) ?? c; const next = { ...join([was, newContact({ ...g.card, star: g.star })]), id: c.id, home: c.home, uid: c.uid }; if (!sameCard(next, was) || next.star !== was.star) into.set(c.id, next); });
    const good = await bring([...add, ...into.values()]);
    setBusy(false);
    if (!good) return;
    say(add.length ? `${people(add.length)} ${add.length === 1 ? 'is' : 'are'} new${into.size ? `, and ${into.size} know${into.size === 1 ? 's' : ''} more now` : ''}` : into.size ? `${people(into.size)} know${into.size === 1 ? 's' : ''} more now` : 'They were all here already');
    go({ place: 'front' });
  };
  return (
    <div class="page_ slim_">
      <Head title={people(got.length)} sub={`In ${name}`} back={{ to: 'Contacts', go: () => go({ place: 'front' }) }} />
      <div class="card_ bring__">
        <p class="sum__"><b>{fresh.length}</b> new{there > 0 && <>, <b>{there}</b> here already</>}</p>
        <ul>{fresh.slice(0, 5).map((g, i) => <li key={i}><Face name={nameOf(g.card)} size={34} /><span><b>{nameOf(g.card)}</b><small>{sayOf(g.card)}</small></span></li>)}</ul>
        {fresh.length > 5 && <p>And {(fresh.length - 5).toLocaleString('en')} more</p>}
        {there > 0 && <label class="check_"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.currentTarget.checked)} />Fill in what the file knows more about those that are here</label>}
        {fresh.length > 0 && <><label class="check_"><input type="checkbox" checked={tag} onChange={(e) => setTag(e.currentTarget.checked)} />Give the new ones a label, so that you find them together</label>
          {tag && <input class="in_" aria-label="The label" maxLength={60} value={label} onInput={(e) => setLabel(e.currentTarget.value)} />}
          {all.accounts.length > 0 && <Field label="Keep the new ones in"><select class="in_" value={home} onChange={(e) => setHome(e.currentTarget.value)}><option value="">Only Dockyard</option>{all.accounts.filter((a) => a.way === 'both').map((a) => <option key={a.id} value={a.id}>{a.name}, {a.user}</option>)}</select></Field>}</>}
        <div class="row"><button class="calm" disabled={busy} onClick={() => go({ place: 'front' })}>Cancel</button><button class="main" disabled={busy || (!fresh.length && !fill)} onClick={() => void save()}>{fresh.length ? `Add ${fresh.length.toLocaleString('en')}` : 'Fill them in'}</button></div>
      </div>
    </div>
  );
}

/** Those that may be one person */
export function Twins({ groups, all, go, say, ask, bring, apart }: Does & { groups: Contact[][]; apart: (pairs: string[]) => void }) {
  const one = (g: Contact[]) => { const c = join(g); return { put: c, drop: g.filter((x) => x.id !== c.id).map((x) => x.id) }; };
  const merge = async (some: Contact[][]) => { const done = some.map(one); if (await bring(done.map((d) => d.put), done.flatMap((d) => d.drop))) say(done.length === 1 ? `${nameOf(done[0]!.put)} is one contact now` : `${done.length} are one contact each now`); };
  return (
    <div class="page_ slim_">
      <Head title="There twice?" sub={groups.length ? 'These have the same name, or the same way to reach them. What each knows is kept.' : 'Nobody is there twice.'} back={{ to: 'Contacts', go: () => go({ place: 'front' }) }}>{groups.length > 1 && <button class="calm soft_" onClick={() => void ask({ title: `Make ${groups.length} contacts of ${groups.reduce((n, g) => n + g.length, 0)}?`, text: `All that is known of them is kept.${all.accounts.some((a) => a.way === 'both') ? ' The others are deleted in your account too.' : ''}`, yes: 'Make them one' }).then((yes) => { if (yes) void merge(groups); })}>Make one of each</button>}</Head>
      {groups.slice(0, 60).map((g) => <div key={g[0]!.id} class="card_ twin__"><ul>{g.map((c) => <li key={c.id}><Face name={nameOf(c)} size={38} /><span><b>{nameOf(c)}</b><small>{[...c.emails, ...c.phones].map((x) => x.value).join(', ') || sayOf(c) || 'Only a name'}</small></span></li>)}</ul><div class="row"><button class="calm" onClick={() => apart(g.flatMap((x, i) => g.slice(i + 1).map((y) => pairOf(x, y))))}>They are different</button><button class="main" onClick={() => void merge([g])}>Make one</button></div></div>)}
    </div>
  );
}

const Out = ({ to, children }: { to: string; children: string }) => <button type="button" class="link__" onClick={() => void w.docs.link(to)}>{children}</button>;
/** Connects an account: who, the password, and what is to be the same */
function Connect({ all, done, close, again }: Does & { done: () => void; close: () => void; /** Only its password is new */ again?: AccountView | undefined }) {
  const [kind, setKind] = useState<ProviderKind | null>(again?.kind ?? null);
  const [x, setX] = useState({ user: again?.user ?? '', secret: '', url: '' });
  const [books, setBooks] = useState<Book[] | null>(null);
  const [book, setBook] = useState('');
  const [way, setWay] = useState<'both' | 'in'>(again?.way ?? 'both');
  const [mine, setMine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const only = all.contacts.filter((c) => !c.home).length;
  if (!kind) return <div class="card_"><h2>Where are your contacts?</h2><div class="kinds__">{KINDS.map((k) => <button key={k} onClick={() => setKind(k)}><b>{PROVIDERS[k].name}</b><small>{k === 'other' ? 'Any that speaks CardDAV' : k === 'nextcloud' ? 'Your own server' : ''}</small></button>)}</div><p>Outlook and Microsoft 365 don’t speak the language that the others share. Save your contacts there as a CSV file, and import that here.</p><div class="row"><button class="calm" onClick={close}>Cancel</button></div></div>;
  const p = PROVIDERS[kind];
  const free = kind === 'nextcloud' || kind === 'other';
  const look = async () => {
    if (busy) return;
    setBusy(true);
    setBad('');
    const got = await w.contacts.look({ kind, ...x });
    setBusy(false);
    if ('error' in got) return setBad(got.error);
    setBooks(got);
    setBook(got[0]?.url ?? '');
  };
  const add = async () => { setBusy(true); const id = await w.contacts.add({ kind, ...x, book, way, all: mine }); setBusy(false); if (typeof id !== 'string') return setBad(id.error); done(); };
  return (
    <form class="card_ connect__" onSubmit={(e) => { e.preventDefault(); void (books ? add() : look()); }}>
      <h2>{again ? `A new password for ${p.name}` : `Connect ${p.name}`}</h2>
      {!books ? <>
        <ol>{p.steps.map((s) => <li key={s}>{s}</li>)}{p.page && <li><Out to={p.page}>Open the page for it</Out></li>}<li>Type it here. It isn’t the password that you sign in with.</li></ol>
        {kind === 'google' && <p>Some Google accounts, such as those of a company or a school, don’t allow app passwords. Then <Out to="https://contacts.google.com/">open Google Contacts</Out>, choose Export, and import that file here.</p>}
        {free && <Field label={kind === 'nextcloud' ? 'Address of your Nextcloud' : 'Address of CardDAV'}><input class="in_" spellcheck={false} placeholder="https://cloud.example.com" value={x.url} onInput={(e) => setX({ ...x, url: e.currentTarget.value })} /></Field>}
        <div class="two_"><Field label={p.user}><input class="in_" spellcheck={false} autocomplete="off" value={x.user} onInput={(e) => setX({ ...x, user: e.currentTarget.value })} /></Field><Field label="App password"><input class="in_" type="password" autocomplete="off" value={x.secret} onInput={(e) => setX({ ...x, secret: e.currentTarget.value })} /></Field></div>
      </> : <>
        {books.length > 1 && <Field label="Which list"><select class="in_" value={book} onChange={(e) => setBook(e.currentTarget.value)}>{books.map((b) => <option key={b.url} value={b.url}>{b.name}</option>)}</select></Field>}
        <Pick label="What is to be the same" value={way} options={[['both', 'Both ways'], ['in', `Only from ${p.name === 'Another one' ? 'there' : p.name} to here`]]} set={setWay} />
        <p>{way === 'both' ? 'What you change or delete here changes there, and the other way round.' : 'What changes there, changes here. Nothing is ever written there.'}</p>
        {way === 'both' && only > 0 && <label class="check_"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.currentTarget.checked)} />Also put the {people(only)} there that {only === 1 ? 'is' : 'are'} only in Dockyard</label>}
      </>}
      {bad && <Note bad>{bad}</Note>}
      <p class="small__">{all.sync ? 'With your sync, the account goes along to your other computers, locked before it leaves this one.' : 'The password stays on this computer, in a file that only you can read.'} Dockyard speaks with {p.name === 'Another one' ? 'that server' : p.name} itself, and MLabs isn’t in between.</p>
      <div class="row"><button type="button" class="calm" disabled={busy} onClick={close}>Cancel</button><button class="main" disabled={busy}>{busy ? 'One moment…' : books ? 'Connect' : 'Go on'}</button></div>
    </form>
  );
}
export function Accounts(p: Does) {
  const { all, go, ask, fresh, say } = p;
  const [form, setForm] = useState<{ again?: AccountView } | null>(all.accounts.length ? null : {});
  useEffect(() => { if (!all.accounts.length) setForm((f) => f ?? {}); }, [all.accounts.length]);
  const again = (id: string, answer?: 'yes' | 'no') => void w.contacts.again(id, answer).then(fresh);
  const close = () => { setForm(null); if (!all.accounts.length) go({ place: 'front' }); };
  return (
    <div class="page_ slim_">
      <Head title="Accounts" sub="Your contacts here, the same as there" back={{ to: 'Contacts', go: () => go({ place: 'front' }) }}>{!form && all.accounts.length < 10 && <button class="main" onClick={() => setForm({})}><Glyph d={PLUS} />Connect one</button>}</Head>
      {form && <Connect key={form.again?.id} {...p} again={form.again} close={close} done={() => { setForm(null); void fresh(); say('It is connected. Your contacts are on their way'); }} />}
      {all.accounts.filter((a) => a.id !== form?.again?.id).map((a) => (
        <div key={a.id} class="card_ account__">
          <div class="known__"><span class="leaf__"><Glyph d={ICONS.cloud} size={22} /></span><div><h2>{a.name}</h2><p>{a.user}</p></div>
            <div class="can_"><button class="calm soft_" disabled={a.busy} onClick={() => again(a.id)}>{a.busy ? 'One moment…' : 'Sync now'}</button><Menu label={`More for ${a.name}`} cls="calm" items={[{ text: 'New password', go: () => setForm({ again: a }) }, { text: 'Disconnect', sub: 'Its contacts stay in Dockyard', line: true, go: () => void ask({ title: `Disconnect ${a.name}?`, text: 'Its contacts stay here and there, but changes don’t go back and forth any more.', yes: 'Disconnect' }).then((yes) => { if (yes) void w.contacts.forget(a.id).then(fresh); }) }]}>More</Menu></div></div>
          <p>{people(a.count)}, {a.way === 'both' ? 'both ways' : 'only from there to here'}. {a.busy ? 'They are on their way.' : a.at ? (Date.now() - a.at < 90_000 ? 'Synced just now.' : `Synced ${agoText(a.at)}.`) : ''}</p>
          {a.error && <Note bad>{a.error}</Note>}
          {a.doubt && <div class="doubt__"><b>{a.doubt.where === 'here' ? `${people(a.doubt.n)} ${a.doubt.n === 1 ? 'is' : 'are'} gone in ${a.name}.` : `${people(a.doubt.n)} of ${a.name} ${a.doubt.n === 1 ? 'is' : 'are'} gone here.`}</b><p>That is a lot at once, so nothing was deleted yet.</p><div class="row"><button class="calm" onClick={() => again(a.id, 'yes')}>{a.doubt.where === 'here' ? 'Delete them here too' : `Delete them in ${a.name} too`}</button><button class="main" onClick={() => again(a.id, 'no')}>{a.doubt.where === 'here' ? `Put them back in ${a.name}` : 'Bring them back here'}</button></div></div>}
        </div>
      ))}
    </div>
  );
}
