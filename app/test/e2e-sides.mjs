// Where the apps and the tabs are, and how they share the room: node test/e2e-sides.mjs <program> [dist]
import assert from 'node:assert/strict';
import { Line, begin, click, finish, isUi, saved, site, start, state, step, ui, until, use, usual } from './drive.mjs';

const one = await site('One');
const s = usual(one, one);
const [first, second] = s.profiles[0].workspaces;
const app = (n) => ({ ...first.apps[0], id: `manyapp${String(n).padStart(2, '0')}`, name: `App ${n}`, label: '' });
first.apps = Array.from({ length: 24 }, (_, i) => app(i + 1));
first.open = 'manyapp01';
second.apps = [app(51), app(52)];
second.open = 'manyapp51';
const tabs = (of, n) => Array.from({ length: n }, (_, i) => ({ id: `tab${of}page${String(i).padStart(2, '0')}`, url: `${one.url}?${of}${i}`, name: `Page ${i + 1} of the news of today`, login: 'login001', at: Date.now() }));
s.tabs = { [first.id]: tabs('a', 22), [second.id]: tabs('b', 30) };
begin(s);
await start();
use(await Line.to(isUi));
await until(() => ui.run(`document.querySelectorAll('.roll [data-sort]').length === 24`), 'the apps');
await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });

