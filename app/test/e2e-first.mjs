// The first steps of somebody new: node test/e2e-first.mjs <the program>
import assert from 'node:assert/strict';
import { click, finish, isUi, Line, saved, start, state, step, stop, text, ui, until, use, wait } from './drive.mjs';

await start();
use(await Line.to(isUi));
const says = (what) => until(async () => (await text()).includes(what), what);
/** Everything has moved to its place */
const calm = () => wait(1500);
const room = () => ui.run(`(() => { const m = document.querySelector('.first main'); return [m.scrollHeight - m.clientHeight, m.scrollWidth - m.clientWidth, innerWidth, innerHeight]; })()`);
/** In this window, and in the one that a small laptop leaves */
const fits = async (name) => {
  const [y, x, ...size] = await room();
  assert.ok(y <= 1 && x <= 1, `it fits in ${size}: ${[x, y]} too many`);
  for (const [width, height] of [[1280, 800], [1024, 768], [922, 648]]) {
    await ui.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await wait(300);
    const now = await room();
    assert.ok(now[0] <= 1 && now[1] <= 1, `it fits in a small window: ${now} too many`);
  }
  await ui.shot(`${name}-small`);
  await ui.send('Emulation.clearDeviceMetricsOverride');
};
await step('somebody new is asked for a name, colours, places and tools, and each is there at once', async () => {
  await says('Hello, and welcome to Dockyard');
  await calm(); await ui.shot('first-1'); await fits('first-1');
  await click('Let’s go');
  await until(() => ui.run(`document.activeElement?.id === 'first-name'`), 'the field for the name');
  await ui.type('Ada');
  await calm(); await ui.shot('first-2'); await fits('first-2');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await saved((s) => s.me.name === 'Ada' && s.me.asked, 'the name');
  await says('Pick a colour, Ada');
  await click('Lagos dusk');
  await click('Dark');
  await click('Right');
  await saved((s) => s.profiles[0].look.blend?.from === '#5b2a86' && s.profiles[0].look.mode === 'dark' && s.profiles[0].look.list === 'right', 'the look');
  await calm(); await ui.shot('first-3'); await fits('first-3');
  await click('First light');
  await click('Light');
  await calm(); await ui.shot('first-3-light');
  await click('Lagos dusk');
  await click('I like it');
  await until(() => ui.run(`document.activeElement?.id === 'first-profile'`), 'the profile');
  await click('Work');
  await click('Every day');
  await calm(); await ui.shot('first-4'); await fits('first-4');
  await click('Sounds good');
  await saved((s) => s.profiles[0].name === 'Work' && s.profiles[0].workspaces[0].name === 'Every day', 'the names');
  await click('Games');
  await saved((s) => s.off.join() === 'games', 'no games');
  await calm(); await ui.shot('first-5'); await fits('first-5');
  await click('Back');
  assert.equal(await ui.run(`document.querySelector('#first-profile').value`), 'Work');
  await click('Sounds good');
  await click('That’s my kit');
  await says('Would you like fewer ads?');
  await calm(); await ui.shot('first-5a'); await fits('first-5a');
  assert.equal(state().ads.on, false);
  await click('Yes, block them');
  await saved((s) => s.ads.on, 'no ads');
  await says('Take it with you');
  await calm(); await ui.shot('first-5b'); await fits('first-5b');
  await click('Maybe later');
  await says('Shall Dockyard keep your passwords?');
  await calm(); await ui.shot('first-5c'); await fits('first-5c');
  await click('Set it up');
  await says('Keep your passwords here');
  await calm(); await ui.shot('first-5d');
  await click('Begin');
  await says('One password for all the others');
  await ui.run(`document.querySelector('#s-one').focus()`);
  await ui.type('four words in a row');
  await ui.run(`document.querySelector('#s-two').focus()`);
  await ui.type('four words in a row');
  await click('Lock them with it');
  await says('Keep your recovery key');
  assert.ok(!(await text()).includes('Skip this'), 'the key can’t be passed by');
  await click('Copy');
  await click('I’ve kept it safe');
  await says('It’s all yours, Ada');
  assert.equal(state().welcomed, false);
  await calm(); await ui.shot('first-6');
  await click('Choose my apps');
  await says('What do you open every day, Ada?');
  await saved((s) => s.welcomed, 'that they were welcomed');
  await ui.shot('first-7');
});
await step('a tool that was put away is nowhere, and comes back', async () => {
  const names = () => ui.run(`[...document.querySelectorAll('.pins button')].map((b) => b.getAttribute('aria-label')).join()`);
  assert.ok(!(await names()).includes('Games') && (await names()).includes('Notes'), await names());
  await click('More');
  await until(() => ui.run(`Boolean(document.querySelector('.panel .hit'))`), 'the menu');
  assert.ok(!(await ui.run(`document.querySelector('.panel').innerText`)).includes('Games'));
  await click('Top bar and tools');
  await click('Games');
  await saved((s) => s.off.length === 0, 'the games again');
  await until(async () => (await names()).includes('Games'), 'its button');
  await ui.key('Escape', 'Escape', 27);
});
await step('nobody is asked twice, and it can be skipped', async () => {
  await wait(500);
  await stop();
  await start();
  use(await Line.to(isUi));
  await says('What do you open every day, Ada?');
});
await finish();
