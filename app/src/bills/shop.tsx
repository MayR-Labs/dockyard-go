// Customers, products with their stock, and what was spent. Each is a list, a page for one of them, and a form

import { useMemo, useState } from 'preact/hooks';
import { type Bill, BILL_KINDS, BILL_STATES, type Brand, dayText, digitsOf, isLate, moneyText, newBill, totals } from '../shared/bills.ts';
import { newId } from '../shared/read.ts';
import { billsOf, type Client, type Cost, COSTS, debts, dueOf, type Good, history, isLow, type MoveWhy, type Shop, stock, strangers } from '../shared/shop.ts';
import { FromReceipt } from '../ui/aislip.tsx';
import { Field, Glyph, NumberIn, Pick } from '../pdf/room.tsx';
import { Clips } from './clips.tsx';
import { CROSS, Currency, type Does, Empty, Face, Fact, Form, Head, isMail, Nothing, Plus, PLUS, Search, Table, today, useForm } from './parts.tsx';

type Part = Does & { brand: Brand; at: string | null; edit: boolean };

/** How far an invoice is, in a word */
export function State({ b, s }: { b: Bill; s: Shop }) {
  const due = b.kind === 'invoice' && b.state === 'sent' ? dueOf(b, s.pays) : 0;
  const late = due > 0 && isLate(b, today());
  return <span class={`pill_ is-${late ? 'late' : b.state}`}>{late ? 'Late' : due > 0 && due < totals(b).total ? 'Part paid' : BILL_STATES[b.state]}</span>;
}
/** A few invoices, where there is something else to see too */
export const BillRows = ({ bills, s, open, names }: { bills: Bill[]; s: Shop; open: (b: Bill) => void; names?: boolean }) => (
  <ul class="lines_">{bills.map((b) => <li key={b.id}><button onClick={() => open(b)}><span><b>{(names && b.to.name) || b.number || 'Without a number'}</b><small>{[names && b.to.name ? b.number : BILL_KINDS[b.kind], dayText(b.date)].filter(Boolean).join(', ')}</small></span><span class="much_"><b>{moneyText(totals(b).total, b.currency)}</b><State b={b} s={s} /></span></button></li>)}</ul>
);

// ---------- customers ----------

