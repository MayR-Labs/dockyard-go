// What ⌘K can do by itself: node test/e2e-quick.mjs <the program>
import assert from 'node:assert/strict';
import { begin, click, finish, isUi, Line, saved, site, small, start, state, step, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
s.off = ['draw', 'games'];
// A rate of its own, so that nothing is asked for elsewhere
s.kit = { rates: { at: Date.now(), next: Date.now() + 86_400_000, of: { USD: 1, EUR: 0.5, NGN: 1500 } }, who: {} };
begin(s);
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
/** What was just said may be where the button is */
const open = () => until(() => ui.run(`(document.querySelector('.palette input') ?? document.querySelector('.ask, [aria-label="Go to, find or do anything"]')?.click(), Boolean(document.querySelector('.palette input')))`), 'the bar', 15_000);
const type = async (what) => { await open(); await ui.run(`(document.querySelector('.palette input').focus(), document.querySelector('.palette input').select(), true)`); await ui.type(what); await until(() => ui.run(`document.querySelector('.palette input').value === ${JSON.stringify(what)}`), what); };
const first = () => ui.run(`document.querySelector('.palette .hit')?.innerText.replace(/\\s+/g, ' ')`);
const comes = (r) => until(async () => r.test(await first() ?? ''), String(r));
const enter = () => ui.key('Enter', 'Enter', 13);

await step('with nothing typed it shows what one can type', async () => {
  await click('Go to, find or do anything');
  await until(async () => (await text()).includes('Try typing'), 'the examples');
  await ui.shot('quick-empty');
  const n = await ui.run(`document.querySelectorAll('.palette .say_').length`);
  assert.equal(n, 10);
  await ui.run(`[...document.querySelectorAll('.palette .say_')].find((x) => /240/.test(x.innerText)).click()`);
  await comes(/^15% of 240 = 36|^36/);
  assert.equal(await ui.run(`document.activeElement?.value`), '15% of 240');
  await ui.shot('quick-sum');
});
await step('by keyboard, an example is reached and taken as any other line', async () => {
  await type(' ');
  await until(async () => (await text()).includes('Try typing'), 'the examples');
  await ui.key('ArrowUp', 'ArrowUp', 38); // the last one
  await until(() => ui.run(`document.querySelector('.palette .hit.on')?.classList.contains('say_')`), 'the last example');
  await enter();
  await until(() => ui.run(`document.querySelector('.palette input').value.startsWith('note')`), 'it is written in the field');
});
await step('units, money and the time elsewhere', async () => {
  await type('70 kg in lb');
  await comes(/154\.3236 lb/);
  await type('100 usd in eur');
  await comes(/50 EUR/);
  await ui.shot('quick-money');
  await type('3 usd in xyz');
  await comes(/no rate for XYZ/);
  await type('time in tokyo');
  await comes(/Tokyo/);
});
await step('an alarm is set with Enter, and an event is in the calendar', async () => {
  await type('alarm 7:30 on weekdays gym');
  await comes(/Set an alarm for .*7:30.*on weekdays, gym/);
  await ui.shot('quick-alarm');
  await enter();
  await until(async () => (await text()).includes('The alarm is set'), 'the word of it');
  const a = await until(async () => state().kit.alarms?.all[0], 'the alarm in the file');
  assert.deepEqual([a.hour, a.minute, a.days, a.name], [7, 30, [1, 2, 3, 4, 5], 'gym']);
  await type('event lunch with Ada tomorrow 1pm');
  await comes(/New event: Lunch with Ada/);
  await enter();
  await until(async () => (await text()).includes('It is in the calendar'), 'the event');
});
await step('a pointer that only rests there chooses nothing, and one that moves does', async () => {
  const on = () => ui.run(`[...document.querySelectorAll('.palette .hit')].findIndex((x) => x.classList.contains('on'))`);
  await type('app');
  await until(() => ui.run(`document.querySelectorAll('.palette .hit').length > 3`), 'some lines');
  const [x, y] = await ui.run(`(() => { const r = document.querySelector('#hit-2').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await ui.mouse('mouseMoved', x - 9, y); await ui.mouse('mouseMoved', x, y);
  await until(async () => await on() === 2, 'the line under it');
  // Other lines come under it
  await type('alarm 8:15 tea');
  await comes(/Set an alarm for/);
  // The browser tells of it as of a move, though the hand did nothing
  await ui.run(`(document.querySelector('.palette .hit:last-of-type').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 0, movementY: 0 })), new Promise((r) => setTimeout(r, 60)))`);
  assert.equal(await on(), 0);
});
await step('a tool that was put away is found, turned on and opened', async () => {
  await type('drawing');
  await comes(/Drawing board It is turned off/);
  await enter();
  await saved((x) => !x.off.includes('draw'), 'it is on');
});
await step('a question leads to the AI, or to where one is set up', async () => {
  await type('ask why is the sky blue');
  await comes(/Ask an AI Set one up first/);
  await enter();
  const box = await small('prefs');
  await until(() => box.run(`/Free to start/.test(document.body.innerText)`), 'the settings of the AI');
});
one.close();
two.close();
await finish();
