import { type BrowserWindow as Win, BrowserWindow, net, session } from 'electron';
import type { Got } from '../shared/seo/facts.ts';
import { measureWork, type Seen } from '../shared/seo/measure.ts';
import { hushed } from './page.ts';
import { atHome } from '../shared/web.ts';

export interface File { url: string; type: string; status: number; bytes: number; headers: Record<string, string>; protocol: string; failed: string }
export interface Visit { seen: Seen; files: File[]; errors: string[]; status: number }

/** Somebody without a login, who keeps nothing. It is what a search engine is */
let asked = false;
function visitor() {
  const s = session.fromPartition('seo');
  if (!asked) {
    asked = true;
    s.setPermissionRequestHandler((_, __, done) => done(false));
    s.setPermissionCheckHandler(() => false);
    s.on('will-download', (e) => e.preventDefault());
  }
  return s;
}
/** A page on the web may not have Dockyard ask things of the network at home */
const may = (url: string, from: string) => /^https?:/i.test(url) && (!atHome(url) || atHome(from));

const running = new Set<() => void>();
export function stopAll(): void { for (const f of running) f(); running.clear(); }

/** Asks for one address, and follows it where it leads. No cookies are sent */
export function get(url: string, from: string, how: 'page' | 'head' | 'picture'): Promise<Got> {
  const t = performance.now();
  const got: Got = { url, chain: [], status: 0, headers: {}, text: '', bytes: 0, ms: 0, error: '' };
  if (!may(url, from)) return Promise.resolve({ ...got, error: 'not asked' });
  return new Promise((done) => {
    const r = net.request({ url, method: how === 'head' ? 'HEAD' : 'GET', session: visitor(), redirect: 'manual', credentials: 'omit', cache: 'no-store' });
    let ended = false;
    const end = (error = '') => { if (ended) return; ended = true; clearTimeout(slow); running.delete(stop); got.error ||= error; got.ms ||= Math.round(performance.now() - t); done(got); };
    const stop = () => { end('stopped'); r.abort(); };
    const slow = setTimeout(() => { end('It took too long'); r.abort(); }, 15_000);
    running.add(stop);
    const flat = (h: Record<string, string | string[]>) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), [v].flat().join(', ').slice(0, 4000)]));
    r.on('redirect', (status, _, to) => {
      got.chain.push({ url: got.url, status });
      got.url = to;
      if (got.chain.length > 10) { end('It is sent on again and again'); r.abort(); } else if (!may(to, from)) { end('It leads to an address that isn’t on the web'); r.abort(); } else r.followRedirect();
    });
    r.on('login', (_, answer) => answer());
    r.on('response', (a) => {
      got.status = a.statusCode;
      got.headers = flat(a.headers);
      got.ms = Math.round(performance.now() - t);
      const parts: Buffer[] = [];
      a.on('data', (b) => { got.bytes += b.length; if (got.bytes <= 8_000_000) parts.push(b); else { finish(); r.abort(); } });
      const finish = () => {
        const all = Buffer.concat(parts);
        if (how === 'picture') { const kind = (got.headers['content-type'] ?? '').split(';')[0]!; if (/^image\/[\w.+-]+$/.test(kind)) got.data = `data:${kind};base64,${all.toString('base64')}`; }
        else if (how === 'page') { const set = /charset=["']?([\w-]+)/i.exec(got.headers['content-type'] ?? '')?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(all.subarray(0, 4000).toString('latin1'))?.[1] ?? 'utf-8'; try { got.text = new TextDecoder(set).decode(all); } catch { got.text = all.toString(); } }
        end();
      };
      a.on('end', finish);
      a.on('error', () => end('The answer broke off'));
      a.on('aborted', () => end('The answer broke off'));
    });
    r.on('error', (e) => end(e.message.replace(/^net::/, '')));
    r.end();
  });
}

