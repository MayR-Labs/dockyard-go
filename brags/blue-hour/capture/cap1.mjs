import { begin, click, isUi, Line, start, stop, ui, use, wait, text } from './drive.mjs';
import { shot } from './lib.mjs';
import { seed, day } from './seed.mjs';
const [, , , , what = 'night'] = process.argv;
const at = { night: [23, 47], dawn: [6, 42] }[what];
begin(seed({ photo: what === 'night' ? 'trails' : 'dusk', home: { aim: { text: what === 'night' ? 'Close the 40 tabs' : 'Ship it', day: day(0), done: false } } }));
await start(); use(await Line.to(isUi)); await ui.ready();
await ui.send('Page.enable'); await ui.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, d = new R(); d.setHours(${at[0]}, ${at[1]}, 20, 0); const off = d.getTime() - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off); } static now() { return R.now() + off; } }; })()` });
await ui.send('Page.reload'); await wait(1500); await ui.ready(); await click('Home'); await wait(700); await click('No, thanks').catch(() => {}); await wait(900);
console.log((await text()).replace(/\s+/g, ' ').slice(-260)); console.log(await ui.run(`document.querySelectorAll('.list .app, .list [data-sort]')[2].outerHTML.slice(0, 700)`));
await shot(ui, 'home-' + what, 860, 900); await shot(ui, 'wide-' + what, 1280, 800);
if (what === 'night') { // Close up: the list, with everybody awake, and asleep
  const clip = async (name) => { const r = await ui.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 48, width: 240, height: 700, scale: 2 } }); (await import('node:fs')).writeFileSync(`shots/${name}.png`, Buffer.from(r.result.data, 'base64')); };
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 860, height: 1080, deviceScaleFactor: 3, mobile: false }); await wait(500); await clip('list-asleep');
  console.log(await ui.run(`[...document.querySelectorAll('.list .app')][3].outerHTML.replace(/src="data[^"]+"/g, '').slice(300, 1200)`));
  await ui.run(`document.querySelectorAll('.list .asleep').forEach((x) => x.classList.remove('asleep')); document.querySelectorAll('.list .app svg').forEach((x) => { if (!x.closest('.goes-home') && !x.closest('.worn')) x.style.visibility = 'hidden'; }); true`); await wait(200); await clip('list-awake'); }
await stop(); process.exit(0);
