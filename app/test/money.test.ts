import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { Store } from '../src/main/store.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { aside, balances, budgets, byKind, byMonth, coinsIn, coming, dues, eachMonth, inUse, keepIn, kindOf, type Money, nextDue, noMoney, nth, paidNow, readEntry, readGoal, readLimit, readMoney, readPlan, readPurse, readPut, stillOut, takeFrom, worth } from '../src/shared/money.ts';
import { readBrand } from '../src/shared/bills.ts';
import { changes, Clock, compose, flatten, record, type Records, worthKeeping } from '../src/shared/sync/records.ts';

const [B, C, D] = ['bankbankbank', 'cardcardcard', 'dollardollar'];
let n = 0;
const entry = (x: object) => readEntry({ id: `entry${String(++n).padStart(7, '0')}`, is: 'out', purse: B, day: '2027-03-05', ...x });
const rent = (x: object = {}) => readPlan({ id: 'planplanplan', name: 'Rent', much: 500, purse: B, kind: 'Rent and home', every: 'month', from: '2027-01-31', ...x });
const money = (x: Partial<Money> = {}): Money => ({ ...noMoney(), purses: [readPurse({ id: B, name: 'Bank', currency: 'NGN', start: 1000 }), readPurse({ id: C, name: 'Card', is: 'card', currency: 'NGN', start: -200 }), readPurse({ id: D, name: 'Dollars', currency: 'USD', start: 50 })], ...x });

