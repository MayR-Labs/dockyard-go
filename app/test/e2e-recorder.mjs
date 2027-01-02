// The recorder: node test/e2e-recorder.mjs <the program>
// It records a page, with a camera and a microphone that are made up. A real screen, camera or voice is never in a test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import { at, begin, click, finish, home, isUi, Line, press, site, start, state, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const web = await new Promise((done) => { const s = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Moving</title><body style="margin:0;background:#1254c4"><h1 id="n" style="color:#fff;font:120px sans-serif">0</h1><script>let n=0;setInterval(()=>{document.getElementById("n").textContent=++n},40)</script>')).listen(0, '127.0.0.1', () => done(s)); });
const one = { url: `http://127.0.0.1:${web.address().port}/`, close: () => web.close() };
const two = await site('Two');
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
await (await Line.to(at(one.url))).ready();

const mine = at('dockyard-pdf://app/record.html');
const there = () => until(async () => !(await targets()).some(mine), 'the end of its window');
const dir = path.join(home, 'recordings');
const left = () => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);
const loads = () => fs.readdirSync(path.join(home, 'Downloads'));
const look = async (file) => {
  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(fs.readFileSync(file)) });
  const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  return { long: await input.computeDuration(), video: v && { w: v.displayWidth, h: v.displayHeight, n: (await v.computePacketStats()).packetCount }, sound: Boolean(a) };
};
/** A green camera, and a voice that hums. Asking for the real ones would ask whoever sits here */
const made = `(() => { const media = navigator.mediaDevices; window.asked = [];
  media.getUserMedia = async (x) => { asked.push(x.video ? 'camera' : 'voice');
    if (window.refuse) throw new DOMException('No', 'NotAllowedError');
    if (x.video) { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = n++ % 2 ? '#00c800' : '#00c900'; g.fillRect(0, 0, 640, 480); }, 40); return c.captureStream(25); }
    const a = new AudioContext(); const o = a.createOscillator(); const g = a.createGain(); g.gain.value = .3; const d = a.createMediaStreamDestination(); o.connect(g).connect(d); o.start(); return d.stream; };
  media.enumerateDevices = async () => [1, 2].flatMap((n) => [{ kind: 'videoinput', deviceId: 'c' + n, label: 'Camera ' + n }, { kind: 'audioinput', deviceId: 'v' + n, label: 'Microphone ' + n }]); })()`;
const open = async () => { use(main); await click('More'); await click('Recorder'); const l = await Line.to(mine); use(l); await ui.ready(); await until(async () => (await text()).includes('What do you want to record?'), 'the question'); await ui.run(made); };
let crashed;
/** What colour the film has at a place, from 0 to 1 */
const colour = (x, y) => ui.run(`(() => { const c = document.querySelector('.film_ canvas'); return [...c.getContext('2d').getImageData(Math.floor(c.width * ${x}), Math.floor(c.height * ${y}), 1, 1).data].slice(0, 3); })()`);
const green = (c) => c[1] > 150 && c[0] < 60 && c[2] < 60;
const time = () => ui.run(`document.querySelector('.time_')?.textContent ?? ''`);
/** So many seconds or more. A slow computer may never be seen at the one second that is waited for */
const secs = async () => { const m = /^(\d+):(\d\d)$/.exec(await time()); return m ? m[1] * 60 + Number(m[2]) : -1; };
const past = async (n) => (await secs()) >= n;

