import { useEffect, useMemo, useState } from 'preact/hooks';
import { birthdays, type Contact, fullName, nameOf, newContact, readBorn, readContact, type Spot as Place, spotText, type Way } from '../shared/contacts.ts';
import { toCard } from '../shared/vcard.ts';
import { BIN, Face, Form, isMail, Menu, PEN, PLUS, useForm } from '../bills/parts.tsx';
import { LetterBox } from '../pdf/letter.tsx';
import { copyText, Field, Glyph } from '../pdf/room.tsx';
import { bornText, type Does, ICONS, inDays, w } from './parts.tsx';

const More = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><circle cx="4" cy="9" r="1.500" /><circle cx="9" cy="9" r="1.500" /><circle cx="14" cy="9" r="1.500" /></svg>;
/** Somebody, with what can be done with each thing that is known of them */
export function One({ c, all, go, say, ask, put, bring }: Does & { c: Contact }) {
  const [mail, setMail] = useState('');
  const copy = (t: string) => void copyText(t).then(() => say('Copied'));
  const link = (u: string) => void w.docs.link(u);
  const next = birthdays([c], new Date(), 366)[0];
  const at = all.accounts.find((a) => a.id === c.home);
  const Act = ({ d, name, run }: { d: string; name: string; run: () => void }) => <button class="icon" aria-label={name} title={name} onClick={run}><Glyph d={d} /></button>;
  const drop = async () => { if (await ask({ title: `Delete ${nameOf(c)}?`, text: at?.way === 'both' ? `They are deleted in ${at.name} too.` : 'This can’t be undone.', yes: 'Delete' }) && await bring([], [c.id])) go({ place: 'front' }); };
  return (
    <div class="page_ slim_ person_">
      <div class="known__ top__"><Face name={nameOf(c)} size={76} /><div><h1>{nameOf(c)}</h1><p>{[c.title, c.org === nameOf(c) ? '' : c.org].filter(Boolean).join(', ') || (c.nick && c.nick !== nameOf(c) ? `“${c.nick}”` : '')}</p></div>
        <div class="can_"><button class={`icon star_ ${c.star ? 'on' : ''}`} aria-pressed={c.star} aria-label="Favourite" title={c.star ? 'Not a favourite any more' : 'Make them a favourite'} onClick={() => put({ ...c, star: !c.star })}><Glyph d={ICONS.star} /></button><button class="main" onClick={() => go({ place: 'edit', id: c.id })}><Glyph d={PEN} />Edit</button>
          <Menu label="More" cls="icon" items={[{ text: 'Save as a card', sub: 'A file that phones and others open', go: () => void w.contacts.save(`${nameOf(c).replace(/[\\/:*?"<>|.]+/g, ' ').trim() || 'Contact'}.vcf`, toCard(c)).then((f) => say(`It is in your Downloads as ${f}`, true)) }, { text: 'Copy all of it', go: () => copy([nameOf(c), c.title, c.org, ...c.phones.map((x) => x.value), ...c.emails.map((x) => x.value), ...c.places.map(spotText), ...c.links.map((x) => x.value)].filter((x, i, a) => x && a.indexOf(x) === i).join('\n')) }, { text: 'Delete', line: true, art: <Glyph d={BIN} />, go: () => void drop() }]}><More /></Menu></div></div>
      <ul class="ways__">
        {c.phones.map((p) => <li key={`p${p.value}`}><Glyph d={ICONS.call} /><button title="Copy it" onClick={() => copy(p.value)}><b>{p.value}</b><small>{p.as || 'Phone'}</small></button>{/^(\+|00)/.test(p.value.trim()) && !/fax/i.test(p.as) && <Act d={ICONS.chat} name="Write on WhatsApp" run={() => link(`https://wa.me/${p.value.replace(/\D/g, '').replace(/^00/, '')}`)} />}<Act d={ICONS.call} name="Call with another program" run={() => link(`tel:${p.value.replace(/[^\d+*#]/g, '')}`)} /></li>)}
        {c.emails.map((e) => <li key={`e${e.value}`}><Glyph d={ICONS.mail} /><button title="Copy it" onClick={() => copy(e.value)}><b>{e.value}</b><small>{e.as || 'Email'}</small></button><Act d={ICONS.mail} name="Write an email" run={() => setMail(e.value)} /></li>)}
        {c.places.map((p, i) => <li key={`a${i}`}><Glyph d={ICONS.map} /><button title="Copy it" onClick={() => copy(spotText(p))}><b>{spotText(p)}</b><small>{p.as || 'Address'}</small></button><Act d={ICONS.open} name="Show it on OpenStreetMap" run={() => link(`https://www.openstreetmap.org/search?query=${encodeURIComponent(spotText(p).replace(/\n/g, ', '))}`)} /></li>)}
        {c.links.map((l) => <li key={`l${l.value}`}><Glyph d="M7.500 10.500a2.600 2.600 0 0 0 3.700 0l2.300-2.300a2.600 2.600 0 1 0-3.700-3.700l-.8.8M10.500 7.500a2.600 2.600 0 0 0-3.700 0L4.500 9.800a2.600 2.600 0 1 0 3.700 3.700l.8-.8" /><button title="Copy it" onClick={() => copy(l.value)}><b>{l.value.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</b><small>{l.as || 'Website'}</small></button><Act d={ICONS.open} name="Open it" run={() => link(/^https?:\/\//i.test(l.value) ? l.value : `https://${l.value}`)} /></li>)}
        {c.born && <li><Glyph d={ICONS.cake} /><span><b>{bornText(c.born)}</b><small>{next ? `${inDays(next.days)}${next.age ? `, ${next.age} years old` : ''}` : 'Birthday'}</small></span></li>}
        {c.note && <li><Glyph d="M4 3.500h10v11H4zM6.500 7h5M6.500 10h3" /><span class="text__"><b>{c.note}</b><small>Note</small></span></li>}
      </ul>
      {!c.phones.length && !c.emails.length && !c.places.length && !c.links.length && !c.note && !c.born && <p class="note__">Nothing else is known. Edit {nameOf(c)} to write down how to reach them.</p>}
      <p class="foot__">{c.labels.map((l) => <span key={l} class="pill_">{l}</span>)}<span>{at ? `Kept in ${at.name} too, ${at.user}` : c.home ? 'From an account that isn’t connected on this computer' : 'Only in Dockyard'}</span></p>
      {mail && <LetterBox start={{ to: [mail], subject: '', text: '' }} files={[]} close={() => setMail('')} sent={(to) => { setMail(''); say(`It is on its way to ${to}`); }} />}
    </div>
  );
}

const SAID = { emails: ['Home', 'Work', 'Other'], phones: ['Mobile', 'Home', 'Work', 'Main', 'WhatsApp', 'Work fax', 'Other'], places: ['Home', 'Work', 'Other'], links: ['Website', 'LinkedIn', 'Instagram', 'X', 'Facebook'] };
/** Rows of a label and what it is. The last one is always empty */
function Ways({ name, kind, all, set, type }: { name: string; kind: 'emails' | 'phones' | 'links'; all: Way[]; set: (x: Way[]) => void; type: 'tel' | 'email' | 'url' }) {
  const rows = [...all, { as: '', value: '' }];
  const put = (i: number, x: Partial<Way>) => set(rows.map((r, k) => (k === i ? { ...r, ...x, ...(i === all.length && x.value ? { as: r.as || SAID[kind][Math.min(all.length, 1)]! } : {}) } : r)).filter((r, k) => k < all.length || r.value || r.as));
  return <fieldset class="some__"><legend>{name}</legend>{rows.map((r, i) => <div key={i}><input class="in_" type={type as 'tel'} spellcheck={false} aria-label={`${name} ${i + 1}`} placeholder={i ? 'Another one' : ''} value={r.value} onInput={(e) => put(i, { value: e.currentTarget.value })} /><input class="in_ as__" list={`as-${kind}`} aria-label={`What ${name.toLowerCase()} ${i + 1} is`} placeholder="Label" maxLength={40} value={r.as} onInput={(e) => put(i, { as: e.currentTarget.value })} />{i < all.length ? <button type="button" class="icon" aria-label={`Take ${name.toLowerCase()} ${i + 1} out`} onClick={() => set(all.filter((_, k) => k !== i))}><Glyph d="m5 5 8 8M13 5l-8 8" size={14} /></button> : <i />}</div>)}<datalist id={`as-${kind}`}>{SAID[kind].map((x) => <option key={x} value={x} />)}</datalist></fieldset>;
}
const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(undefined, { month: 'long' }).format(new Date(2024, i, 1)));

export function Edit({ c, all, go, put, dirty, say }: Does & { c: Contact | null }) {
  const first = () => { const x = c ?? newContact({ home: all.accounts.find((a) => a.way === 'both')?.id ?? '' }); const [, y = '', m = '', d = ''] = /^(\d{4}|-)-(\d\d)-(\d\d)$/.exec(x.born) ?? []; return { ...x, tags: x.labels.join(', '), y: y === '-' ? '' : y, m, d: d.replace(/^0/, '') }; };
  const { x, set } = useForm(first, dirty);
  const [more, setMore] = useState(Boolean(c && (c.prefix || c.middle || c.suffix || c.nick)));
  const born = x.m && x.d ? readBorn(`${x.y ? x.y.padStart(4, '0') : '-'}-${x.m}-${x.d.padStart(2, '0')}`) : '';
  const wrong = !fullName(x) && !x.org && !x.nick && !x.emails.some((e) => e.value) && !x.phones.some((p) => p.value) ? 'Who is it? A name, a company, a number or an email is enough.'
    : x.emails.some((e) => e.value && !isMail(e.value)) ? 'One of the emails isn’t one.' : (x.m || x.d || x.y) && !born ? 'That birthday isn’t a day.' : '';
  const save = () => {
    const { tags, y: _, m: __, d: ___, ...rest } = x;
    const next = readContact({ ...rest, born, labels: tags.split(','), at: Date.now() });
    put(next);
    dirty(false);
    say(c ? 'It is saved' : `${nameOf(next)} is in your contacts`);
    go({ place: 'one', id: next.id });
  };
  const place = (i: number, y: Partial<Place>) => set({ places: x.places.map((p, k) => (k === i ? { ...p, ...y } : p)) });
  const from = all.accounts.find((a) => a.id === x.home);
  const was = c?.home ? all.accounts.find((a) => a.id === c.home) : undefined;
  const text = (k: 'first' | 'middle' | 'last' | 'prefix' | 'suffix' | 'nick' | 'org' | 'title', label: string, begin = false) => <Field label={label}><input class="in_" maxLength={200} data-first={begin || undefined} value={x[k]} onInput={(e) => set({ [k]: e.currentTarget.value })} /></Field>;
  return (
    <div class="page_ slim_ person_">
      <h1>{c ? `Edit ${nameOf(c)}` : 'New contact'}</h1>
      <Form name="Contact" wrong={wrong} save={save} cancel={() => go(c ? { place: 'one', id: c.id } : { place: 'front' })}>
        <div class="two_">{text('first', 'First name', true)}{text('last', 'Last name')}</div>
        {more && <><div class="two_">{text('middle', 'Middle name')}{text('nick', 'Nickname')}</div><div class="two_">{text('prefix', 'Before the name, such as Dr.')}{text('suffix', 'After the name, such as Jr.')}</div></>}
        <div class="two_">{text('org', 'Company')}{text('title', 'What they do there')}</div>
        {!more && <button type="button" class="calm less__" onClick={() => setMore(true)}>More names</button>}
        <Ways name="Phone" kind="phones" type="tel" all={x.phones} set={(phones) => set({ phones })} />
        <Ways name="Email" kind="emails" type="email" all={x.emails} set={(emails) => set({ emails })} />
        {x.places.map((p, i) => <fieldset key={i} class="some__ spot__"><legend>Address</legend><div><input class="in_ as__" list="as-places" aria-label="What this address is" placeholder="Label" value={p.as} onInput={(e) => place(i, { as: e.currentTarget.value })} /><button type="button" class="icon" aria-label="Take this address out" onClick={() => set({ places: x.places.filter((_, k) => k !== i) })}><Glyph d="m5 5 8 8M13 5l-8 8" size={14} /></button></div>
          <textarea class="in_" rows={2} aria-label="Street" placeholder="Street" value={p.street} onInput={(e) => place(i, { street: e.currentTarget.value })} /><div>{([['code', 'Postal code'], ['city', 'City']] as const).map(([k, n]) => <input key={k} class="in_" aria-label={n} placeholder={n} value={p[k]} onInput={(e) => place(i, { [k]: e.currentTarget.value })} />)}</div><div>{([['region', 'State or region'], ['country', 'Country']] as const).map(([k, n]) => <input key={k} class="in_" aria-label={n} placeholder={n} value={p[k]} onInput={(e) => place(i, { [k]: e.currentTarget.value })} />)}</div></fieldset>)}
        <datalist id="as-places">{SAID.places.map((a) => <option key={a} value={a} />)}</datalist>
        <button type="button" class="calm less__" onClick={() => set({ places: [...x.places, { as: x.places.length ? 'Work' : 'Home', street: '', city: '', region: '', code: '', country: '' }] })}><Glyph d={PLUS} />Add an address</button>
        <Ways name="Website" kind="links" type="url" all={x.links} set={(links) => set({ links })} />
        <fieldset class="some__ born__"><legend>Birthday</legend><div><input class="in_" type="number" min={1} max={31} aria-label="Day" placeholder="Day" value={x.d} onInput={(e) => set({ d: e.currentTarget.value })} /><select class="in_" aria-label="Month" value={x.m} onChange={(e) => set({ m: e.currentTarget.value })}><option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select><input class="in_" type="number" min={1850} max={new Date().getFullYear()} aria-label="Year, if you know it" placeholder="Year, if known" value={x.y} onInput={(e) => set({ y: e.currentTarget.value })} /></div></fieldset>
        <Field label="Labels, with commas between them"><input class="in_" maxLength={2000} placeholder="Family, Customers" value={x.tags} onInput={(e) => set({ tags: e.currentTarget.value })} /></Field>
        <Field label="Note"><textarea class="in_" rows={3} maxLength={20_000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
        {(all.accounts.length > 0 || x.home) && <Field label="Kept in"><select class="in_" value={x.home} onChange={(e) => set({ home: e.currentTarget.value })}><option value="">Only Dockyard</option>{all.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.user}</option>)}{x.home && !from && <option value={x.home}>An account that isn’t connected here</option>}</select></Field>}
        {was && was.way === 'both' && x.home !== c!.home && <p class="note__">Once you save, {nameOf(c!)} is deleted in {was.name}.</p>}
      </Form>
    </div>
  );
}
/** What is shown while nobody is chosen */
export function Front({ all, twins, go, later, asks }: Does & { twins: number; /** They don't want to hear of the sync now */ later: () => void; asks: boolean }) {
  const days = useMemo(() => birthdays(all.contacts, new Date()), [all.contacts]);
  const doubt = all.accounts.find((a) => a.doubt || a.error);
  return (
    <div class="page_ slim_ front__">
      {doubt && <button class="card__ warn__" onClick={() => go({ place: 'accounts' })}><Glyph d={ICONS.cloud} size={22} /><span><b>{doubt.doubt ? `${doubt.name} has a question for you` : `${doubt.name} didn’t work`}</b><small>{doubt.doubt ? 'Many contacts are gone at once. Have a look.' : doubt.error}</small></span></button>}
      {twins > 0 && <button class="card__" onClick={() => go({ place: 'twins' })}><Glyph d={ICONS.twins} size={22} /><span><b>{twins === 1 ? 'One contact may be there twice' : `${twins} contacts may be there twice`}</b><small>Look at them, and make one of each</small></span></button>}
      {!all.accounts.length && <button class="card__" onClick={() => go({ place: 'accounts' })}><Glyph d={ICONS.cloud} size={22} /><span><b>Keep them the same as in your account</b><small>Google, iCloud, Fastmail, Nextcloud and others, both ways</small></span></button>}
      {asks && !all.sync && !all.accounts.length && <div class="card__ still__"><Glyph d={ICONS.people} size={22} /><span><b>Have them on your other computers too</b><small>The sync of Dockyard takes them along, locked before they leave this one</small></span><button class="calm" onClick={later}>Not now</button><button class="calm soft_" onClick={() => void w.room.go('sync')}>Set up</button></div>}
      {days.length > 0 && <><h2>Birthdays</h2><ul class="days__">{days.slice(0, 12).map(({ c, days: n, age }) => <li key={c.id}><button onClick={() => go({ place: 'one', id: c.id })}><Face name={nameOf(c)} size={38} /><span><b>{nameOf(c)}</b><small>{bornText(`-${c.born.slice(-6)}`)}{age ? `, ${age} years old` : ''}</small></span><em class={n < 2 ? 'soon__' : ''}>{inDays(n)}</em></button></li>)}</ul></>}
      {!doubt && !twins && !days.length && all.accounts.length > 0 && <div class="none_"><h2>Choose somebody</h2><p>What you know of them appears here.</p></div>}
    </div>
  );
}
/** Keeps its place while the list is redrawn */
export const useSize = (el: { current: HTMLElement | null }, ready: unknown) => { const [h, set] = useState(800); useEffect(() => { if (!el.current) return; const o = new ResizeObserver(() => set(el.current!.clientHeight)); o.observe(el.current); return () => o.disconnect(); }, [ready]); return h; };
