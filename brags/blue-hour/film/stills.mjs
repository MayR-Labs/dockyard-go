// node stills.mjs 1,2.5,7 [samples] [name]: pictures of these moments, beside each other
import { spawn } from 'node:child_process'; import { film } from './server.mjs';
const times = process.argv[2].split(',').map(Number), n = Number(process.argv[3] ?? 24), name = process.argv[4] ?? 'stills'; const f = await film();
const cols = Math.min(times.length, 5), rows = Math.ceil(times.length / cols), scale = times.length === 1 ? 1080 : Math.floor(2000 / cols);
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', '1', '-i', '-', '-vf', `format=rgb24,scale=${scale}:-2:flags=lanczos,tile=${cols}x${rows}:padding=6`, '-frames:v', '1', '-update', '1', `${name}.png`], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now(); for (const t of times) { const b = await f.frame(t, n); if (!ff.stdin.write(b)) await new Promise((d) => ff.stdin.once('drain', d)); } console.log(`${((Date.now() - t0) / times.length).toFixed(0)} ms a picture`);
ff.stdin.end(); await new Promise((d) => ff.once('close', d)); process.exit(0);
