// The tools of the bar at the top, each with a real click: node test/e2e-tools.mjs <the program>
import assert from 'node:assert/strict';
import { begin, click, finish, isUi, Line, press, saved, site, start, step, targets, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
const s = usual(one, two);
const ALL = ['home', 'timer', 'tasks', 'jots', 'typing', 'games', 'notifications', 'shot', 'print', 'qr', 'calc', 'draw', 'docs', 'fill', 'seo', 'ads', 'json', 'pdf', 'focus', 'catalogue', 'layout', 'theme'];
s.profiles[0].look.pins = ALL;
begin(s);
await start();
use(await Line.to(isUi));
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: 2100, height: 860, deviceScaleFactor: 1, mobile: false });
await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3 && document.querySelectorAll('.pins [data-sort]').length === ${ALL.length}`), 'the apps, and everything in the bar');
const there = (what) => until(() => ui.run(`Boolean(document.querySelector(${JSON.stringify(what)}))`), what);
const gone = (what) => until(() => ui.run(`!document.querySelector(${JSON.stringify(what)})`), `an end of ${what}`);

await step('every button of the bar opens what it says', async () => {
  for (const [name, what] of [['Pomodoro', '.dial'], ['Tasks', '.panel .tasks'], ['Notes', '.float'], ['Typing Test', '.float'], ['Games', '.float'], ['Notifications', '.panel'], ['Screenshot', '.panel, .float'], ['QR code', '.qr'], ['Calculator', '.calc'], ['Layout', '.panel'], ['Theme', '.panel']]) {
    await click(name);
    await there(what).catch((e) => { throw new Error(`${name}: ${e.message}`); });
    await ui.key('Escape', 'Escape', 27);
    await gone('.panel, .float');
  }
  await click('Home');
  await there('.home');
  await click('Home');
  await gone('.home');
  await click('Add an app');
  await there('#cat-q');
  await click('Home');
  await click('Home');
  await click('Focus mode');
  await until(async () => (await text()).includes('can wait') || ui.run(`Boolean(document.querySelector('.pill'))`), 'focus mode');
  await click('Focus mode');
  await gone('.pill');
  await click('Print');
  await until(async () => (await targets()).some((t) => t.url.endsWith('/print.html')), 'the window to print');
  await click('Fake fill a form');
  await until(async () => (await text()).includes('No form to fill here'), 'word that there is none');
  await click('Drawing board');
  await until(async () => (await targets()).some((t) => t.url.endsWith('/draw.html')), 'the board');
  await click('Markdown');
  await until(async () => (await targets()).some((t) => t.url.endsWith('/docs.html')), 'the Markdown editor');
  await click('Edit a PDF');
  await until(async () => (await targets()).some((t) => t.url.endsWith('/pdf.html')), 'the window for PDFs');
});
await step('and one that is dragged moves, and opens nothing', async () => {
  const to = await ui.run(`(() => { const r = document.querySelector('.pins [data-sort="games"]').getBoundingClientRect(); return [r.right - 4, r.y + r.height / 2]; })()`);
  await ui.drag('.pins [data-sort="tasks"]', to);
  await saved((x) => x.profiles[0].look.pins.join() === 'home,timer,jots,typing,games,tasks,notifications,shot,print,qr,calc,draw,docs,fill,seo,ads,json,pdf,focus,catalogue,layout,theme', 'the new order');
  assert.equal(await ui.run(`document.querySelectorAll('.panel, .float').length`), 0);
  await press('Tasks');
  await there('.panel .tasks');
});
one.close();
two.close();
await finish();
