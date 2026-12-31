// A small business from its first question to what it has left at the end of the month: node test/e2e-business.mjs <Electron itself> dist
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, finish, home, isUi, Line, saved, start, state, step, targets, text, ui, until, use, usual, site, wait } from './drive.mjs';

begin(usual(await site('One'), await site('Two')));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const says = (what) => until(async () => (await text()).includes(what), what);
const fill = async (label, what) => {
  await until(() => ui.run(`(() => {
    const own = [...document.querySelectorAll('input, textarea, select')].find((x) => (x.getAttribute('aria-label') ?? x.closest('label')?.querySelector('span')?.textContent ?? '').trim() === ${JSON.stringify(label)});
    if (!own) return false;
    own.scrollIntoView({ block: 'center' }); own.focus(); own.select?.();
    if (own.tagName === 'SELECT' || own.type === 'date') { own.value = ${JSON.stringify(what)}; own.dispatchEvent(new Event('input', { bubbles: true })); own.dispatchEvent(new Event('change', { bubbles: true })); }
    return true; })()`), `the field ${label}`);
  if (!(await ui.run(`document.activeElement.tagName === 'SELECT' || document.activeElement.type === 'date'`))) await ui.type(what);
};
const wide = () => ui.run(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('aside, nav, main')].every((x) => x.scrollWidth <= x.clientWidth + 1)`);
const tab = (name) => ui.run(`([...document.querySelectorAll('.tabs_ button')].find((b) => b.textContent === ${JSON.stringify(name)}).click(), true)`);
const tile = (name) => ui.run(`[...document.querySelectorAll('.tiles_ > div')].find((d) => d.querySelector('small').textContent === ${JSON.stringify(name)}).querySelector('b').textContent`);

await step('the first visit sets the business up, and says what sync is good for', async () => {
  await click('More');
  await click('Business');
  use(await Line.to(at('dockyard-pdf://app/bills')));
  await says('Let’s set up your business');
  await wait(300);
  await ui.shot('business-begin');
  await fill('What is it called?', 'Lampery');
  await fill('Which currency do you mostly work in?', 'NGN');
  await click('Next');
  await fill('Phone', '0800 000 0000');
  await click('Next');
  await click('Next');
  await says('Don’t lose it with your computer');
  await ui.shot('business-sync');
  await click('Maybe later');
  await says('Send invoices from here?');
  await click('Maybe later');
  await says('Who owes you');
  await saved((s) => s.brands[0]?.name === 'Lampery' && s.brands[0].currency === 'NGN', 'the business');
  assert.ok(!(await text()).includes('It is only on this computer'), 'they said later, so it doesn’t ask at once again');
  assert.ok(fs.existsSync(path.join(home, 'business.json')), 'a file of its own');
});
await step('a product with stock', async () => {
  await tab('Products');
  await click('New product');
  await fill('Name', 'Solar lamp');
  await fill('You sell one for', '15000');
  await fill('One costs you', '9000');
  await fill('Tell me when only', '3');
  await click('Change how many there are');
  await fill('How many', '10');
  // Right when the window gets the focus, and reads everything again
  await wait(900);
  await ui.run(`(dispatchEvent(new Event('focus')), [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Keep it').click(), true)`);
  await until(() => ui.run(`document.querySelector('.owes_').textContent.startsWith('10')`), 'ten');
  await saved((s) => s.moves[0]?.n === 10 && s.costs[0]?.much === 90_000, 'the stock and what it cost');
  await ui.shot('business-goods');
  assert.ok(await wide(), 'nothing is cut off');
});
await step('a customer, an invoice with the product, and a part payment', async () => {
  await tab('Customers');
  await click('New customer');
  await fill('Name', 'Ada Obi');
  await fill('Email', 'ada@example.com');
  await click('New invoice for Ada Obi');
  await says('INV-0001');
  await fill('Add one of your products', await ui.run(`document.querySelector('.add_ option:nth-child(2)').value`));
  await fill('How many', '8');
  await says('₦120,000.00');
  await says('10 in stock');
  await click('Sent');
  await says('2 left in stock');
  await click('Record a payment');
  await fill('How much was paid', '50000');
  await click('Record it');
  await says('₦70,000.00 still to come');
  await says('Paid already');
  await saved((s) => s.bills[0].client === s.clients[0].id && s.pays[0]?.much === 50_000 && s.bills[0].state === 'sent', 'all of it');
  await ui.shot('business-invoice');
  assert.ok(await wide(), 'nothing is cut off');
});
await step('the overview says who owes what, and what is running low', async () => {
  await tab('Overview');
  await says('Month by month');
  assert.equal(await tile('To come'), '₦70,000.00');
  assert.equal(await tile('Came in this month'), '₦50,000.00');
  assert.equal(await tile('Went out this month'), '₦90,000.00');
  assert.ok(await ui.run(`document.querySelector('[aria-label="Running low"]').textContent.includes('Solar lamp')`));
  await ui.shot('business-front');
  await click('Ada Obi');
  await click('Paid');
  await until(() => ui.run(`Boolean(document.querySelector('.stamp'))`), 'the stamp');
  await saved((s) => s.pays.length === 2 && s.pays[1].much === 70_000 && s.bills[0].state === 'paid', 'the rest is a payment too');
  await click('Make a receipt for it');
  await says('REC-0001');
  await tab('Overview');
  assert.equal(await tile('To come'), '₦0.00');
  assert.equal(await tile('Came in this month'), '₦120,000.00', 'the receipt isn’t money again');
});
await step('a number that is there twice is noticed', async () => {
  await click('New invoice');
  await says('INV-0002');
  await fill('Its number', 'INV-0001');
  await says('has the number INV-0001 too');
  await click('Give this one the next number');
  await until(async () => !(await text()).includes('has the number'), 'it is mended');
});
await step('expenses, a second business, and nothing of one in the other', async () => {
  await tab('Expenses');
  await click('New expense');
  await fill('What it was for', 'Fuel');
  await fill('How much', '5000');
  await saved((s) => s.costs.some((c) => c.what === 'Fuel' && c.much === 5000), 'it is kept');
  await ui.shot('business-costs');
  await tab('Your business');
  await says('can’t be deleted');
  await ui.shot('business-brand');
  await click('Another business');
  await fill('What is it called?', 'Bakery');
  for (const _ of [1, 2, 3]) await click('Next');
  for (const _ of [1, 2]) await click('Maybe later');
  await until(() => ui.run(`document.querySelector('.front_ h1')?.textContent === 'Bakery'`), 'the other one');
  assert.ok(!(await text()).includes('Solar lamp'));
  await tab('Your business');
  await click('Delete Bakery');
  await click('Delete it');
  await saved((s) => s.brands.length === 1 && s.goods.length === 1, 'only that one is gone');
});
await step('“Set up sync” leads to the sync of Dockyard', async () => {
  await tab('Your business');
  await click('Another business');
  await fill('What is it called?', 'Third');
  for (const _ of [1, 2, 3]) await click('Next');
  await click('Set up sync');
  use(main);
  await until(() => ui.run(`[...document.querySelectorAll('[role=dialog]')].some((d) => /Your database/.test(d.textContent))`), 'the settings of the sync');
  await ui.shot('business-to-sync');
});
await finish();