const look = () => state().profiles[0].look;
const box = (what, n = 0) => ui.run(`(() => { const r = document.querySelectorAll(${JSON.stringify(what)})[${n}]?.getBoundingClientRect(); return r && { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })()`);
const set = async (x) => { await ui.run(`dockyard.act('look', ${JSON.stringify(x)})`); await until(async () => Object.entries(x).every(([k, v]) => look()[k] === v), JSON.stringify(x)); await ui.run('new Promise((r) => setTimeout(r, 0)).then(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 300); }))'); };
const ends = ['[aria-label="Home"].app', '[aria-label="Add an app"]', '[aria-label="Open a page"].page_new'];
const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
const apart = (a, b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
/** The buttons at the ends are all there, also after both lists have scrolled to their end */
const fixed = async (all = true) => {
  const at = async () => Promise.all(ends.map((x) => box(x)));
  const before = await at();
  const navs = await Promise.all([box('nav.apps', 0), box('nav.apps', 1)]);
  for (const [i, r] of before.entries()) assert.ok(r.width > 20 && r.height > 20 && navs.some((n) => n && inside(r, n)), `${ends[i]} at ${JSON.stringify(r)}`);
  const went = await ui.run(`[...document.querySelectorAll('.roll')].map((x) => { x.scrollTo(99999, 99999); const n = x.scrollTop + x.scrollLeft; const last = x.lastElementChild.getBoundingClientRect(), b = x.getBoundingClientRect(); return [n, last.right <= b.right + 1 && last.bottom <= b.bottom + 1]; })`);
  assert.ok(went.every(([n, seen]) => (n > 0 || !all) && seen), `both scroll to their last one: ${JSON.stringify(went)}`);
  assert.deepEqual(await at(), before, 'and the ends stay');
  await ui.run(`document.querySelectorAll('.roll').forEach((x) => x.scrollTo(0, 0))`);
};
/** No list lies over the page or over the other list */
const free = async () => {
  const all = [await box('nav.apps', 0), await box('nav.apps', 1), await box('[data-page]')].filter(Boolean);
  assert.ok(all.at(-1).width > 300 && all.at(-1).height > 300, 'there is room for the page');
  for (const a of all) for (const b of all) assert.ok(a === b || apart(a, b), JSON.stringify(all));
};

await step('with too many of both they get the same room, and the ends stay', async () => {
  for (const list of ['left', 'right', 'top', 'bottom']) {
    await set({ list });
    const [a, t] = [await box('.roll', 0), await box('.roll', 1)];
    const way = list === 'left' || list === 'right' ? 'height' : 'width';
    assert.ok(Math.abs(a[way] - t[way]) <= 2 && a[way] > 180, `${list}: ${a[way]} and ${t[way]}`);
    await fixed();
    await free();
    await ui.shot(`sides-${list}`);
  }
});
await step('tabs on top are as wide as in a browser', async () => {
  await set({ list: 'top' });
  const r = await box('.app.page');
  assert.ok(r.width >= 160, `${r.width}`);
  assert.ok(await ui.run(`document.querySelector('.app.page .name').clientWidth`) >= 90, 'with room for a name');
});
await step('what one doesn’t need goes to the other', async () => {
  await ui.run(`dockyard.act('openWorkspace', '${second.id}')`);
  await until(() => ui.run(`document.querySelectorAll('.roll [data-sort]').length === 2`), 'the other workspace');
  for (const [list, way] of [['left', 'height'], ['bottom', 'width']]) {
    await set({ list });
    const [a, t] = [await box('.roll', 0), await box('.roll', 1)];
    assert.ok(await ui.run(`(() => { const x = document.querySelector('.roll'); return x.scrollHeight <= x.clientHeight && x.scrollWidth <= x.clientWidth; })()`), 'the apps are all there');
    assert.ok(t[way] > a[way] * 1.5, `${list}: ${a[way]} and ${t[way]}`);
    await ui.shot(`borrows-${list}`);
  }
  await ui.run(`dockyard.act('openWorkspace', '${first.id}')`);
  await until(() => ui.run(`document.querySelectorAll('.roll [data-sort]').length === 24`), 'the first workspace');
});
await step('apps as icons, three in a row, over tabs with names, and the other way round', async () => {
  await set({ list: 'left' });
  await ui.run(`document.querySelector('nav.apps .grip').click()`);
  await click('Icons only', '[aria-label="The tabs"]');
  await until(async () => look().names === false, 'apps without names');
  await click('Icons and names', '[aria-label="The apps"]');
  await until(async () => look().tabNames === true, 'tabs with names');
  await ui.key('Escape', 'Escape', 27);
  const row = (of) => ui.run(`(() => { const all = [...document.querySelectorAll('${of}')]; return all.filter((x) => x.offsetTop === all[0].offsetTop).length; })()`);
  await until(async () => await row('.roll [data-sort]') === 3, 'three in a row');
  assert.equal(await row('.roll .page'), 1);
  assert.equal(await ui.run(`document.querySelectorAll('.roll [data-sort] .name').length`), 0);
  await fixed();
  await ui.shot('sides-mixed');
  await set({ names: true, tabNames: false });
  assert.equal(await row('.roll [data-sort]'), 1);
  assert.ok(await row('.roll .page') >= 3);
  await fixed(false); // as icons, all the tabs may fit
  await ui.shot('sides-mixed-other');
  await set({ names: false, tabNames: true });
});
await step('in the grid an app is dragged to another place', async () => {
  const to = await box('.roll [data-sort]', 7);
  await ui.drag('.roll [data-sort]', [to.left + to.width / 2, to.top + to.height / 2], () => ui.shot('sides-drag'));
  const order = () => state().profiles[0].workspaces[0].apps.map((x) => x.id);
  await until(async () => order().indexOf('manyapp01') === 7, 'its new place');
  assert.deepEqual(order().slice(0, 9), [2, 3, 4, 5, 6, 7, 8, 1, 9].map((n) => `manyapp0${n}`));
});
await step('the edge and the wheel know which is which', async () => {
  await ui.drag('.resize', [300, 300]);
  await saved(() => look().width === 300 && look().names === false && look().tabNames === true, 'a wider list, with the same names');
  const wheel = async (what) => { const r = await box(what); await ui.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r.left + 15, y: r.top + 15, deltaX: 0, deltaY: -100, modifiers: process.platform === 'darwin' ? 4 : 2 }); };
  const was = look().icon;
  await wheel('.roll .page');
  await saved(() => look().tabIcon === 26 && look().icon === was, 'larger tabs only');
  await wheel('.roll [data-sort]');
  await saved(() => look().icon === was + 4 && look().tabIcon === 26, 'larger apps only');
  await set({ icon: 32, tabIcon: null, width: 244 });
});
await step('tabs can have any other side', async () => {
  const sides = ['left', 'right', 'top', 'bottom'];
  await set({ names: true }); // only as icons, all of them may fit
  for (const list of sides) for (const tabsAt of sides.filter((x) => x !== list)) {
    await set({ list, tabsAt: null });
    await set({ tabsAt });
    const [a, t] = [await box('nav.apps', 0), await box('nav.apps', 1)];
    assert.ok(a && t, 'two lists');
    assert.ok(await ui.run(`document.querySelectorAll('nav.apps')[1].matches('.${tabsAt}.of-tabs') && document.querySelectorAll('nav.apps')[0].matches('.${list}.of-apps')`), `${list} and ${tabsAt}`);
    await fixed();
    await free();
    if (['left top', 'left right', 'top left', 'bottom top'].includes(`${list} ${tabsAt}`)) await ui.shot(`apart-${list}-${tabsAt}`);
  }
});
await step('a small window still has all of it', async () => {
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 520, deviceScaleFactor: 1, mobile: false });
  for (const x of [{ list: 'bottom', tabsAt: null }, { list: 'left', tabsAt: null }, { list: 'left', tabsAt: 'top' }]) {
    await set(x);
    await fixed();
    await free();
    await ui.shot(`small-${x.list}-${x.tabsAt ?? 'together'}`);
  }
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
});
await step('they are dragged there by their dots, and back to the apps', async () => {
  await set({ list: 'left', tabsAt: 'top', names: true, tabNames: null });
  await ui.drag('.of-tabs .grip', [1410, 430]);
  await saved(() => look().tabsAt === 'right' && look().list === 'left', 'the right side');
  await ui.drag('.of-tabs .resize', [1140, 430]);
  await saved(() => look().tabWidth === 300 && look().width === 244, 'their own width');
  await ui.drag('.of-tabs .grip', [20, 430]);
  await saved(() => look().tabsAt === null, 'with the apps');
  await until(async () => !(await box('nav.apps', 1)), 'one list');
});
await step('the page stays as it is while the lists move, and all goes back', async () => {
  await ui.run(`(document.querySelector('[data-page]').mine = true)`);
  await set({ tabsAt: 'bottom' });
  await set({ tabsAt: null });
  assert.ok(await ui.run(`document.querySelector('[data-page]').mine`), 'the same one');
  await set({ tabsAt: 'right', hidden: true });
  assert.equal(await box('nav.apps'), undefined, 'both are put away');
  await set({ hidden: false });
  await ui.run(`document.querySelector('.of-tabs .grip').click()`);
  await until(() => ui.run(`Boolean(document.querySelector('.panel #tab-size'))`), 'the panel');
  await ui.shot('sides-panel');
  await click('Back to how it was at first');
  await saved(() => look().tabsAt === null && look().tabNames === null && look().tabWidth === null && look().list === 'left', 'the usual');
});
one.close();
await finish();
