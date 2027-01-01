import fs from 'node:fs';
import { wait } from './drive.mjs';
export const shot = async (line, name, w, h, k = 3) => { if (w) await line.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: k, mobile: false }); await wait(900); const r = await line.send('Page.captureScreenshot', { format: 'png' }); if (!r.result) return console.log(name, r.error); fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync(`shots/${name}.png`, Buffer.from(r.result.data, 'base64')); console.log(name); };
