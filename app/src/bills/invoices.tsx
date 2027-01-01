// Invoices, quotes, receipts and credit notes: the list, the paper, and what is on it

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { again, type Bill, BILL_KINDS, type BillKind, type BillLook, type BillState, type Brand, dayText, digitsOf, isLate, moneyText, newBill, nextNumber, PAPERS, TEMPLATES, totals } from '../shared/bills.ts';
import { type Font, FONTS } from '../shared/docs.ts';
import { newId } from '../shared/read.ts';
import { clash, dueOf, paidUp, type Pay, paysOf, type Shop, stock, type Way, WAYS } from '../shared/shop.ts';
import { Field, Glyph, NumberIn, Pick as Choose } from '../pdf/room.tsx';
import { BillPaper } from './paper.tsx';
import { Clips } from './clips.tsx';
import { BACK, BIN, CROSS, Currency, type Does, DOWN, Empty, Head, Menu, Nothing, PLUS, Plus, Search, Table, today } from './parts.tsx';
import { State } from './shop.tsx';

type Tab = 'on' | 'look';
export interface Paper { pdf(b: Bill): Promise<void>; print(): void; /** Shows the email that would go */ mail(b: Bill): void; busy: boolean }

const PAGE = 'M4 2.500h10v13l-2.500-1.500L9 15.500 6.500 14 4 15.500zM6.500 6h5M6.500 9h5';
type Only = 'all' | BillState | 'late';
export function Invoices(p: Does & { /** Of every business, for the choice of which it is from */ all: Shop; brand: Brand; at: string | null; paper: Paper }) {
  const { s, brand, at, open, go, ask, drop, say } = p;
  const [only, setOnly] = useState<Only>('all');
  const [kind, setKind] = useState<BillKind | ''>('');
  const [find, setFind] = useState('');
  const now = today();
  const sorted = useMemo(() => s.bills.toSorted((a, b) => b.at - a.at), [s.bills]);
  const b = s.bills.find((x) => x.id === at) ?? null;
  const begin = (kind: BillKind = 'invoice') => open(newBill(s.bills, brand.id, now, kind, Date.now(), brand.currency));
  const named = (x: Bill) => x.number || BILL_KINDS[x.kind].toLowerCase();
  const remove = async (x: Bill) => { if (await ask({ title: `Delete ${named(x)}?`, text: `It is gone here and on your other computers${paysOf(s.pays, x.id).length ? ', with its payments' : ''}.`, yes: 'Delete invoice' }) && await drop('bills', x.id)) { say(`${named(x)} is deleted.`); go({ place: 'bills' }); } };
  if (b) return <Editor key={b.id} {...p} b={b} remove={() => void remove(b)} />;
  const isLateNow = (x: Bill) => isLate(x, now) && dueOf(x, s.pays) > 0;
  const fits = (x: Bill, o: Only) => o === 'all' || (o === 'late' ? isLateNow(x) : x.state === o);
  const kinds = [...new Set(s.bills.map((x) => x.kind))];
  const q = find.trim().toLowerCase();
  const near = sorted.filter((x) => (!kind || x.kind === kind) && `${x.number} ${x.to.name} ${x.items.map((y) => y.text).join(' ')}`.toLowerCase().includes(q));
  const shown = near.filter((x) => fits(x, only));
  return (
    <main><div class="page_">
      <Head title="Invoices" sub={s.bills.length ? 'With quotes, receipts and credit notes' : undefined}>{s.bills.length > 0 && <><Menu label="Write something else" cls="calm soft_" items={(Object.keys(BILL_KINDS) as BillKind[]).filter((x) => x !== 'invoice').map((x) => ({ text: BILL_KINDS[x], go: () => begin(x) }))}>Something else<Glyph d={DOWN} /></Menu><button class="main" onClick={() => begin()}><Glyph d={PLUS} />New invoice</button></>}</Head>
      {!s.bills.length ? <Empty d={PAGE} title="Your first invoice"><p>Pick a template, put your logo on it, and save it as a PDF. Quotes and receipts work the same way.</p><div class="row"><button class="calm soft_" onClick={() => begin('quote')}>Write a quote</button><button class="main" onClick={() => begin()}>New invoice</button></div></Empty> : <>
        <div class="bar_"><Search what="invoices" value={find} set={setFind} />
          <div class="chips_" role="group" aria-label="Show">{([['all', 'All'], ['draft', 'Drafts'], ['sent', 'Sent'], ['late', 'Late'], ['paid', 'Paid']] as const).map(([id, name]) => <button key={id} class={only === id ? 'on' : ''} aria-pressed={only === id} onClick={() => setOnly(id)}>{name} <i>{near.filter((x) => fits(x, id)).length}</i></button>)}</div>
          {kinds.length > 1 && <select class="in_" aria-label="Kind of paper" value={kind} onChange={(e) => setKind(e.currentTarget.value as typeof kind)}><option value="">Every kind</option>{kinds.map((x) => <option key={x} value={x}>{BILL_KINDS[x]}s</option>)}</select>}</div>
        {shown.length ? <Table name="Invoices" rows={shown} called={named} open={(x) => go({ place: 'bills', at: x.id })} drop={(x) => void remove(x)} columns={[
          { title: 'Number', cell: (x) => <span class="who_"><span><b>{x.number || 'Without a number'}</b><small>{BILL_KINDS[x.kind]}</small></span></span> },
          { title: 'Customer', cell: (x) => x.to.name || '–' },
          { title: 'Date', less: true, cell: (x) => dayText(x.date) || '–' },
          { title: 'Due', less: true, cell: (x) => (x.kind === 'invoice' && x.state !== 'paid' && x.due ? dayText(x.due) : '–') },
          { title: 'Amount', num: true, cell: (x) => <b>{moneyText(totals(x).total, x.currency)}</b> },
          { title: 'State', cell: (x) => <State b={x} s={s} /> },
        ]} /> : <Nothing clear={() => { setFind(''); setOnly('all'); setKind(''); }} />}
      </>}
    </div></main>
  );
}