await step('it opens from the window, and asks what to record', async () => {
  await open();
  await ui.shot('recorder-first');
});
await step('the page is in the picture, and the camera is where somebody puts it', async () => {
  await click('This page');
  await until(async () => { const c = await colour(0.5, 0.9); return c[2] > 150 && c[0] < 60; }, 'the page in the picture');
  assert.deepEqual(await ui.run('asked'), ['voice'], 'no camera until somebody wants it');
  await click('Camera');
  await until(async () => green(await ui.run(`(() => { const c = document.querySelector('.film_ canvas'); const [f, b] = [c, document.querySelector('.bubble_')].map((x) => x.getBoundingClientRect()); const k = c.width / f.width; return [...c.getContext('2d').getImageData((b.x - f.x + b.width / 2) * k, (b.y - f.y + b.height / 2) * k, 1, 1).data]; })()`)), 'the camera in it');
  await ui.shot('recorder-set');
  await press('Top left');
  await until(async () => green(await colour(0.1, 0.17)), 'the camera in the corner');
  await ui.run(`document.querySelector('.bubble_').focus()`);
  for (let i = 0; i < 3; i++) await ui.key('ArrowRight', 'ArrowRight', 39);
  await until(async () => !green(await colour(0.04, 0.17)), 'it moved');
  const [x, y] = await ui.run(`(() => { const r = document.querySelector('.film_').getBoundingClientRect(); return [r.x + r.width * .5, r.y + r.height * .5]; })()`);
  await ui.drag('.bubble_', [x, y]);
  await until(async () => green(await colour(0.5, 0.5)), 'the camera in the middle');
  await press('Square');
  await press('Bottom right');
  await until(async () => state().kit.recorder?.round === false && state().kit.recorder?.x === 1, 'it is remembered');
});
await step('it counts down, records, waits and goes on', async () => {
  await press('3 seconds');
  await press('Start recording');
  await until(async () => (await text()).includes('It begins in a moment'), 'the count');
  await ui.shot('recorder-count');
  await until(() => past(2), 'two seconds', 20_000);
  await until(async () => /\.(mp4|webm)$/.test(left()[0]) && fs.statSync(path.join(dir, left()[0])).size > 1000, 'it is in the file while it grows');
  await ui.shot('recorder-bar');
  await press('Pause');
  const stood = await time();
  await wait(1500);
  assert.equal(await time(), stood, 'the time stands still');
  await press('Go on');
  await press('See the picture');
  await until(() => ui.run(`Boolean(document.querySelector('.look_ .film_ canvas'))`), 'the picture');
  await press('Top right');
  await until(async () => green(await colour(0.93, 0.15)), 'the camera moves while it records');
  await ui.shot('recorder-look');
  await press('Hide the camera');
  await until(async () => !green(await colour(0.93, 0.15)), 'it is hidden');
  await press('Turn the microphone off');
  await until(() => past(5), 'five seconds', 20_000);
  // As if Dockyard had ended here, without a word
  crashed = left()[0].replace(/^.*\./, '2026-12-31 23.59.58.');
  fs.copyFileSync(path.join(dir, left()[0]), path.join(dir, crashed));
});
await step('closing its window only stops it, and what there is can be seen', async () => {
  const clock = await secs();
  await ui.run('recorder.close()');
  await until(async () => (await text()).includes('Drag the two ends'), 'the film', 30_000);
  const long = await ui.run(`Number(document.querySelector('.track_ input').max)`);
  assert.ok(long > 3.5 && long < clock + 3, `without the time that it waited: ${long}`);
  await until(() => ui.run(`(() => { const v = document.querySelector('video'); return v.readyState >= 2 && v.videoWidth > 100 && Number.isFinite(v.duration); })()`), 'the picture of the film');
  await ui.shot('recorder-made');
});
await step('it is cut, and saved with the downloads', async () => {
  await ui.run(`(() => { const [a, b] = document.querySelectorAll('.track_ input'); for (const [x, n] of [[a, 1.3], [b, 3.1]]) { x.value = n; x.dispatchEvent(new Event('input', { bubbles: true })); } })()`);
  await until(async () => (await text()).includes('0:01.3 to 0:03.1'), 'what is kept');
  await ui.shot('recorder-cut');
  await press('Cut and save');
  await until(async () => (await text()).includes('is where your downloads go'), 'the note', 30_000);
  await ui.shot('recorder-saved');
  const file = loads().find((f) => f.startsWith('Recording '));
  const it = await look(path.join(home, 'Downloads', file));
  assert.ok(Math.abs(it.long - 1.8) < 0.25, `as long as what was kept: ${it.long}`);
  assert.ok(it.video.w > 300 && it.video.n > 5 && it.sound, JSON.stringify(it));
  assert.deepEqual(left(), [crashed], 'nothing else is left behind');
});
await step('only the voice', async () => {
  await press('Record another');
  await click('Only my voice');
  await until(async () => (await text()).includes('Say something'), 'the microphone');
  await until(() => ui.run(`Number(/[\\d.]+/.exec(document.querySelector('.talk_ .level_ i').style.transform)?.[0]) > 0.3`), 'it is heard');
  await ui.shot('recorder-voice');
  await press('None');
  await press('Start recording');
  await until(() => past(2), 'two seconds', 15_000);
  await press('Stop');
  await until(async () => (await text()).includes('Drag the two ends'), 'the sound', 20_000);
  await press('Save');
  await until(async () => (await text()).includes('is where your downloads go'), 'the note', 20_000);
  const it = await look(path.join(home, 'Downloads', loads().find((f) => f.startsWith('Voice '))));
  // A Mac at GitHub has no sound card, and comes half a second short. A real one doesn't
  assert.ok(it.long > 1 && it.sound && !it.video, JSON.stringify(it));
});
await step('a locked profile pauses it, and says so', async () => {
  await press('Record another');
  await click('This page');
  await until(async () => (await colour(0.5, 0.9))[2] > 150, 'the page');
  await press('Start recording');
  await until(() => past(1), 'a second', 15_000);
  await main.run(`dockyard.act('setLock', '4711', 0, '').then(() => dockyard.act('lock'))`);
  await until(async () => (await text()).includes('The profile was locked'), 'the reason');
  const stood = await time();
  await wait(1300);
  assert.equal(await time(), stood);
  await press('Go on');
  await until(async () => (await text()).includes('Unlock it first'), 'what is locked isn’t recorded');
  await main.run(`dockyard.act('unlock', '4711')`);
  await until(async () => { await press('Go on').catch(() => {}); return (await time()) !== stood; }, 'it goes on');
  await press('Stop');
  await until(async () => (await text()).includes('Drag the two ends'), 'the film', 20_000);
  await press('Delete');
  await press('Delete it?');
  await until(async () => (await text()).includes('What do you want to record?'), 'the question');
});
await step('what wasn’t saved is still there the next time, and goes with two clicks', async () => {
  use(await Line.to(mine));
  await click('This page');
  await until(async () => (await colour(0.5, 0.9))[2] > 150, 'the page');
  await press('Start recording');
  await until(() => past(2), 'two seconds', 15_000);
  await press('Stop');
  await until(async () => (await text()).includes('Drag the two ends'), 'the film', 20_000);
  await ui.run('recorder.close()').catch(() => {});
  await there();
  assert.equal(left().length, 2);
  await open();
  await until(async () => (await text()).includes('Not saved yet'), 'the list');
  await ui.shot('recorder-left');
  await press(`Delete Recording ${left().find((f) => f !== crashed)}`);
  await press('Delete it?');
  await until(async () => left().length === 1, 'it is gone');
});
await step('what a crash left behind can be seen and saved', async () => {
  await press(`Recording ${crashed}`);
  await until(async () => (await text()).includes('Drag the two ends'), 'the film', 20_000);
  await press('Save');
  await until(async () => (await text()).includes('is where your downloads go'), 'the note', 20_000);
  const it = await look(path.join(home, 'Downloads', `Recording ${crashed}`));
  assert.ok(it.long > 0.5 && it.video.n > 10, JSON.stringify(it));
  await press('Record another');
});
await step('a microphone that may not be used is explained, and nothing hangs', async () => {
  await ui.run('window.refuse = true');
  await click('This page');
  await until(async () => (await text()).includes('Dockyard may not use the microphone.'), 'the reason');
  await ui.shot('recorder-refused');
  assert.ok(await ui.run(`!document.querySelector('.go_ .main').disabled`), 'it can record without it');
});
web.close();
two.close?.();
await finish();
