import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { Store } from '../src/main/store.ts';
import { again, type Bill, newBill, readBill, readBrand } from '../src/shared/bills.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { billsOf, cameIn, clash, debts, dueOf, emptyShop, history, inBrand, isLow, months, paidUp, putIn, readClient, readCost, readGood, readMove, readPay, readShop, type Shop, stock, strangers, takeOut } from '../src/shared/shop.ts';
import { changes, Clock, compose, flatten, record, type Records, worthKeeping } from '../src/shared/sync/records.ts';

const B = 'brandbrand12';
const [C, G, I] = ['clientclient', 'goodgoodgood', 'billbillbill'];
const bill = (x: object = {}): Bill => readBill({ id: I, brand: B, number: 'INV-0001', state: 'sent', date: '2027-03-01', due: '2027-03-15', currency: 'NGN', client: C, to: { name: 'Ada Obi' }, items: [{ id: 'lineline0001', text: 'Lamp', qty: 4, price: 2500, good: G }], ...x });
const pay = (much: number, x: object = {}) => readPay({ id: `pay${much}`.padEnd(12, '0'), brand: B, bill: I, day: '2027-03-05', much, ...x });
const move = (n: number, x: object = {}) => readMove({ id: `move${n}`.replace('-', 'm').padEnd(12, '0'), brand: B, good: G, day: '2027-02-01', n, why: 'bought', ...x });
const shop = (x: Partial<Shop> = {}): Shop => ({ ...emptyShop(), brands: [readBrand({ id: B, name: 'Lampery', currency: 'NGN' })], clients: [readClient({ id: C, brand: B, name: 'Ada Obi' })], goods: [readGood({ id: G, brand: B, name: 'Lamp', price: 2500, cost: 1500, currency: 'NGN', low: 5 })], bills: [bill()], ...x });

