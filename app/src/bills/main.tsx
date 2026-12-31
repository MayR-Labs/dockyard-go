import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { again, type Bill, BILL_KINDS, BILL_STATES, type BillKind, type BillLook, billName, type BillState, type Brand, dayOf, dayText, digitsOf, isLate, moneyText, newBill, owed, PAPERS, readBill, readBrand, TEMPLATES, totals } from '../shared/bills.ts';
import { type Font, FONTS } from '../shared/docs.ts';
import { newId } from '../shared/read.ts';
import { Field, Glyph, NumberIn, Pick, type Ready, useSays, varsOf } from '../pdf/room.tsx';
import { BillPaper } from './paper.tsx';

interface All { bills: Bill[]; brands: Brand[] }
const w = window as unknown as {
  pdf: { ready(): Promise<Ready> };
  bills: { load(): Promise<All>; save(b: Bill): Promise<void>; brand(b: Brand): Promise<void>; remove(id: string): Promise<All>; unbrand(id: string): Promise<All> };
  docs: { pdf(name: string): Promise<string>; paper(): Promise<void>; on(run: (what: string) => void): void };
  leave?: () => Promise<boolean>;
};
const today = () => dayOf(new Date());
const MONEY = ['USD', 'EUR', 'GBP', 'NGN', 'GHS', 'KES', 'ZAR', 'CAD', 'AUD', 'AED', 'INR', 'XOF'];
const CURRENCIES = [...MONEY, ...Intl.supportedValuesOf('currency').filter((c) => !MONEY.includes(c))];
const naming = new Intl.DisplayNames('en', { type: 'currency' });
const ACCENTS = ['#0c6485', '#111417', '#1d3fb8', '#0b7a56', '#a3165d', '#c33c23', '#5b2a86', '#b7791f'];
type Tab = 'on' | 'look' | 'brand';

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

