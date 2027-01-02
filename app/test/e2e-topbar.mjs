// How the workspaces and the tools share the top bar: node test/e2e-topbar.mjs <Electron itself> dist
// (it gives the window other sizes from inside, and the finished app lets no debugger in)
import assert from 'node:assert/strict';
import { begin, click, deep, finish, isUi, Line, site, start, state, step, ui, until, use, usual } from './drive.mjs';

if (!process.argv[3]) {
  console.log('This is the finished app, so this was skipped\nAll good');
  process.exit(0);
}
const [one, two] = await Promise.all([site('One'), site('Two')]);
const MANY = ['home', 'clock', 'tasks', 'jots', 'later', 'typing', 'games', 'notifications', 'layout', 'theme', 'calc', 'convert', 'qr', 'calendar', 'contacts', 'docs', 'files', 'downloads', 'api', 'pdf', 'bills', 'money', 'pass'];
const s = usual(one, two);
const p = s.profiles[0];
const names = ['Studio', 'Accounts', 'Customers', 'Reading', 'Side project', 'Travel', 'Family', 'The long name of a workspace here'];
p.workspaces.push(...names.map((name, i) => ({ id: `spacemore${i}`, name, apps: [] })));
p.look.pins = ['clock', 'tasks', 'jots'];
begin(s);
await start({}, ['--inspect=0']);
use(await Line.to(isUi));
await ui.ready();

const size = async (width) => {
  await deep(`(electron.BaseWindow.getAllWindows()[0].setContentSize(${width}, 700), true)`);
  await until(async () => Math.abs((await ui.run('innerWidth')) - width) < 2, `a window of ${width}`);
};
/** Where everything is, once it stands still */
const look = async () => {
  const now = () => ui.run(`(() => {
    const r = (q) => { const x = document.querySelector(q)?.getBoundingClientRect(); return x && { from: Math.round(x.left), to: Math.round(x.right) }; };
    const all = [...document.querySelectorAll('header [data-workspace]')];
    return { width: innerWidth, search: r('header .search'), nav: r('header .tabs'), tools: r('header .tools_'), dots: r('header [aria-label="More"]'), last: r('header .tabs > button:last-of-type'), first: r('header .pins'), names: all.map((x) => x.innerText.trim().split('\\n')[0]), on: document.querySelector('header .tab.on')?.innerText.trim().split('\\n')[0], rest: document.querySelector('header .rest-w')?.innerText ?? '', pins: document.querySelectorAll('header .pins .icon').length, over: document.querySelector('header').scrollWidth - document.querySelector('header').clientWidth };
  })()`);
  let was = '';
  await until(async () => { const x = JSON.stringify(await now()); const same = x === was; was = x; return same; }, 'a bar that stands still');
  return JSON.parse(was);
};
/** True of every bar: nothing lies over something else, and there is room beside the search to hold the window */
const sound = (x) => {
  assert.ok(x.last.to <= x.nav.to + 1, `the workspaces end before the search: ${JSON.stringify(x)}`);
  const gap = x.width < 1000 ? 13 : 20;
  assert.ok(x.search.from - x.last.to >= gap, `room on the left: ${JSON.stringify(x)}`);
  assert.ok(x.first.from - x.search.to >= gap, `room on the right: ${JSON.stringify(x)}`);
  assert.ok(x.dots.to <= x.width && x.over <= 0, `all is in the window: ${JSON.stringify(x)}`);
};
const pins = async (all) => { await ui.run(`dockyard.act('look', { pins: ${JSON.stringify(all)} })`); await until(async () => state().profiles[0].look.pins.join() === all.flatMap((x) => (x === 'clock' ? ['timer', 'count'] : [x])).join(), 'the tools are kept').catch((e) => { throw new Error(`${e.message}: ${state().profiles[0].look.pins}`); }); };

await step('many workspaces and a few tools: the workspaces take what the tools leave', async () => {
  await size(1300);
  const x = await look();
  sound(x);
  assert.equal(x.pins, 3);
  assert.ok(x.names.length >= 4, `${x.names.length} workspaces`);
  assert.ok(x.search.from - x.nav.from > x.dots.to - x.search.to, 'the workspaces have more of it');
  await ui.shot('topbar-spaces');
});
await step('many of both: each side is as long as the other, and the rest is one click away', async () => {
  await pins(MANY);
  const x = await look();
  sound(x);
  const [left, right] = [x.search.from - x.nav.from, x.dots.to - x.search.to];
  assert.ok(Math.abs(left - right) < 50, `${left} and ${right}`);
  assert.equal(x.names[0], 'Main');
  assert.equal(x.rest, `+${10 - x.names.length}`);
  assert.ok(x.pins >= 4 && x.pins < MANY.length);
  await ui.shot('topbar-both');
  await click('More');
  await until(() => ui.run(`document.querySelectorAll('[aria-label="No room in the bar"] button').length === ${MANY.length - x.pins}`), 'the others under the dots');
  await ui.shot('topbar-dots');
  await ui.key('Escape', 'Escape', 27);
});
await step('one that had no room is opened, and is in sight while one is in it', async () => {
  await click(`${10 - (await look()).names.length} more workspaces`);
  await ui.shot('topbar-more');
  await click('Family');
  await until(async () => (await look()).on === 'Family', 'it is in the bar');
  const x = await look();
  sound(x);
  assert.ok(!x.names.includes('The long name of a workspace here'));
});
await step('in a narrow window the search is its icon, and nothing lies over something else', async () => {
  for (const width of [999, 720, 560]) {
    await size(width);
    const x = await look();
    sound(x);
    assert.ok(x.search.to - x.search.from < 60);
    assert.ok(x.names.includes(x.on), 'the one they are in');
    assert.ok(x.pins >= 2);
    await ui.shot(`topbar-${width}`);
  }
});
await step('a few workspaces and many tools: the tools take what the workspaces leave', async () => {
  await size(1300);
  const before = (await look()).pins;
  for (const w of p.workspaces.slice(2)) await ui.run(`dockyard.act('removeWorkspace', ${JSON.stringify(w.id)})`);
  await until(async () => state().profiles[0].workspaces.length === 2, 'two are left');
  const x = await look();
  sound(x);
  assert.deepEqual([x.names, x.rest], [['Main', 'Talk'], '']);
  assert.ok(x.pins > before, `${x.pins} and ${before}`);
  assert.ok(x.dots.to - x.search.to > x.search.from - x.nav.from);
  await ui.shot('topbar-tools');
  await pins(['clock', 'tasks', 'jots']);
  const y = await look();
  sound(y);
  assert.ok(Math.abs((y.search.from - y.nav.from) - (y.dots.to - y.search.to)) < 50, 'with few of both, the search is in the middle');
  await ui.shot('topbar-few');
});
one.close();
two.close();
await finish();
