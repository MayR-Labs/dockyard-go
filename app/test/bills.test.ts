import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, type Bill, billName, inkOn, inOneLine, isLate, moneyText, newBill, nextNumber, owed, plusDays, readBill, readBrand, round, taxText, totals } from '../src/shared/bills.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { changes, Clock, compose, flatten, record, type Records } from '../src/shared/sync/records.ts';

const bill = (x: object = {}): Bill => readBill({ id: 'abcdef123456', brand: 'brandbrand12', number: 'INV-0009', currency: 'NGN', ...x });
const item = (qty: number, price: number) => ({ id: `item${qty}${price}`.replace(/\W/g, '').padEnd(12, '0').slice(0, 12), text: 'Work', qty, price });

test('it adds up the way it stands on the paper', () => {
  const t = totals(bill({ items: [item(3, 19.99), item(0.5, 33.33)], off: { is: 'percent', n: 10 }, taxes: [{ name: 'VAT', rate: 7.5 }, { name: 'WHT', rate: -5 }], delivery: 5, paid: 20 }));
  assert.deepEqual(t, { lines: [59.97, 16.67], sub: 76.64, off: 7.66, taxes: [5.17, -3.45], total: 75.7, due: 55.7 });
  assert.equal(round(1.005, 2), 1.01);
  assert.equal(round(-1.005, 2), -1.01);
  assert.equal(totals(bill({ items: Array.from({ length: 10 }, () => item(1, 0.1)) })).total, 1);
});
test('currencies without cents, and with three digits', () => {
  assert.equal(totals(bill({ currency: 'JPY', items: [item(3, 33.4)] })).total, 100);
  assert.equal(totals(bill({ currency: 'KWD', items: [item(1, 1.2345)] })).total, 1.235);
  assert.equal(moneyText(1234.5, 'NGN'), '₦1,234.50');
});
test('a discount is never more than all of it, and what is paid is not due', () => {
  assert.equal(totals(bill({ items: [item(1, 50)], off: { is: 'amount', n: 80 } })).total, 0);
  assert.equal(totals(bill({ items: [item(1, 50)], state: 'paid' })).due, 0);
});
test('numbers go on from the highest', () => {
  const all = [bill({ at: 1 }), bill({ id: 'abcdef123457', number: 'INV-0099', at: 0 }), bill({ id: 'abcdef123458', number: 'QUO-5', kind: 'quote', at: 3 })];
  assert.equal(nextNumber(all, 'brandbrand12', 'invoice'), 'INV-0100');
  assert.equal(nextNumber(all, 'brandbrand12', 'quote'), 'QUO-6');
  assert.equal(nextNumber(all, 'another12345', 'invoice'), 'INV-0001');
  assert.equal(nextNumber([bill({ number: '2027/9/A' })], 'brandbrand12', 'invoice'), '2027/10/A');
});
test('a new one goes on from the last, and a receipt comes from an invoice', () => {
  const last = bill({ date: '2027-01-01', due: '2027-01-31', taxes: [{ name: 'VAT', rate: 7.5 }], look: { template: 'bold', title: 'Fattura' }, items: [item(1, 5)] });
  const b = newBill([last], 'brandbrand12', '2027-02-10');
  assert.deepEqual([b.number, b.currency, b.due, b.look.template, b.taxes.length, b.to.name], ['INV-0010', 'NGN', '2027-03-12', 'bold', 1, '']);
  const r = again(last, [last], '2027-02-10', 'receipt');
  assert.deepEqual([r.number, r.state, r.items.length, r.look.title, totals(r).due], ['REC-0001', 'paid', 1, '', 0]);
  assert.equal(plusDays('2027-02-27', 3), '2027-03-02');
  assert.ok(isLate({ ...last, state: 'sent' }, '2027-02-01') && !isLate({ ...last, state: 'sent' }, '2027-01-31') && !isLate(last, '2028-01-01'));
  assert.deepEqual(owed([{ ...last, state: 'sent' }, { ...last, state: 'paid' }]), [['NGN', 5.38]]);
  assert.equal(billName({ ...last, to: { ...last.to, name: 'Acme  Ltd' } }), 'Fattura INV-0009 Acme Ltd');
});
test('what isn’t right is left out', () => {
  const b = readBill({ items: [{ qty: 'x', price: Infinity }], currency: 'naira', date: 'soon', look: { accent: 'red;}', template: 'x' } });
  assert.deepEqual([b.items[0]!.qty, b.items[0]!.price, b.currency, b.date, b.look.accent, b.look.template], [1, 0, 'USD', '', '#0c6485', 'classic']);
  assert.equal(readBrand({ logo: 'https://example.com/a.png' }).logo, '');
  assert.equal(readBrand({ logo: 'data:image/svg+xml;base64,AAAA' }).logo, '');
  assert.deepEqual([inkOn('#ffffff'), inkOn('#0c6485'), inkOn('#ffd23f')], ['#111417', '#ffffff', '#111417']);
});
test('they go to the other computers, and stay in the file', () => {
  const state = { ...firstState(), bills: [bill({ items: [item(1, 5)] })], brands: [readBrand({ id: 'brandbrand12', name: 'MLabs' })] };
  assert.deepEqual(readState(JSON.parse(JSON.stringify(state))).bills, state.bills);
  const how = { device: 'desk', ownLayout: false, others: {} };
  const all: Records = {};
  record(all, changes({}, flatten(state, {}, how)), new Clock('desk'));
  const there = compose(all, firstState(), { ...how, device: 'laptop' });
  assert.deepEqual(there.bills, state.bills);
  assert.deepEqual(there.brands, state.brands);
});

test('where the business stands on the paper, and its watermark', () => {
  const look = (x: object) => readBill({ look: x }).look;
  assert.deepEqual([look({}).reach, look({}).beside, look({}).mark], ['top', false, 0], 'an invoice from before looks as it did');
  assert.deepEqual([look({ reach: 'bottom', beside: true, mark: 12 }).reach, look({ beside: true }).beside, look({ mark: 12 }).mark, look({ mark: 900 }).mark], ['bottom', true, 12, 30]);
  assert.equal(newBill([{ ...readBill({ brand: 'brand0001', look: { reach: 'bottom', mark: 9 } }), at: 5 }], 'brand0001', '2027-01-01').look.mark, 9, 'the next one begins with it');
  assert.equal(inOneLine('12 Allen Avenue,\n  Ikeja\n\nLagos, Nigeria'), '12 Allen Avenue, Ikeja, Lagos, Nigeria');
  assert.deepEqual(['12345', 'TIN 12345', 'VAT: 9', 'GB 123'].map(taxText), ['Tax ID 12345', 'TIN 12345', 'VAT: 9', 'Tax ID GB 123']);
  assert.equal(readBrand({ reg: 'RC 123456' }).reg, 'RC 123456');
});
