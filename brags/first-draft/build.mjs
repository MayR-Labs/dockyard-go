// Writes composition/index.html. One bar of the music is 3.333 s, and every scene is a number of bars.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url);
const BAR = 10 / 3, scenes = { hi: 1, work: 1.5, tabs: 2.5, people: 2.5, split: 2.5, tools: 2.5, free: 2.5, end: 2.5 };
let t = 0; const S = Object.fromEntries(Object.entries(scenes).map(([k, n]) => { const s = { a: +(t * BAR).toFixed(3), d: +(n * BAR).toFixed(3) }; t += n; return [k, s]; }));
const LEN = +(t * BAR).toFixed(3), energy = JSON.parse(readFileSync(at('composition/assets/music/energy.json')));
const icons = 'gmail notion google-docs youtube figma slack google-docs linkedin github google-sheets gmail trello zoom google-drive chatgpt canva google-docs asana reddit google-calendar miro gmail stripe airtable google-sheets telegram outlook youtube hubspot dropbox notion todoist google-meet shopify google-docs medium discord gmail linear google-drive'.split(' ');
const names = { gmail: 'Inbox (4…', notion: 'Untitled…', 'google-docs': 'Untitled…', youtube: 'How to f…', figma: 'Design v…', slack: 'general…', linkedin: 'Feed (9…', github: 'Pull req…', 'google-sheets': 'Copy of…', trello: 'Board 2…', zoom: 'Join me…', 'google-drive': 'My Driv…', chatgpt: 'New cha…', canva: 'Flyer fi…' };
const tools = [['pdf', 'PDF editor'], ['bills', 'Invoices'], ['jots', 'Notes'], ['shot', 'Screenshots'], ['money', 'Budgeting'], ['typing', 'Typing test']];
const rows = [['gmail', 'Gmail', 'Work', ''], ['gmail', 'Gmail', 'Bakery', 'bakery'], ['gmail', 'Gmail', 'Home', 'home'], ['whatsapp', 'WhatsApp', 'Work', ''], ['whatsapp', 'WhatsApp', 'Bakery', 'bakery']];
const wave = (amp, y) => { let d = `M0 ${y}`; for (let i = 0; i < 4; i++) d += `q270 ${-amp} 540 0t540 0`; return `${d}V460H0Z`; };
const scene = (id, html) => `<section id="${id}" class="clip scene" data-start="${S[id].a}" data-duration="${S[id].d}" data-track-index="2">${html}</section>`;
const sfx = [['card-slide-1', S.work.a + 0.35, 0.28], ['drop_001', S.people.a + 0.5, 0.22], ['drop_002', S.split.a + 0.7, 0.2], ...tools.map((_, i) => [i % 2 ? 'drop_002' : 'drop_001', S.tools.a + 0.95 + i * 0.5, 0.22]), ['card-place-1', S.end.a + 0.35, 0.22]];