function Invoices() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [{ bills, brands }, setAll] = useState<All>({ bills: [], brands: [] });
  const [at, setAt] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('on');
  const [only, setOnly] = useState<'all' | BillState | 'late'>('all');
  const [find, setFind] = useState('');
  const [sure, setSure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [says, say] = useSays();
  const waits = useRef(new Map<string, () => Promise<void>>());
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = async (): Promise<boolean> => {
    clearTimeout(later.current);
    const all = [...waits.current];
    waits.current.clear();
    let good = true;
    for (const [id, f] of all) await f().catch((e: unknown) => { console.error(e); good = false; if (!waits.current.has(id)) waits.current.set(id, f); });
    if (!good) say({ text: 'It couldn’t be kept. Is the disk full?' });
    return good;
  };
  const soon = (id: string, f: () => Promise<void>) => { waits.current.set(id, f); clearTimeout(later.current); later.current = setTimeout(() => void flush(), 500); };
  useEffect(() => {
    void Promise.all([w.pdf.ready(), w.bills.load()]).then(([r, x]) => { setAll(x); setReady(r); if (!x.brands.length) setTab('brand'); });
    w.leave = flush;
    w.docs.on((what) => { if (what === 'changed') void flush().then(() => w.bills.load()).then(setAll); else if (what === 'print') void flush().then(() => w.docs.paper()).catch(() => say({ text: 'The printer didn’t take it.' })); });
  }, []);

  const sorted = useMemo(() => bills.toSorted((a, b) => b.at - a.at), [bills]);
  const now = today();
  const shown = sorted.filter((b) => (only === 'all' || (only === 'late' ? isLate(b, now) : b.state === only)) && `${b.number} ${b.to.name} ${b.items.map((x) => x.text).join(' ')}`.toLowerCase().includes(find.trim().toLowerCase()));
  const b = bills.find((x) => x.id === at) ?? null;
  const brand = brands.find((x) => x.id === b?.brand) ?? brands[0] ?? null;
  const put = (next: Bill) => { const good = readBill(next); setAll((x) => ({ ...x, bills: x.bills.some((y) => y.id === good.id) ? x.bills.map((y) => (y.id === good.id ? good : y)) : [...x.bills, good] })); soon(good.id, () => w.bills.save(good)); };
  const set = (x: Partial<Bill>) => b && put({ ...b, ...x });
  const look = (x: Partial<BillLook>) => b && set({ look: { ...b.look, ...x } });
  const putBrand = (x: Partial<Brand>) => { const good = readBrand({ ...(brand ?? { id: newId(), at: Date.now() }), ...x }); setAll((y) => ({ ...y, brands: y.brands.some((z) => z.id === good.id) ? y.brands.map((z) => (z.id === good.id ? good : z)) : [...y.brands, good] })); soon(good.id, () => w.bills.brand(good)); return good; };
  const open = (x: Bill, t: Tab = 'on') => { put(x); setAt(x.id); setTab(t); setSure(null); };
  const begin = () => { const mine = brand ?? putBrand({}); open(newBill(bills, mine.id, now), brand ? 'on' : 'brand'); };
  const save = async () => {
    if (!b || busy) return;
    setBusy(true);
    try { await flush(); const name = await w.docs.pdf(billName(b)); say({ text: `It is in your Downloads as ${name}`, file: true }); } catch (e) { console.error(e); say({ text: 'It couldn’t be saved. Is the disk full?' }); }
    setBusy(false);
  };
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
  if (!ready) return null;

  const clients = [...new Map(sorted.filter((x) => x.to.name).map((x) => [x.to.name, x.to])).values()];
  const t = b && totals(b);
  const debts = owed(bills);
  const [pw, ph] = PAPERS[b?.look.paper ?? 'a4'].slice(1) as [number, number];
  return (
    <div class={`editor bills ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      <style>{`@page { size: ${pw}mm ${ph}mm; margin: ${b?.look.template === 'side' ? 0 : '14mm 0'}; } @page :first { margin-top: 0; }`}</style>
      <div class="under">
        <nav aria-label="Invoices">
          <button class="main new_" onClick={begin}><Glyph d="M9 3.500v11M3.500 9h11" />New invoice</button>
          {bills.length > 0 && <>
            <input class="in_" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => setFind(e.currentTarget.value)} />
            <select class="in_" aria-label="Which ones" value={only} onChange={(e) => setOnly(e.currentTarget.value as typeof only)}><option value="all">All of them</option>{Object.entries(BILL_STATES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}<option value="late">Late</option></select>
          </>}
          <ul>{shown.map((x) => <li key={x.id}><button class={x === b ? 'on' : ''} aria-current={x === b} onClick={() => { setAt(x.id); setSure(null); if (tab === 'brand') setTab('on'); }}><span><b>{x.to.name || BILL_KINDS[x.kind]}</b><small>{x.number}{x.date && `, ${dayText(x.date).replace(/ \d{4}$/, '')}`}</small></span><span class="much_"><b>{moneyText(totals(x).total, x.currency)}</b><i class={`is-${isLate(x, now) ? 'late' : x.state}`}>{isLate(x, now) ? 'Late' : BILL_STATES[x.state]}</i></span></button></li>)}</ul>
          {!shown.length && bills.length > 0 && <p class="none_">Nothing like that.</p>}
          {debts.length > 0 && <p class="owed_">Still to come{debts.map(([c, n]) => <b key={c}>{moneyText(n, c)}</b>)}</p>}
        </nav>
        <main ref={stage}>
          {b && brand ? <div class="sheet_" style={{ zoom }}><BillPaper b={b} brand={brand} /></div> : (
            <div class="empty"><div class="leaf" aria-hidden="true"><Glyph d="M4 2.500h10v13l-2.500-1.500L9 15.500 6.500 14 4 15.500zM6.500 6h5M6.500 9h5" /></div><h1>{bills.length ? 'Choose one, or begin anew' : 'Your first invoice'}</h1><p>Pick a template, put your logo on it, and save it as a PDF. Quotes and receipts work the same way.</p><button class="main" onClick={begin}>New invoice</button></div>
          )}
        </main>
        {b && brand && t && (
          <aside aria-label="Change it">
            <div class="does_"><button class="main" disabled={busy} onClick={() => void save()}>{busy ? 'One moment' : 'Save as PDF'}</button><button class="icon" aria-label="Print it" title="Print it" onClick={() => void flush().then(() => w.docs.paper()).catch(() => say({ text: 'The printer didn’t take it.' }))}><Glyph d="M5 7V2.500h8V7M5 13H2.500V7h13v6H13M5 10.500h8v5H5z" /></button><button class="icon" aria-label="Make a copy" title="Make a copy" onClick={() => open(again(b, bills, now))}><Glyph d="M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3" /></button><button class="icon" aria-label="Delete it" title="Delete it" onClick={() => setSure(b.id)}><Glyph d="M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10" /></button></div>
            {sure === b.id && <div class="sure_" role="alert"><p>Delete {b.number || 'it'}? It is gone here and on your other computers.</p><div class="row"><button class="calm" onClick={() => setSure(null)}>Cancel</button><button class="main" onClick={() => { waits.current.delete(b.id); void w.bills.remove(b.id).then((x) => { setAll(x); setAt(null); setSure(null); }); }}>Delete it</button></div></div>}
            <Pick<Tab> label="What to change" value={tab} options={[['on', 'What’s on it'], ['look', 'Look'], ['brand', 'Your business']]} set={setTab} />
            {tab === 'on' ? <On key={b.id} b={b} set={set} clients={clients} brands={brands} receipt={() => open(again(b, bills, now, 'receipt'))} />
              : tab === 'look' ? <Look b={b} brand={brand} look={look} />
              : <Business key={brand.id} brand={brand} many={brands.length} used={bills.some((x) => x.brand === brand.id && x.id !== b.id)} set={putBrand} say={(text) => say({ text })}
                another={() => { const next = readBrand({ id: newId(), at: Date.now() }); setAll((y) => ({ ...y, brands: [...y.brands, next] })); soon(next.id, () => w.bills.brand(next)); set({ brand: next.id }); }} />}
          </aside>
        )}
      </div>
      {says}
    </div>
  );
}

function On({ b, set, clients, brands, receipt }: { b: Bill; set: (x: Partial<Bill>) => void; clients: Bill['to'][]; brands: Brand[]; receipt: () => void }) {
  const items = useRef<HTMLDivElement>(null);
  const to = (x: Partial<Bill['to']>) => set({ to: { ...b.to, ...x } });
  const cents = digitsOf(b.currency);
  const row = (id: string, x: Partial<Bill['items'][number]>) => set({ items: b.items.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  const add = () => { set({ items: [...b.items, { id: newId(), text: '', qty: 1, price: 0 }] }); requestAnimationFrame(() => [...(items.current?.querySelectorAll<HTMLElement>('textarea') ?? [])].at(-1)?.focus()); };
  return (
    <>
      <div class="two_"><Field label="It is"><select class="in_" value={b.kind} onChange={(e) => set({ kind: e.currentTarget.value as BillKind })}>{Object.entries(BILL_KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label="Its number"><input class="in_" maxLength={40} value={b.number} onInput={(e) => set({ number: e.currentTarget.value })} /></Field></div>
      {brands.length > 1 && <Field label="From"><select class="in_" value={b.brand} onChange={(e) => set({ brand: e.currentTarget.value })}>{brands.map((x) => <option key={x.id} value={x.id}>{x.name || 'Without a name'}</option>)}</select></Field>}
      <Pick<BillState> label="How far it is" value={b.state} options={[['draft', 'Draft'], ['sent', 'Sent'], ['paid', 'Paid']]} set={(state) => set({ state })} />
      {b.kind === 'invoice' && b.state === 'paid' && <button class="calm wide_" onClick={receipt}>Make a receipt for it</button>}
      <div class="two_"><Field label="Date"><input class="in_" type="date" value={b.date} onChange={(e) => set({ date: e.currentTarget.value })} /></Field>{b.kind !== 'receipt' && b.kind !== 'credit' && <Field label={b.kind === 'quote' ? 'Good until' : 'Due'}><input class="in_" type="date" value={b.due} onChange={(e) => set({ due: e.currentTarget.value })} /></Field>}</div>
      <h2>Who it is for</h2>
      <datalist id="clients">{clients.map((c) => <option key={c.name} value={c.name} />)}</datalist>
      <Field label="Name"><input class="in_" list="clients" maxLength={120} value={b.to.name} onInput={(e) => { const name = e.currentTarget.value; const known = clients.find((c) => c.name === name); if (known && !b.to.lines && !b.to.email) set({ to: known }); else to({ name }); }} /></Field>
      <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={b.to.lines} onInput={(e) => to({ lines: e.currentTarget.value })} /></Field>
      <div class="two_"><Field label="Email"><input class="in_" maxLength={200} value={b.to.email} onInput={(e) => to({ email: e.currentTarget.value })} /></Field><Field label="Tax ID"><input class="in_" maxLength={80} value={b.to.taxId} onInput={(e) => to({ taxId: e.currentTarget.value })} /></Field></div>
      <h2>What it is for</h2>
      <Field label="Currency"><select class="in_" value={b.currency} onChange={(e) => set({ currency: e.currentTarget.value })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}, {naming.of(c)}</option>)}</select></Field>
      <div ref={items} class="rows_">{b.items.map((x, i) => (
        <div key={x.id} role="group" aria-label={`Line ${i + 1}`}>
          <textarea class="in_" rows={1} maxLength={1000} aria-label="Description" placeholder="Description" value={x.text} onInput={(e) => row(x.id, { text: e.currentTarget.value })} />
          <NumberIn label="How many" min={-1_000_000} max={1_000_000} step={0.01} value={x.qty} set={(qty) => row(x.id, { qty })} /><span>×</span><NumberIn label="Price of one" min={-1e12} max={1e12} step={10 ** -cents} value={x.price} set={(price) => row(x.id, { price })} />
          <button class="icon" aria-label={`Take line ${i + 1} out`} title="Take it out" onClick={() => set({ items: b.items.filter((y) => y !== x) })}><Glyph d="m5 5 8 8M13 5l-8 8" /></button>
        </div>
      ))}</div>
      <button class="calm wide_" onClick={add}><Glyph d="M9 3.500v11M3.500 9h11" />Add a line</button>
      <h2>And then</h2>
      <div class="two_"><Field label="Discount"><NumberIn label="Discount" min={0} max={1e12} step={0.01} value={b.off.n} set={(n) => set({ off: { ...b.off, n } })} /></Field><Field label="It is"><select class="in_" value={b.off.is} onChange={(e) => set({ off: { ...b.off, is: e.currentTarget.value as 'percent' | 'amount' } })}><option value="percent">Percent</option><option value="amount">An amount</option></select></Field></div>
      {b.taxes.map((x, i) => <div key={i} class="tax_"><input class="in_" aria-label="Name of the tax" placeholder="VAT" maxLength={40} value={x.name} onInput={(e) => set({ taxes: b.taxes.map((y, j) => (j === i ? { ...y, name: e.currentTarget.value } : y)) })} /><NumberIn label="Percent" min={-100} max={100} step={0.01} value={x.rate} set={(rate) => set({ taxes: b.taxes.map((y, j) => (j === i ? { ...y, rate } : y)) })} /><span>%</span><button class="icon" aria-label="Take the tax out" title="Take it out" onClick={() => set({ taxes: b.taxes.filter((_, j) => j !== i) })}><Glyph d="m5 5 8 8M13 5l-8 8" /></button></div>)}
      {b.taxes.length < 4 && <button class="calm wide_" onClick={() => set({ taxes: [...b.taxes, { name: 'VAT', rate: 7.5 }] })}><Glyph d="M9 3.500v11M3.500 9h11" />Add a tax</button>}
      <div class="two_"><Field label="Delivery"><NumberIn label="Delivery" min={0} max={1e12} step={0.01} value={b.delivery} set={(delivery) => set({ delivery })} /></Field>{b.kind !== 'receipt' && <Field label="Paid already"><NumberIn label="Paid already" min={0} max={1e12} step={0.01} value={b.paid} set={(paid) => set({ paid })} /></Field>}</div>
      <Field label="Notes"><textarea class="in_" rows={3} maxLength={2000} placeholder="Thank you for your business" value={b.notes} onInput={(e) => set({ notes: e.currentTarget.value })} /></Field>
    </>
  );
}

function Look({ b, brand, look }: { b: Bill; brand: Brand; look: (x: Partial<BillLook>) => void }) {
  const l = b.look;
  return (
    <>
      <h2>Template</h2>
      <div class="looks_">{(Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]).map((id) => <button key={id} class={l.template === id ? 'on' : ''} aria-label={TEMPLATES[id]} aria-pressed={l.template === id} onClick={() => look({ template: id })}><span class="mini_" aria-hidden="true"><span style={{ zoom: 0.165 }}><BillPaper b={{ ...b, items: b.items.slice(0, 4), look: { ...l, template: id } }} brand={brand} /></span></span>{TEMPLATES[id]}</button>)}</div>
      <h2>Colour</h2>
      <div class="inks_">{ACCENTS.map((c) => <button key={c} class={l.accent === c ? 'on' : ''} style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={l.accent === c} onClick={() => look({ accent: c })} />)}<input type="color" class="in_ well_" aria-label="Another colour" title="Another colour" value={l.accent} onInput={(e) => look({ accent: e.currentTarget.value })} /></div>
      <h2>Letters and paper</h2>
      <div class="two_"><Field label="Typeface"><select class="in_" value={l.font} onChange={(e) => look({ font: e.currentTarget.value as Font })}>{(Object.keys(FONTS) as Font[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}</select></Field><Field label="Paper"><select class="in_" value={l.paper} onChange={(e) => look({ paper: e.currentTarget.value as BillLook['paper'] })}><option value="a4">A4</option><option value="letter">Letter</option></select></Field></div>
      {brand.logo ? <label class="slide_ tall_">Size of the logo<input type="range" min={40} max={250} value={l.logo} onInput={(e) => look({ logo: e.currentTarget.valueAsNumber })} /></label> : <p>Your logo goes on it under Your business.</p>}
      <Field label="Its title"><input class="in_" maxLength={40} placeholder={BILL_KINDS[b.kind]} value={l.title} onInput={(e) => look({ title: e.currentTarget.value })} /></Field>
      <Field label="At the bottom of the page"><input class="in_" maxLength={300} placeholder="Registered in Lagos, RC 123456" value={l.footer} onInput={(e) => look({ footer: e.currentTarget.value })} /></Field>
      <label class="check_"><input type="checkbox" checked={l.qty} onChange={(e) => look({ qty: e.currentTarget.checked })} />How many, and the price of one</label>
      <label class="check_"><input type="checkbox" checked={l.stamp} onChange={(e) => look({ stamp: e.currentTarget.checked })} />A stamp when it is paid</label>
      <p>The next invoice begins with this look.</p>
    </>
  );
}

function Business({ brand, many, used, set, another, say }: { brand: Brand; many: number; used: boolean; set: (x: Partial<Brand>) => void; another: () => void; say: (text: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const line = (k: 'email' | 'phone' | 'web' | 'taxId', label: string, hint = '') => <Field label={label}><input class="in_" maxLength={k === 'taxId' || k === 'phone' ? 80 : 200} placeholder={hint} value={brand[k]} onInput={(e) => set({ [k]: e.currentTarget.value })} /></Field>;
  return (
    <>
      <h2>Your logo</h2>
      <input ref={file} type="file" id="logo-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void logoFrom(f).then((logo) => set({ logo }), () => say('That file isn’t a picture that can be read.')); }} />
      <div class="logo_">{brand.logo ? <img src={brand.logo} alt="Your logo" /> : <span>None yet</span>}<button class="calm" onClick={() => file.current!.click()}>{brand.logo ? 'Another one' : 'Choose a picture'}</button>{brand.logo && <button class="calm" onClick={() => set({ logo: '' })}>Take it off</button>}</div>
      <h2>Who it is from</h2>
      <Field label="Name"><input class="in_" maxLength={120} placeholder="Your business, or your own name" value={brand.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
      <Field label="Address"><textarea class="in_" rows={2} maxLength={600} value={brand.lines} onInput={(e) => set({ lines: e.currentTarget.value })} /></Field>
      <div class="two_">{line('email', 'Email')}{line('phone', 'Phone')}{line('web', 'Website')}{line('taxId', 'Tax ID')}</div>
      <Field label="How to pay you"><textarea class="in_" rows={4} maxLength={1000} placeholder={'The bank, the name on the account\nand its number, or a link'} value={brand.pay} onInput={(e) => set({ pay: e.currentTarget.value })} /></Field>
      <p>{used ? 'All invoices of this business change with it, also earlier ones. A PDF that you saved stays as it is.' : 'It is on every invoice of this business.'} It is kept on this computer, and goes to your other ones if you turn sync on.</p>
      <button class="calm wide_" onClick={another}><Glyph d="M9 3.500v11M3.500 9h11" />{many > 1 ? 'Another business' : 'You have another business?'}</button>
    </>
  );
}
render(<Invoices />, document.getElementById('root')!);