test('an account has what was in it at first and all that came after', () => {
  const m = money({ entries: [entry({ much: 100.1 }), entry({ much: 0.2 }), entry({ is: 'in', much: 500 }), entry({ is: 'move', much: 150, to: C }), entry({ is: 'move', much: 300, to: D, got: 0.2 }), entry({ is: 'fix', much: -9.7 }), entry({ much: 5, purse: 'nobodynobody' })] });
  const now = balances(m);
  assert.deepEqual([now.get(B), now.get(C), now.get(D)], [940, -50, 50.2]);
  assert.deepEqual(worth(m, 'NGN'), { has: 940, owes: 50 });
  assert.deepEqual(worth({ ...m, purses: m.purses.map((p) => ({ ...p, shut: p.id === B })) }, 'NGN'), { has: 0, owes: 50 }, 'a closed one doesn’t count');
  assert.deepEqual(coinsIn(m), ['NGN', 'USD']);
});
test('a month has what came in and went out, without transfers and corrections', () => {
  const m = money({ entries: [entry({ much: 100, kind: 'Food' }), entry({ much: 50, kind: ' food ' }), entry({ much: 70 }), entry({ is: 'in', much: 900 }), entry({ is: 'move', much: 150, to: C }), entry({ is: 'fix', much: 40 }), entry({ much: 30, day: '2027-02-28' }), entry({ much: 8, purse: D })] });
  assert.deepEqual(byMonth(m, 'NGN', '2027-03-20', 2), [{ month: '2027-03', came: 900, went: 220 }, { month: '2027-02', came: 0, went: 30 }]);
  assert.deepEqual(byKind(m, 'NGN', '2027-03'), [{ kind: 'Food', much: 150 }, { kind: '', much: 70 }]);
  const limits = [readLimit({ id: 'limitlimit01', kind: 'Food', much: 120, currency: 'NGN' }), readLimit({ id: 'limitlimit02', kind: 'Food', much: 120, currency: 'USD' })];
  assert.deepEqual(budgets({ ...m, limits }, '2027-03').map((b) => [b.limit.currency, b.spent, b.left]), [['NGN', 150, -30], ['USD', 0, 120]]);
});
test('the 31st is the last day of a short month, and the 31st again after it', () => {
  assert.deepEqual([0, 1, 2, 13].map((i) => nth('2027-01-31', 'month', i)), ['2027-01-31', '2027-02-28', '2027-03-31', '2028-02-29']);
  assert.deepEqual([nth('2027-01-31', 'quarter', 1), nth('2028-02-29', 'year', 1), nth('2027-08-31', 'half', 1), nth('2027-12-25', 'week', 1), nth('2027-12-25', 'fortnight', 1)], ['2027-04-30', '2029-02-28', '2028-02-29', '2028-01-01', '2028-01-08']);
});
test('what is regular is due until it is paid or skipped', () => {
  const p = rent();
  let m = money({ plans: [p] });
  assert.deepEqual(dues(m, p, '2027-03-31'), ['2027-01-31', '2027-02-28', '2027-03-31']);
  m = { ...m, entries: [paidNow(p, '2027-01-31', '2027-02-02', 1)] };
  assert.equal(nextDue(m, p), '2027-02-28');
  assert.deepEqual([m.entries[0]!.what, m.entries[0]!.day, m.entries[0]!.kind, balances(m).get(B)], ['Rent', '2027-02-02', 'Rent and home', 500]);
  assert.equal(stillOut(m, 'NGN', '2027-03-10'), 1000, 'the late one and the one of this month');
  assert.equal(stillOut(m, 'USD', '2027-03-10'), 0);
  assert.equal(nextDue(m, { ...p, since: '2027-03-01' }), '2027-03-31', 'February was skipped');
  assert.deepEqual(coming({ ...m, plans: [p, rent({ id: 'otherplan001', from: '2027-02-01' })] }, '2027-02-28').map((x) => x.due), ['2027-02-01', '2027-02-28']);
  assert.equal(nextDue(m, readPlan({ id: 'otherplan002' })), '', 'without a day it is never due');
});
test('paid on two computers is paid once', () => {
  const [a, b] = [paidNow(rent(), '2027-01-31', '2027-01-30', 5), paidNow(rent(), '2027-01-31', '2027-02-01', 9)];
  assert.equal(a.id, b.id);
  assert.match(paidNow(rent({ id: 'x'.repeat(32) }), '2027-01-31', '2027-01-31').id, /^[a-z0-9]{6,32}$/);
});
test('a goal: what is put aside, and how much a month it takes', () => {
  const g = readGoal({ id: 'goalgoalgoal', name: 'Laptop', much: 1000, currency: 'NGN', by: '2027-06-30' });
  const m = money({ goals: [g], puts: [readPut({ id: 'putputput001', goal: g.id, much: 300 }), readPut({ id: 'putputput002', goal: g.id, much: -100 })] });
  assert.equal(aside(m, g), 200);
  assert.equal(eachMonth(g, 200, '2027-03-15'), 266.67);
  assert.equal(eachMonth(g, 200, '2027-06-15'), 800);
  assert.deepEqual([eachMonth(g, 1000, '2027-03-15'), eachMonth({ ...g, by: '' }, 0, '2027-03-15')], [0, 0]);
  assert.equal(takeFrom(m, 'goals', g.id).puts.length, 0);
  assert.equal(balances(m).get(B), 1000, 'it stays in the account');
});
test('an account that is in use can’t go, and a payment stays without its plan', () => {
  const m = money({ entries: [entry({ is: 'move', much: 1, to: C })], plans: [rent({ purse: D })] });
  for (const id of [B, C, D]) { assert.ok(inUse(m, id)); assert.throws(() => takeFrom(m, 'purses', id), /in use/); }
  assert.equal(takeFrom(money(), 'purses', D).purses.length, 2);
  const paid = money({ plans: [rent()], entries: [paidNow(rent(), '2027-01-31', '2027-01-31')] });
  assert.equal(takeFrom(paid, 'plans', 'planplanplan').entries.length, 1);
});
test('the category of the last time is offered again', () => {
  const m = money({ entries: [entry({ what: 'Lunch', kind: 'Food', at: 1 }), entry({ what: 'lunch ', kind: 'Eating out', at: 2 })] });
  assert.deepEqual([kindOf(m, 'LUNCH', 'out'), kindOf(m, 'Lunch', 'in'), kindOf(m, '', 'out')], ['Eating out', '', '']);
});
test('what isn’t right is left out', () => {
  const m = readMoney({ purses: [{ id: B, is: 'gold', start: Infinity, currency: 'naira' }, { name: 'no id' }], entries: [{ id: 'entryentry01', is: 'out', much: -5, day: '2027-02-40', to: B }], plans: [{ id: 'planplanplan', every: 'toString', from: '2027-02-03' }], puts: 'x' });
  assert.deepEqual([m.purses.length, m.purses[0]!.is, m.purses[0]!.start, m.purses[0]!.currency, m.entries[0]!.much, m.entries[0]!.day, m.entries[0]!.to, m.plans[0]!.every, m.plans[0]!.since, m.puts.length], [1, 'bank', 0, 'USD', 0, '', '', 'month', '2027-02-03', 0]);
  assert.equal(keepIn(m, 'purses', { id: B, name: 'Mine' })[0]!.name, 'Mine');
});

