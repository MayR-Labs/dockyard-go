// Serves the film, opens it in a Chrome of its own, and asks for one frame after the other
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
export async function film({ w = 1080, h = 1920, page = 'film.html' } = {}) {
  const dir = path.dirname(new URL(import.meta.url).pathname); let take;
  const server = http.createServer((q, r) => {
    if (q.method === 'POST') { const all = []; q.on('data', (b) => all.push(b)).on('end', () => { r.end('ok'); take?.(Buffer.concat(all)); }); return; }
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(dir) || !fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }); await new Promise((d) => server.listen(0, '127.0.0.1', d));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${tmp}`, `--window-size=${w},${h}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const end = () => { chrome.kill('SIGKILL'); server.close(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* later */ } }; process.on('exit', end);
  const port = await new Promise((d) => { let s = ''; chrome.stderr.on('data', (b) => { s += b; const m = /ws:\/\/[^:]+:(\d+)\//.exec(s); if (m) d(m[1]); }); });
  const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((d) => { ws.onopen = d; });
  let n = 0; const open = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.consoleAPICalled') console.log('  page:', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 1500)); if (m.method === 'Runtime.exceptionThrown') console.log('  page error:', (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 1500)); open.get(m.id)?.(m); };
  const send = (method, params = {}) => new Promise((d) => { const id = ++n; open.set(id, d); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (code) => { const m = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? m.result.exceptionDetails.text); return m.result?.result?.value; };
  await send('Runtime.enable'); await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/${page}` });
  for (let i = 0; ; i++) { if (await run('Boolean(window.ready)').catch(() => false)) break; if (i > 300) throw new Error('The film never got ready'); await new Promise((d) => setTimeout(d, 100)); }
  /** The pixels of a moment, as RGBA from the top */
  return { run, end, frame: async (t, n) => { const got = new Promise((d) => { take = d; }); await run(`frame(${t}, ${n})`); return got; } };
}
