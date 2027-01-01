// The video of a page in a small window on top: node test/e2e-pip.mjs <the program>
import assert from 'node:assert/strict';
import { apps, at, begin, click, finish, isUi, Line, site, start, state, step, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = [await site('One'), await site('Two')];
begin(usual(one, two));
await start();
use(await Line.to(isUi));
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
const page = await Line.to(at(one.url));
await page.ready();
const button = () => ui.run(`document.querySelector('[aria-label="Picture in picture"]')?.getAttribute('aria-pressed') ?? null`);
const small = () => page.run('Boolean(document.pictureInPictureElement)');
const palette = async (words) => { await click('Go to, find or do anything'); await until(() => ui.run(`Boolean(document.activeElement?.matches('input'))`), 'the palette'); await ui.type(words); };
const [first, , other] = apps(state());

await step('without a video there is no button, and the command says so', async () => {
  assert.equal(await button(), null);
  await ui.run(`dockyard.act('pip', ${JSON.stringify(first.id)})`);
  await until(async () => (await text()).includes('There is no video to take out'), 'the word');
});
await step('a video that plays has a button, which takes it out', async () => {
  // A drawing that moves, so that no file and no codec is needed
  await page.run(`(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), g = c.getContext('2d');
    setInterval(() => { g.fillStyle = 'hsl(' + (Date.now() / 20) % 360 + ' 80% 50%)'; g.fillRect(0, 0, 320, 180); }, 40);
    const v = Object.assign(document.createElement('video'), { muted: true, srcObject: c.captureStream(25) });
    v.style.cssText = 'width: 480px; height: 270px';
    document.body.append(v);
    await v.play();
  })()`);
  await until(async () => (await button()) === 'false', 'the button');
  await ui.shot('pip-button');
  await click('Picture in picture');
  await until(small, 'the small window');
  await until(async () => (await button()) === 'true', 'the button as pressed');
});
await step('it stays with another app in front, and its app isn’t put to sleep', async () => {
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(other.id)})`);
  await (await Line.to(at(two.url))).ready();
  await until(async () => (await button()) === null, 'the other app');
  await ui.run(`dockyard.act('sleepAll', ${JSON.stringify(state().profiles[0].workspaces[0].id)})`);
  await until(async () => (await text()).includes('One app stays awake'), 'the word');
  assert.ok(await small());
});
await step('⌘K puts it back in its page', async () => {
  await ui.run(`dockyard.act('openApp', ${JSON.stringify(first.id)})`);
  await until(async () => (await button()) === 'true', 'the app');
  // What it says takes the place of the button for a while
  await until(async () => !(await text()).includes('One app stays awake'), 'an end of the word', 15_000);
  await palette('put the video back');
  await until(() => ui.run(`document.querySelector('.hit.on')?.textContent.includes('Put the video back')`), 'the line');
  await ui.key('Enter', 'Enter', 13);
  await until(async () => !(await small()), 'no small window');
  await until(async () => (await button()) === 'false', 'the button');
});
one.close();
two.close();
await finish();