const how = { device: 'devicedevice', ownLayout: false, others: {} };
test('the sync takes all of it, and both computers keep what each wrote down', () => {
  const g = readGoal({ id: 'goalgoalgoal', name: 'Laptop', much: 1000, currency: 'NGN' });
  const s = { ...firstState(), ...money({ entries: [entry({ much: 100 })], plans: [rent()], limits: [readLimit({ id: 'limitlimit01', kind: 'Food', much: 1 })], goals: [g], puts: [readPut({ id: 'putputput001', goal: g.id, much: 3 })] }) };
  assert.ok(worthKeeping({ ...firstState(), goals: [g] }) && !worthKeeping(firstState()));
  const records: Records = {};
  const base = flatten(s, {}, how);
  record(records, changes({}, base), new Clock('aaaaaaaaaaaa'));
  // Both spend something, and both say that the rent is paid
  const paid = (day: string) => paidNow(rent(), '2027-01-31', day);
  record(records, changes(base, flatten({ ...s, entries: [...s.entries, entry({ much: 10 }), paid('2027-01-30')] }, base, how)), new Clock('aaaaaaaaaaaa'));
  record(records, changes(base, flatten({ ...s, entries: [...s.entries, entry({ much: 20 }), paid('2027-01-31')] }, base, how)), new Clock('bbbbbbbbbbbb'));
  const there = compose(records, firstState(), how);
  assert.deepEqual([there.purses.length, there.entries.length, there.plans.length, there.limits.length, there.goals.length, there.puts.length], [3, 4, 1, 1, 1, 1]);
  assert.equal(balances(there).get(B), 370);
});

const made: string[] = [];
const dir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-')); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const raw = (d: string, f = 'dockyard.json') => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
test('it has a file of its own, apart from the business', () => {
  const d = dir();
  const a = new Store(d);
  Object.assign(a.state, money());
  a.flush();
  assert.equal(raw(d).version, 3, 'an older Dockyard leaves it alone');
  assert.ok(!('purses' in raw(d)) && raw(d, 'money.json').purses.length === 3 && !fs.existsSync(path.join(d, 'business.json')));
  const { purse } = raw(d);
  a.state.brands = [readBrand({ id: 'brandbrand12', name: 'Lampery' })];
  a.flush();
  assert.ok(raw(d).purse === purse && raw(d).version === 3 && raw(d).pair, 'a change of the business is none of this');
  const { pair } = raw(d);
  a.state.entries = [entry({ much: 5 })];
  a.flush();
  assert.ok(raw(d).pair === pair && raw(d).purse !== purse, 'and the other way round');
  const b = new Store(d);
  assert.deepEqual([b.state.purses.length, b.state.entries.length, b.state.brands[0]!.name], [3, 1, 'Lampery']);
  const now = raw(d).purse;
  b.flush();
  assert.equal(raw(d).purse, now, 'reading it is no change');
});
test('a file of it that is broken or too old is noticed, and the sync begins anew', () => {
  const d = dir();
  const a = new Store(d);
  Object.assign(a.state, money());
  a.state.mark = 7;
  a.flush();
  assert.equal(new Store(d).state.mark, 7); // this one leaves a spare copy too
  fs.writeFileSync(path.join(d, 'money.json'), '{"purses": [');
  const b = new Store(d);
  assert.ok(b.broken?.includes('money.json.broken-'));
  assert.equal(b.state.purses.length, 3, 'from the spare one');
  fs.writeFileSync(path.join(d, 'money.json'), JSON.stringify({ version: 1, pair: 'anotherpair1', purses: [] }));
  assert.equal(new Store(d).state.mark, 0);
  assert.throws(() => readState({ ...firstState(), version: 7 }), /newer/);
});
