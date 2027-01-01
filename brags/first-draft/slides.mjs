// Writes slides.html: the nine slides for WhatsApp Status, under each other. They use the pictures of the video.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url), A = 'composition/assets/';
const css = readFileSync(at('composition/index.html'), 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
const row = ([i, n, w, f]) => `<div class="row"><span class="i"><img src="${A}icons/${i}.webp">${f ? `<img class="f" src="${A}icons/${f}.svg">` : ''}</span><span><b>${n}</b><i>${w}</i></span></div>`;
const tool = ([i, n]) => `<div class="tool"><img src="${A}tools/${i}.svg"><span>${n}</span></div>`;
const html = readFileSync(at('composition/index.html'), 'utf8');
const pile = html.match(/<div id="pile"[^>]*>([\s\S]*?)<\/div><p/)[1].replaceAll('assets/', A), mark = html.match(/<svg id="mark"[\s\S]*?<\/svg>/)[0], sea = [...html.matchAll(/<svg class="sea"[\s\S]*?<\/svg>/g)].map((m) => m[0]).join('');
const slides = [
  ['#12557a', `<h1 style="font-size:230px">Hi 👋</h1><p class="t" style="font-size:136px">So… we built <br>a browser.</p>`],
  ['#12557a', `<p class="t">Well, it’s more <br>like a <em>workspace.</em></p><p class="u">A browser that’s actually <br>made for work.</p><img class="shot" src="${A}shots/home.png">`],
  ['#26323a', `<p class="t" style="font-size:98px">You know when you have <em>40 tabs</em> open and can’t find the one you need?</p><div class="pile">${pile}</div><p class="t">Yeah. That’s why.</p>`],
  ['#6b3a78', `<p class="t">Three Gmails. <br>Two WhatsApps.</p><p class="u">All signed in, in one window.</p><div class="list">${[['gmail', 'Gmail', 'Work'], ['gmail', 'Gmail', 'Bakery', 'bakery'], ['gmail', 'Gmail', 'Home', 'home'], ['whatsapp', 'WhatsApp', 'Work'], ['whatsapp', 'WhatsApp', 'Bakery', 'bakery']].map(row).join('')}</div><p class="u">No more “log out, log in, wait, <em>which account is this?</em>” 😭</p>`],
  ['#0f6670', `<p class="t">Up to <em>4 apps,</em> <br>side by side.</p><img class="shot" src="${A}shots/four.png"><p class="u" style="font-size:66px">The ones you’re not using <em>go to sleep,</em> so your laptop can breathe.</p>`],
  ['#1c6b4a', `<p class="t">Then we got a bit carried away 😅</p><div class="tools">${[['pdf', 'PDF editor'], ['bills', 'Invoices'], ['jots', 'Notes'], ['shot', 'Screenshots'], ['money', 'Budgeting'], ['typing', 'Typing test']].map(tool).join('')}</div><p class="u" style="font-size:66px"><em>All inside.</em> No uploading your file to some random website.</p>`],
  ['#9c3b2e', `<p class="t" style="font-size:96px">“Okay, how much?”</p><p class="free">Free.</p><p class="t">No account. <br>No ads. <br>No tracking.</p><p class="u" style="font-size:58px">Your work stays on your computer.</p>`],
  ['#12557a', `${mark}<p class="u" style="font-size:72px;margin-bottom:-38px">It’s called</p><p class="t" style="font-size:204px">Dockyard</p><p class="u" style="font-size:66px">For Mac, Windows and Linux.</p><p class="u">Laptop people, this one’s for you.</p>`],
  ['#12557a', `<p class="link">dockyard.mlabs.ng</p><p class="t">Or reply <em>“DOCK”</em> and I’ll send you the link.</p><p class="u" style="font-size:66px">If you try it, tell me what you love and what annoys you. <br>I’m serious 😂</p>`],
];
writeFileSync(at('slides.html'), `<!doctype html><meta charset="utf-8"><style>${css.replaceAll('assets/', A)}
html, body { width: 3240px; height: 5760px; } body { display: grid; grid-template-columns: repeat(3, 1080px); }
body { font-family: "Hanken", sans-serif; color: #fff; }
.slide { position: relative; width: 1080px; height: 1920px; overflow: hidden; padding: 190px 76px 250px; display: flex; flex-direction: column; justify-content: center; gap: 48px; }
.slide::before { content: ""; position: absolute; left: -260px; top: -100px; width: 1600px; height: 1600px; background: radial-gradient(closest-side, rgb(255 255 255 / .15), rgb(255 255 255 / 0)); }
.slide > :not(.sea) { position: relative; left: auto; top: auto; z-index: 1; }
.slide .sea { left: var(--x); z-index: 0; }
em { font-style: normal; color: #ffd91c; }
h1, .t { font-weight: 800; font-size: 116px; line-height: 1.05; letter-spacing: -.03em; text-wrap: balance; }
.u { font-weight: 600; font-size: 60px; line-height: 1.22; letter-spacing: -.02em; text-wrap: pretty; }
.shot { width: 980px; margin: 8px -26px; filter: drop-shadow(0 30px 44px rgb(0 12 22 / .45)); }
.pile { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
.list { padding: 16px 12px; border-radius: 40px; background: #12557a; box-shadow: 0 30px 70px rgb(0 12 22 / .4); }
.tools { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.tools .tool { flex-direction: row; align-items: center; justify-content: flex-start; gap: 20px; height: 176px; padding: 0 28px; }
.free { font-size: 380px; line-height: .86; font-weight: 800; letter-spacing: -.05em; color: #ffd91c; margin: 0 0 24px -12px; }
.slide > #mark { position: relative; left: 0; top: 0; width: 270px; height: 293px; }
.link { align-self: flex-start; padding: 28px 54px 36px; border-radius: 999px; background: #ffd91c; color: #14191c; font-size: 88px; line-height: 1.1; font-weight: 800; letter-spacing: -.03em; }
</style>${slides.map(([c, h], i) => `<section class="slide" style="background:${c};--x:-${(i * 260) % 2160}px">${sea}${h}</section>`).join('')}`);
