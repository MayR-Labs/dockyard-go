// The first screen of a business, how one is set up, and what it says about itself

import { useMemo, useRef, useState } from 'preact/hooks';
import { type Brand, isLate, moneyText, newBill } from '../shared/bills.ts';
import { coinsOf, debts, inBrand, isLow, months, type Shop, stock } from '../shared/shop.ts';
import { Field, Glyph } from '../pdf/room.tsx';
import { Currency, type Does, guessed, Plus, Remove, today } from './parts.tsx';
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


type Line = 'name' | 'email' | 'phone' | 'web' | 'taxId';
const Text = ({ b, k, label, set, hint = '' }: { b: Brand; k: Line; label: string; set: (x: Partial<Brand>) => void; hint?: string }) => <Field label={label}><input class="in_" maxLength={k === 'taxId' || k === 'phone' ? 80 : k === 'name' ? 120 : 200} placeholder={hint} value={b[k]} onInput={(e) => set({ [k]: e.currentTarget.value })} /></Field>;
function Logo({ b, set, say }: { b: Brand; set: (x: Partial<Brand>) => void; say: (x: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={file} type="file" id="logo-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void logoFrom(f).then((logo) => set({ logo }), () => say('That file isn’t a picture that can be read.')); }} />
      <div class="logo_">{b.logo ? <img src={b.logo} alt="Your logo" /> : <span>No logo yet</span>}<button type="button" class="calm" onClick={() => file.current!.click()}>{b.logo ? 'Another one' : 'Choose a picture'}</button>{b.logo && <button type="button" class="calm" onClick={() => set({ logo: '' })}>Take it off</button>}</div>
    </>
  );
}

const STEPS = ['name', 'reach', 'pay', 'sync', 'mail'] as const;
/** A new business, one question after the other. Nothing is kept before the end */
export function Begin({ first, synced, mails, done, stop, say }: { first: boolean; synced: boolean; /** Email is set up */ mails: boolean; /** And what they want to set up after it */ done: (b: Brand, after?: 'sync' | 'mail') => void; stop: (() => void) | null; say: (x: string) => void }) {
  const [b, setB] = useState<Brand>({ id: '', name: '', lines: '', email: '', phone: '', web: '', taxId: '', logo: '', pay: '', currency: guessed(), at: Date.now() });
  const [i, setI] = useState(0);
  const set = (x: Partial<Brand>) => setB({ ...b, ...x });
  const steps = STEPS.filter((x) => (x !== 'sync' || !synced) && (x !== 'mail' || !mails));
  const step = steps[i]!;
  const next = () => (i + 1 < steps.length ? setI(i + 1) : done(b));
  const back = <button type="button" class="calm" onClick={() => setI(i - 1)}>Back</button>;
  return (
    <main class="begin_">
      <form class="card_" aria-label="A new business" onSubmit={(e) => { e.preventDefault(); if (step !== 'name' || b.name.trim()) next(); }}>
        <p class="nth_">Step {i + 1} of {steps.length}</p>
        {step === 'name' ? <>
          <h1>{first ? 'Let’s set up your business' : 'Another business'}</h1>
          <p>Invoices, customers, stock, payments and expenses, in one place. It belongs to you, so it is there in all your profiles.</p>
          <Text b={b} k="name" label="What is it called?" set={set} hint="Your business, or your own name" />
          <Currency label="Which currency do you mostly work in?" value={b.currency} set={(currency) => set({ currency })} />
          <h2>Its logo</h2><Logo b={b} set={set} say={say} />
          <div class="row">{stop && <button type="button" class="calm" onClick={stop}>Cancel</button>}<button class="main" disabled={!b.name.trim()}>Next</button></div>
        </> : step === 'reach' ? <>
          <h1>How do customers reach you?</h1>
          <p>It stands at the top of your invoices. Leave out what you don’t want there.</p>
          <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={b.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field>
          <div class="two_"><Text b={b} k="email" label="Email" set={set} /><Text b={b} k="phone" label="Phone" set={set} /><Text b={b} k="web" label="Website" set={set} /><Text b={b} k="taxId" label="Tax ID" set={set} /></div>
          <div class="row">{back}<button class="main">Next</button></div>
        </> : step === 'pay' ? <>
          <h1>How do they pay you?</h1>
          <p>It stands at the bottom of an invoice until it is paid. Dockyard takes no payments itself.</p>
          <Field label="How to pay you"><textarea class="in_" rows={4} maxLength={1000} placeholder={'The bank, the name on the account\nand its number, or a link'} value={b.pay} onInput={(e) => set({ pay: e.currentTarget.value })} /></Field>
          <div class="row">{back}<button class="main">{i + 1 < steps.length ? 'Next' : 'Begin'}</button></div>
        </> : step === 'sync' ? <>
          <h1>Don’t lose it with your computer</h1>
          <p>All of this is on this computer only. With sync it is in a database of your own too, locked with your password.</p>
          <ul class="points_"><li>A computer that is lost or broken takes nothing with it.</li><li>The same business on all your computers.</li><li>Nobody else can read it, not even whoever runs the database. There are good ones at no cost.</li></ul>
          <div class="row">{back}<button type="button" class="calm" onClick={next}>Maybe later</button><button type="button" class="main" onClick={() => done(b, 'sync')}>Set up sync</button></div>
        </> : <>
          <h1>Send invoices from here?</h1>
          <p>Connect the email that you have, once, and an invoice goes to your customer with two clicks.</p>
          <ul class="points_"><li>From your own address, with the PDF on it. Customers see you, and not us.</li><li>You see and change each message before it goes.</li><li>It works with Gmail, with an address of your own domain, and with Resend. Dockyard shows you how, step by step.</li></ul>
          <div class="row">{back}<button type="button" class="calm" onClick={() => done(b)}>Maybe later</button><button type="button" class="main" onClick={() => done(b, 'mail')}>Set up email</button></div>
        </>}
      </form>
    </main>
  );
}

const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** How it is going: who owes what, what is running low, and what is left at the end of the month */
export function Front({ s, brand, open, show, asks, later, go }: Does & { brand: Brand; show: (where: 'clients' | 'goods' | 'costs' | 'bills', id: string | null) => void; /** What isn't set up, and what they didn't say no to */ asks: 'sync' | 'mail' | null; later: (x: 'sync' | 'mail') => void; go: (x: 'sync' | 'mail') => void }) {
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
  return (
    <main class="front_">
      <div class="wide">
        <div class="head_"><h1>{brand.name || 'Your business'}</h1>{coins.length > 1 && <select class="in_" aria-label="Currency" value={coin} onChange={(e) => setCoin(e.currentTarget.value)}>{coins.map((c) => <option key={c} value={c}>{c}</option>)}</select>}</div>
        <div class="acts_"><button class="main" onClick={() => begin('invoice')}><Glyph d="M9 3.500v11M3.500 9h11" />New invoice</button><button class="calm" onClick={() => begin('receipt')}>Record a sale</button><button class="calm" onClick={() => show('costs', 'new')}>Add an expense</button></div>
        {asks && <div class="offer_" role="note"><p>{asks === 'sync' ? <><b>It is only on this computer.</b> With sync it is safe in a database of your own, and on your other computers.</> : <><b>Send invoices from here.</b> Connect your own email, and they go to your customers with two clicks.</>}</p><button class="calm" onClick={() => later(asks)}>Not now</button><button class="main" onClick={() => go(asks)}>{asks === 'sync' ? 'Set up sync' : 'Set up email'}</button></div>}
        <div class="tiles_">
          <div><small>To come</small><b>{m(add('much'))}</b></div>
          <div class={add('late') ? 'late_' : ''}><small>Late</small><b>{m(add('late'))}</b></div>
          <div><small>Came in this month</small><b>{m(by[0]!.came)}</b></div>
          <div><small>Went out this month</small><b>{m(by[0]!.went)}</b></div>
        </div>
        <div class="halves_">
          <section aria-label="Who owes you"><h2>Who owes you</h2>
            {all.length ? <ul class="lines_">{all.slice(0, 8).map((d) => <li key={`${d.name}${d.currency}`}><button onClick={() => (d.bills.length === 1 || !d.client ? open(d.bills[0]!) : show('clients', d.client))}><span><b>{d.name || 'Without a name'}</b><small>{d.bills.length === 1 ? d.bills[0]!.number : `${d.bills.length} invoices`}</small></span><span class="much_"><b>{moneyText(d.much, d.currency)}</b>{d.late > 0 && <i class="is-late">Late</i>}</span></button></li>)}</ul> : <p>Nobody, at the moment.</p>}
            {late > 0 && <p>{late === 1 ? 'One invoice is' : `${late} invoices are`} past the day it was due.</p>}
          </section>
          <section aria-label="Running low"><h2>Running low</h2>
            {low.length ? <ul class="lines_">{low.slice(0, 8).map((g) => <li key={g.id}><button onClick={() => show('goods', g.id)}><span><b>{g.name}</b></span><span class="much_"><b>{(left.get(g.id) ?? 0).toLocaleString('en')} {g.unit}</b><i class="is-late">left</i></span></button></li>)}</ul> : <p>{s.goods.length ? 'There is enough of everything.' : 'Your products are not here yet.'}</p>}
            {!s.goods.length && <Plus wide={false} go={() => show('goods', 'new')}>Add a product</Plus>}
          </section>
        </div>
        <h2>Month by month</h2>
        <table class="months_"><thead><tr><th scope="col">Month</th><th scope="col">Came in</th><th scope="col">Went out</th><th scope="col">Left</th></tr></thead><tbody>{by.map((x) => <tr key={x.month}><th scope="row">{monthName(x.month)}</th><td><i class="in" style={{ width: `${(100 * Math.max(0, x.came)) / most}%` }} />{m(x.came)}</td><td><i class="out" style={{ width: `${(100 * Math.max(0, x.went)) / most}%` }} />{m(x.went)}</td><td><b>{m(x.came - x.went)}</b></td></tr>)}</tbody></table>
        <p class="fine_">What came in is what was paid, with the taxes in it. It helps you see where you stand, and is no bookkeeping for the tax office.</p>
      </div>
    </main>
  );
}

/** What the business says about itself on everything that goes out */
export function Business({ s, brand, put, drop, say, another }: Does & { brand: Brand; another: () => void }) {
  const set = (x: Partial<Brand>) => put('brands', { ...brand, ...x });
  const own: Shop = inBrand(s, brand.id);
  return (
    <main>
      <div class="card_">
        <h1>{brand.name || 'Your business'}</h1>
        <h2>Its logo</h2><Logo b={brand} set={set} say={say} />
        <h2>Who it is</h2>
        <div class="two_"><Text b={brand} k="name" label="Name" set={set} hint="Your business, or your own name" /><Currency label="It mostly works in" value={brand.currency || 'USD'} set={(currency) => set({ currency })} /></div>
        <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={brand.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field>
        <div class="two_"><Text b={brand} k="email" label="Email" set={set} /><Text b={brand} k="phone" label="Phone" set={set} /><Text b={brand} k="web" label="Website" set={set} /><Text b={brand} k="taxId" label="Tax ID" set={set} /></div>
        <Field label="How to pay you"><textarea class="in_" rows={4} maxLength={1000} placeholder={'The bank, the name on the account\nand its number, or a link'} value={brand.pay} onInput={(e) => set({ pay: e.currentTarget.value })} /></Field>
        <p>{own.bills.length ? 'All invoices of this business change with it, also earlier ones. A PDF that you saved stays as it is.' : 'It is on every invoice of this business.'}</p>
        <Plus go={another}>Another business</Plus>
        {own.bills.length ? <p>A business that has invoices can’t be deleted.</p> : <Remove what={brand.name || 'this business'} says={`Delete ${brand.name || 'this business'}, with its customers, products and expenses? It is gone on your other computers too.`} go={() => void drop('brands', brand.id)} />}
      </div>
    </main>
  );
}
