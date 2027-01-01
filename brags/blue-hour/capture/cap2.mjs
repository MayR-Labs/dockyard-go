import { at, begin, click, isUi, Line, start, stop, text, ui, until, use, wait, targets, small } from './drive.mjs';
import { shot } from './lib.mjs';
import { seed, day } from './seed.mjs';
const B = 'brandlamp1', line = (i, t, q, p) => ({ id: `linelin${i}`, text: t, qty: q, price: p });
const bill = (i, who, items, state, d, paid = 0) => ({ id: `billbil0${i}`, brand: B, kind: 'invoice', number: `INV-00${40 + i}`, state, date: day(d), due: day(d + 14), to: { name: who, lines: '12 Marina Road\nLagos', email: 'hello@example.com', taxId: '' }, items, currency: 'NGN', off: { is: 'percent', n: 0 }, taxes: [{ name: 'VAT', rate: 7.5 }], delivery: 5000, paid, notes: 'Thank you! Payment by transfer, please.', look: { template: 'classic', accent: '#12557a', stamp: true, qty: true }, at: Date.now() + d * 864e5, client: '', sale: false, mailed: null });
const e = (i, is, what, kind, much, d, purse = 'pursebank1') => ({ id: `entryen${String(i).padStart(2, '0')}`, is, purse, to: '', day: day(d), much, what, kind, note: '', plan: '', due: '', at: Date.now() + d * 864e5 });
const more = {
  brands: [{ id: B, name: 'Harbour Bakery', lines: '4 Creek Road, Apapa\nLagos', email: 'orders@example.com', phone: '0800 000 0000', web: '', taxId: '', currency: 'NGN' }],
  bills: [bill(2, 'Ada Obi', [line(1, 'Sourdough, large', 12, 3500), line(2, 'Meat pies, box of 24', 3, 18000), line(3, 'Birthday cake, two tiers', 1, 65000)], 'sent', 0), bill(1, 'Lagos Sailing Club', [line(4, 'Small chops, 60 people', 1, 240000)], 'paid', -9, 263375), bill(3, 'Studio North', [line(5, 'Breakfast boxes', 20, 4500)], 'sent', -3)],
  purses: [{ id: 'pursebank1', name: 'Main account', is: 'bank', currency: 'NGN', start: 640000, shut: false, note: '', at: 1 }, { id: 'pursecash1', name: 'Cash', is: 'cash', currency: 'NGN', start: 45000, shut: false, note: '', at: 2 }],
  entries: [e(1, 'in', 'Salary', 'Salary', 850000, 0), e(2, 'out', 'Groceries', 'Food', 48500, 0), e(3, 'out', 'Lunch with Bola', 'Eating out', 12500, 0), e(4, 'out', 'Fuel', 'Transport', 30000, 0), e(5, 'out', 'Internet', 'Phone and internet', 25000, 0), e(6, 'out', 'Cinema', 'Fun', 9000, 0, 'pursecash1'), e(7, 'out', 'Rent', 'Rent and home', 180000, 0), e(8, 'in', 'Cake orders', 'Business', 126000, 0)],
  limits: [['Food', 120000], ['Eating out', 40000], ['Transport', 60000], ['Fun', 30000]].map(([kind, much], i) => ({ id: `limitli0${i}`, kind, much, currency: 'NGN', at: i })),
  plans: [{ id: 'planrent01', is: 'out', name: 'Rent', much: 180000, purse: 'pursebank1', kind: 'Rent and home', every: 'month', from: day(4), at: 1 }, { id: 'plannet001', is: 'out', name: 'Internet', much: 25000, purse: 'pursebank1', kind: 'Phone and internet', every: 'month', from: day(8), at: 2 }, { id: 'plansal001', is: 'in', name: 'Salary', much: 850000, purse: 'pursebank1', kind: 'Salary', every: 'month', from: day(24), at: 3 }, { id: 'planschl01', is: 'out', name: 'School fees', much: 210000, purse: 'pursebank1', kind: 'School', every: 'quarter', from: day(11), at: 4 }],
  goals: [{ id: 'goalgoal1', name: 'A new laptop', much: 1200000, currency: 'NGN', by: day(150), note: '', at: 1 }], puts: [{ id: 'putputpu1', goal: 'goalgoal1', day: day(0), much: 780000, at: 1 }],
};
begin(seed({ mode: 'light', photo: 'inlets', w: 900, h: 1100, more, jots: [{ id: 'jotjot01', title: 'Launch film', text: 'One shot. Still water, blue hour, and the sun comes up at the end.\n\n- Say hi\n- Show the real thing\n- Keep it calm\n\nCall it what it is: a browser that is made for work.', at: Date.now(), pinned: true }, { id: 'jotjot02', title: 'Cake for Saturday', text: 'Two tiers, lemon. Ada collects it at ten.', at: Date.now() - 1e6 }, { id: 'jotjot03', title: 'Ideas', text: 'A window that floats.', at: Date.now() - 2e6 }] }));
await start();
const main = await Line.to(isUi); use(main); await ui.ready(); await wait(1200);
const log = async (w) => console.log(w, (await text()).replace(/\s+/g, ' ').slice(0, 260));

const room = async (id, name) => { use(main); await click('More'); await click(name); use(await Line.to(at(`dockyard-pdf://app/${id}`))); await wait(900); };
const tryit = async (name, f) => { try { await f(); } catch (x) { console.log('NOT', name, x.message.slice(0, 1200)); } };
await tryit('money', async () => { await room('money', 'Personal finance'); await click('Not now'); await wait(500); await shot(ui, 'money', 900, 1100); });
await tryit('bills', async () => { await room('bills', 'Business'); await click('Not now'); await wait(400); await shot(ui, 'bills', 900, 1100); await click('Ada Obi'); await wait(900); await log('bill'); await shot(ui, 'bill', 1180, 1440, 2.4); });
await tryit('notes', async () => { use(main); await click('Notes'); use(await small('jots')); await wait(900); await log('notes'); console.log(await ui.run('innerWidth+"x"+innerHeight')); await shot(ui, 'notes', 900, 1100); });
await tryit('typing', async () => { use(main); await click('Typing Test'); use(await small('games')); await wait(900); await log('typing'); console.log(await ui.run('innerWidth+"x"+innerHeight')); for (const c of (await ui.run(`document.querySelector('.typing .text').textContent`)).slice(0, 74)) { await ui.key(c, c === ' ' ? 'Space' : 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0), 0, c); await wait(125); } await shot(ui, 'typing', 1000, 700); });
await tryit('more', async () => { use(main); await click('More'); await wait(500); await log('menu'); });
await stop(); process.exit(0);
