// The first screen of a business, the choice between several, how one is set up, and what it says about itself

import { useMemo, useRef, useState } from 'preact/hooks';
import { type Brand, isLate, moneyText, newBill, readBill } from '../shared/bills.ts';
import { coinsOf, debts, inBrand, isLow, months, type Shop, stock } from '../shared/shop.ts';
import { Field, Glyph } from '../pdf/room.tsx';
import { BillPaper } from './paper.tsx';
import { BIN, CHECK, Currency, type Does, Face, Form, guessed, Head, isMail, PEN, PLUS, today, useForm } from './parts.tsx';
import { BillRows } from './shop.tsx';

/** A logo no larger than paper needs */
async function logoFrom(f: File): Promise<string> {
  const i = new Image();
  i.src = URL.createObjectURL(f);
  try {
    await i.decode();
    const [iw, ih] = [i.naturalWidth || 600, i.naturalHeight || 300];
    for (let most = 720; most > 60; most *= 0.7) {
      const k = Math.min(f.type === 'image/svg+xml' ? 9 : 1, most / Math.max(iw, ih));
      const c = document.createElement('canvas');
      [c.width, c.height] = [Math.max(1, Math.round(iw * k)), Math.max(1, Math.round(ih * k))];
      c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/png');
      if (url.length < 440_000) return url;
    }
    throw new Error('It is too large');
  } finally { URL.revokeObjectURL(i.src); }
}