test('part payments add up, and an invoice says what is still to come', () => {
  const s = shop({ pays: [pay(4000), pay(1000)] });
  assert.equal(dueOf(s.bills[0]!, s.pays), 5000);
  assert.equal(paidUp(s.bills[0]!, s.pays).paid, 5000);
  assert.equal(dueOf(s.bills[0]!, [...s.pays, pay(-1000)]), 6000, 'some was given back');
  assert.equal(dueOf(bill({ paid: 2500 }), []), 7500, 'what an invoice from before has on it still counts');
});
test('who owes what: by customer and currency, late ones first, drafts and quotes not at all', () => {
  const s = shop({ bills: [bill(), bill({ id: 'billbill0002', due: '2027-05-01' }), bill({ id: 'billbill0003', client: '', to: { name: 'Bola' }, due: '2027-06-01', items: [{ id: 'l', qty: 1, price: 99_000 }] }), bill({ id: 'billbill0004', state: 'draft' }), bill({ id: 'billbill0005', kind: 'quote' }), bill({ id: 'billbill0006', currency: 'USD', due: '' })], pays: [pay(4000)] });
  assert.deepEqual(debts(s, '2027-03-20').map((d) => [d.name, d.currency, d.much, d.late, d.bills.length]), [['Ada Obi', 'NGN', 16000, 6000, 2], ['Bola', 'NGN', 99000, 0, 1], ['Ada Obi', 'USD', 10000, 0, 1]]);
});
test('stock is what was bought less what was sold', () => {
  const s = shop({ moves: [move(10), move(-1, { why: 'lost', at: 5 })] });
  assert.equal(stock(s).get(G), 5);
  assert.equal(stock({ ...s, bills: [bill({ state: 'draft' })] }).get(G), 9, 'a draft takes nothing');
  assert.equal(stock({ ...s, bills: [bill({ kind: 'quote' })] }).get(G), 9, 'nor does a quote');
  assert.equal(stock({ ...s, bills: [bill(), bill({ id: 'billbill0002', kind: 'credit' })] }).get(G), 9, 'a credit note brings it back');
  const receipt = { ...again(bill(), [], '2027-03-06', 'receipt'), sale: false };
  assert.equal(stock({ ...s, bills: [bill(), receipt] }).get(G), 5, 'the receipt for an invoice doesn’t sell it again');
  assert.equal(stock({ ...s, bills: [{ ...receipt, sale: true }] }).get(G), 5, 'a sale with only a receipt does');
  assert.ok(isLow(s.goods[0]!, 5) && !isLow(s.goods[0]!, 6) && isLow({ ...s.goods[0]!, low: 0 }, -1) && !isLow({ ...s.goods[0]!, is: 'service' }, 0));
  assert.deepEqual(history(s.goods[0]!, s).map((x) => [x.what, x.n]), [['Sold', -4], ['Lost or broken', -1], ['Bought', 10]]);
});
test('what came in and went out, by month', () => {
  const s = shop({ pays: [pay(4000)], costs: [readCost({ id: 'costcost0001', brand: B, day: '2027-03-09', much: 1200, currency: 'NGN' }), readCost({ id: 'costcost0002', brand: B, day: '2027-01-31', much: 300, currency: 'NGN' }), readCost({ id: 'costcost0003', brand: B, day: '2027-03-09', much: 5, currency: 'USD' })] });
  assert.deepEqual(months(s, 'NGN', '2027-03-20', 3), [{ month: '2027-03', came: 4000, went: 1200 }, { month: '2027-02', came: 0, went: 0 }, { month: '2027-01', came: 0, went: 300 }]);
  const sums = (x: Partial<Shop>) => cameIn({ ...s, ...x }).reduce((n, y) => n + y.much, 0);
  assert.equal(sums({ bills: [bill({ state: 'paid' })] }), 10000, 'marked as paid: all of it, once');
  assert.equal(sums({ bills: [bill({ state: 'paid' }), again(bill(), [], '2027-03-06', 'receipt')] }), 10000, 'its receipt is not money again');
  assert.equal(sums({ pays: [], bills: [bill({ kind: 'receipt', sale: true, state: 'paid' })] }), 10000);
  assert.equal(sums({ pays: [], bills: [bill()] }), 0);
});
test('a receipt that is begun by itself is a sale, and one from an invoice isn’t', () => {
  assert.equal(newBill([], B, '2027-03-01', 'receipt').sale, true);
  assert.equal(again(bill(), [], '2027-03-01', 'receipt').sale, false);
  assert.equal(newBill([], B, '2027-03-01', 'invoice', 1, 'NGN').currency, 'NGN');
});
test('two invoices with one number are noticed, in the same business and kind only', () => {
  const twin = bill({ id: 'billbill0002', number: ' inv-0001' });
  assert.equal(clash(bill(), [bill(), twin])?.id, twin.id);
  assert.equal(clash(bill(), [bill(), { ...twin, brand: 'another12345' }, { ...twin, kind: 'quote' }]), undefined);
  assert.equal(clash(bill({ number: '' }), [bill(), { ...twin, number: '' }]), undefined);
});
test('customers come from the invoices that are there, once', () => {
  const s = shop({ clients: [], bills: [bill({ client: '' }), bill({ id: 'billbill0002', client: '', to: { name: 'ada obi ', email: 'ada@example.com' }, at: 5 })] });
  assert.deepEqual(strangers(s).map((x) => x.email), ['ada@example.com']);
  assert.equal(strangers(shop({ bills: s.bills })).length, 0);
  assert.equal(billsOf(shop().clients[0]!, s.bills).length, 2);
});
test('what goes takes along what stands on it, and nothing else', () => {
  const s = shop({ pays: [pay(4000)], moves: [move(10)] });
  assert.equal(takeOut(s, 'bills', I).pays.length, 0);
  assert.equal(takeOut(s, 'goods', G).moves.length, 0);
  assert.equal(takeOut(s, 'goods', G).bills[0]!.items.length, 1);
  assert.equal(takeOut(s, 'clients', C).bills.length, 1);
  assert.throws(() => takeOut(s, 'brands', B), /invoices/);
  const other = { ...s, brands: [...s.brands, readBrand({ id: 'another12345' })], clients: [...s.clients, readClient({ id: 'otherclient1', brand: 'another12345' })] };
  const gone = takeOut(other, 'brands', 'another12345');
  assert.deepEqual([gone.brands.length, gone.clients.length, gone.moves.length], [1, 1, 1]);
  assert.equal(inBrand(other, 'another12345').clients.length, 1);
  assert.equal(putIn(s, 'clients', { id: C, brand: B, name: 'Ada' })[0]!.name, 'Ada');
});
test('what isn’t right is left out, and data from before is read as it was', () => {
  const s = readShop({ goods: [{ id: G, price: 'x', low: -4, is: 'cat' }, { name: 'no id' }], pays: [{ id: 'paypaypay001', much: Infinity, day: '2027-13-40', how: 'gold' }], bills: 'x' });
  assert.deepEqual([s.goods.length, s.goods[0]!.price, s.goods[0]!.low, s.goods[0]!.is, s.pays[0]!.much, s.pays[0]!.day, s.pays[0]!.how, s.bills.length], [1, 0, 0, 'thing', 0, '', 'transfer', 0]);
  const old = readState({ ...firstState(), bills: [{ id: I, brand: B, paid: 5 }], brands: [{ id: B, name: 'Lampery' }] });
  assert.deepEqual([old.bills[0]!.paid, old.bills[0]!.client, old.bills[0]!.sale, old.brands[0]!.currency, old.clients.length], [5, '', false, '', 0]);
});

