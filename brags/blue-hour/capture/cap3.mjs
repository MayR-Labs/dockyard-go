import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { at, begin, click, give, home, isUi, Line, start, stop, targets, text, ui, until, use, wait } from './drive.mjs';
import { shot } from './lib.mjs';
import { seed } from './seed.mjs';
const { PDFDocument, StandardFonts, rgb } = createRequire(new URL('../../../app/package.json', import.meta.url))('@cantoo/pdf-lib');
const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.TimesRoman), b = await d.embedFont(StandardFonts.TimesRomanBold);
const words = `This agreement is made between Harbour Studio and Ada Obi for the design of a website, a brand mark and everything that goes with them.
The work begins on 4 January 2027 and is handed over on 26 February 2027. Two rounds of changes are part of the price. More than that is agreed in writing first.
The price is 1,850,000 naira. Half of it is paid before the work begins, and the other half when it is handed over.
Everything that is made belongs to Ada Obi once it is paid in full. The studio may show it among its own work.
Either side may end this agreement with two weeks' notice. What is finished by then is paid for, and given over.
If something goes wrong, both will talk about it first, over coffee, before anybody writes a letter.`.split('\n');
for (let n = 0; n < 2; n++) { const p = d.addPage([595, 842]); let y = 740; p.drawText(n ? 'Schedule of work' : 'Design agreement', { x: 64, y, size: 27, font: b, color: rgb(.08, .1, .12) }); y -= 46; for (const para of words.slice(0, 3 + n)) { let l = ''; for (const w of para.split(' ')) { if (f.widthOfTextAtSize(l + ' ' + w, 12.5) > 462) { p.drawText(l.trim(), { x: 64, y, size: 12.5, font: f, color: rgb(.15, .17, .2) }); y -= 19; l = w; } else l += ' ' + w; } p.drawText(l.trim(), { x: 64, y, size: 12.5, font: f, color: rgb(.15, .17, .2) }); y -= 33; } p.drawLine({ start: { x: 186, y: 392 }, end: { x: 410, y: 392 }, thickness: .8 }); p.drawText('Signed, Ada Obi', { x: 186, y: 374, size: 11, font: f }); }
const paper = path.join(home, 'Agreement.pdf'); fs.writeFileSync(paper, await d.save());
const sites = (app) => [app('Wikipedia', 'https://en.wikipedia.org/wiki/Lighthouse'), app('OpenStreetMap', 'https://www.openstreetmap.org/#map=14/6.4480/3.4050'), app('Excalidraw', 'https://excalidraw.com/'), app('GitHub', 'https://github.com/MayR-Labs/dockyard-go'), app('Gmail', 'https://mail.google.com/'), app('Slack', 'https://app.slack.com/'), app('Figma', 'https://www.figma.com/'), app('Notion', 'https://www.notion.so/')];
const s = seed({ apps: sites, w: 1000, h: 1180 }); const w = s.profiles[0].workspaces[0]; Object.assign(w, { open: w.apps[0].id, second: w.apps[1].id, rest: [w.apps[2].id, w.apps[3].id], side: 0, ratio: 50, low: 50 });
begin(s); await start(); const main = await Line.to(isUi); use(main); await ui.ready(); await wait(1000);
const tryit = async (name, g) => { try { await g(); } catch (x) { console.log('NOT', name, x.message.slice(0, 900)); } };
if (!process.argv.includes('nosplit')) await tryit('split', async () => {
  await wait(6000);
  await shot(ui, 'split-frame', 1000, 1000);
  const at_ = await ui.run(`[...document.querySelectorAll('[data-page]')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.page, r.x, r.y, r.width, r.height]; })`);
  const t = (await targets()).filter((x) => x.url.startsWith('http')); const out = [];
  for (const x of t) { const key = ['wikipedia', 'openstreetmap', 'excalidraw', 'github'].findIndex((k) => x.url.includes(k)); if (key < 0) continue; const r = at_[['wikipedia', 'openstreetmap', 'github', 'excalidraw'].indexOf(['wikipedia', 'openstreetmap', 'excalidraw', 'github'][key])]; const l = await Line.to((y) => y.id === x.id);
    if (key === 0) await l.run(`document.querySelectorAll('#siteNotice, .cn-banner, #centralNotice, .hatnote').forEach((e) => e.remove()); true`);
    if (key === 2) { const el = (id, type, x, y, w, h, bg, more = {}) => ({ id, type, x, y, width: w, height: h, angle: 0, strokeColor: '#1e1e1e', backgroundColor: bg, fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: type === 'rectangle' ? { type: 3 } : null, seed: 7 + x + y, version: 1, versionNonce: 1, isDeleted: false, boundElements: [], updated: 1, link: null, locked: false, ...more });
      const t = (id, x, y, text, size = 20) => el(id, 'text', x, y, text.length * size * .52, size * 1.25, 'transparent', { text, originalText: text, fontSize: size, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null, lineHeight: 1.25, autoResize: true });
      const ar = (id, x, y, w, h) => el(id, 'arrow', x, y, w, h, 'transparent', { points: [[0, 0], [w, h]], lastCommittedPoint: null, startBinding: null, endBinding: null, startArrowhead: null, endArrowhead: 'arrow', roundness: { type: 2 } });
      const all = [t('t0', 92, 76, 'The launch', 32), el('a', 'rectangle', 40, 146, 122, 60, '#a5d8ff'), t('ta', 74, 163, 'Film'), ar('r1', 168, 176, 36, 0), el('b', 'rectangle', 210, 146, 122, 60, '#ffec99'), t('tb', 240, 163, 'Post it'), ar('r2', 271, 212, 0, 42), el('c', 'ellipse', 206, 262, 130, 76, '#b2f2bb'), t('tc', 236, 287, 'People'), ar('r3', 200, 300, -34, 0), el('d', 'rectangle', 40, 270, 122, 60, '#ffc9c9'), t('td', 66, 287, 'Listen'), ar('r4', 101, 264, 0, -50)];
      await l.send('Page.enable'); await l.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('excalidraw', ${JSON.stringify(JSON.stringify(all))}); localStorage.setItem('excalidraw-state', JSON.stringify({ scrollX: 0, scrollY: 0, zoom: { value: 1 }, showWelcomeScreen: false, activeTool: { type: 'selection', lastActiveTool: null, locked: false, customType: null } }))` }); await l.send('Page.reload'); await wait(4500); } await shot(l, 'pane-' + key, Math.round(r[3]), Math.round(r[4])); out.push({ key, r, url: x.url }); }
  fs.writeFileSync('shots/split.json', JSON.stringify(at_)); console.log(JSON.stringify(out));
});
if (!process.argv.includes('nopdf')) await tryit('pdf', async () => {
  use(main); await click('More'); await click('Edit a PDF'); use(await Line.to(at('dockyard-pdf:'))); await ui.ready();
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 1100, deviceScaleFactor: 3, mobile: false });
  await give('#pdf-file', 'Agreement.pdf', paper); await until(() => ui.run(`Boolean(document.querySelector('[data-sheet] canvas'))`), 'the page'); await wait(900);
  const on = (x, y) => ui.run(`(() => { const r = document.querySelector('[data-sheet]').getBoundingClientRect(); return [r.x + r.width * ${x}, r.y + r.height * ${y}]; })()`);
  const go = async (pts) => { await ui.mouse('mousePressed', ...pts[0]); for (const p of pts.slice(1)) await ui.mouse('mouseMoved', ...p); await ui.mouse('mouseReleased', ...pts.at(-1)); };
  await shot(ui, 'pdf-0');
  await click('Highlight'); await go([await on(.108, .299), await on(.3, .2995), await on(.83, .299)]);
  await click('Sign'); const pad = await until(() => ui.run(`(() => { const r = document.querySelector('.pad')?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height]; })()`), 'pad');
  const curve = (p) => { const out = []; const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 7; k++) { const t = k / 7, [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; out.push([0, 1].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t * t * t))); } out.push(p.at(-1)); return out.map(([x, y]) => [pad[0] + pad[2] * x, pad[1] + pad[3] * y]); };
  for (const st of [[[.14, .8], [.19, .62], [.26, .3], [.31, .14], [.325, .2], [.33, .45], [.345, .7], [.37, .74]], [[.17, .56], [.25, .5], [.36, .47], [.41, .52]],
    [[.47, .52], [.43, .5], [.41, .62], [.43, .72], [.47, .68], [.5, .5], [.53, .26], [.535, .14], [.52, .2], [.505, .5], [.51, .7], [.54, .7], [.58, .58], [.61, .5], [.58, .5], [.56, .62], [.58, .71], [.61, .66], [.635, .52], [.632, .68], [.66, .72], [.72, .6], [.82, .5], [.92, .44]]]) { await go(curve(st)); await wait(60); }
  await wait(200); await click('Put it on the page'); await wait(700); await shot(ui, 'pdf-1');
});
process.exit(0);