type Line = 'name' | 'email' | 'phone' | 'web' | 'taxId' | 'reg';
const Text = ({ b, k, label, set, hint = '', first }: { b: Brand; k: Line; label: string; set: (x: Partial<Brand>) => void; hint?: string; first?: boolean }) => <Field label={label}><input class="in_" {...(first ? { 'data-first': true } : {})} maxLength={k === 'taxId' || k === 'phone' ? 80 : k === 'name' ? 120 : 200} placeholder={hint} value={b[k]} onInput={(e) => set({ [k]: e.currentTarget.value })} /></Field>;
function Logo({ b, set, say }: { b: Brand; set: (x: Partial<Brand>) => void; say: (x: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={file} type="file" id="logo-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void logoFrom(f).then((logo) => set({ logo }), () => say('That file isn’t a picture that can be read.')); }} />
      <div class="logo_">{b.logo ? <img src={b.logo} alt="Your logo" /> : <Face name={b.name} size={56} />}<div><b>Logo</b><div class="row"><button type="button" class="calm soft_" onClick={() => file.current!.click()}>{b.logo ? 'Change' : 'Choose a picture'}</button>{b.logo && <button type="button" class="calm" onClick={() => set({ logo: '' })}>Remove</button>}</div></div></div>
    </>
  );
}
const Reach = ({ b, set }: { b: Brand; set: (x: Partial<Brand>) => void }) => <><Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={b.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field><div class="two_"><Text b={b} k="email" label="Email" set={set} /><Text b={b} k="phone" label="Phone" set={set} /><Text b={b} k="web" label="Website" set={set} /><Text b={b} k="taxId" label="Tax ID" set={set} /><Text b={b} k="reg" label="Company number" hint="RC 123456" set={set} /></div></>;
const PayTo = ({ b, set }: { b: Brand; set: (x: Partial<Brand>) => void }) => <Field label="How to pay you"><textarea class="in_" rows={4} maxLength={1000} placeholder={'The bank, the name on the account\nand its number, or a link'} value={b.pay} onInput={(e) => set({ pay: e.currentTarget.value })} /></Field>;

/** An invoice as it would look with what is typed so far */
function Sample({ b, s }: { b: Brand; s?: Shop }) {
  const bill = useMemo(() => {
    const x = newBill(s?.bills ?? [], b.id, today(), 'invoice', 0, b.currency);
    return readBill({ ...x, number: 'INV-0001', to: { name: 'Your customer', lines: 'Their address' }, items: [{ id: 'line00001', text: 'What you sell', qty: 2, price: 50 }, { id: 'line00002', text: 'Delivery', qty: 1, price: 20 }], currency: b.currency || 'USD', taxes: [], notes: '', paid: 0 });
  }, [b.id, b.currency, s?.bills]);
  return <figure class="sample_" aria-hidden="true"><div><div style={{ zoom: 0.4 }}><BillPaper b={bill} brand={b} /></div></div><figcaption>So it looks on an invoice</figcaption></figure>;
}

const STEPS = { name: 'Basics', reach: 'Contact', pay: 'Payment', sync: 'Backup', mail: 'Email' } as const;
type Step = keyof typeof STEPS;
/** A new business, one question after the other. Nothing is kept before the end */
export function Begin({ first, synced, mails, done, stop, say, dirty }: { first: boolean; synced: boolean; /** Email is set up */ mails: boolean; /** And what they want to set up after it */ done: (b: Brand, after?: 'sync' | 'mail') => void; stop: (() => void) | null; say: (x: string) => void; dirty: (on: boolean) => void }) {
  const { x: b, set } = useForm<Brand>(() => ({ id: '', name: '', lines: '', email: '', phone: '', web: '', taxId: '', reg: '', logo: '', pay: '', currency: guessed(), at: Date.now() }), dirty);
  const [i, setI] = useState(0);
  const steps = (Object.keys(STEPS) as Step[]).filter((x) => (x !== 'sync' || !synced) && (x !== 'mail' || !mails));
  const step = steps[i]!;
  const end = i + 1 >= steps.length;
  const mail = isMail(b.email);
  const next = () => { if ((step === 'name' && !b.name.trim()) || (step === 'reach' && !mail)) return; if (end) done(b); else setI(i + 1); };
  const back = <button type="button" class="calm" onClick={() => setI(i - 1)}>Back</button>;
  return (
    <main class="begin_">
      <div class={`set_ ${['name', 'reach', 'pay'].includes(step) ? '' : 'one'}`}>
        <form class="card_" aria-label="A new business" onSubmit={(e) => { e.preventDefault(); next(); }}>
          <ol class="way_" aria-label={`Step ${i + 1} of ${steps.length}`}>{steps.map((x, j) => <li key={x} class={j < i ? 'past' : j === i ? 'on' : ''} aria-current={j === i ? 'step' : undefined}><i aria-hidden="true">{j < i ? <Glyph d={CHECK} size={13} /> : j + 1}</i>{STEPS[x]}</li>)}</ol>
          {step === 'name' ? <>
            <h1>{first ? 'Let’s set up your business' : 'Add a business'}</h1>
            <p>Invoices, customers, stock, payments and expenses, in one place. It belongs to you, so it is there in all your profiles.</p>
            <Text b={b} k="name" label="What is it called?" set={set} hint="Your business, or your own name" />
            <Currency label="Which currency do you mostly work in?" value={b.currency} set={(currency) => set({ currency })} />
            <Logo b={b} set={set} say={say} />
            <div class="row">{stop && <button type="button" class="calm" onClick={stop}>Cancel</button>}<span class="grow" /><button type="button" class="calm" disabled={!b.name.trim()} onClick={() => done(b)}>Create it now</button><button class="main" disabled={!b.name.trim()}>Continue</button></div>
          </> : step === 'reach' ? <>
            <h1>How do customers reach you?</h1>
            <p>It stands at the top of your invoices. Leave out what you don’t want there.</p>
            <Reach b={b} set={set} />
            {!mail && <p class="wrong_" role="status">That email isn’t complete.</p>}
            <div class="row">{back}<span class="grow" /><button class="main" disabled={!mail}>Continue</button></div>
          </> : step === 'pay' ? <>
            <h1>How do they pay you?</h1>
            <p>It stands at the bottom of an invoice until it is paid. Dockyard takes no payments itself.</p>
            <PayTo b={b} set={set} />
            <div class="row">{back}<span class="grow" /><button class="main">{end ? 'Create business' : 'Continue'}</button></div>
          </> : step === 'sync' ? <>
            <h1>Don’t lose it with your computer</h1>
            <p>All of this is on this computer only. With sync it is in a database of your own too, locked with your password.</p>
            <ul class="points_"><li>A computer that is lost or broken takes nothing with it.</li><li>The same business on all your computers.</li><li>Nobody else can read it, not even whoever runs the database. There are good ones at no cost.</li></ul>
            <div class="row">{back}<span class="grow" /><button type="button" class="calm" onClick={next}>Maybe later</button><button type="button" class="main" onClick={() => done(b, 'sync')}>Set up sync</button></div>
          </> : <>
            <h1>Send invoices from here?</h1>
            <p>Connect the email that you have, once, and an invoice goes to your customer with two clicks.</p>
            <ul class="points_"><li>From your own address, with the PDF on it. Customers see you, and not us.</li><li>You see and change each message before it goes.</li><li>It works with Gmail, with an address of your own domain, and with Resend. Dockyard shows you how, step by step.</li></ul>
            <div class="row">{back}<span class="grow" /><button type="button" class="calm" onClick={() => done(b)}>Maybe later</button><button type="button" class="main" onClick={() => done(b, 'mail')}>Set up email</button></div>
          </>}
        </form>
        {['name', 'reach', 'pay'].includes(step) && <Sample b={b} />}
      </div>
    </main>
  );
}

/** What it says when one can't be deleted, or what goes with it */
const withIt = (own: Shop): string => { const all = ([[own.clients.length, 'customer'], [own.goods.length, 'product'], [own.costs.length, 'expense']] as const).filter(([n]) => n).map(([n, x]) => `${n} ${x}${n === 1 ? '' : 's'}`); return all.length ? `${all.join(', ')} ${all.length === 1 && / 1 |^1 /.test(all[0]!) ? 'goes' : 'go'} with it. ` : ''; };
export async function removeBrand({ s, drop, ask, say }: Does, b: Brand): Promise<boolean> {
  const own = inBrand(s, b.id);
  const name = b.name || 'this business';
  if (!await ask({ title: `Delete ${name}?`, text: `${withIt(own)}It is gone on your other computers too, and can’t be brought back.`, yes: 'Delete business' })) return false;
  if (!await drop('brands', b.id)) return false;
  say(`${name} is deleted.`);
  return true;
}
/** All of them: to open one, to add one, and to change or delete one */
export function Brands({ now, pick, ...p }: Does & { now: string | null; pick: (id: string, to?: 'brand') => void }) {
  const { s, go } = p;
  return (
    <main><div class="page_">
      <Head title={now ? 'Your businesses' : 'Choose a business'} sub="Each has its own customers, products, numbers and sums."><button class="main" onClick={() => go({ place: 'begin' })}><Glyph d={PLUS} />Add a business</button></Head>
      <ul class="brands_">{s.brands.map((b) => {
        const own = inBrand(s, b.id);
        const name = b.name || 'Without a name';
        const owed = debts(own, today()).filter((d) => d.currency === (b.currency || 'USD')).reduce((n, d) => n + d.much, 0);
        const has = own.bills.length > 0;
        return (
          <li key={b.id} class={b.id === now ? 'on' : ''}>
            <button class="go_" aria-label={`Open ${name}`} onClick={() => pick(b.id)}><Face name={b.name} logo={b.logo} size={48} /><span><b>{name}</b><small>{b.id === now ? 'Open now' : b.currency || 'USD'}</small></span></button>
            <dl><div><dt>Invoices</dt><dd>{own.bills.length}</dd></div><div><dt>Customers</dt><dd>{own.clients.length}</dd></div><div><dt>To come</dt><dd>{moneyText(owed, b.currency || 'USD')}</dd></div></dl>
            <div class="row"><button class="calm soft_" aria-label={`Edit ${name}`} onClick={() => pick(b.id, 'brand')}><Glyph d={PEN} />Edit</button><button class="calm soft_" aria-label={`Delete ${name}`} disabled={has} title={has ? 'It has invoices. Delete those first' : undefined} onClick={() => void removeBrand(p, b)}><Glyph d={BIN} />Delete</button></div>
          </li>
        );
      })}</ul>
      <p class="fine_">A business that has invoices can’t be deleted, so that none is lost by mistake. Delete its invoices first.</p>
    </div></main>
  );
}

const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** How it is going: who owes what, what is running low, and what is left at the end of the month */
export function Front({ s, brand, open, go, asks, later, setUp }: Does & { brand: Brand; /** What isn't set up, and what they didn't say no to */ asks: 'sync' | 'mail' | null; later: (x: 'sync' | 'mail') => void; setUp: (x: 'sync' | 'mail') => void }) {
  const now = today();
  const coins = coinsOf(s, brand.currency || s.bills.at(-1)?.currency || 'USD');
  const [picked, setCoin] = useState(coins[0]!);
  const coin = coins.includes(picked) ? picked : coins[0]!;
  const all = useMemo(() => debts(s, now), [s, now]);
  const left = useMemo(() => stock(s), [s]);
  const low = s.goods.filter((g) => isLow(g, left.get(g.id) ?? 0));
  const by = useMemo(() => months(s, coin, now), [s, coin, now]);
  const mine = all.filter((d) => d.currency === coin);
  const add = (k: 'much' | 'late') => mine.reduce((n, d) => n + d[k], 0);
  const most = Math.max(1, ...by.flatMap((m) => [m.came, m.went]));
  const m = (n: number) => moneyText(n, coin);
  const late = all.flatMap((d) => d.bills).filter((b) => isLate(b, now)).length;
  const begin = (kind: 'invoice' | 'receipt') => { const b = newBill(s.bills, brand.id, now, kind, Date.now(), brand.currency); open(kind === 'receipt' ? { ...b, state: 'paid' } : b); };
  const first = [
    { done: s.clients.length > 0, text: 'Add a customer', why: 'Their address goes on invoices by itself', go: () => go({ place: 'clients', at: 'new' }) },
    { done: s.goods.length > 0, text: 'Add a product', why: 'With its price, and how many you have', go: () => go({ place: 'goods', at: 'new' }) },
    { done: s.bills.length > 0, text: 'Write your first invoice', why: 'Save it as a PDF, or send it by email', go: () => begin('invoice') },
  ];
  const last = s.bills.toSorted((a, b) => b.at - a.at).slice(0, 5);
  return (
    <main class="front_"><div class="page_">
      <Head title={brand.name || 'Your business'} sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} face={<Face name={brand.name} logo={brand.logo} size={52} />}>
        {coins.length > 1 && <select class="in_" aria-label="Currency" value={coin} onChange={(e) => setCoin(e.currentTarget.value)}>{coins.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
        <button class="calm soft_" onClick={() => go({ place: 'costs', at: 'new' })}>Add an expense</button><button class="calm soft_" onClick={() => begin('receipt')}>Record a sale</button><button class="main" onClick={() => begin('invoice')}><Glyph d={PLUS} />New invoice</button>
      </Head>
      {asks && <div class="offer_" role="note"><p>{asks === 'sync' ? <><b>It is only on this computer.</b> With sync it is safe in a database of your own, and on your other computers.</> : <><b>Send invoices from here.</b> Connect your own email, and they go to your customers with two clicks.</>}</p><button class="calm" onClick={() => later(asks)}>Not now</button><button class="main" onClick={() => setUp(asks)}>{asks === 'sync' ? 'Set up sync' : 'Set up email'}</button></div>}
      {!s.bills.length && <section class="first_" aria-label="First steps"><h2>First steps</h2><ul>{first.map((x) => <li key={x.text} class={x.done ? 'done' : ''}><button disabled={x.done} onClick={x.go}><i aria-hidden="true">{x.done && <Glyph d={CHECK} size={14} />}</i><span><b>{x.text}</b><small>{x.done ? 'Done' : x.why}</small></span></button></li>)}</ul></section>}
      <div class="tiles_">
        <div><small>To come</small><b>{m(add('much'))}</b></div>
        <div class={add('late') ? 'late_' : ''}><small>Late</small><b>{m(add('late'))}</b></div>
        <div><small>Came in this month</small><b>{m(by[0]!.came)}</b></div>
        <div><small>Went out this month</small><b>{m(by[0]!.went)}</b></div>
      </div>
      <div class="halves_">
        <section aria-label="Who owes you"><h2>Who owes you</h2>
          {all.length ? <ul class="lines_">{all.slice(0, 8).map((d) => <li key={`${d.name}${d.currency}`}><button onClick={() => (d.bills.length === 1 || !d.client ? open(d.bills[0]!) : go({ place: 'clients', at: d.client }))}><span><b>{d.name || 'Without a name'}</b><small>{d.bills.length === 1 ? d.bills[0]!.number : `${d.bills.length} invoices`}</small></span><span class="much_"><b>{moneyText(d.much, d.currency)}</b>{d.late > 0 && <span class="pill_ is-late">Late</span>}</span></button></li>)}</ul> : <p>Nobody, at the moment.</p>}
          {late > 0 && <p>{late === 1 ? 'One invoice is' : `${late} invoices are`} past the day it was due.</p>}
        </section>
        <section aria-label="Running low"><h2>Running low</h2>
          {low.length ? <ul class="lines_">{low.slice(0, 8).map((g) => <li key={g.id}><button onClick={() => go({ place: 'goods', at: g.id })}><span><b>{g.name}</b></span><span class="much_"><b>{(left.get(g.id) ?? 0).toLocaleString('en')} {g.unit}</b><span class="pill_ is-late">left</span></span></button></li>)}</ul> : <p>{s.goods.length ? 'There is enough of everything.' : 'Your products are not here yet.'}</p>}
        </section>
        {last.length > 0 && <section class="full_" aria-label="Latest invoices"><div class="row"><h2 class="grow">Latest invoices</h2><button class="calm" onClick={() => go({ place: 'bills' })}>See all</button></div><BillRows bills={last} s={s} open={open} names /></section>}
      </div>
      <h2>Month by month</h2>
      <table class="months_"><thead><tr><th scope="col">Month</th><th scope="col">Came in</th><th scope="col">Went out</th><th scope="col">Left</th></tr></thead><tbody>{by.map((x) => <tr key={x.month}><th scope="row">{monthName(x.month)}</th><td>{x.came ? <><i class="in" style={{ width: `${(100 * Math.max(0, x.came)) / most}%` }} />{m(x.came)}</> : '–'}</td><td>{x.went ? <><i class="out" style={{ width: `${(100 * Math.max(0, x.went)) / most}%` }} />{m(x.went)}</> : '–'}</td><td>{x.came || x.went ? <b>{m(x.came - x.went)}</b> : '–'}</td></tr>)}</tbody></table>
      <p class="fine_">What came in is what was paid, with the taxes in it. It helps you see where you stand, and is no bookkeeping for the tax office.</p>
    </div></main>
  );
}

/** What the business says about itself on everything that goes out, and what it is connected to */
export function Business({ brand, synced, mails, setUp, gone, ...p }: Does & { brand: Brand; synced: boolean; mails: boolean; setUp: (x: 'sync' | 'mail') => void; gone: () => void }) {
  const { put, say, go, dirty, s } = p;
  const { x, set, changed, kept } = useForm<Brand>(() => brand, dirty);
  const own = inBrand(s, brand.id);
  const wrong = !x.name.trim() ? 'Give the business a name.' : !isMail(x.email) ? 'That email isn’t complete.' : '';
  const tie = (title: string, on: boolean, yes: string, no: string, what: 'sync' | 'mail') => <li><span><b>{title}</b><small>{on ? yes : no}</small></span><button class="calm soft_" onClick={() => setUp(what)}>{on ? 'Change' : 'Set up'}</button></li>;
  return (
    <main><div class="page_">
      <Head title="Settings" sub={`What ${brand.name || 'this business'} says about itself, and what it is connected to.`}><button class="calm soft_" onClick={() => go({ place: 'all' })}>All businesses</button></Head>
      <div class="set_">
        <div>
          <Form name="Your business" wrong={wrong} word={changed ? 'Save changes' : 'Saved'} cancel={() => go({ place: 'front' })} still={!changed} save={() => { put('brands', { ...x, name: x.name.trim(), email: x.email.trim() }); kept(); say('The changes are saved.'); }}>
            <Logo b={x} set={set} say={say} />
            <div class="two_"><Text b={x} k="name" label="Name" set={set} hint="Your business, or your own name" first /><Currency label="It mostly works in" value={x.currency || 'USD'} set={(currency) => set({ currency })} /></div>
            <Reach b={x} set={set} /><PayTo b={x} set={set} />
            <p>{own.bills.length ? 'All invoices of this business change with it, also earlier ones. A PDF that you saved stays as it is.' : 'It is on every invoice of this business.'}</p>
          </Form>
          <section class="card_ ties_"><h2>Connections</h2><ul>{tie('Email', mails, 'Invoices go out from your own address', 'Send invoices from your own address', 'mail')}{tie('Sync', synced, 'It is also in your database, locked', 'It is only on this computer', 'sync')}</ul></section>
          <section class="card_ ties_ end_"><h2>Delete this business</h2><p>{own.bills.length ? `It has ${own.bills.length} ${own.bills.length === 1 ? 'invoice' : 'invoices'}. A business that has invoices can’t be deleted, so that none is lost by mistake.` : 'Its customers, products and expenses go with it.'}</p><button class="calm soft_ away_" disabled={own.bills.length > 0} onClick={() => void removeBrand(p, brand).then((yes) => { if (yes) { dirty(false); gone(); } })}>Delete {brand.name || 'this business'}</button></section>
        </div>
        <Sample b={x} s={s} />
      </div>
    </div></main>
  );
}
