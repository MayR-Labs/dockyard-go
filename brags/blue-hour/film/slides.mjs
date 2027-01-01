// slides.mjs folder [1,4]: the slides, moments of the same world with words of their own
import { spawn } from 'node:child_process'; import { film } from './server.mjs';
const S = [
  [0.4, 'Hi', []],
  [5.6, 'browser', [[120, 330, 112, 640, ['So… we built', 'a browser.']]]],
  [8.6, 'workspace', [[120, 320, 96, 620, ['Well, it’s more', 'like a *workspace.*']], [120, 515, 46, 500, ['All your web apps, in one window.']]]],
  [16.4, 'tabs', [[120, 300, 82, 620, ['You know when you have', '*40 tabs* open and can’t', 'find the one you need?']]]],
  [25.0, 'logins', [[120, 300, 92, 620, ['Three Gmails.', 'Two WhatsApps.']], [120, 495, 46, 500, ['All signed in. No more “log out, log in,']], [120, 552, 46, 500, ['wait, which account is this?”']]]],
  [33.2, 'side', [[120, 320, 92, 620, ['Up to four apps,', '*side by side.*']], [120, 505, 46, 500, ['The ones you’re not using go to sleep.']]]],
  [39.35, 'pdf', [[120, 300, 88, 620, ['Then we got a bit', 'carried away.']], [120, 480, 46, 500, ['Edit and sign PDFs, send invoices,']], [120, 537, 46, 500, ['take notes, watch your budget.']]]],
  [44.5, 'inside', [[120, 300, 84, 620, ['All inside.']], [120, 400, 54, 500, ['No uploading your file to', 'some random website.']]]],
  [52.0, 'free', [[120, 340, 84, 600, ['No account. No ads.', 'No tracking.']], [120, 530, 48, 500, ['Your work stays on your computer.']]]],
  [60.5, 'end', [[540, 330, 120, 720, ['Dockyard'], 'center'], [540, 410, 46, 500, ['Free, for Mac, Windows and Linux'], 'center'], [540, 530, 56, 680, ['#dockyard.mlabs.ng'], 'center'], [540, 1610, 50, 600, ['Or reply “DOCK” and I’ll send you the link.'], 'center'], [540, 1684, 44, 500, ['Then tell me what annoys you. I’m serious.'], 'center']]],
];
const f = await film(), out = process.argv[2], only = process.argv[3]?.split(',').map(Number); let i = 0;
for (const [t, name, lines] of S) { i++; if (only && !only.includes(i)) continue; const at = t - 5; await f.run(`(() => { const s = window.say; s.length = 0; window.low = ${name === 'end'}; for (const [x, y, size, w, l, al] of ${JSON.stringify(lines)}) s.push([${at}, 999, x, y, size, w, l, [], al ?? 'left']); })()`);
  const px = await f.frame(t, 64), p = spawn('ffmpeg', ['-v', 'fatal', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-blocksize', '8294400', '-i', '-', '-frames:v', '1', '-pix_fmt', 'rgb24', '-update', '1', `${out}/${String(i).padStart(2, '0')}-${name.toLowerCase()}.png`], { stdio: ['pipe', 'inherit', 'inherit'] }); p.stdin.end(px); await new Promise((d) => p.once('close', d)); }
process.exit(0);
