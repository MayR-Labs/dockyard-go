// render.mjs from to out.mp4: the frames from one to another (of 1890), more looks through the lens where things move fast.
// DRAFT=1 looks far less often: quick, and grainy
import { spawn } from 'node:child_process'; import { film } from './server.mjs';
const [, , a, b, out] = process.argv, f = await film(), fast = [[1.9, 3.8], [12, 14.6], [18.8, 23.8], [29.4, 32.8], [33.4, 35.2], [37.2, 47], [47.7, 50], [53.2, 56.6]];
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now(); for (let i = +a; i < +b; i++) { const t = i / 30, px = await f.frame(t, process.env.DRAFT ? 5 : fast.some(([x, y]) => t >= x && t <= y) ? 40 : 28); if (!ff.stdin.write(px)) await new Promise((d) => ff.stdin.once('drain', d)); if (i % 100 === 0) console.log(`${i - a} of ${b - a} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
ff.stdin.end(); await new Promise((d) => ff.once('close', d)); console.log('done'); process.exit(0);