const PEOPLE = 'M9 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.500 15.500c.4-3 2.600-4.500 5.500-4.500s5.100 1.500 5.500 4.500';
export function Clients(p: Part) {
  const { s, brand, put, drop, go, ask, at, edit, say } = p;
  const [find, setFind] = useState('');
  const owes = useMemo(() => debts(s, today()), [s]);
  const others = useMemo(() => strangers(s), [s]);
  const c = s.clients.find((x) => x.id === at) ?? null;
  const debt = (x: Client) => owes.filter((d) => (d.client ? d.client === x.id : d.name.trim().toLowerCase() === x.name.trim().toLowerCase()));
  const named = (x: Client) => x.name || 'Without a name';
  const add = () => go({ place: 'clients', at: 'new' });
  const bring = () => { for (const x of others) put('clients', { id: newId(), brand: brand.id, ...x, phone: '', note: '', at: Date.now() }); say(others.length === 1 ? 'One customer is there.' : `${others.length} customers are there.`); };
  const remove = async (x: Client) => { if (await ask({ title: `Delete ${named(x)}?`, text: 'Their invoices stay. The customer is gone on your other computers too.', yes: 'Delete customer' }) && await drop('clients', x.id)) { say(`${named(x)} is deleted.`); go({ place: 'clients' }); } };
  if (at === 'new' || (c && edit)) return <ClientForm key={at} {...p} old={c} />;
  if (c) {
    const bills = billsOf(c, s.bills).toSorted((x, y) => y.at - x.at);
    return (
      <main><div class="page_">
        <Head title={named(c)} sub={c.email || c.phone} face={<Face name={c.name} size={52} />} back={{ to: 'Customers', go: () => go({ place: 'clients' }) }}>
          <button class="calm soft_" onClick={() => void remove(c)}>Delete</button><button class="calm soft_" onClick={() => go({ place: 'clients', at: c.id, edit: true })}>Edit</button>
          <button class="main" onClick={() => p.open({ ...newBill(s.bills, brand.id, today(), 'invoice', Date.now(), brand.currency), client: c.id, to: { name: c.name, lines: c.lines, email: c.email, taxId: c.taxId } })}><Glyph d={PLUS} />New invoice</button>
        </Head>
        {debt(c).map((d) => <p key={d.currency} class={`owes_ ${d.late ? 'late_' : ''}`}>Owes you <b>{moneyText(d.much, d.currency)}</b>{d.late > 0 && `, ${d.late === d.much ? 'all of it' : moneyText(d.late, d.currency)} late`}</p>)}
        <div class="halves_">
          <section><h2>Contact</h2><dl class="facts_"><Fact name="Email">{c.email}</Fact><Fact name="Phone">{c.phone}</Fact><Fact name="Address">{c.lines}</Fact><Fact name="Tax ID">{c.taxId}</Fact>{c.note && <Fact name="Notes">{c.note}</Fact>}</dl></section>
          <section><h2>Invoices</h2>{bills.length ? <BillRows bills={bills} s={s} open={p.open} /> : <p>None yet.</p>}</section>
        </div>
      </div></main>
    );
  }
  const q = find.trim().toLowerCase();
  const shown = s.clients.toSorted((x, y) => (x.name || '~').localeCompare(y.name || '~')).filter((x) => `${x.name} ${x.email} ${x.phone}`.toLowerCase().includes(q));
  const more = others.length > 0 && <button class="calm soft_" onClick={bring}>{others.length === 1 ? 'Bring in one from your invoices' : `Bring in ${others.length} from your invoices`}</button>;
  return (
    <main><div class="page_">
      <Head title="Customers" sub={s.clients.length ? `${s.clients.length} in all` : undefined}>{s.clients.length > 0 && <>{more}<button class="main" onClick={add}><Glyph d={PLUS} />New customer</button></>}</Head>
      {!s.clients.length ? <Empty d={PEOPLE} title="Who buys from you?"><p>With their address once here, it goes on an invoice by itself, and you see what each of them owes you.</p><div class="row">{more}<button class="main" onClick={add}>New customer</button></div></Empty> : <>
        <div class="bar_"><Search what="customers" value={find} set={setFind} /></div>
        {shown.length ? <Table name="Customers" rows={shown} called={named} open={(x) => go({ place: 'clients', at: x.id })} edit={(x) => go({ place: 'clients', at: x.id, edit: true })} drop={(x) => void remove(x)} columns={[
          { title: 'Name', cell: (x) => <span class="who_"><Face name={x.name} /><span><b>{named(x)}</b>{x.email && <small>{x.email}</small>}</span></span> },
          { title: 'Phone', less: true, cell: (x) => x.phone || '–' },
          { title: 'Invoices', less: true, num: true, cell: (x) => billsOf(x, s.bills).length || '–' },
          { title: 'Owes you', num: true, cell: (x) => { const d = debt(x)[0]; return d ? <><b>{moneyText(d.much, d.currency)}</b>{d.late > 0 && <span class="pill_ is-late">Late</span>}</> : '–'; } },
        ]} /> : <Nothing clear={() => setFind('')} />}
      </>}
    </div></main>
  );
}
function ClientForm({ old, brand, put, say, go, dirty }: Part & { old: Client | null }) {
  const { x, set } = useForm<Client>(() => old ?? { id: newId(), brand: brand.id, name: '', lines: '', email: '', phone: '', taxId: '', note: '', at: Date.now() }, dirty);
  const back = () => go(old ? { place: 'clients', at: old.id } : { place: 'clients' });
  const wrong = !x.name.trim() ? 'Give the customer a name.' : !isMail(x.email) ? 'That email isn’t complete.' : '';
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${old.name || 'customer'}` : 'New customer'} back={{ to: old ? old.name || 'Customer' : 'Customers', go: back }} />
      <Form name="Customer" wrong={wrong} word={old ? 'Save changes' : 'Save customer'} cancel={back} save={() => { put('clients', { ...x, name: x.name.trim(), email: x.email.trim() }); dirty(false); say(old ? 'The changes are saved.' : `${x.name.trim()} is saved.`); go({ place: 'clients', at: x.id }); }}>
        <Field label="Name"><input class="in_" data-first maxLength={120} value={x.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
        <div class="two_"><Field label="Email"><input class="in_" type="email" maxLength={200} value={x.email} onInput={(e) => set({ email: e.currentTarget.value })} /></Field><Field label="Phone"><input class="in_" maxLength={80} value={x.phone} onInput={(e) => set({ phone: e.currentTarget.value })} /></Field></div>
        <Field label="Address"><textarea class="in_" rows={3} maxLength={600} value={x.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field>
        <Field label="Tax ID"><input class="in_" maxLength={80} value={x.taxId} onInput={(e) => set({ taxId: e.currentTarget.value })} /></Field>
        <Field label="Notes, only for you"><textarea class="in_" rows={3} maxLength={2000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div></main>
  );
}

// ---------- products ----------

const WHY: [MoveWhy, string, 1 | -1 | 0][] = [['bought', 'I bought more', 1], ['made', 'I made more', 1], ['returned', 'Some came back', 1], ['lost', 'Some are lost or broken', -1], ['used', 'I used some', -1], ['count', 'I counted them', 0]];
/** One more entry in the history of the stock */
function Restock({ g, has, put, say }: { g: Good; has: number; put: Does['put']; say: Does['say'] }) {
  const [why, setWhy] = useState<MoveWhy>('bought');
  const [n, setN] = useState(1);
  const [spent, setSpent] = useState(true);
  const [open, setOpen] = useState(false);
  const way = WHY.find((x) => x[0] === why)![2];
  const by = Math.round((way === 0 ? n - has : way * n) * 1000) / 1000;
  const cost = Math.round(n * g.cost * 10 ** digitsOf(g.currency)) / 10 ** digitsOf(g.currency);
  const keep = () => {
    if (!by) { say('That is how many there are already.'); setOpen(false); return; }
    put('moves', { id: newId(), brand: g.brand, good: g.id, day: today(), n: by, why, note: '', at: Date.now() });
    if (why === 'bought' && spent && cost > 0) put('costs', { id: newId(), brand: g.brand, day: today(), what: `${n} ${g.unit ? `${g.unit} ` : ''}${g.name}`.trim(), kind: 'Stock', to: '', much: cost, currency: g.currency, note: '', at: Date.now() });
    setOpen(false);
  };
  if (!open) return <Plus go={() => { setN(1); setOpen(true); }}>Adjust stock</Plus>;
  return (
    <form class="box_" aria-label="Adjust stock" onSubmit={(e) => { e.preventDefault(); keep(); }}>
      <div class="two_"><Field label="What happened"><select class="in_" value={why} onChange={(e) => { const x = e.currentTarget.value as MoveWhy; setWhy(x); if (x === 'count') setN(Math.max(0, has)); }}>{WHY.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label={way === 0 ? 'There are' : 'How many'}><NumberIn label="How many" min={0} max={1e9} step={0.001} value={n} set={setN} /></Field></div>
      {why === 'bought' && cost > 0 && <label class="check_"><input type="checkbox" checked={spent} onChange={(e) => setSpent(e.currentTarget.checked)} />Also as an expense of {moneyText(cost, g.currency)}</label>}
      <div class="row"><button type="button" class="calm" onClick={() => setOpen(false)}>Cancel</button><button class="main" disabled={way !== 0 && !n}>Save stock</button></div>
    </form>
  );
}

const BOX = 'M9 2.500 15.500 6v6.500L9 15.800 2.500 12.500V6zM2.700 6 9 9.300 15.300 6M9 9.300v6.300';
export function Goods(p: Part) {
  const { s, put, drop, go, ask, at, edit, say } = p;
  const [find, setFind] = useState('');
  const [low, setLow] = useState(false);
  const left = useMemo(() => stock(s), [s]);
  const g = s.goods.find((x) => x.id === at) ?? null;
  const has = g ? left.get(g.id) ?? 0 : 0;
  const steps = useMemo(() => (g ? history(g, s) : []), [g, s]);
  const named = (x: Good) => x.name || 'Without a name';
  const add = () => go({ place: 'goods', at: 'new' });
  const remove = async (x: Good) => { if (await ask({ title: `Delete ${named(x)}?`, text: 'The history of its stock goes with it, also on your other computers. What is on your invoices stays there.', yes: 'Delete product' }) && await drop('goods', x.id)) { say(`${named(x)} is deleted.`); go({ place: 'goods' }); } };
  if (at === 'new' || (g && edit)) return <GoodForm key={at} {...p} old={g} />;
  if (g) return (
    <main><div class="page_">
      <Head title={named(g)} sub={[g.is === 'service' ? 'Service' : 'Product', g.code].filter(Boolean).join(', ')} face={<Face name={g.name} size={52} />} back={{ to: 'Products', go: () => go({ place: 'goods' }) }}>
        <button class="calm soft_" onClick={() => void remove(g)}>Delete</button><button class="main" onClick={() => go({ place: 'goods', at: g.id, edit: true })}>Edit</button>
      </Head>
      <div class="halves_">
        <section><h2>Details</h2><dl class="facts_"><Fact name="Price">{moneyText(g.price, g.currency)}</Fact><Fact name="Costs you">{g.cost ? moneyText(g.cost, g.currency) : ''}</Fact>{g.cost > 0 && <Fact name="You keep">{moneyText(g.price - g.cost, g.currency)}{g.price > 0 && `, ${Math.round((100 * (g.price - g.cost)) / g.price)}%`}</Fact>}<Fact name="Code">{g.code}</Fact>{g.is === 'thing' && <Fact name="Low at">{g.low ? `${g.low.toLocaleString('en')} ${g.unit}` : 'Never'}</Fact>}</dl></section>
        {g.is === 'thing' && <section><h2>Stock</h2>
          <p class={`owes_ ${isLow(g, has) ? 'late_' : ''}`}><b>{has.toLocaleString('en')} {g.unit}</b> in stock{has < 0 ? '. More were sold than there were, so count them again' : isLow(g, has) ? '. Time to get more' : ''}</p>
          <Restock key={g.id} g={g} has={has} put={put} say={say} />
          {steps.length > 0 && <><h3>History</h3><ul class="lines_ steps_">{steps.slice(0, 200).map((x, i) => <li key={x.move ?? `${x.bill}${i}`}><span><b>{x.what}</b><small>{dayText(x.day)}{x.note && `, ${x.note}`}</small></span><b class={x.n < 0 ? 'minus_' : 'plus_'}>{x.n > 0 ? '+' : '−'}{Math.abs(x.n).toLocaleString('en')}</b>{x.move ? <button class="icon" aria-label="Take it out of the history" title="It was a mistake" onClick={() => void drop('moves', x.move!)}><Glyph d={CROSS} /></button> : <button class="icon" aria-label="Open the invoice" title="Open the invoice" onClick={() => { const b = s.bills.find((y) => y.id === x.bill); if (b) p.open(b); }}><Glyph d="M7 4l5 5-5 5" /></button>}</li>)}</ul></>}
        </section>}
      </div>
    </div></main>
  );
  const q = find.trim().toLowerCase();
  const isShort = (x: Good) => isLow(x, left.get(x.id) ?? 0);
  const shown = s.goods.toSorted((x, y) => (x.name || '~').localeCompare(y.name || '~')).filter((x) => (!low || isShort(x)) && `${x.name} ${x.code}`.toLowerCase().includes(q));
  const short = s.goods.filter(isShort).length;
  return (
    <main><div class="page_">
      <Head title="Products" sub={s.goods.length ? `${s.goods.length} in all` : undefined}>{s.goods.length > 0 && <button class="main" onClick={add}><Glyph d={PLUS} />New product</button>}</Head>
      {!s.goods.length ? <Empty d={BOX} title="What do you sell?"><p>Put a product on an invoice with one click. When the invoice is sent, the stock goes down by itself, and Dockyard tells you when little is left.</p><div class="row"><button class="main" onClick={add}>New product</button></div></Empty> : <>
        <div class="bar_"><Search what="products" value={find} set={setFind} />{(short > 0 || low) && <div class="chips_" role="group" aria-label="Show"><button class={low ? '' : 'on'} aria-pressed={!low} onClick={() => setLow(false)}>All</button><button class={low ? 'on' : ''} aria-pressed={low} onClick={() => setLow(true)}>Running low <i>{short}</i></button></div>}</div>
        {shown.length ? <Table name="Products" rows={shown} called={named} open={(x) => go({ place: 'goods', at: x.id })} edit={(x) => go({ place: 'goods', at: x.id, edit: true })} drop={(x) => void remove(x)} columns={[
          { title: 'Name', cell: (x) => <span class="who_"><Face name={x.name} /><span><b>{named(x)}</b>{x.code && <small>{x.code}</small>}</span></span> },
          { title: 'Price', num: true, cell: (x) => moneyText(x.price, x.currency) },
          { title: 'Costs you', num: true, less: true, cell: (x) => (x.cost ? moneyText(x.cost, x.currency) : '–') },
          { title: 'In stock', num: true, cell: (x) => (x.is === 'service' ? '–' : <><b>{(left.get(x.id) ?? 0).toLocaleString('en')}</b> {x.unit}{isShort(x) && <span class="pill_ is-late">Low</span>}</>) },
        ]} /> : <Nothing clear={() => { setFind(''); setLow(false); }} />}
      </>}
    </div></main>
  );
}
function GoodForm({ s, old, brand, put, say, go, dirty }: Part & { old: Good | null }) {
  const { x, set } = useForm<Good & { has: number }>(() => ({ ...(old ?? { id: newId(), brand: brand.id, name: '', code: '', unit: '', price: 0, cost: 0, currency: s.goods.at(-1)?.currency ?? (brand.currency || 'USD'), is: 'thing', low: 0, at: Date.now() }), has: 0 }), dirty);
  const back = () => go(old ? { place: 'goods', at: old.id } : { place: 'goods' });
  const step = 10 ** -digitsOf(x.currency);
  const save = () => {
    const { has, ...g } = x;
    put('goods', { ...g, name: g.name.trim() });
    if (!old && g.is === 'thing' && has > 0) put('moves', { id: newId(), brand: brand.id, good: g.id, day: today(), n: has, why: 'count', note: '', at: Date.now() });
    dirty(false);
    say(old ? 'The changes are saved.' : `${g.name.trim()} is saved.`);
    go({ place: 'goods', at: g.id });
  };
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${old.name || 'product'}` : 'New product'} back={{ to: old ? old.name || 'Product' : 'Products', go: back }} />
      <Form name="Product" wrong={x.name.trim() ? '' : 'Give the product a name.'} word={old ? 'Save changes' : 'Save product'} cancel={back} save={save}>
        <Pick<Good['is']> label="It is" value={x.is} options={[['thing', 'A thing, with stock'], ['service', 'A service']]} set={(is) => set({ is })} />
        <Field label="Name"><input class="in_" data-first maxLength={200} value={x.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
        <div class="two_"><Field label="You sell one for"><NumberIn label="You sell one for" min={0} max={1e12} step={step} value={x.price} set={(price) => set({ price })} /></Field><Field label="One costs you"><NumberIn label="One costs you" min={0} max={1e12} step={step} value={x.cost} set={(cost) => set({ cost })} /></Field><Currency value={x.currency} set={(currency) => set({ currency })} /><Field label="Your code for it"><input class="in_" maxLength={60} value={x.code} onInput={(e) => set({ code: e.currentTarget.value })} /></Field></div>
        {x.is === 'thing' && <><h2>Stock</h2><div class="two_">{!old && <Field label="How many you have now"><NumberIn label="How many you have now" min={0} max={1e9} step={0.001} value={x.has} set={(has) => set({ has })} /></Field>}<Field label="Tell me when only"><NumberIn label="Tell me when only" min={0} max={1e9} step={1} value={x.low} set={(low) => set({ low })} /></Field><Field label="Counted in"><input class="in_" maxLength={20} placeholder="pieces, kg, boxes" value={x.unit} onInput={(e) => set({ unit: e.currentTarget.value })} /></Field></div>{old && <p>How many there are changes on the page of the product, under Adjust stock.</p>}</>}
      </Form>
    </div></main>
  );
}

