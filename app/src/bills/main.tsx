import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Bill, billName } from '../shared/bills.ts';
import { billLetter } from '../shared/mail.ts';
import { bool, newId, rec, str } from '../shared/read.ts';
import { emptyShop, inBrand, putIn, type Shop, type ShopKind } from '../shared/shop.ts';
import { type FileOut, LetterBox, paperOf } from '../pdf/letter.tsx';
import { useKit, useSays, varsOf } from '../pdf/room.tsx';
import { Begin, Business, Front } from './front.tsx';
import { Invoices } from './invoices.tsx';
import type { Does } from './parts.tsx';
import { Clients, Costs, Goods } from './shop.tsx';

type Loaded = Shop & { sync: boolean; mail: boolean };
const w = window as unknown as {
  bills: { load(): Promise<Loaded>; put(kind: ShopKind, x: unknown): Promise<void>; drop(kind: ShopKind, id: string): Promise<Loaded> };
  room: { go(where: 'sync' | 'mail'): Promise<void> };
  docs: { pdf(name: string): Promise<string>; paper(): Promise<void>; on(run: (what: string) => void): void };
  leave?: () => Promise<boolean>;
};
const PLACES = { front: 'Overview', bills: 'Invoices', clients: 'Customers', goods: 'Products', costs: 'Expenses', brand: 'Your business' } as const;
type Place = keyof typeof PLACES;
/** The business that was open last, and whether they want to hear of the sync again */
const readKit = (raw: unknown) => { const k = rec(raw); return { brand: str(k.brand, ''), later: bool(k.later, false), noMail: bool(k.noMail, false) }; };

function Shopkeeper() {
  const [ready, kit, keep] = useKit(readKit);
  const [all, setAll] = useState<Shop>(emptyShop());
  const [synced, setSynced] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [place, setPlace] = useState<Place>('front');
  const [at, setAt] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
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
    while (await flush()) {
      const now = turn.current;
      const x = await w.bills.load();
      if (now === turn.current) return take(x);
    }
  };
  useEffect(() => {
    void w.bills.load().then((x) => { take(x); setLoaded(true); });
    w.leave = flush;
    w.docs.on((what) => { if (what === 'changed') void fresh(); else if (what === 'print') print(); });
    const back = () => void fresh(); // the sync may have been set up in the meantime
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, []);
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

  const brand = all.brands.find((b) => b.id === kit?.brand) ?? all.brands[0] ?? null;
  const s = useMemo(() => (brand ? inBrand(all, brand.id) : emptyShop()), [all, brand?.id]);
  if (!ready || !kit || !loaded) return null;

  const does: Does = {
    s,
    put: (kind, x) => {
      const good = { ...x, id: x.id };
      setAll((y) => { try { return { ...y, [kind]: putIn(y, kind, good) }; } catch { return y; } });
      turn.current++;
      waits.current.set(x.id, () => w.bills.put(kind, good));
      clearTimeout(later.current);
      later.current = setTimeout(() => void flush(), 500);
    },
    drop: async (kind, id) => { waits.current.delete(id); await flush(); try { const now = turn.current; const x = await w.bills.drop(kind, id); if (now === turn.current) take(x); else await fresh(); return true; } catch (e) { console.error(e); say({ text: 'It couldn’t be deleted.' }); return false; } },
    say: (text) => say({ text }),
    open: (b) => { if (JSON.stringify(all.bills.find((x) => x.id === b.id)) !== JSON.stringify(b)) does.put('bills', b); setPlace('bills'); setAt(b.id); },
  };
  const show = (where: Place, id: string | null) => {
    setPlace(where);
    if (id !== 'new' || !brand) return setAt(id);
    const x = { id: newId(), brand: brand.id, currency: brand.currency || 'USD', at: Date.now() };
    if (where === 'costs') does.put('costs', { ...x, day: new Date().toLocaleDateString('sv'), what: '', kind: '', to: '', much: 0, note: '' });
    if (where === 'goods') does.put('goods', { ...x, name: '', code: '', unit: '', price: 0, cost: 0, is: 'thing', low: 0 });
    setAt(x.id);
  };
  const go = (where: 'sync' | 'mail') => void flush().then(() => w.room.go(where));
  const part = { ...does, at, choose: setAt };
  return (
    <div class={`editor bills ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      {brand && !adding && (
        <header class="tops_">
          {all.brands.length > 1 && <select class="in_" aria-label="Which business" value={brand.id} onChange={(e) => { keep({ brand: e.currentTarget.value }); setAt(null); }}>{all.brands.map((b) => <option key={b.id} value={b.id}>{b.name || 'Without a name'}</option>)}</select>}
          <div class="tabs_" role="group" aria-label="Your business">{(Object.keys(PLACES) as Place[]).map((p) => <button key={p} class={p === place ? 'on' : ''} aria-current={p === place ? 'page' : undefined} onClick={() => { setPlace(p); setAt(null); }}>{PLACES[p]}</button>)}</div>
        </header>
      )}
      <div class="under">
        {!brand || adding ? <Begin key={String(adding)} first={!brand} synced={synced} mails={mails} say={does.say} stop={brand ? () => setAdding(false) : null} done={(b, after) => { const id = newId(); does.put('brands', { ...b, id }); keep({ brand: id, ...(synced ? {} : { later: true }), ...(mails || after === 'sync' ? {} : { noMail: true }) }); setAdding(false); setPlace('front'); if (after) go(after); }} />
          : place === 'front' ? <Front {...does} brand={brand} show={show} asks={!synced && !kit.later ? 'sync' : !mails && !kit.noMail ? 'mail' : null} later={(x) => keep(x === 'sync' ? { later: true } : { noMail: true })} go={go} />
          : place === 'bills' ? <Invoices {...part} all={all} brand={brand} paper={{ pdf, print, mail: (b) => void mail(b), busy }} business={() => setPlace('brand')} />
          : place === 'clients' ? <Clients {...part} brand={brand} />
          : place === 'goods' ? <Goods {...part} brand={brand} />
          : place === 'costs' ? <Costs {...part} brand={brand} />
          : <Business {...does} s={all} brand={brand} another={() => setAdding(true)} />}
      </div>
      {letter && <LetterBox start={billLetter(letter.b, brand!, all.pays)} files={letter.files} brand={letter.b.brand} close={() => setLetter(null)} sent={(to) => {
        const b = all.bills.find((x) => x.id === letter.b.id) ?? letter.b;
        does.put('bills', { ...b, state: b.state === 'draft' ? 'sent' : b.state, mailed: { to, at: Date.now() } });
        setLetter(null);
        say({ text: `It is on its way to ${to}` });
      }} />}
      {says}
    </div>
  );
}
render(<Shopkeeper />, document.getElementById('root')!);