/** Opens a page where nobody sees it, as wide as a phone, and measures it. With `partition` it has somebody's login */
export async function visit(url: string, partition: string | null): Promise<Visit> {
  if (!/^https?:/i.test(url)) throw new Error('Not a page');
  const s = partition ? session.fromPartition(partition) : visitor();
  if (!partition) await Promise.all([s.clearStorageData(), s.clearCache()]); // it was never here before
  const win: Win = new BrowserWindow({ show: false, width: 390, height: 844, webPreferences: { session: s, sandbox: true, contextIsolation: true, nodeIntegration: false, disableDialogs: true, backgroundThrottling: false, spellcheck: false, offscreen: process.platform === 'linux' } }); // Linux draws nothing of a window that isn't shown, and then nothing can be timed
  const wc = win.webContents;
  const { id } = wc;
  hushed.add(id);
  const files = new Map<string, File>();
  const errors: string[] = [];
  const stop = () => { if (!win.isDestroyed()) win.destroy(); };
  running.add(stop);
  const late = setTimeout(stop, 45_000); // whatever a page does, it ends
  try {
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    for (const on of ['will-navigate', 'will-frame-navigate', 'will-redirect'] as const) wc.on(on as 'will-navigate', (e) => { if (!/^(https?|about|blob|data):/.test(e.url) || (e.isMainFrame && !may(e.url, url))) e.preventDefault(); });
    const d = wc.debugger;
    d.attach('1.3');
    let open = 0;
    let quiet = Date.now();
    d.on('message', (_, what, p) => {
      if (what === 'Network.requestWillBeSent') { open++; quiet = Date.now(); if (files.size < 3000) files.set(p.requestId, { url: p.request.url.slice(0, 2000), type: p.type ?? 'Other', status: 0, bytes: 0, headers: {}, protocol: '', failed: '' }); if (p.redirectResponse) open--; }
      const f = files.get(p.requestId);
      if (what === 'Network.responseReceived' && f) { f.status = p.response.status; f.protocol = p.response.protocol ?? ''; f.type = p.type; for (const [k, v] of Object.entries(p.response.headers as Record<string, string>)) if (/^(content-(type|encoding|length)|cache-control|expires|etag|last-modified)$/i.test(k)) f.headers[k.toLowerCase()] = String(v).slice(0, 300); }
      if (what === 'Network.loadingFinished' || what === 'Network.loadingFailed') { open--; quiet = Date.now(); if (f) { f.bytes = p.encodedDataLength ?? f.bytes; if (p.errorText && !p.canceled) f.failed = p.blockedReason ?? p.errorText; } }
      if (what === 'Runtime.exceptionThrown' && errors.length < 50) errors.push(String(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).split('\n')[0]!.slice(0, 300));
    });
    await wc.loadURL('about:blank');
    // Not “Page”: with that, a question of the page would wait for an answer that never comes
    for (const x of ['Network.enable', 'Runtime.enable']) await d.sendCommand(x);
    await d.sendCommand('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    let status = 0;
    wc.on('did-navigate', (_, __, code) => { status = code; });
    const loaded = Promise.race([wc.loadURL(url).catch((e: { code?: string; errno?: number }) => { if (e.errno !== -3) throw new Error((e.code ?? 'It can’t be opened').replace(/^ERR_/, '')); }), new Promise((r) => setTimeout(r, 25_000))]);
    await loaded;
    // Pages go on after they are loaded. It waits until they are calm for a moment, and never long
    const from = Date.now();
    while (!win.isDestroyed() && Date.now() - from < 6000 && (Date.now() - from < 900 || (open > 0 && Date.now() - quiet < 2500) || Date.now() - quiet < 700)) await new Promise((r) => setTimeout(r, 100));
    if (win.isDestroyed()) throw new Error('stopped');
    const seen = await Promise.race([wc.executeJavaScriptInIsolatedWorld(990, [{ code: `(${measureWork.toString()})()` }]) as Promise<Seen>, new Promise<never>((_, no) => setTimeout(() => no(new Error('The page is too busy to answer')), 10_000))]);
    return { seen, files: [...files.values()].filter((f) => !/^(data|blob):/.test(f.url)), errors, status };
  } finally {
    clearTimeout(late);
    running.delete(stop);
    stop();
    hushed.delete(id);
  }
}
