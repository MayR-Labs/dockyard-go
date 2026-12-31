import type { ComponentChildren } from 'preact';
import { type Bill, BILL_KINDS, type Brand, dayText, inkOn, moneyText, PAPERS, totals } from '../shared/bills.ts';
import { FONTS } from '../shared/docs.ts';

/** Words on several lines */
const Lines = ({ of }: { of: string }) => <>{of.trim().split('\n').map((x, i) => <span key={i} class="ln">{x}</span>)}</>;
const rateText = (n: number) => `${Math.abs(n)}%`;

/** The paper itself. Every template has the same parts; style.css puts each of them somewhere else */
export function BillPaper({ b, brand }: { b: Bill; brand: Brand }) {
  const l = b.look;
  const t = totals(b);
  const m = (n: number) => moneyText(n, b.currency);
  const title = l.title.trim() || BILL_KINDS[b.kind];
  const vars = { '--a': l.accent, '--on': inkOn(l.accent), '--font': FONTS[l.font].css, '--logo': `${(l.logo * 64) / 100}px`, '--w': `${PAPERS[l.paper][1]}mm`, '--h': `${PAPERS[l.paper][2]}mm` };
  const fact = (name: string, value: ComponentChildren) => (value ? <div><dt>{name}</dt><dd>{value}</dd></div> : null);
  const sum = (name: string, value: number, cls = '') => <tr class={cls}><th scope="row">{name}</th><td>{m(value)}</td></tr>;
  const owes = b.kind === 'invoice' || b.kind === 'proforma';
  return (
    <article class={`bill t-${l.template}`} style={vars} lang="en">
      <header>
        <div class="who">
          {brand.logo && <img class="logo" src={brand.logo} alt={brand.name} />}
          <div class="from"><b>{brand.name || 'Your business'}</b><Lines of={brand.lines} />{[brand.email, brand.phone, brand.web].filter(Boolean).map((x) => <span key={x} class="ln">{x}</span>)}{brand.taxId && <span class="ln">Tax ID {brand.taxId}</span>}</div>
        </div>
        <div class="what"><h1>{title}</h1>{b.number && <p class="no">{b.number}</p>}</div>
      </header>
      <section class="meta">
        <div class="to"><h2>{b.kind === 'receipt' ? 'Received from' : b.kind === 'quote' ? 'For' : 'Bill to'}</h2><b>{b.to.name || 'Your customer'}</b><Lines of={b.to.lines} />{b.to.email && <span class="ln">{b.to.email}</span>}{b.to.taxId && <span class="ln">Tax ID {b.to.taxId}</span>}</div>
        <dl>{fact('Date', dayText(b.date))}{b.kind !== 'receipt' && b.kind !== 'credit' && fact(b.kind === 'quote' ? 'Good until' : 'Due', dayText(b.due))}{owes && b.state !== 'paid' && <div class="big"><dt>Amount due</dt><dd>{m(t.due)}</dd></div>}</dl>
      </section>
      <table class="items">
        <thead><tr><th scope="col">Description</th>{l.qty && <><th scope="col">Qty</th><th scope="col">Price</th></>}<th scope="col">Amount</th></tr></thead>
        <tbody>{b.items.map((x, i) => <tr key={x.id}><td><Lines of={x.text || ' '} /></td>{l.qty && <><td>{x.qty.toLocaleString('en', { maximumFractionDigits: 4 })}</td><td>{m(x.price)}</td></>}<td>{m(t.lines[i]!)}</td></tr>)}</tbody>
      </table>
      <div class="sums">
        {l.stamp && b.state === 'paid' && <div class="stamp" aria-hidden="true">Paid</div>}
        <table><tbody>
          {(t.off > 0 || b.taxes.length > 0 || b.delivery !== 0) && sum('Subtotal', t.sub)}
          {t.off > 0 && sum(b.off.is === 'percent' ? `Discount, ${rateText(b.off.n)}` : 'Discount', -t.off)}
          {b.taxes.map((x, i) => sum(`${x.name || 'Tax'}, ${rateText(x.rate)}`, t.taxes[i]!))}
          {b.delivery !== 0 && sum('Delivery', b.delivery)}
          {sum('Total', t.total, 'total')}
          {b.paid > 0 && b.state !== 'paid' && <>{sum('Paid already', -b.paid)}{sum('Still due', t.due, 'still')}</>}
        </tbody></table>
      </div>
      <section class="words">
        {brand.pay.trim() && owes && b.state !== 'paid' && <div class="pay"><h2>How to pay</h2><Lines of={brand.pay} /></div>}
        {b.notes.trim() && <div class="notes"><h2>Notes</h2><Lines of={b.notes} /></div>}
      </section>
      {l.footer.trim() && <footer>{l.footer}</footer>}
    </article>
  );
}
