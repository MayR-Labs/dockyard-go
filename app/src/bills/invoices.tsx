// Invoices, quotes, receipts and credit notes: the list, the paper, and what is on it

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { again, type Bill, BILL_KINDS, BILL_STATES, type BillKind, type BillLook, type BillState, type Brand, dayText, digitsOf, isLate, moneyText, newBill, nextNumber, PAPERS, TEMPLATES, totals } from '../shared/bills.ts';
import { type Font, FONTS } from '../shared/docs.ts';
import { newId } from '../shared/read.ts';
import { clash, dueOf, paidUp, type Pay, paysOf, type Shop, stock, type Way, WAYS } from '../shared/shop.ts';
import { Field, Glyph, NumberIn, Pick as Choose } from '../pdf/room.tsx';
import { BillPaper } from './paper.tsx';
import { CROSS, Currency, type Does, PLUS, Plus, today } from './parts.tsx';

type Tab = 'on' | 'look';
export interface Paper { pdf(b: Bill): Promise<void>; print(): void; /** Shows the email that would go */ mail(b: Bill): void; busy: boolean }

export function Invoices({ s, all, brand, put, drop, say, open, at, choose, paper, business }: Does & { /** Of every business, for the choice of which it is from */ all: Shop; brand: Brand; at: string | null; choose: (id: string | null) => void; paper: Paper; business: () => void }) {
  const [tab, setTab] = useState<Tab>('on');
  const [only, setOnly] = useState<'all' | BillState | 'late' | BillKind>('all');
  const [find, setFind] = useState('');
  const [sure, setSure] = useState<string | null>(null);
  const now = today();
  const sorted = useMemo(() => s.bills.toSorted((a, b) => b.at - a.at), [s.bills]);
  const fits = (b: Bill) => only === 'all' || (only === 'late' ? isLate(b, now) : only in BILL_STATES ? b.state === only : b.kind === only);
  const shown = sorted.filter((b) => fits(b) && `${b.number} ${b.to.name} ${b.items.map((x) => x.text).join(' ')}`.toLowerCase().includes(find.trim().toLowerCase()));
  const b = s.bills.find((x) => x.id === at) ?? null;
  const set = (x: Partial<Bill>) => b && put('bills', { ...b, ...x });
  const look = (x: Partial<BillLook>) => b && set({ look: { ...b.look, ...x } });
  const begin = (kind: BillKind = 'invoice') => { open(newBill(s.bills, brand.id, now, kind, Date.now(), brand.currency)); setTab('on'); };
  const ready = b && paidUp(b, s.pays);

  // The paper is as wide as there is room for it, and never larger than it is
  const stage = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.8);
  useLayoutEffect(() => {
    if (!stage.current) return;
    const fit = () => { if (stage.current) setZoom(Math.min(1, Math.max(0.35, (stage.current.clientWidth - 48) / ((PAPERS[b?.look.paper ?? 'a4'][1] * 96) / 25.4)))); };
    const o = new ResizeObserver(fit);
    o.observe(stage.current);
    fit();
    return () => o.disconnect();
  }, [Boolean(b), b?.look.paper]);
  const [pw, ph] = PAPERS[b?.look.paper ?? 'a4'].slice(1) as [number, number];
  return (
    <>
      <style>{`@page { size: ${pw}mm ${ph}mm; margin: ${b?.look.template === 'side' ? 0 : '14mm 0'}; } @page :first { margin-top: 0; }`}</style>
      <nav aria-label="Invoices">
        <button class="main new_" onClick={() => begin()}><Glyph d={PLUS} />New invoice</button>
        {s.bills.length > 0 && <>
          <input class="in_" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => setFind(e.currentTarget.value)} />
          <select class="in_" aria-label="Which ones" value={only} onChange={(e) => setOnly(e.currentTarget.value as typeof only)}><option value="all">All of them</option>{Object.entries(BILL_STATES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}<option value="late">Late</option>{Object.entries(BILL_KINDS).map(([id, name]) => <option key={id} value={id}>{name}s</option>)}</select>
        </>}
        <ul>{shown.map((x) => { const due = x.state === 'sent' && x.kind === 'invoice' ? dueOf(x, s.pays) : 0; const total = totals(x).total; const late = isLate(x, now) && due > 0; return <li key={x.id}><button class={x === b ? 'on' : ''} aria-current={x === b} onClick={() => { choose(x.id); setSure(null); }}><span><b>{x.to.name || BILL_KINDS[x.kind]}</b><small>{x.number}{x.date && `, ${dayText(x.date).replace(/ \d{4}$/, '')}`}</small></span><span class="much_"><b>{moneyText(total, x.currency)}</b><i class={`is-${late ? 'late' : x.state}`}>{late ? 'Late' : due > 0 && due < total ? 'Part paid' : BILL_STATES[x.state]}</i></span></button></li>; })}</ul>
        {!shown.length && s.bills.length > 0 && <p class="none_">Nothing like that.</p>}
      </nav>
      <main ref={stage}>
        {ready ? <div class="sheet_" style={{ zoom }}><BillPaper b={ready} brand={brand} /></div> : (
          <div class="empty"><div class="leaf" aria-hidden="true"><Glyph d="M4 2.500h10v13l-2.500-1.500L9 15.500 6.500 14 4 15.500zM6.500 6h5M6.500 9h5" /></div><h1>{s.bills.length ? 'Choose one, or begin anew' : 'Your first invoice'}</h1><p>Pick a template, put your logo on it, and save it as a PDF. Quotes and receipts work the same way.</p><button class="main" onClick={() => begin()}>New invoice</button></div>
        )}
      </main>
      {b && ready && (
        <aside aria-label="Change it">
          <div class="does_"><button class="main" disabled={paper.busy} onClick={() => void paper.pdf(b)}>{paper.busy ? 'One moment' : 'Save as PDF'}</button><button class="icon" aria-label="Send it by email" title="Send it by email" disabled={paper.busy} onClick={() => paper.mail(b)}><Glyph d="M2.500 4.500h13v9.500h-13zM2.500 5l6.500 5 6.500-5" /></button><button class="icon" aria-label="Print it" title="Print it" onClick={paper.print}><Glyph d="M5 7V2.500h8V7M5 13H2.500V7h13v6H13M5 10.500h8v5H5z" /></button><button class="icon" aria-label="Make a copy" title="Make a copy" onClick={() => open(again(b, s.bills, now))}><Glyph d="M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3" /></button><button class="icon" aria-label="Delete it" title="Delete it" onClick={() => setSure(b.id)}><Glyph d="M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10" /></button></div>
          {sure === b.id && <div class="sure_" role="alert"><p>Delete {b.number || 'it'}? It is gone here and on your other computers{paysOf(s.pays, b.id).length ? ', with its payments' : ''}.</p><div class="row"><button class="calm" onClick={() => setSure(null)}>Cancel</button><button class="main" onClick={() => void drop('bills', b.id).then(() => { choose(null); setSure(null); })}>Delete it</button></div></div>}
          {b.mailed && <p class="mailed_">Sent to {b.mailed.to} on {new Date(b.mailed.at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Your provider took it. Whether it arrived, only they know.</p>}
          <Choose<Tab> label="What to change" value={tab} options={[['on', 'What’s on it'], ['look', 'Look']]} set={setTab} />
          {tab === 'on' ? <On key={b.id} b={b} s={s} set={set} put={put} drop={drop} say={say} open={open} brands={all.brands} />
            : <Look b={ready} brand={brand} look={look} business={business} />}
        </aside>
      )}
    </>
  );
}

/** What was paid for it so far, and the next one */
function Payments({ b, s, put, drop, set }: Part & { set: (x: Partial<Bill>) => void }) {
  const due = dueOf(b, s.pays);
  const got = paysOf(s.pays, b.id);
  const [much, setMuch] = useState(due);
  const [day, setDay] = useState(today());
  const [how, setHow] = useState<Way>('transfer');
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => setMuch(due), [due]);
  const keep = () => { put('pays', { id: newId(), brand: b.brand, bill: b.id, day, much, how, note: '', at: Date.now() }); set({ state: due - much <= 0 ? 'paid' : 'sent' }); setOpen(false); };
  const gone = (p: Pay) => { void drop('pays', p.id); if (b.state === 'paid') set({ state: 'sent' }); };
  return (
    <section aria-label="Payments">
      {got.length > 0 && <><h2>Payments</h2><ul class="steps_">{got.map((p) => <li key={p.id}><span><b>{moneyText(p.much, b.currency)}</b><small>{dayText(p.day)}, {WAYS[p.how].toLowerCase()}</small></span><button class="icon" aria-label={`Take out the payment of ${moneyText(p.much, b.currency)}`} title="Take it out" onClick={() => gone(p)}><Glyph d={CROSS} /></button></li>)}</ul></>}
      {due > 0 && got.length > 0 && <p>{moneyText(due, b.currency)} still to come.</p>}
      {due > 0 && (open ? (
        <form class="box_" onSubmit={(e) => { e.preventDefault(); if (much) keep(); }}>
          <div class="two_"><Field label="How much"><NumberIn label="How much was paid" min={-1e12} max={1e12} step={10 ** -digitsOf(b.currency)} value={much} set={setMuch} /></Field><Field label="When"><input class="in_" type="date" aria-label="Day of the payment" value={day} onChange={(e) => setDay(e.currentTarget.value || today())} /></Field></div>
          <Field label="How"><select class="in_" value={how} onChange={(e) => setHow(e.currentTarget.value as Way)}>{Object.entries(WAYS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>
          <div class="row"><button type="button" class="calm" onClick={() => setOpen(false)}>Cancel</button><button class="main" disabled={!much}>Record it</button></div>
        </form>
      ) : <Plus go={() => setOpen(true)}>Record a payment</Plus>)}
    </section>
  );
}
type Part = { b: Bill; s: Shop; put: Does['put']; drop: Does['drop'] };

function On({ b, s, set, put, drop, say, open, brands }: Part & Pick<Does, 'say' | 'open'> & { set: (x: Partial<Bill>) => void; brands: Brand[] }) {
  const items = useRef<HTMLDivElement>(null);
  const to = (x: Partial<Bill['to']>, more: Partial<Bill> = {}) => set({ to: { ...b.to, ...x }, ...more });
  const cents = digitsOf(b.currency);
  const row = (id: string, x: Partial<Bill['items'][number]>) => set({ items: b.items.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  const add = () => { set({ items: [...b.items, { id: newId(), text: '', qty: 1, price: 0 }] }); requestAnimationFrame(() => [...(items.current?.querySelectorAll<HTMLElement>('textarea') ?? [])].at(-1)?.focus()); };
  const left = useMemo(() => stock(s), [s]);
  const twin = clash(b, s.bills);
  const now = today();
  // Customers, and whoever was on an invoice before
  const people = [...new Map([...s.bills.filter((x) => x.to.name).map((x) => [x.to.name, { ...x.to, id: '' }] as const), ...s.clients.filter((c) => c.name).map((c) => [c.name, { name: c.name, lines: c.lines, email: c.email, taxId: c.taxId, id: c.id }] as const)]).values()];
  const named = (name: string) => {
    const known = people.find((c) => c.name === name);
    if (!known) return to({ name }, { client: '' });
    const { id, ...who } = known;
    to(id || (!b.to.lines && !b.to.email) ? who : { name }, { client: id });
  };
  const goods = s.goods.toSorted((x, y) => x.name.localeCompare(y.name));
  const sell = (id: string) => {
    const g = goods.find((x) => x.id === id);
    if (!g) return;
    const kept = b.items.filter((x) => x.text.trim() || x.price);
    const currency = kept.length ? b.currency : g.currency;
    if (currency !== g.currency) say(`${g.name} has its price in ${g.currency}. Type the one in ${currency}.`);
    set({ currency, items: [...kept, { id: newId(), text: g.name, qty: 1, price: currency === g.currency ? g.price : 0, good: g.id }] });
  };
  const state = (next: BillState) => {
    const due = b.kind === 'invoice' && next === 'paid' ? dueOf(b, s.pays) : 0;
    if (due > 0) put('pays', { id: newId(), brand: b.brand, bill: b.id, day: now, much: due, how: 'transfer', note: '', at: Date.now() });
    set({ state: next });
  };
  return (
    <>
      <div class="two_"><Field label="It is"><select class="in_" value={b.kind} onChange={(e) => { const kind = e.currentTarget.value as BillKind; set({ kind, sale: kind === 'receipt', ...(b.number === nextNumber(s.bills.filter((x) => x !== b), b.brand, b.kind) ? { number: nextNumber(s.bills.filter((x) => x !== b), b.brand, kind) } : {}) }); }}>{Object.entries(BILL_KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label="Its number"><input class="in_" maxLength={40} value={b.number} onInput={(e) => set({ number: e.currentTarget.value })} /></Field></div>
      {twin && <div class="warn_" role="alert"><p>{twin.to.name ? `The ${BILL_KINDS[twin.kind].toLowerCase()} for ${twin.to.name}` : `Another ${BILL_KINDS[twin.kind].toLowerCase()}`} has the number {b.number} too. That can happen when two of your computers were apart.</p><button class="calm" onClick={() => set({ number: nextNumber(s.bills, b.brand, b.kind) })}>Give this one the next number</button></div>}
      {brands.length > 1 && <Field label="From"><select class="in_" value={b.brand} onChange={(e) => { set({ brand: e.currentTarget.value }); say('It is with the other business now.'); }}>{brands.map((x) => <option key={x.id} value={x.id}>{x.name || 'Without a name'}</option>)}</select></Field>}
      <Choose<BillState> label="How far it is" value={b.state} options={[['draft', 'Draft'], ['sent', 'Sent'], ['paid', 'Paid']]} set={state} />
      {b.kind === 'invoice' && <Payments b={b} s={s} put={put} drop={drop} set={set} />}
      {b.kind === 'invoice' && b.state === 'paid' && <button class="calm wide_" onClick={() => open(again(b, s.bills, now, 'receipt'))}>Make a receipt for it</button>}
      {(b.kind === 'quote' || b.kind === 'proforma') && <button class="calm wide_" onClick={() => open(again(b, s.bills, now, 'invoice'))}>Make an invoice of it</button>}
      <div class="two_"><Field label="Date"><input class="in_" type="date" value={b.date} onChange={(e) => set({ date: e.currentTarget.value })} /></Field>{b.kind !== 'receipt' && b.kind !== 'credit' && <Field label={b.kind === 'quote' ? 'Good until' : 'Due'}><input class="in_" type="date" value={b.due} onChange={(e) => set({ due: e.currentTarget.value })} /></Field>}</div>
      <h2>Who it is for</h2>
      <datalist id="clients">{people.map((c) => <option key={c.name} value={c.name} />)}</datalist>
      <Field label="Name"><input class="in_" list="clients" maxLength={120} value={b.to.name} onInput={(e) => named(e.currentTarget.value)} /></Field>
      <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={b.to.lines} onInput={(e) => to({ lines: e.currentTarget.value })} /></Field>
      <div class="two_"><Field label="Email"><input class="in_" maxLength={200} value={b.to.email} onInput={(e) => to({ email: e.currentTarget.value })} /></Field><Field label="Tax ID"><input class="in_" maxLength={80} value={b.to.taxId} onInput={(e) => to({ taxId: e.currentTarget.value })} /></Field></div>
      {b.to.name.trim() && !b.client && <Plus go={() => { const id = newId(); put('clients', { id, brand: b.brand, ...b.to, phone: '', note: '', at: Date.now() }); set({ client: id }); say(`${b.to.name} is among your customers.`); }}>Keep as a customer</Plus>}
      <h2>What it is for</h2>
      <Currency value={b.currency} set={(currency) => set({ currency })} />
      <div ref={items} class="rows_">{b.items.map((x, i) => { const g = x.good ? goods.find((y) => y.id === x.good) : undefined; return (
        <div key={x.id} role="group" aria-label={`Line ${i + 1}`}>
          <textarea class="in_" rows={1} maxLength={1000} aria-label="Description" placeholder="Description" value={x.text} onInput={(e) => row(x.id, { text: e.currentTarget.value })} />
          <NumberIn label="How many" min={-1_000_000} max={1_000_000} step={0.01} value={x.qty} set={(qty) => row(x.id, { qty })} /><span>×</span><NumberIn label="Price of one" min={-1e12} max={1e12} step={10 ** -cents} value={x.price} set={(price) => row(x.id, { price })} />
          <button class="icon" aria-label={`Take line ${i + 1} out`} title="Take it out" onClick={() => set({ items: b.items.filter((y) => y !== x) })}><Glyph d={CROSS} /></button>
          {g?.is === 'thing' && <small>{b.state === 'draft' ? `${left.get(g.id) ?? 0} ${g.unit} in stock. This takes ${x.qty} once it is sent.` : `${left.get(g.id) ?? 0} ${g.unit} left in stock.`}</small>}
        </div>); })}</div>
      {goods.length > 0 && <select class="in_ add_" aria-label="Add one of your products" value="" onChange={(e) => { sell(e.currentTarget.value); e.currentTarget.value = ''; }}><option value="">Add one of your products…</option>{goods.map((g) => <option key={g.id} value={g.id}>{g.name}, {moneyText(g.price, g.currency)}</option>)}</select>}
      <Plus go={add}>Add a line</Plus>
      <h2>And then</h2>
      <div class="two_"><Field label="Discount"><NumberIn label="Discount" min={0} max={1e12} step={0.01} value={b.off.n} set={(n) => set({ off: { ...b.off, n } })} /></Field><Field label="It is"><select class="in_" value={b.off.is} onChange={(e) => set({ off: { ...b.off, is: e.currentTarget.value as 'percent' | 'amount' } })}><option value="percent">Percent</option><option value="amount">An amount</option></select></Field></div>
      {b.taxes.map((x, i) => <div key={i} class="tax_"><input class="in_" aria-label="Name of the tax" placeholder="VAT" maxLength={40} value={x.name} onInput={(e) => set({ taxes: b.taxes.map((y, j) => (j === i ? { ...y, name: e.currentTarget.value } : y)) })} /><NumberIn label="Percent" min={-100} max={100} step={0.01} value={x.rate} set={(rate) => set({ taxes: b.taxes.map((y, j) => (j === i ? { ...y, rate } : y)) })} /><span>%</span><button class="icon" aria-label="Take the tax out" title="Take it out" onClick={() => set({ taxes: b.taxes.filter((_, j) => j !== i) })}><Glyph d={CROSS} /></button></div>)}
      {b.taxes.length < 4 && <Plus go={() => set({ taxes: [...b.taxes, { name: 'VAT', rate: 7.5 }] })}>Add a tax</Plus>}
      <div class="two_"><Field label="Delivery"><NumberIn label="Delivery" min={0} max={1e12} step={0.01} value={b.delivery} set={(delivery) => set({ delivery })} /></Field>{b.paid > 0 && b.kind !== 'receipt' && <Field label="Paid before"><NumberIn label="Paid before" min={0} max={1e12} step={0.01} value={b.paid} set={(paid) => set({ paid })} /></Field>}</div>
      <Field label="Notes"><textarea class="in_" rows={3} maxLength={2000} placeholder="Thank you for your business" value={b.notes} onInput={(e) => set({ notes: e.currentTarget.value })} /></Field>
    </>
  );
}

const ACCENTS = ['#0c6485', '#111417', '#1d3fb8', '#0b7a56', '#a3165d', '#c33c23', '#5b2a86', '#b7791f'];
function Look({ b, brand, look, business }: { b: Bill; brand: Brand; business: () => void; look: (x: Partial<BillLook>) => void }) {
  const l = b.look;
  return (
    <>
      <h2>Template</h2>
      <div class="looks_">{(Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]).map((id) => <button key={id} class={l.template === id ? 'on' : ''} aria-label={TEMPLATES[id]} aria-pressed={l.template === id} onClick={() => look({ template: id })}><span class="mini_" aria-hidden="true"><span style={{ zoom: 0.165 }}><BillPaper b={{ ...b, items: b.items.slice(0, 4), look: { ...l, template: id } }} brand={brand} /></span></span>{TEMPLATES[id]}</button>)}</div>
      <h2>Colour</h2>
      <div class="inks_">{ACCENTS.map((c) => <button key={c} class={l.accent === c ? 'on' : ''} style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={l.accent === c} onClick={() => look({ accent: c })} />)}<input type="color" class="in_ well_" aria-label="Another colour" title="Another colour" value={l.accent} onInput={(e) => look({ accent: e.currentTarget.value })} /></div>
      <h2>Letters and paper</h2>
      <div class="two_"><Field label="Typeface"><select class="in_" value={l.font} onChange={(e) => look({ font: e.currentTarget.value as Font })}>{(Object.keys(FONTS) as Font[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}</select></Field><Field label="Paper"><select class="in_" value={l.paper} onChange={(e) => look({ paper: e.currentTarget.value as BillLook['paper'] })}><option value="a4">A4</option><option value="letter">Letter</option></select></Field></div>
      {brand.logo ? <label class="slide_ tall_">Size of the logo<input type="range" min={40} max={250} value={l.logo} onInput={(e) => look({ logo: e.currentTarget.valueAsNumber })} /></label> : <button class="calm wide_" onClick={business}>Put your logo on it</button>}
      <Field label="Its title"><input class="in_" maxLength={40} placeholder={BILL_KINDS[b.kind]} value={l.title} onInput={(e) => look({ title: e.currentTarget.value })} /></Field>
      <Field label="At the bottom of the page"><input class="in_" maxLength={300} placeholder="Registered in Lagos, RC 123456" value={l.footer} onInput={(e) => look({ footer: e.currentTarget.value })} /></Field>
      <label class="check_"><input type="checkbox" checked={l.qty} onChange={(e) => look({ qty: e.currentTarget.checked })} />How many, and the price of one</label>
      <label class="check_"><input type="checkbox" checked={l.stamp} onChange={(e) => look({ stamp: e.currentTarget.checked })} />A stamp when it is paid</label>
      <p>The next invoice begins with this look.</p>
    </>
  );
}