// ---------- expenses ----------

const BILL = 'M4.500 2.500h9v13l-2.200-1.300L9 15.500l-2.300-1.300-2.200 1.300zM7 6h4M7 9h4';
export function Costs(p: Part) {
  const { s, go, ask, drop, say, at } = p;
  const [find, setFind] = useState('');
  const [kind, setKind] = useState('');
  const c = s.costs.find((x) => x.id === at) ?? null;
  const named = (x: Cost) => x.what || x.kind || 'Without a name';
  const add = () => go({ place: 'costs', at: 'new' });
  const remove = async (x: Cost) => { if (await ask({ title: `Delete ${named(x)}?`, text: `${moneyText(x.much, x.currency)} on ${dayText(x.day)}. It is gone on your other computers too.`, yes: 'Delete expense' }) && await drop('costs', x.id)) { p.dirty(false); say('The expense is deleted.'); go({ place: 'costs' }); } };
  if (at === 'new' || c) return <CostForm key={at} {...p} old={c} remove={remove} />;
  const q = find.trim().toLowerCase();
  const kinds = [...new Set(s.costs.map((x) => x.kind).filter(Boolean))].sort();
  const shown = s.costs.filter((x) => (!kind || x.kind === kind) && `${x.what} ${x.kind} ${x.to}`.toLowerCase().includes(q)).sort((x, y) => (x.day > y.day ? -1 : x.day < y.day ? 1 : y.at - x.at));
  const sums = [...shown.reduce((m, x) => m.set(x.currency, (m.get(x.currency) ?? 0) + x.much), new Map<string, number>())].map(([coin, n]) => moneyText(n, coin)).join(' and ');
  return (
    <main><div class="page_">
      <Head title="Expenses" sub={s.costs.length ? `${sums || 'Nothing'} ${q || kind ? 'of those below' : 'in all'}` : undefined}>{s.costs.length > 0 && <button class="main" onClick={add}><Glyph d={PLUS} />New expense</button>}</Head>
      {!s.costs.length ? <Empty d={BILL} title="What do you spend?"><p>Rent, transport, stock, data: write it down when it happens, and you see what is left at the end of the month.</p><div class="row"><button class="main" onClick={add}>New expense</button></div></Empty> : <>
        <div class="bar_"><Search what="expenses" value={find} set={setFind} />{kinds.length > 1 && <select class="in_" aria-label="Kind of expense" value={kind} onChange={(e) => setKind(e.currentTarget.value)}><option value="">Every kind</option>{kinds.map((x) => <option key={x} value={x}>{x}</option>)}</select>}</div>
        {shown.length ? <Table name="Expenses" rows={shown} called={named} open={(x) => go({ place: 'costs', at: x.id })} drop={(x) => void remove(x)} columns={[
          { title: 'What for', cell: (x) => <span class="who_"><span><b>{named(x)}</b>{x.to && <small>{x.to}</small>}</span></span> },
          { title: 'Kind', less: true, cell: (x) => x.kind || '–' }, { title: 'When', cell: (x) => dayText(x.day) }, { title: 'How much', num: true, cell: (x) => <b>{moneyText(x.much, x.currency)}</b> },
        ]} /> : <Nothing clear={() => { setFind(''); setKind(''); }} />}
      </>}
    </div></main>
  );
}
function CostForm({ s, old, brand, put, say, go, dirty, remove }: Part & { old: Cost | null; remove: (x: Cost) => Promise<void> }) {
  const last = s.costs.toSorted((x, y) => y.at - x.at)[0];
  const { x, set } = useForm<Cost>(() => old ?? { id: newId(), brand: brand.id, day: today(), what: '', kind: '', to: '', much: 0, currency: last?.currency ?? (brand.currency || 'USD'), note: '', at: Date.now() }, dirty);
  const back = () => go({ place: 'costs' });
  const wrong = !x.what.trim() && !x.kind.trim() ? 'Say what it was for.' : !x.much ? 'Say how much it was.' : '';
  return (
    <main><div class="page_ slim_">
      <Head title={old ? 'Edit expense' : 'New expense'} back={{ to: 'Expenses', go: back }} />
      {!old && <FromReceipt kinds={[...new Set([...COSTS, ...s.costs.map((y) => y.kind)])].filter(Boolean)} fill={(r) => {
        set({ ...(r.what ? { what: r.what } : {}), ...(r.to ? { to: r.to } : {}), ...(r.much ? { much: r.much } : {}), ...(r.currency ? { currency: r.currency } : {}), ...(r.day ? { day: r.day } : {}), ...(r.kind ? { kind: r.kind } : {}) });
        return '';
      }} />}
      <Form name="Expense" wrong={wrong} word={old ? 'Save changes' : 'Save expense'} cancel={back} more={old && <button type="button" class="calm away_" onClick={() => void remove(old)}>Delete</button>} save={() => { put('costs', { ...x, what: x.what.trim() }); dirty(false); say(old ? 'The changes are saved.' : 'The expense is saved.'); back(); }}>
        <Field label="What it was for"><input class="in_" data-first maxLength={200} value={x.what} placeholder="Fuel for the generator" onInput={(e) => set({ what: e.currentTarget.value })} /></Field>
        <div class="two_"><Field label="How much"><NumberIn label="How much" min={-1e12} max={1e12} step={10 ** -digitsOf(x.currency)} value={x.much} set={(much) => set({ much })} /></Field><Currency value={x.currency} set={(currency) => set({ currency })} />
          <Field label="When"><input class="in_" type="date" value={x.day} onChange={(e) => set({ day: e.currentTarget.value || today() })} /></Field><Field label="Kind"><input class="in_" list="kinds" maxLength={40} value={x.kind} onInput={(e) => set({ kind: e.currentTarget.value })} /></Field></div>
        <datalist id="kinds">{[...new Set([...COSTS, ...s.costs.map((y) => y.kind)])].filter(Boolean).map((y) => <option key={y} value={y} />)}</datalist>
        <Field label="Paid to"><input class="in_" maxLength={120} value={x.to} onInput={(e) => set({ to: e.currentTarget.value })} /></Field>
        <Field label="Notes"><textarea class="in_" rows={3} maxLength={1000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
      {old && <Clips of={`cost:${old.id}`} say={say} />}
    </div></main>
  );
}
