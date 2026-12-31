// Customers, products with their stock, and what was spent

import { useMemo, useState } from 'preact/hooks';
import { type Bill, BILL_STATES, type Brand, dayText, digitsOf, isLate, moneyText, newBill, totals } from '../shared/bills.ts';
import { newId } from '../shared/read.ts';
import { billsOf, type Client, type Cost, COSTS, debts, dueOf, type Good, history, isLow, type MoveWhy, stock, strangers } from '../shared/shop.ts';
import { Field, Glyph, NumberIn, Pick } from '../pdf/room.tsx';
import { CROSS, Currency, type Does, Empty, Plus, PLUS, Remove, Search, today } from './parts.tsx';

type Part = Does & { brand: Brand; at: string | null; choose: (id: string | null) => void };

function BillRow({ b, s, open }: { b: Bill; s: Does['s']; open: (b: Bill) => void }) {
  const due = b.kind === 'invoice' && b.state === 'sent' ? dueOf(b, s.pays) : 0;
  return <li><button onClick={() => open(b)}><span><b>{b.number || 'Without a number'}</b><small>{dayText(b.date)}</small></span><span class="much_"><b>{moneyText(totals(b).total, b.currency)}</b><i class={`is-${due > 0 && isLate(b, today()) ? 'late' : b.state}`}>{due > 0 && isLate(b, today()) ? 'Late' : BILL_STATES[b.state]}</i></span></button></li>;
}