const how = { device: 'devicedevice', ownLayout: false, others: {} };
test('the sync takes all of it, and both computers keep what each of them sold', () => {
  const s = { ...firstState(), ...shop({ moves: [move(10)], pays: [pay(4000)], costs: [readCost({ id: 'costcost0001', brand: B, much: 5 })] }) };
  assert.ok(worthKeeping({ ...firstState(), goods: s.goods }));
  const records: Records = {};
  const base = flatten(s, {}, how);
  record(records, changes({}, base), new Clock('aaaaaaaaaaaa'));
  // One gets a payment and the other sells one more, without knowing of each other
  const a = { ...s, pays: [...s.pays, pay(1000)] };
  const b = { ...s, moves: [...s.moves, move(-1, { why: 'used' })] };
  record(records, changes(base, flatten(a, base, how)), new Clock('aaaaaaaaaaaa'));
  record(records, changes(base, flatten(b, base, how)), new Clock('bbbbbbbbbbbb'));
  const there = compose(records, firstState(), how);
  assert.deepEqual(['bills', 'brands', 'clients', 'goods', 'moves', 'pays', 'costs'].map((k) => there[k as keyof Shop].length), [1, 1, 1, 1, 2, 2, 1]);
  assert.equal(dueOf(there.bills[0]!, there.pays), 5000);
  assert.equal(stock(there).get(G), 5);
  assert.equal(there.bills[0]!.items[0]!.good, G);
});
test('what is new on an invoice is no news until somebody uses it', () => {
  const s = { ...firstState(), ...shop({ bills: [bill({ client: '' })] }) };
  const f = flatten(s, {}, how);
  assert.ok(!('client' in f[`bill:${I}`]!) && !('sale' in f[`bill:${I}`]!));
});

const made: string[] = [];
const dir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-')); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const raw = (d: string, f = 'dockyard.json') => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
test('the business has a file of its own, which is written only when it changes', () => {
  const d = dir();
  const a = new Store(d);
  a.flush();
  assert.ok(!fs.existsSync(path.join(d, 'business.json')) && raw(d).version === 1, 'without a business all is as before');
  Object.assign(a.state, shop());
  a.flush();
  assert.equal(raw(d).version, 2, 'an older Dockyard leaves it alone');
  assert.ok(!('bills' in raw(d)) && raw(d, 'business.json').bills.length === 1 && raw(d).pair === raw(d, 'business.json').pair);
  const { pair } = raw(d);
  a.state.profiles[0]!.name = 'Studio';
  a.flush();
  assert.equal(raw(d).pair, pair);
  const b = new Store(d);
  assert.deepEqual([b.state.bills.length, b.state.clients[0]!.name, b.state.profiles[0]!.name], [1, 'Ada Obi', 'Studio']);
  b.flush();
  assert.equal(raw(d).pair, pair, 'reading it is no change');
});
test('invoices from before move to their file', () => {
  const d = dir();
  fs.writeFileSync(path.join(d, 'dockyard.json'), JSON.stringify({ ...firstState(), bills: [{ id: I, brand: B }], brands: [{ id: B, name: 'Lampery' }] }));
  const a = new Store(d);
  a.flush();
  assert.equal(new Store(d).state.brands[0]!.name, 'Lampery');
  assert.ok(!('bills' in raw(d)));
});
test('one of the two files is damaged, or older than the other', () => {
  const d = dir();
  const a = new Store(d);
  Object.assign(a.state, shop(), { mark: 7 });
  a.flush();
  new Store(d); // makes the spares
  fs.writeFileSync(path.join(d, 'business.json'), '{"bills": [');
  const b = new Store(d);
  assert.ok(b.broken?.includes('business.json.broken'));
  assert.deepEqual([b.state.bills.length, b.state.mark], [1, 7], 'the spare is the same one');
  fs.writeFileSync(path.join(d, 'business.json'), JSON.stringify({ version: 1, pair: 'another', ...shop({ clients: [] }) }));
  const c = new Store(d);
  assert.deepEqual([c.state.bills.length, c.state.clients.length, c.state.mark], [1, 0, 0], 'the sync takes nothing for deleted');
  c.flush();
  assert.equal(raw(d).pair, raw(d, 'business.json').pair, 'and they are a pair again');
  // The list of apps is damaged, and its spare is from before there was a business
  fs.writeFileSync(path.join(d, 'dockyard.json'), '{');
  fs.writeFileSync(path.join(d, 'dockyard.json.bak'), JSON.stringify(firstState()));
  assert.equal(new Store(d).state.bills.length, 1);
});