writeFileSync(at('composition/index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>Dockyard</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
@font-face { font-family: "Hanken"; src: url("assets/fonts/hanken.woff2") format("woff2"); font-weight: 100 900; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1080px; height: 1920px; overflow: hidden; background: #12557a; }
#root { position: relative; width: 1080px; height: 1920px; overflow: hidden; font-family: "Hanken", sans-serif; color: #fff; }
#ground, .scene { position: absolute; inset: 0; }
#ground { background: #12557a; overflow: hidden; }
#light { position: absolute; left: -260px; top: -200px; width: 1600px; height: 1600px; background: radial-gradient(closest-side, rgb(255 255 255 / .17), rgb(255 255 255 / 0)); }
.sea { position: absolute; left: 0; bottom: 0; width: 4320px; height: 460px; }
.say { position: absolute; left: 120px; width: 840px; top: 262px; font-weight: 800; font-size: 104px; line-height: 1.06; letter-spacing: -.03em; text-wrap: balance; }
.say.m { font-size: 88px; line-height: 1.08; }
.say.s { font-size: 60px; font-weight: 600; line-height: 1.2; letter-spacing: -.02em; }
.say em { font-style: normal; color: #ffd91c; }
.w { display: inline-block; }
#wave { display: inline-block; transform-origin: 70% 80%; }
.win { position: absolute; left: 48px; top: 730px; width: 984px; height: 615px; border-radius: 22px; overflow: hidden; }
.win img { display: block; width: 100%; height: 100%; }
.shade { filter: drop-shadow(0 30px 44px rgb(0 12 22 / .45)); position: absolute; inset: 0; }
#pile { position: absolute; left: 72px; top: 720px; width: 936px; display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
.tab { display: flex; align-items: center; gap: 9px; height: 62px; padding: 0 11px; border-radius: 14px; background: #3d4a53; font-size: 28px; font-weight: 500; white-space: nowrap; overflow: hidden; letter-spacing: -.02em; }
.tab img { width: 32px; height: 32px; border-radius: 7px; flex: none; }
.tab span { overflow: hidden; }
#list { position: absolute; left: 88px; top: 630px; width: 904px; padding: 18px 10px; border-radius: 40px; background: #12557a; box-shadow: 0 30px 70px rgb(0 12 22 / .4); }
.row { display: flex; align-items: center; gap: 32px; height: 118px; padding: 0 28px; border-radius: 26px; }
.row .i { position: relative; width: 84px; height: 84px; flex: none; }
.row .i > img:first-child { width: 84px; height: 84px; border-radius: 22px; display: block; }
.row .f { position: absolute; right: -16px; bottom: -14px; width: 52px; height: 52px; border-radius: 50%; border: 4px solid #12557a; }
.row b { display: block; font-size: 46px; line-height: 1.1; font-weight: 700; letter-spacing: -.02em; }
.row i { display: block; font-style: normal; font-size: 34px; line-height: 1.2; font-weight: 500; color: #d3e4ee; }
#cam { position: absolute; left: 0; top: 0; width: 1600px; height: 1000px; }
#cam > img { position: absolute; inset: 0; width: 1600px; height: 1000px; }
#cover { position: absolute; left: 302px; top: 68px; width: 1290px; height: 924px; background: #12557a; }
.pane { position: absolute; width: 632px; height: 450px; border-radius: 16px; background: url("assets/shots/four.png") no-repeat; }
#dim { position: absolute; left: 0; top: 0; width: 100%; height: 100%; background: linear-gradient(90deg, rgb(6 20 30 / 0) 45%, rgb(6 20 30 / .62) 47%); }
#grid { position: absolute; left: 110px; top: 600px; width: 690px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.tool { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 14px; height: 208px; padding: 0 34px; border-radius: 34px; background: #fff; color: #14191c; font-size: 44px; font-weight: 700; letter-spacing: -.025em; white-space: nowrap; }
.tool img { width: 104px; height: 104px; margin-left: -6px; flex: none; }
#big { position: absolute; left: 110px; top: 385px; font-size: 330px; line-height: 1; font-weight: 800; letter-spacing: -.05em; color: #ffd91c; }
#mark { position: absolute; left: 120px; top: 262px; width: 200px; height: 217px; overflow: visible; }
#name { top: 510px; font-size: 168px; letter-spacing: -.045em; }
#url { position: absolute; left: 120px; top: 830px; padding: 20px 40px 26px; border-radius: 999px; background: #ffd91c; color: #14191c; font-size: 66px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; }
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${LEN}" data-width="1080" data-height="1920" data-fps="30">
  <div id="ground"><div id="light"></div>
    <svg class="sea" id="sea1" viewBox="0 0 4320 460"><path d="${wave(46, 120)}" fill="#001019" fill-opacity=".13"/></svg>
    <svg class="sea" id="sea2" viewBox="0 0 4320 460"><path d="${wave(-38, 210)}" fill="#001019" fill-opacity=".16"/></svg>
  </div>
  ${scene('hi', `<h1 class="say" id="hi1" style="top:470px;font-size:200px">Hi <span id="wave">👋</span></h1><p class="say" id="hi2" style="top:750px;font-size:118px">So… we built <br>a browser.</p>`)}
  ${scene('work', `<p class="say" id="work1">Well, it’s more like a <em>workspace.</em></p><p class="say s" id="work2" style="top:518px">A browser that’s actually <br>made for work.</p><div class="shade" id="home"><div class="win"><img src="assets/shots/home.png" alt=""></div></div>`)}
  ${scene('tabs', `<p class="say m" id="tabs1">You know when you have <em>40 tabs</em> open and can’t find the one you need?</p><div id="pile" data-layout-allow-safe-zone>${icons.map((x) => `<div class="tab"><img src="assets/icons/${x}.webp" alt=""><span>${names[x] ?? 'New tab…'}</span></div>`).join('')}</div><p class="say" id="tabs2" style="top:720px;font-size:150px">Yeah.</p><p class="say" id="tabs3" style="top:890px">That’s why.</p>`)}
  ${scene('people', `<p class="say" id="people1">Three Gmails. <br>Two WhatsApps.</p><p class="say s" id="people2" style="top:500px">All signed in, in one window.</p><p class="say m" id="people3">No more “log out, log in, wait, <em>which account is this?</em>” 😭</p><div id="list">${rows.map(([i, n, w, f]) => `<div class="row"><span class="i"><img src="assets/icons/${i}.webp" alt="">${f ? `<img class="f" src="assets/icons/${f}.svg" alt="">` : ''}</span><span><b>${n}</b><i>${w}</i></span></div>`).join('')}</div>`)}
  ${scene('split', `<p class="say" id="split1">Up to <em>4 apps,</em> <br>side by side.</p><p class="say m" id="split2" style="font-size:78px">The ones you’re not <br>using <em>go to sleep,</em> so <br>your laptop can breathe.</p><div class="shade" id="four"><div class="win"><div id="cam"><img src="assets/shots/four.png" alt=""><div id="cover"></div>${[[305, 70], [955, 70], [305, 537], [955, 537]].map(([x, y]) => `<div class="pane" style="left:${x}px;top:${y}px;background-position:-${x}px -${y}px"></div>`).join('')}</div><div id="dim"></div></div></div>`)}
  ${scene('tools', `<p class="say" id="tools1">Then we got a bit carried away 😅</p><p class="say m" id="tools2" style="font-size:74px"><em>All inside.</em> <br>No uploading your file <br>to some random website.</p><div id="grid">${tools.map(([i, n]) => `<div class="tool"><img src="assets/tools/${i}.svg" alt=""><span>${n}</span></div>`).join('')}</div>`)}
  ${scene('free', `<p class="say m" id="free1" style="top:262px">“Okay, how much?”</p><p id="big">Free.</p><p class="say" id="free2" style="top:775px;font-size:92px">No account.</p><p class="say" id="free3" style="top:877px;font-size:92px">No ads.</p><p class="say" id="free4" style="top:979px;font-size:92px">No tracking.</p><p class="say s" id="free5" style="top:1112px">Your work stays <br>on your computer.</p>`)}
  ${scene('end', `<svg id="mark" viewBox="21.5 18.5 58 63"><rect class="sq" x="21.5" y="18.5" width="18.6" height="18.6" rx="4.6" fill="#ffd91c"/><rect class="sq" x="21.5" y="40.7" width="18.6" height="18.6" rx="4.6" fill="#fff"/><rect class="sq" x="21.5" y="62.9" width="18.6" height="18.6" rx="4.6" fill="#fff"/><path id="hull" d="M43.70 23.10a4.6 4.6 0 0 1 4.6-4.6h1.4a31.50 31.50 0 0 1 0 63.00h-1.4a4.6 4.6 0 0 1-4.6-4.6Z" fill="#fff"/></svg><p class="say" id="name">Dockyard</p><p class="say s" id="end1" style="top:712px">For Mac, Windows and Linux.</p><p id="url">dockyard.mlabs.ng</p><p class="say s" id="end2" style="top:1010px">Try it, and tell me <br>what annoys you. <br>I’m serious 😂</p>`)}
  <audio id="music" data-start="0" data-duration="${LEN}" data-track-index="10" data-volume="0.85" src="assets/music/calm.mp3"></audio>
  ${sfx.map(([f, a, v], i) => `<audio id="sfx${i}" data-start="${a.toFixed(3)}" data-duration="0.6" data-track-index="${11 + i}" data-volume="${v}" src="assets/sfx/${f}.ogg"></audio>`).join('\n  ')}
</div>
<script>
const S = ${JSON.stringify(S)}, ENERGY = ${JSON.stringify(energy)}, LEN = ${LEN};
// Each word on its own, so that a line comes at the pace of reading
for (const p of document.querySelectorAll('.say')) for (const host of [p, ...p.querySelectorAll('em')]) for (const n of [...host.childNodes]) if (n.nodeType === 3) {
  const f = document.createDocumentFragment();
  for (const x of n.textContent.split(/(\\s+)/)) { if (!x.trim()) f.append(x); else { const w = document.createElement('span'); w.className = 'w'; w.textContent = x; f.append(w); } }
  n.replaceWith(f);
}
const tl = gsap.timeline({ paused: true });
const say = (id, at, gap = 0.08) => tl.fromTo(id + ' .w', { opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.55, stagger: gap, ease: 'power2.out' }, at);
const hush = (id, at) => tl.to(id, { opacity: 0, filter: 'blur(10px)', duration: 0.35, ease: 'power2.in' }, at);
const flood = (at, c) => tl.to('#ground', { backgroundColor: c, duration: 1, ease: 'power2.inOut' }, at - 0.5);
const end = (s) => s.a + s.d;

// The world: the sea goes by, and the light follows the music
tl.fromTo('#sea1', { x: 0 }, { x: -3240, duration: LEN, ease: 'none' }, 0).fromTo('#sea2', { x: -2160 }, { x: 0, duration: LEN, ease: 'none' }, 0);
ENERGY.forEach((e, i) => { if (i * 0.5 + 0.5 <= LEN) tl.to('#light', { opacity: 0.45 + 0.55 * e, duration: 0.5, ease: 'sine.inOut' }, i * 0.5); });

// Hi: everything is there in the first picture, and the hand waves
tl.to('#wave', { keyframes: { rotation: [0, 18, -12, 16, -8, 0], easeEach: 'sine.inOut' }, duration: 1.8, ease: 'none' }, 0.3);
hush('#hi1', end(S.hi) - 0.38); hush('#hi2', end(S.hi) - 0.38);

say('#work1', S.work.a + 0.05); say('#work2', S.work.a + 1.35);
tl.fromTo('#home', { y: 1150 }, { y: 0, duration: 1.3, ease: 'power3.out' }, S.work.a + 0.35);
hush('#work1', end(S.work) - 0.4); hush('#work2', end(S.work) - 0.4); tl.to('#home', { y: 1150, duration: 0.55, ease: 'power2.in' }, end(S.work) - 0.56);

flood(S.tabs.a, '#26323a'); say('#tabs1', S.tabs.a + 0.1, 0.1);
tl.fromTo('.tab', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.4, stagger: { each: 0.085, ease: 'power1.in' }, ease: 'power3.out' }, S.tabs.a + 1.2);
tl.to('.tab', { opacity: 0, scale: 0.85, duration: 0.45, stagger: { amount: 0.25, from: 'end' }, ease: 'power2.in' }, S.tabs.a + 5.3);
hush('#tabs1', S.tabs.a + 5.45); say('#tabs2', S.tabs.a + 6.0); say('#tabs3', S.tabs.a + 6.5);
hush('#tabs2', end(S.tabs) - 0.37); hush('#tabs3', end(S.tabs) - 0.37);

flood(S.people.a, '#6b3a78'); say('#people1', S.people.a + 0.1); say('#people2', S.people.a + 1.3);
tl.fromTo('#list', { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, S.people.a + 0.2);
tl.fromTo('.row', { opacity: 0, x: -50 }, { opacity: 1, x: 0, duration: 0.6, stagger: 0.28, ease: 'power3.out' }, S.people.a + 0.5);
hush('#people1', S.people.a + 3.85); hush('#people2', S.people.a + 3.85); say('#people3', S.people.a + 4.15, 0.07);
hush('#people3', end(S.people) - 0.4); tl.to('#list', { opacity: 0, scale: 0.5, x: -250, y: 120, duration: 0.5, ease: 'power2.in' }, end(S.people) - 0.52);

flood(S.split.a, '#0f6670'); say('#split1', S.split.a + 0.1);
tl.set('#cam', { scale: 0.615, transformOrigin: '0 0' }, 0).set('#dim', { opacity: 0 }, 0);
tl.fromTo('#four', { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, S.split.a + 0.05);
tl.fromTo('.pane', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.6, stagger: 0.42, ease: 'power3.out' }, S.split.a + 0.7).to('#cover', { opacity: 0, duration: 0.3 }, S.split.a + 2.6);
hush('#split1', S.split.a + 3.0); say('#split2', S.split.a + 3.3, 0.07);
tl.to('#cam', { scale: 1.5, y: -622, duration: 1.7, ease: 'power2.inOut' }, S.split.a + 3.2).to('#dim', { opacity: 1, duration: 0.9, ease: 'power1.inOut' }, S.split.a + 4.1);
hush('#split2', end(S.split) - 0.4); tl.to('#four', { opacity: 0, y: 70, duration: 0.45, ease: 'power2.in' }, end(S.split) - 0.48);

flood(S.tools.a, '#1c6b4a'); say('#tools1', S.tools.a + 0.1);
tl.fromTo('.tool', { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.55, stagger: 0.5, ease: 'back.out(1.3)' }, S.tools.a + 0.95);
hush('#tools1', S.tools.a + 4.1); say('#tools2', S.tools.a + 4.4, 0.06);
hush('#tools2', end(S.tools) - 0.37); tl.to('.tool', { opacity: 0, scale: 0.85, duration: 0.35, stagger: 0.03, ease: 'power2.in' }, end(S.tools) - 0.52);

flood(S.free.a, '#9c3b2e'); say('#free1', S.free.a + 0.1, 0.12);
tl.fromTo('#big', { opacity: 0, scale: 0.86, transformOrigin: '0% 60%' }, { opacity: 1, scale: 1, duration: 0.9, ease: 'expo.out' }, S.free.a + 1.667); // beat-locked: third beat of the bar
say('#free2', S.free.a + 2.9); say('#free3', S.free.a + 3.55); say('#free4', S.free.a + 4.2); say('#free5', S.free.a + 5.1);
for (const x of ['#free1', '#big', '#free2', '#free3', '#free4', '#free5']) hush(x, end(S.free) - 0.4);

flood(S.end.a, '#12557a'); // beat-locked: the music comes home to D on this bar
tl.fromTo('.sq', { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.16, ease: 'power3.out' }, S.end.a + 0.05).fromTo('#hull', { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.7, ease: 'power3.out' }, S.end.a + 0.5);
say('#name', S.end.a + 0.9); say('#end1', S.end.a + 1.5);
tl.fromTo('#url', { opacity: 0, scale: 0.9, transformOrigin: '0% 50%' }, { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out' }, S.end.a + 2.5);
say('#end2', S.end.a + 3.5);
window.__timelines = window.__timelines || {}; window.__timelines['main'] = tl;
</script>
</body>
</html>
`);
console.log(LEN, S);