export function Clients({ s, brand, put, drop, open, at, choose, say }: Part) {
  const [find, setFind] = useState('');
  const owes = useMemo(() => debts(s, today()), [s]);
  const others = useMemo(() => strangers(s), [s]);
  const c = s.clients.find((x) => x.id === at) ?? null;
  const set = (x: Partial<Client>) => c && put('clients', { ...c, ...x });
  const add = () => { const id = newId(); put('clients', { id, brand: brand.id, name: '', lines: '', email: '', phone: '', taxId: '', note: '', at: Date.now() }); choose(id); };
  const bring = () => { for (const x of others) put('clients', { id: newId(), brand: brand.id, ...x, phone: '', note: '', at: Date.now() }); say(others.length === 1 ? 'One customer is there.' : `${others.length} customers are there.`); };
  const debt = (x: Client) => owes.filter((d) => (d.client ? d.client === x.id : d.name.trim().toLowerCase() === x.name.trim().toLowerCase()));
  const shown = s.clients.toSorted((x, y) => (x.name || '~').localeCompare(y.name || '~')).filter((x) => `${x.name} ${x.email} ${x.phone}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <>
      <nav aria-label="Customers">
        <button class="main new_" onClick={add}><Glyph d={PLUS} />New customer</button>
        {s.clients.length > 6 && <Search value={find} set={setFind} />}
        <ul>{shown.map((x) => { const d = debt(x)[0]; return <li key={x.id}><button class={x === c ? 'on' : ''} aria-current={x === c} onClick={() => choose(x.id)}><span><b>{x.name || 'Without a name'}</b><small>{x.email || x.phone || 'No address yet'}</small></span>{d && <span class="much_"><b>{moneyText(d.much, d.currency)}</b><i class={d.late ? 'is-late' : ''}>{d.late ? 'Late' : 'To come'}</i></span>}</button></li>; })}</ul>
        {others.length > 0 && s.clients.length > 0 && <Plus go={bring}>{others.length === 1 ? 'Bring in one from your invoices' : `Bring in ${others.length} from your invoices`}</Plus>}
      </nav>
      <main>
        {c ? (
          <div class="card_">
            <h1>{c.name || 'A new customer'}</h1>
            {debt(c).map((d) => <p key={d.currency} class={`owes_ ${d.late ? 'late_' : ''}`}>Owes you <b>{moneyText(d.much, d.currency)}</b>{d.late > 0 && `, ${d.late === d.much ? 'all of it' : moneyText(d.late, d.currency)} late`}</p>)}
            <div class="two_"><Field label="Name"><input class="in_" maxLength={120} value={c.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field><Field label="Phone"><input class="in_" maxLength={80} value={c.phone} onInput={(e) => set({ phone: e.currentTarget.value })} /></Field><Field label="Email"><input class="in_" type="email" maxLength={200} value={c.email} onInput={(e) => set({ email: e.currentTarget.value })} /></Field><Field label="Tax ID"><input class="in_" maxLength={80} value={c.taxId} onInput={(e) => set({ taxId: e.currentTarget.value })} /></Field></div>
            <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={c.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field>
            <Field label="Notes, only for you"><textarea class="in_" rows={3} maxLength={2000} value={c.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
            <Plus go={() => { const b = newBill(s.bills, brand.id, today(), 'invoice', Date.now(), brand.currency); open({ ...b, client: c.id, to: { name: c.name, lines: c.lines, email: c.email, taxId: c.taxId } }); }}>New invoice for {c.name || 'them'}</Plus>
            {billsOf(c, s.bills).length > 0 && <><h2>Their invoices</h2><ul class="lines_">{billsOf(c, s.bills).toSorted((x, y) => y.at - x.at).map((b) => <BillRow key={b.id} b={b} s={s} open={open} />)}</ul></>}
            <Remove what={c.name || 'this customer'} says={`Delete ${c.name || 'this customer'}? Their invoices stay.`} go={() => { choose(null); void drop('clients', c.id); }} />
          </div>
        ) : <Empty title={s.clients.length ? 'Choose a customer' : 'Who buys from you?'}><p>With their address once here, it goes on an invoice by itself, and you see what each of them owes you.</p>{others.length > 0 ? <button class="main" onClick={bring}>{others.length === 1 ? 'Bring in one from your invoices' : `Bring in ${others.length} from your invoices`}</button> : <button class="main" onClick={add}>New customer</button>}</Empty>}
      </main>
    </>
  );
}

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
  if (!open) return <Plus go={() => { setN(1); setOpen(true); }}>Change how many there are</Plus>;
  return (
    <form class="box_" onSubmit={(e) => { e.preventDefault(); keep(); }}>
      <div class="two_"><Field label="What happened"><select class="in_" value={why} onChange={(e) => { const x = e.currentTarget.value as MoveWhy; setWhy(x); if (x === 'count') setN(Math.max(0, has)); }}>{WHY.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label={way === 0 ? 'There are' : 'How many'}><NumberIn label="How many" min={0} max={1e9} step={0.001} value={n} set={setN} /></Field></div>
      {why === 'bought' && cost > 0 && <label class="check_"><input type="checkbox" checked={spent} onChange={(e) => setSpent(e.currentTarget.checked)} />Also as an expense of {moneyText(cost, g.currency)}</label>}
      <div class="row"><button type="button" class="calm" onClick={() => setOpen(false)}>Cancel</button><button class="main" disabled={way !== 0 && !n}>Keep it</button></div>
    </form>
  );
}

export function Goods({ s, brand, put, drop, open, at, choose, say }: Part) {
  const [find, setFind] = useState('');
  const left = useMemo(() => stock(s), [s]);
  const g = s.goods.find((x) => x.id === at) ?? null;
  const has = g ? left.get(g.id) ?? 0 : 0;
  const steps = useMemo(() => (g ? history(g, s) : []), [g, s]);
  const set = (x: Partial<Good>) => g && put('goods', { ...g, ...x });
  const add = () => { const id = newId(); put('goods', { id, brand: brand.id, name: '', code: '', unit: '', price: 0, cost: 0, currency: s.goods.at(-1)?.currency ?? (brand.currency || 'USD'), is: 'thing', low: 0, at: Date.now() }); choose(id); };
  const shown = s.goods.toSorted((x, y) => (x.name || '~').localeCompare(y.name || '~')).filter((x) => `${x.name} ${x.code}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <>
      <nav aria-label="Products">
        <button class="main new_" onClick={add}><Glyph d={PLUS} />New product</button>
        {s.goods.length > 6 && <Search value={find} set={setFind} />}
        <ul>{shown.map((x) => { const n = left.get(x.id) ?? 0; return <li key={x.id}><button class={x === g ? 'on' : ''} aria-current={x === g} onClick={() => choose(x.id)}><span><b>{x.name || 'Without a name'}</b><small>{moneyText(x.price, x.currency)}</small></span>{x.is === 'thing' && <span class="much_"><b>{n.toLocaleString('en')}</b><i class={isLow(x, n) ? 'is-late' : ''}>{isLow(x, n) ? 'Low' : 'in stock'}</i></span>}</button></li>; })}</ul>
      </nav>
      <main>
        {g ? (
          <div class="card_">
            <h1>{g.name || 'A new product'}</h1>
            {g.is === 'thing' && <p class={`owes_ ${isLow(g, has) ? 'late_' : ''}`}><b>{has.toLocaleString('en')} {g.unit}</b> in stock{has < 0 ? '. More were sold than there were, so count them again' : isLow(g, has) ? '. Time to get more' : ''}</p>}
            <Pick<Good['is']> label="It is" value={g.is} options={[['thing', 'A thing, with stock'], ['service', 'A service']]} set={(is) => set({ is })} />
            <Field label="Name"><input class="in_" maxLength={200} value={g.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
            <div class="two_"><Field label="You sell one for"><NumberIn label="You sell one for" min={0} max={1e12} step={10 ** -digitsOf(g.currency)} value={g.price} set={(price) => set({ price })} /></Field><Field label="One costs you"><NumberIn label="One costs you" min={0} max={1e12} step={10 ** -digitsOf(g.currency)} value={g.cost} set={(cost) => set({ cost })} /></Field><Currency value={g.currency} set={(currency) => set({ currency })} /><Field label="Your code for it"><input class="in_" maxLength={60} value={g.code} onInput={(e) => set({ code: e.currentTarget.value })} /></Field>
              {g.is === 'thing' && <><Field label="Counted in"><input class="in_" maxLength={20} placeholder="pieces, kg, boxes" value={g.unit} onInput={(e) => set({ unit: e.currentTarget.value })} /></Field><Field label="Tell me when only"><NumberIn label="Tell me when only" min={0} max={1e9} step={1} value={g.low} set={(low) => set({ low })} /></Field></>}</div>
            {g.is === 'thing' && <>
              <Restock key={g.id} g={g} has={has} put={put} say={say} />
              {steps.length > 0 && <><h2>What happened to it</h2><ul class="lines_ steps_">{steps.slice(0, 200).map((x, i) => <li key={x.move ?? `${x.bill}${i}`}><span><b>{x.what}</b><small>{dayText(x.day)}{x.note && `, ${x.note}`}</small></span><b class={x.n < 0 ? 'minus_' : 'plus_'}>{x.n > 0 ? '+' : '−'}{Math.abs(x.n).toLocaleString('en')}</b>{x.move ? <button class="icon" aria-label="Take it out of the history" title="It was a mistake" onClick={() => void drop('moves', x.move!)}><Glyph d={CROSS} /></button> : <button class="icon" aria-label="Open the invoice" title="Open the invoice" onClick={() => { const b = s.bills.find((y) => y.id === x.bill); if (b) open(b); }}><Glyph d="M7 4l5 5-5 5" /></button>}</li>)}</ul></>}
            </>}
            <Remove what={g.name || 'this product'} says={`Delete ${g.name || 'this product'} and the history of its stock? What is on your invoices stays there.`} go={() => { choose(null); void drop('goods', g.id); }} />
          </div>
        ) : <Empty title={s.goods.length ? 'Choose a product' : 'What do you sell?'}><p>Put a product on an invoice with one click. When the invoice is sent, the stock goes down by itself, and Dockyard tells you when little is left.</p><button class="main" onClick={add}>New product</button></Empty>}
      </main>
    </>
  );
}

export function Costs({ s, brand, put, drop, at, choose }: Part) {
  const [find, setFind] = useState('');
  const c = s.costs.find((x) => x.id === at) ?? null;
  const set = (x: Partial<Cost>) => c && put('costs', { ...c, ...x });
  const add = () => { const id = newId(); const last = s.costs.toSorted((x, y) => y.at - x.at)[0]; put('costs', { id, brand: brand.id, day: today(), what: '', kind: '', to: '', much: 0, currency: last?.currency ?? (brand.currency || 'USD'), note: '', at: Date.now() }); choose(id); };
  const shown = s.costs.filter((x) => `${x.what} ${x.kind} ${x.to}`.toLowerCase().includes(find.trim().toLowerCase())).sort((x, y) => (x.day > y.day ? -1 : x.day < y.day ? 1 : y.at - x.at));
  return (
    <>
      <nav aria-label="Expenses">
        <button class="main new_" onClick={add}><Glyph d={PLUS} />New expense</button>
        {s.costs.length > 6 && <Search value={find} set={setFind} />}
        <ul>{shown.slice(0, 500).map((x) => <li key={x.id}><button class={x === c ? 'on' : ''} aria-current={x === c} onClick={() => choose(x.id)}><span><b>{x.what || x.kind || 'Without a name'}</b><small>{dayText(x.day)}</small></span><span class="much_"><b>{moneyText(x.much, x.currency)}</b><i>{x.kind}</i></span></button></li>)}</ul>
      </nav>
      <main>
        {c ? (
          <div class="card_">
            <h1>{c.what || 'A new expense'}</h1>
            <Field label="What it was for"><input class="in_" maxLength={200} value={c.what} placeholder="Fuel for the generator" onInput={(e) => set({ what: e.currentTarget.value })} /></Field>
            <div class="two_"><Field label="How much"><NumberIn label="How much" min={-1e12} max={1e12} step={10 ** -digitsOf(c.currency)} value={c.much} set={(much) => set({ much })} /></Field><Currency value={c.currency} set={(currency) => set({ currency })} />
              <Field label="When"><input class="in_" type="date" value={c.day} onChange={(e) => set({ day: e.currentTarget.value || today() })} /></Field><Field label="Kind"><input class="in_" list="kinds" maxLength={40} value={c.kind} onInput={(e) => set({ kind: e.currentTarget.value })} /></Field></div>
            <datalist id="kinds">{[...new Set([...COSTS, ...s.costs.map((x) => x.kind)])].filter(Boolean).map((x) => <option key={x} value={x} />)}</datalist>
            <Field label="Paid to"><input class="in_" maxLength={120} value={c.to} onInput={(e) => set({ to: e.currentTarget.value })} /></Field>
            <Field label="Notes"><textarea class="in_" rows={3} maxLength={1000} value={c.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
            <Remove what="this expense" says="Delete this expense?" go={() => { choose(null); void drop('costs', c.id); }} />
          </div>
        ) : <Empty title={s.costs.length ? 'Choose an expense' : 'What do you spend?'}><p>Rent, transport, stock, data: write it down when it happens, and you see what is left at the end of the month.</p><button class="main" onClick={add}>New expense</button></Empty>}
      </main>
    </>
  );
}
