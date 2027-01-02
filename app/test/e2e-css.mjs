// The CSS of an app: as it is typed, on each page, turned off, and not shared: node test/e2e-css.mjs <the program>
import assert from 'node:assert/strict';
import { apps, at, begin, click, finish, isUi, Line, saved, site, small, start, state, step, stop, sunk, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = [await site('One'), await site('Two')];
begin(usual(one, two));
await start();
let main;
const open = async () => { main = await Line.to(isUi); use(main); await main.ready(); await main.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false }); };
await open();
const color = async () => { const l = await Line.to(at(one.url)); return l.run(`getComputedStyle(document.querySelector('h1')).color`); };
const RED = 'rgb(255, 0, 0)';
const palette = async (words) => { await click('Go to, find or do anything'); await until(() => ui.run(`Boolean(document.activeElement?.matches('input'))`), 'the palette'); await ui.type(words); };
const first = () => apps(state())[0];

await step('the page changes while it is typed', async () => {
  await until(async () => (await color()) === 'rgb(0, 0, 0)', 'the page');
  await palette('write css');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('Write CSS for this app')`), 'the line');
  await ui.key('Enter', 'Enter', 13);
  const pane = await small('css');
  await until(() => pane.run(`document.activeElement?.matches('textarea')`), 'the field');
  await pane.type('h1 { color: rgb(255, 0, 0)');
  await until(async () => (await pane.run('document.body.innerText')).includes('A } is missing'), 'what is wrong');
  await pane.type('; }');
  await until(async () => (await color()) === RED, 'a red page');
  await until(async () => (await pane.run('document.body.innerText')).includes('1 rule, on every page'), 'what it is');
  await pane.shot('css-pane');
  await saved(() => first().css === 'h1 { color: rgb(255, 0, 0); }', 'the CSS');
  await pane.key('Escape', 'Escape', 27);
  await sunk('css');
});
await step('it is there after a reload, on another page, and after a restart', async () => {
  await ui.run(`dockyard.act('reload', ${JSON.stringify(first().id)})`);
  await until(async () => (await color()) === RED, 'the same page again');
  const l = await Line.to(at(one.url));
  await l.run(`(setTimeout(() => { location.href = '/other'; }), true)`);
  await until(async () => { const x = await Line.to(at(`${one.url}other`)); return (await x.run(`getComputedStyle(document.querySelector('h1')).color`)) === RED; }, 'another page');
  await stop();
  await start();
  await open();
  await until(async () => (await color()) === RED, 'after a restart');
});
await step('⌘K turns it off without losing it, and the settings of the app turn it on again', async () => {
  await palette('turn off your css');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('Turn off your CSS')`), 'the way out');
  await ui.key('Enter', 'Enter', 13);
  await until(async () => (await color()) === 'rgb(0, 0, 0)', 'the page as it was');
  assert.equal(first().css, 'h1 { color: rgb(255, 0, 0); }');
  await ui.run(`(() => { const r = document.querySelector('[data-sort="${first().id}"]').getBoundingClientRect(); document.elementFromPoint(r.x + 30, r.y + 12).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 30, clientY: r.y + 12 })); })()`);
  await until(async () => (await text()).includes('Use your CSS again'), 'the menu of the app');
  await ui.shot('css-menu');
  await click('Settings');
  await until(() => ui.run(`Boolean(document.querySelector('[aria-label="Your CSS"] .switch'))`), 'the switch');
  await ui.shot('css-settings');
  await ui.run(`document.querySelector('[aria-label="Your CSS"] .switch').click()`);
  await until(async () => (await color()) === RED, 'a red page');
});
await step('it isn’t in a workspace that is shared', async () => {
  const file = await ui.run(`dockyard.act('share', ${JSON.stringify(state().profiles[0].workspaces[0].id)}, [])`);
  const { readFileSync } = await import('node:fs');
  assert.ok(!readFileSync(file, 'utf8').includes('255, 0, 0'));
});
one.close();
two.close();
await finish();
