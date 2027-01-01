// Reminders: a time that is typed, one that is due, do not disturb, and one that repeats: node test/e2e-remind.mjs <the program>
import assert from 'node:assert/strict';
import { begin, click, finish, isUi, Line, saved, site, start, state, step, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = [await site('One'), await site('Two')];
const first = usual(one, two);
const wall = (ms) => { const d = new Date(Date.now() + ms); const t = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}T${t(d.getHours())}:${t(d.getMinutes())}`; };
const HOUR = 3_600_000;
const [w] = first.profiles[0].workspaces;
w.home = { tasks: [{ id: 'taskrent', text: 'Pay the rent', done: false, due: wall(-3 * HOUR), rep: 'day' }, { id: 'taskmail', text: 'Write to Ada', done: false, due: wall(-2 * HOUR) }, { id: 'taskolds', text: 'Ticked off elsewhere', done: true, due: wall(-26 * HOUR), rep: 'week' }] };
begin({ ...first, dnd: true, kit: {} });
await start();
use(await Line.to(isUi));
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
const tasks = () => state().profiles[0].workspaces[0].home.tasks;
const task = (id) => tasks().find((t) => t.id === id);

await step('one that an older Dockyard ticked off goes on to its next time', async () => {
  await saved(() => task('taskolds').done === false && task('taskolds').due > wall(0), 'the next week');
});
await step('do not disturb holds them back, and afterwards they are said', async () => {
  await until(async () => (await ui.run(`document.querySelector('.pins [aria-label^="Notifications"]')?.getAttribute('aria-label')`)) === 'Notifications, do not disturb is on', 'the quiet bell');
  assert.equal(state().kit.said, undefined, 'nothing was said');
  await ui.run(`dockyard.act('dnd', false)`);
  await saved((s) => s.kit.said?.taskrent && s.kit.said.taskmail, 'both said');
  await click('Notifications, 2 new');
  await until(async () => /Due[\s\S]*Write to Ada[\s\S]*Pay the rent/.test(await text()), 'both in the bell');
  await ui.shot('remind-bell');
});
await step('done goes on to tomorrow if it repeats, and ten minutes are ten minutes', async () => {
  const was = task('taskrent').due;
  await click('Done: Pay the rent');
  await saved(() => task('taskrent').due > was && !task('taskrent').done, 'the next day');
  await click('In 10 minutes: Write to Ada');
  await saved(() => task('taskmail').due > wall(8 * 60_000) && task('taskmail').due <= wall(11 * 60_000), 'ten minutes');
  await until(async () => (await text()).includes('You’re up to date'), 'nothing is due');
  await ui.key('Escape', 'Escape', 27);
});
await step('a time that is typed is shown, kept, and can be changed', async () => {
  await click('Tasks');
  await until(() => ui.run(`Boolean(document.querySelector('.panel [aria-label="New task"]')?.focus() ?? document.activeElement?.getAttribute('aria-label') === 'New task')`), 'the field');
  await ui.type('call Ada tomorrow 9');
  await until(async () => /call Ada\s*Tomorrow 09:00/.test(await text()), 'what was understood');
  await ui.shot('remind-typed');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await saved(() => tasks().some((t) => t.text === 'call Ada' && t.due?.endsWith('T09:00')), 'the task');
  await until(async () => (await text()).includes('Keep it running'), 'the offer');
  await click('Change when: call Ada');
  await ui.run(`(() => { const i = document.querySelector('.rm-form select'); i.value = 'weekdays'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await ui.shot('remind-change');
  await click('Keep');
  await saved(() => tasks().find((t) => t.text === 'call Ada').rep === 'weekdays', 'on weekdays');
  await ui.run(`document.querySelector('[aria-label="New task"]').focus()`);
  await ui.type('read chapter at noon');
  await until(async () => (await text()).includes('12:00'), 'noon');
  await click('No time');
  await ui.run(`document.querySelector('[aria-label="New task"]').focus()`);
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await saved(() => tasks().some((t) => t.text === 'read chapter at noon' && !t.due), 'as it was typed');
  await ui.key('Escape', 'Escape', 27);
});
await step('Dockyard goes on for them if somebody says so, and ⌘K sets one too', async () => {
  await click('Keep it running');
  await saved((s) => s.behind === true, 'that it goes on');
  await click('Go to, find or do anything');
  await until(() => ui.run(`Boolean(document.querySelector('.palette input, [role=combobox]'))`), 'the palette');
  await ui.type('pay the tax every 31st');
  await until(async () => (await text()).includes('Remind me: “pay the tax”'), 'the line');
  await ui.shot('remind-palette');
  await ui.run(`[...document.querySelectorAll('.hit')].find((x) => x.textContent.includes('Remind me: “pay the tax”')).click()`);
  await saved(() => tasks().some((t) => t.text === 'pay the tax' && t.rep === 'month 31'), 'the task');
});
one.close();
two.close();
await finish();