/** One of them: the paper, and beside it what is on it. Each change is kept by itself */
function Editor({ s, all, brand, put, drop, say, open, go, paper, b, remove }: Parameters<typeof Invoices>[0] & { b: Bill; remove: () => void }) {
  const [tab, setTab] = useState<Tab>('on');
  const now = today();
  const set = (x: Partial<Bill>) => put('bills', { ...b, ...x });
  const look = (x: Partial<BillLook>) => set({ look: { ...b.look, ...x } });
  const ready = paidUp(b, s.pays);

  // The paper is as wide as there is room for it, and never larger than it is
  const stage = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(0.8);
  useLayoutEffect(() => {
    if (!stage.current) return;
    const fit = () => { if (stage.current) setZoom(Math.min(1, Math.max(0.35, (stage.current.clientWidth - 48) / ((PAPERS[b.look.paper][1] * 96) / 25.4)))); };
    const o = new ResizeObserver(fit);
    o.observe(stage.current);
    fit();
    return () => o.disconnect();
  }, [b.look.paper]);
  const [pw, ph] = PAPERS[b.look.paper].slice(1) as [number, number];
  return (
    <div class="doc_">
      <style>{`@page { size: ${pw}mm ${ph}mm; margin: ${b.look.template === 'side' ? 0 : '14mm 0'}; } @page :first { margin-top: 0; }`}</style>
      <div class="strip_">
        <button class="calm back_" onClick={() => go({ place: 'bills' })}><Glyph d={BACK} />Invoices</button><b class="cut_">{b.number || 'Without a number'}</b><State b={b} s={s} /><small>Changes are kept as you type</small><span class="grow" />
        <button class="icon" aria-label="Delete it" title="Delete it" onClick={remove}><Glyph d={BIN} /></button><button class="icon" aria-label="Make a copy" title="Make a copy" onClick={() => open(again(b, s.bills, now))}><Glyph d="M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3" /></button><button class="icon" aria-label="Print it" title="Print it" onClick={paper.print}><Glyph d="M5 7V2.500h8V7M5 13H2.500V7h13v6H13M5 10.500h8v5H5z" /></button>
        <button class="calm soft_" aria-label="Send it by email" disabled={paper.busy} onClick={() => paper.mail(b)}><Glyph d="M2.500 4.500h13v9.500h-13zM2.500 5l6.500 5 6.500-5" />Send</button><button class="main" disabled={paper.busy} onClick={() => void paper.pdf(b)}>{paper.busy ? 'One moment' : 'Save as PDF'}</button>
      </div>
      <div class="under">
        <main ref={stage}><div class="sheet_" style={{ zoom }}><BillPaper b={ready} brand={brand} /></div></main>
        <aside aria-label="Change it">
          {b.mailed && <p class="mailed_">Sent to {b.mailed.to} on {new Date(b.mailed.at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Your provider took it. Whether it arrived, only they know.</p>}
          <Choose<Tab> label="What to change" value={tab} options={[['on', 'What’s on it'], ['look', 'Look']]} set={setTab} />
          {tab === 'on' ? <On b={b} s={s} set={set} put={put} drop={drop} say={say} open={open} brands={all.brands} />
            : <Look b={ready} brand={brand} look={look} business={() => go({ place: 'brand' })} />}
          {tab === 'on' && <Clips of={`bill:${b.id}`} say={say} />}
        </aside>
      </div>
    </div>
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
      <p class="says_" aria-hidden="true">Your address, phone and email</p>
      <Choose<BillLook['reach']> label="Your address, phone and email" value={l.reach} options={[['top', 'Under your name'], ['bottom', 'At the bottom']]} set={(reach) => look({ reach })} />
      {l.reach === 'top' && <label class="check_"><input type="checkbox" checked={l.beside} onChange={(e) => look({ beside: e.currentTarget.checked })} />Side by side, to save space</label>}
      {brand.logo && <label class="check_"><input type="checkbox" checked={l.mark > 0} onChange={(e) => look({ mark: e.currentTarget.checked ? 8 : 0 })} />The logo as a watermark, faint behind it all</label>}
      {brand.logo && l.mark > 0 && <label class="slide_ tall_">How strong the watermark is<input type="range" min={2} max={30} value={l.mark} onInput={(e) => look({ mark: e.currentTarget.valueAsNumber })} /></label>}
      <Field label="Its title"><input class="in_" maxLength={40} placeholder={BILL_KINDS[b.kind]} value={l.title} onInput={(e) => look({ title: e.currentTarget.value })} /></Field>
      <Field label="At the bottom of the page"><input class="in_" maxLength={300} placeholder="Registered in Lagos, RC 123456" value={l.footer} onInput={(e) => look({ footer: e.currentTarget.value })} /></Field>
      <label class="check_"><input type="checkbox" checked={l.qty} onChange={(e) => look({ qty: e.currentTarget.checked })} />How many, and the price of one</label>
      <label class="check_"><input type="checkbox" checked={l.stamp} onChange={(e) => look({ stamp: e.currentTarget.checked })} />A stamp when it is paid</label>
      <p>The next invoice begins with this look.</p>
    </>
  );
}
