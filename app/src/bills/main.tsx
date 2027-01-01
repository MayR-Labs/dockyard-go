import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Bill, billName } from '../shared/bills.ts';
import { dayOf, newBill } from '../shared/bills.ts';
import { billLetter } from '../shared/mail.ts';
import { bool, newId, rec, str } from '../shared/read.ts';
import { emptyShop, inBrand, putIn, type Shop, type ShopKind } from '../shared/shop.ts';
import { type FileOut, LetterBox, paperOf } from '../pdf/letter.tsx';
import { Glyph, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { Begin, Brands, Business, Front } from './front.tsx';
import { Invoices } from './invoices.tsx';
import { Dialog, type Does, DOWN, Face, Menu, type Place, PLUS, type Question, type Spot } from './parts.tsx';
import { Clients, Costs, Goods } from './shop.tsx';

type Loaded = Shop & { sync: boolean; mail: boolean };
const w = window as unknown as {
  bills: { load(): Promise<Loaded>; put(kind: ShopKind, x: unknown): Promise<void>; drop(kind: ShopKind, id: string): Promise<Loaded> };
  room: { go(where: 'sync' | 'mail'): Promise<void> };
  docs: { pdf(name: string): Promise<string>; paper(): Promise<void>; on(run: (what: string) => void): void };
  leave?: () => Promise<boolean | 'form'>;
};
const PLACES = { front: 'Overview', bills: 'Invoices', clients: 'Customers', goods: 'Products', costs: 'Expenses', brand: 'Settings' } as const satisfies Partial<Record<Place, string>>;
const GEAR = 'M2.500 5.500h6.500M13 5.500h2.500M11 3.500v4M2.500 12.500H5M9 12.500h6.500M7 10.500v4';
/** The business that was open last, and whether they want to hear of the sync again */
const readKit = (raw: unknown) => { const k = rec(raw); return { brand: str(k.brand, ''), later: bool(k.later, false), noMail: bool(k.noMail, false) }; };

function Shopkeeper() {
  const [ready, kit, keep] = useKit(readKit);
  const [all, setAll] = useState<Shop>(emptyShop());
  const [synced, setSynced] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [spot, setSpot] = useState<Spot>({ place: 'front' });
  const [question, setQuestion] = useState<(Question & { done: (yes: boolean) => void }) | null>(null);
  const typed = useRef(false); // in a form that isn't saved
  const [busy, setBusy] = useState(false);
  const [says, say] = useSays();
  const waits = useRef(new Map<string, () => Promise<void>>());
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [mails, setMails] = useState(true);
  const [letter, setLetter] = useState<{ b: Bill; files: FileOut[] } | null>(null);
  const take = ({ sync, mail, ...x }: Loaded) => { setAll(x); setSynced(sync); setMails(mail); };

  const turn = useRef(0); // goes up with each change
  const line = useRef<Promise<unknown>>(Promise.resolve());
  /** One after the other, so that what is read afterwards has all of it */
  const flush = (): Promise<boolean> => { const x = line.current.then(write); line.current = x; return x; };
  const write = async (): Promise<boolean> => {
    clearTimeout(later.current);
    const now = [...waits.current];
    waits.current.clear();
    let good = true;
    for (const [id, f] of now) await f().catch((e: unknown) => { console.error(e); good = false; if (!waits.current.has(id)) waits.current.set(id, f); });
    if (!good) say({ text: 'It couldn’t be kept. Is the disk full?' });
    return good;
  };
  /** What is on the way is older than what somebody changes in the meantime, so then it is read again */
  const fresh = async (): Promise<void> => {
    for (;;) {
      const now = turn.current; // before the writing: what is typed meanwhile isn't in it
      if (!(await flush())) return;
      const x = await w.bills.load();
      if (now === turn.current) return take(x);
    }
  };
  useEffect(() => {
    void w.bills.load().then((x) => { take(x); setLoaded(true); });
    w.leave = async () => (typed.current ? ((await flush()), 'form') : flush());
    w.docs.on((what) => { if (what === 'changed') void fresh(); else if (what === 'print') print(); });
    const back = () => void fresh(); // the sync may have been set up in the meantime
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, []);
  // A form has its buttons below, where what was said would be in front of them
  useEffect(() => { if (spot.place === 'begin' || spot.at === 'new' || spot.edit) say(null); }, [spot]);
  const print = () => void flush().then(() => w.docs.paper()).catch(() => say({ text: 'The printer didn’t take it.' }));
  const pdf = async (b: Bill) => {
    if (busy) return;
    setBusy(true);
    try { await flush(); const name = await w.docs.pdf(billName(b)); say({ text: `It is in your Downloads as ${name}`, file: true }); } catch (e) { console.error(e); say({ text: 'It couldn’t be saved. Is the disk full?' }); }
    setBusy(false);
  };

  const mail = async (b: Bill) => {
    if (busy) return;
    setBusy(true);
    try { await flush(); setLetter({ b, files: await paperOf(billName(b)) }); } catch (e) { console.error(e); say({ text: 'That didn’t work. Try it again.' }); }
    setBusy(false);
  };

  const brand = all.brands.find((b) => b.id === kit?.brand) ?? (all.brands.length === 1 ? all.brands[0]! : null);
  const s = useMemo(() => (brand ? inBrand(all, brand.id) : emptyShop()), [all, brand?.id]);
  if (!ready || !kit || !loaded) return null;

  const ask = (q: Question): Promise<boolean> => new Promise((done) => setQuestion({ ...q, done: (yes) => { setQuestion(null); done(yes); } }));
  const may = async (): Promise<boolean> => !typed.current || ask({ title: 'Leave without saving?', text: 'What you typed here is lost.', yes: 'Leave', no: 'Stay here' });
  const go = (to: Spot) => void may().then((yes) => { if (yes) { typed.current = false; setSpot(to); } });
  const does: Does = {
    s, go, ask,
    dirty: (on) => { typed.current = on; },
    put: (kind, x) => {
      const good = { ...x, id: x.id };
      setAll((y) => { try { return { ...y, [kind]: putIn(y, kind, good) }; } catch { return y; } });
      turn.current++;
      waits.current.set(x.id, () => w.bills.put(kind, good));
      clearTimeout(later.current);
      later.current = setTimeout(() => void flush(), 500);
    },
    drop: async (kind, id) => { waits.current.delete(id); const now = turn.current; await flush(); try { const x = await w.bills.drop(kind, id); if (now === turn.current) take(x); else await fresh(); return true; } catch (e) { console.error(e); say({ text: 'It couldn’t be deleted.' }); return false; } },
    say: (text) => say({ text }),
    open: (b) => void may().then((yes) => { if (!yes) return; typed.current = false; if (JSON.stringify(all.bills.find((x) => x.id === b.id)) !== JSON.stringify(b)) does.put('bills', b); setSpot({ place: 'bills', at: b.id }); }),
  };
  const setUp = (where: 'sync' | 'mail') => void may().then((yes) => { if (yes) void flush().then(() => w.room.go(where)); });
  const pick = (id: string, to: 'front' | 'brand' = 'front') => void may().then((yes) => { if (yes) { typed.current = false; keep({ brand: id }); setSpot({ place: to }); } });
  const place: Place = !all.brands.length || spot.place === 'begin' ? 'begin' : !brand ? 'all' : spot.place;
  const part = { ...does, at: spot.at ?? null, edit: spot.edit ?? false };
  const fresh_ = (kind: 'invoice' | 'receipt') => { say(null); const b = newBill(s.bills, brand!.id, dayOf(new Date()), kind, Date.now(), brand!.currency); does.open(kind === 'receipt' ? { ...b, state: 'paid' } : b); };
  return (
    <div class={`editor bills ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      {brand && place !== 'begin' && (
        <header class="tops_">
          <Menu label={`${brand.name || 'Your business'}, switch business`} cls="switch_" items={[...all.brands.map((b) => ({ text: b.name || 'Without a name', art: <Face name={b.name} logo={b.logo} size={28} />, on: b.id === brand.id, go: () => { if (b.id !== brand.id) pick(b.id); } })),
            { text: 'Add a business', line: true, art: <Glyph d={PLUS} />, go: () => go({ place: 'begin' }) }, { text: 'Manage businesses', art: <Glyph d={GEAR} />, go: () => go({ place: 'all' }) }]}><Face name={brand.name} logo={brand.logo} size={28} /><b class="cut_">{brand.name || 'Your business'}</b><Glyph d={DOWN} /></Menu>
          <nav class="tabs_" aria-label="Parts of the business">{(Object.keys(PLACES) as (keyof typeof PLACES)[]).map((p) => <button key={p} class={p === place ? 'on' : ''} aria-current={p === place ? 'page' : undefined} onClick={() => { say(null); go({ place: p }); }}>{PLACES[p]}</button>)}</nav>
          <Menu label="Add something" cls="calm soft_ plus_" items={[{ text: 'Invoice', go: () => fresh_('invoice') }, { text: 'Sale', sub: 'Paid at once, with a receipt', go: () => fresh_('receipt') }, { text: 'Customer', go: () => go({ place: 'clients', at: 'new' }) }, { text: 'Product', go: () => go({ place: 'goods', at: 'new' }) }, { text: 'Expense', go: () => go({ place: 'costs', at: 'new' }) }]}><Glyph d={PLUS} /><span>Add</span></Menu>
        </header>
      )}
      <div class="under">
        {place === 'begin' ? <Begin first={!all.brands.length} synced={synced} mails={mails} say={does.say} dirty={does.dirty} stop={all.brands.length ? () => go({ place: brand ? 'front' : 'all' }) : null} done={(b, after) => { const id = newId(); typed.current = false; does.put('brands', { ...b, name: b.name.trim(), id }); keep({ brand: id, ...(synced ? {} : { later: true }), ...(mails || after === 'sync' ? {} : { noMail: true }) }); setSpot({ place: 'front' }); if (after) void flush().then(() => w.room.go(after)); }} />
          : place === 'all' || !brand ? <Brands {...does} s={all} now={brand?.id ?? null} pick={pick} />
          : place === 'front' ? <Front key={brand.id} {...does} brand={brand} asks={!synced && !kit.later ? 'sync' : !mails && !kit.noMail ? 'mail' : null} later={(x) => keep(x === 'sync' ? { later: true } : { noMail: true })} setUp={setUp} />
          : place === 'bills' ? <Invoices key={brand.id} {...part} all={all} brand={brand} paper={{ pdf, print, mail: (b) => void mail(b), busy }} />
          : place === 'clients' ? <Clients key={brand.id} {...part} brand={brand} />
          : place === 'goods' ? <Goods key={brand.id} {...part} brand={brand} />
          : place === 'costs' ? <Costs key={brand.id} {...part} brand={brand} />
          : <Business key={brand.id} {...does} s={all} brand={brand} synced={synced} mails={mails} setUp={setUp} gone={() => setSpot({ place: 'all' })} />}
      </div>
      {letter && <LetterBox start={billLetter(letter.b, brand!, all.pays)} files={letter.files} brand={letter.b.brand} close={() => setLetter(null)} sent={(to) => {
        const b = all.bills.find((x) => x.id === letter.b.id) ?? letter.b;
        does.put('bills', { ...b, state: b.state === 'draft' ? 'sent' : b.state, mailed: { to, at: Date.now() } });
        setLetter(null);
        say({ text: `It is on its way to ${to}` });
      }} />}
      {question && <Dialog q={question} done={question.done} />}
      {says}
    </div>
  );
}
render(<Shopkeeper />, document.getElementById('root')!);
