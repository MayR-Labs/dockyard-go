// The plain timer, how Home looks, its holidays, and the page about Dockyard: node test/e2e-around.mjs <the program>
import assert from 'node:assert/strict';
import { begin, click, finish, isUi, Line, prefs, saved, site, small, start, step, stop, sunk, text, ui, until, use, usual, wait } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
/** The window believes that it is this day, whenever the test runs */
const on = async (day) => {
  await ui.send('Page.enable');
  await ui.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const Real = Date; const by = new Real(${JSON.stringify(day)}).getTime() - Real.now(); window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + by); } }; })()` });
  await ui.send('Page.reload');
  await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps');
};
/** The window itself, also while a small one over it is worked */
let bar;
const open = async () => { use(await Line.to(isUi)); bar = ui; await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false }); await until(() => ui.run(`document.querySelectorAll('.list [data-sort]').length === 3`), 'the apps'); };
const me = (f, what) => saved((x) => f(x.me), what);
/** “Stop” alone would also be the stopwatch */
const halt = () => ui.run(`[...document.querySelectorAll('.ck-in button')].find((b) => b.textContent === 'Stop').click()`);
const pill = () => bar.run(`document.querySelector('.pill')?.textContent ?? ''`);
const palette = async (what) => { await click('Go to, find or do anything'); await until(() => ui.run(`document.activeElement?.getAttribute('role') === 'combobox'`), 'the field'); await ui.type(what); };
await start();
await open();

await step('a timer starts with one click, stops, goes on, and gets longer', async () => {
  const main = ui;
  await click('Clock');
  use(await small('clock'));
  await click('Timer');
  await until(() => ui.run(`document.querySelectorAll('.lengths button').length === 9`), 'the usual lengths');
  await ui.shot('timer-ask');
  await click('1 hour');
  await until(async () => /^(1:00:00|59:\d\d|5\d:\d\d)$/.test(await pill()), 'an hour in the bar');
  await saved((x) => x.kit.count?.total === 3_600_000 && x.kit.count.ends, 'it is kept');
  await click('Pause');
  await saved((x) => x.kit.count.ends === null, 'it stands still');
  await ui.shot('timer-on');
  await click('5 more minutes');
  await saved((x) => x.kit.count.total === 3_900_000, 'five more');
  await halt();
  await saved((x) => !x.kit.count, 'it is gone');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'How long?' || document.querySelectorAll('.lengths button').length === 9`), 'the question again');
  await ui.run(`document.querySelector('.own_ input').focus()`);
  await ui.type('1h 20m');
  await until(async () => (await ui.run('document.body.innerText')).includes('1 hour 20 minutes, until'), 'what it means');
  await ui.key('Escape', 'Escape', 27);
  await sunk('clock');
  use(main);
});
await step('⌘K starts one too. It rings, and says what it was for', async () => {
  await ui.run(`window.rang = 0; dockyard.onRing(() => { window.rang++; }); dockyard.act('rules', { sound: 'none' })`);
  await palette('timer 8 min tea');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('Start a timer of 8 minutes, tea')`), 'the line');
  await ui.key('Enter', 'Enter', 13);
  await saved((x) => x.kit.count?.name === 'tea', 'the timer'); // eight minutes are 3.2 seconds here
  await until(async () => (await pill()) === 'Time’s up', 'its end');
  await until(() => ui.run('window.rang >= 1'), 'the sound');
  await ui.shot('timer-over');
  const main = ui;
  await click('Timer, tea');
  use(await small('clock'));
  await click('Done');
  await ui.key('Escape', 'Escape', 27);
  await sunk('clock');
  use(main);
  await saved((x) => !x.kit.count, 'it is put away');
});
await step('it goes on after Dockyard was closed', async () => {
  await ui.run(`dockyard.act('count', 'start', 86400000, 'long')`);
  await saved((x) => x.kit.count?.name === 'long', 'the timer');
  await stop();
  await start();
  await open();
  await until(async () => /^\d+:\d\d:\d\d$/.test(await pill()), 'the same one');
  await ui.run(`dockyard.act('count', 'stop')`);
});
await step('Home offers to dress up on a holiday, once', async () => {
  await on('2027-02-14T15:20:30');
  await click('Home');
  await until(async () => (await text()).includes('Valentine’s Day is here.'), 'the question');
  assert.equal(await ui.run(`document.querySelectorAll('.drift').length`), 0, 'nothing by itself');
  await ui.shot('home-ask');
  await click('Only this one');
  await me((m) => m.seasons.asked && m.seasons.on.join() === 'valentine', 'the choice');
  await until(() => ui.run(`document.querySelector('.drift')?.dataset.season === 'valentine' && document.querySelector('.home h1').textContent.startsWith('Happy Valentine’s Day, Ada')`), 'the hearts');
  assert.ok(!(await text()).includes('is here.'));
  await until(() => ui.run(`(() => { const c = document.querySelector('.drift'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x > 0); })()`), 'something is drawn');
  await wait(600);
  await ui.shot('home-valentine');
});
await step('the clock looks as somebody wants it, with a date, a mantra, and how much is over', async () => {
  await click('Change Home');
  await click('How much of the day');
  await click('Words');
  await until(() => ui.run(`Boolean(document.querySelector('#me-mantra'))`), 'the field');
  await ui.run(`document.querySelector('#me-mantra').focus()`);
  await ui.type('One thing at a time');
  await click('Clock');
  await me((m) => m.mantra === 'One thing at a time', 'the mantra');
  await until(() => ui.run(`document.querySelectorAll('.looks_ button').length === 8`), 'four kinds, and four letters');
  await ui.shot('home-panel-clock');
  await click('12 hours');
  await click('AM and PM');
  await click('Seconds');
  await click('Grows');
  await until(() => ui.run(`getComputedStyle(document.querySelector('.watch_ .colon_')).animationName === 'grows_'`), 'a : that breathes');
  await click('Fades');
  await until(() => ui.run(`/^3:20:?:?\\d\\dPM$/.test(document.querySelector('.watch_ time').textContent)`), 'half past three, with its seconds');
  await ui.run(`(() => { const s = document.querySelector('#me-date'); s.value = 'week'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(async () => (await text()).includes('Sunday, week 6, day 45'), 'the date');
  assert.deepEqual(await ui.run(`[...document.querySelectorAll('.spans b')].map((x) => x.textContent)`), ['63%', '94%', '48%', '12%']);
  await ui.key('Escape', 'Escape', 27);
  await wait(300);
  await ui.shot('home-digital');
  await click('Change Home');
  await click('Clock');
  await click('Percent');
  await until(() => ui.run(`document.querySelector('.watch_ time').textContent.startsWith('63.9%')`), 'the percentage');
  await ui.shot('home-percent');
  await click('Ring');
  await until(() => ui.run(`document.querySelector('.watch_ .part_ time').textContent.startsWith('63.9%')`), 'the ring');
  await click('Circle');
  await until(() => ui.run(`Boolean(document.querySelector('.watch_ .part_')) && !document.querySelector('.watch_ time') && document.querySelector('.watch_ .part_').getAttribute('aria-label').startsWith('63')`), 'only the circle');
  await wait(900);
  await ui.shot('home-circle');
  await click('In words');
  await until(() => ui.run(`document.querySelector('.watch_ time').textContent === 'twenty past three'`), 'the words');
  await ui.key('Escape', 'Escape', 27);
  await wait(300);
  await ui.shot('home-words');
  await click('Change Home');
  await click('Clock');
  await click('Analogue');
  for (const dial of ['Numbers', 'Roman', 'Station', 'Dots', 'Bold', 'Simple']) {
    await click(dial);
    await until(() => ui.run(`Boolean(document.querySelector('.watch_ .face_.${dial.toLowerCase()} .sec_'))`), dial);
  }
  await ui.shot('home-panel-dials');
  await click('Glides');
  await until(() => ui.run(`(() => { const s = document.querySelector('.watch_ .sec_.glide_'); if (!s) return false; const now = new Date(); const m = new DOMMatrix(getComputedStyle(s).transform); const at = ((Math.atan2(m.b, m.a) * 30) / Math.PI + 60) % 60; const by = Math.abs(at - now.getSeconds() - now.getMilliseconds() / 1000); return Math.min(by, 60 - by) < 0.5; })()`), 'a hand that glides, at the right time');
  await click('Station');
  await me((m) => m.clock.kind === 'analogue' && m.clock.dial === 'station' && m.clock.ampm && m.clock.colon === 'fade' && m.clock.sweep === 'glide' && m.clock.part === 'circle' && m.clock.date === 'week', 'all of it');
  await ui.key('Escape', 'Escape', 27);
  await wait(300);
  await ui.shot('home-analogue');
  await click('Timer of Home');
  await click('30 min');
  await saved((x) => x.kit.count?.total === 1_800_000, 'a timer from Home');
  await until(() => ui.run(`Boolean(document.querySelector('.count_card .dial'))`), 'its dial');
  await wait(400);
  await ui.shot('home-timer');
  await ui.run(`dockyard.act('count', 'stop')`);
  await until(() => ui.run(`Boolean(document.querySelector('.count_card .lengths'))`), 'the question again');
  await ui.shot('home-timer-ask');
  await ui.key('Escape', 'Escape', 27);
});
await step('every holiday can be seen first, and all of them chosen', async () => {
  await click('Change Home');
  await click('Holidays');
  await until(() => ui.run(`document.querySelectorAll('.season_').length === 13`), 'the list');
  await ui.shot('home-panel-days');
  for (const [name, id] of [['New Year', 'newyear'], ['Lunar New Year', 'lunar'], ['Women', 'women'], ['Good Friday', 'friday'], ['Workers', 'workers'], ['Human Rights', 'rights'], ['Easter', 'easter'], ['Eid', 'eid'], ['Earth', 'earth'], ['Halloween', 'halloween'], ['Hanukkah', 'hanukkah'], ['Christmas', 'christmas']]) {
    await click(`See ${name}`);
    await until(() => ui.run(`document.querySelector('.drift')?.dataset.season === '${id}'`), name);
    if (process.env.SHOTS) { await wait(500); await ui.shot(`season-${id}`); }
  }
  await click('All of them');
  await me((m) => m.seasons.on.length === 13, 'all');
  await click('None');
  await me((m) => m.seasons.on.length === 0, 'none');
  await ui.key('Escape', 'Escape', 27);
});
await step('the page about Dockyard says what it does and how, and opens what it speaks of', async () => {
  await prefs('Help and updates', 'About Dockyard and MLabs');
  await until(() => ui.run(`document.querySelectorAll('.about .can_').length > 25`), 'what it does');
  assert.equal(await ui.run(`document.querySelector('.about').scrollTop`), 0, 'it begins at the top');
  await ui.shot('about');
  await ui.run(`document.querySelector('.about').scrollTop = 900`);
  await wait(200);
  await ui.shot('about-2');
  await ui.run(`document.querySelector('.about').scrollTop = 0`);
  await click('How to');
  await until(() => ui.run(`document.querySelector('.places_ .on').textContent === 'How to'`), 'the how-tos');
  await ui.run(`[...document.querySelectorAll('.fold_ summary')].find((x) => x.textContent === 'Set a timer').click()`);
  await until(() => ui.run(`[...document.querySelectorAll('.fold_')].some((x) => x.open && x.querySelectorAll('kbd').length >= 4)`), 'its steps, with the keys');
  await wait(400);
  await ui.shot('about-howto');
  await ui.run(`document.querySelector('.seek_').focus()`);
  await ui.type('passkeys');
  await until(() => ui.run(`document.querySelectorAll('.fold_[open]').length === 1 && document.querySelector('.fold_[open]').textContent.includes('Touch ID')`), 'the answer');
  await ui.run(`(() => { const i = document.querySelector('.seek_'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('Shortcuts');
  await wait(700);
  await ui.shot('about-keys');
  await click('What it does');
  await wait(500);
  await ui.run(`[...document.querySelectorAll('.can_')].find((x) => x.textContent.startsWith('Timer')).click()`);
  const timer = await small('clock');
  await until(() => timer.run(`Boolean(document.querySelector('.lengths'))`), 'the timer');
  await timer.key('Escape', 'Escape', 27);
  await sunk('clock');
  await click('Done');
  await until(() => ui.run(`!document.querySelector('.about')`), 'an end of it');
});
one.close();
two.close();
await finish();
