// The recorder. It has one window, which is a few buttons while it records. What it records goes to a file as it
// grows, so that a crash or a full disk leaves what was there until then.

import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { app as electron, BrowserWindow, desktopCapturer, globalShortcut, ipcMain, type IpcMainInvokeEvent, nativeTheme, powerMonitor, screen, session, shell, systemPreferences } from 'electron';
import * as m from '../shared/model.ts';
import { type Doing, EXTS, type Ext, isId, idOf, lasting, type Left, MIMES, named, readHow, type Source, type What } from '../shared/recorder.ts';
import { palette } from '../shared/theme.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';
import { KINDS, SCHEME } from './pdf.ts';

const RULES = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; base-uri 'none'; form-action 'none'";
const FULL = { width: 980, height: 680 };
const BARS = { bar: { width: 430, height: 66 }, look: { width: 430, height: 400 } };
const MAC = process.platform === 'darwin';
/** It stops a recording from anywhere. It is taken only while there is one */
const STOP = MAC ? { keys: 'Alt+Command+.', says: '⌥⌘.' } : { keys: 'Control+Shift+F9', says: 'Ctrl+Shift+F9' };
const PRIVACY = { camera: 'Camera', microphone: 'Microphone', screen: 'ScreenCapture' } as const;

export class Recorder {
  readonly #to: Dockyard;
  readonly #dir: string;
  #win: BrowserWindow | null = null;
  /** The page that was in front when it was opened */
  #page: string | null = null;
  /** What the next question for a picture gets */
  #chosen: { what: What; id: string } = { what: 'page', id: '' };
  #doing: Doing = { on: false, paused: false, seconds: 0 };
  /** The file that grows now, and the one that is being cut */
  #file: { id: string; h: fs.promises.FileHandle; at: number } | null = null;
  #out: { to: string; h: fs.promises.FileHandle } | null = null;
  #saved: string | null = null;
  #was: Electron.Rectangle | null = null;
  #stop = '';

  constructor(to: Dockyard) {
    this.#to = to;
    this.#dir = path.join(to.store.dir, 'recordings');
    for (const what of ['suspend', 'lock-screen'] as const) powerMonitor.on(what as 'suspend', () => this.hold('The computer was locked'));
    this.#serve();
    this.#listen();
  }

  get doing(): Doing { return this.#doing; }
  /** It can't be seen any more, or shouldn't. It waits, and says why. Nothing goes on recording that nobody looks after */
  hold(why: string, profile?: string): void {
    if (!this.#doing.on || this.#doing.paused) return;
    if (profile !== undefined && this.#chosen.what === 'page' && this.#to.windowOf(this.#page ?? '')?.profile !== profile) return;
    this.tell('pause', why);
    this.#win?.showInactive();
  }
  tell(what: 'stop' | 'pause' | 'go', more?: string): void { if (this.#win && !this.#win.isDestroyed()) this.#win.webContents.send('rec:tell', what, more); }

  open(page: string | null): void {
    if (this.#win) { if (!this.#doing.on) this.#page = page ?? this.#page; this.#win.show(); return this.#win.focus(); }
    this.#page = page;
    this.#chosen = { what: 'page', id: '' };
    const near = screen.getDisplayMatching(this.#to.front()?.win.getBounds() ?? screen.getPrimaryDisplay().bounds).workArea;
    const size = { width: Math.min(FULL.width, near.width), height: Math.min(FULL.height, near.height) };
    const win = this.#win = new BrowserWindow({
      ...size, x: Math.round(near.x + (near.width - size.width) / 2), y: Math.round(near.y + (near.height - size.height) / 2), frame: false, show: false, title: 'Recorder', minWidth: 420, minHeight: 60, fullscreenable: false, maximizable: false,
      backgroundColor: this.#dark() ? '#14232b' : '#ffffff',
      webPreferences: { preload: path.join(import.meta.dirname, 'record.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, partition: 'recorder', backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
    });
    // It isn't in its own picture, where the system can leave it out
    win.setContentProtection(true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.on('render-process-gone', () => { if (!win.isDestroyed()) win.destroy(); });
    win.once('ready-to-show', () => win.show());
    // What is recorded isn't thrown away with the window. It stops, and shows what there is
    win.on('close', (e) => { if (this.#doing.on && !this.#to.quitting) { e.preventDefault(); this.tell('stop'); } });
    win.on('closed', () => { this.#win = null; void this.#close(); this.#set({ on: false, paused: false, seconds: 0 }); });
    void win.loadURL(`${SCHEME}://app/record.html`);
  }

  #dark(): boolean { const look = this.#look(); return look.mode === 'dark' || (look.mode === 'system' && nativeTheme.shouldUseDarkColors); }
  #look(): m.Look { return (m.profileOf(this.#to.state, this.#to.front()?.profile ?? '') ?? this.#to.state.profiles[0]!).look; }

  #set(x: Doing): void {
    const was = this.#doing;
    this.#doing = x;
    if (x.on !== was.on) {
      if (x.on) this.#stop = globalShortcut.register(STOP.keys, () => this.tell('stop')) ? STOP.says : '';
      else if (this.#stop) { globalShortcut.unregister(STOP.keys); this.#stop = ''; }
    }
    this.#to.tray.draw();
  }
  async #close(): Promise<void> {
    const [f, o] = [this.#file, this.#out];
    this.#file = this.#out = null;
    await f?.h.close().catch(() => {});
    await o?.h.close().catch(() => {});
    if (o) await fs.promises.rm(o.to, { force: true });
  }

  // ---------- its page, and the films that it shows ----------

  #serve(): void {
    const s = session.fromPartition('recorder');
    const dir = path.join(import.meta.dirname, 'pdf');
    s.protocol.handle(SCHEME, async (q) => {
      const name = decodeURIComponent(new URL(q.url).pathname).slice(1);
      if (name.startsWith('film/')) return this.#film(name.slice(5), q.headers.get('range'));
      const file = path.resolve(/^(font|round|hand)-[a-z-]+\.woff2$/.test(name) ? import.meta.dirname : dir, name);
      if (!file.startsWith(import.meta.dirname + path.sep)) return new Response(null, { status: 404 });
      const body = await fs.promises.readFile(file).catch(() => null);
      return body ? new Response(new Uint8Array(body), { headers: { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': RULES } }) : new Response(null, { status: 404 });
    });
    s.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(dockyard-pdf|data|blob|devtools):/.test(d.url) }));
    const ours = (wc: Electron.WebContents | null) => Boolean(wc && wc === this.#win?.webContents);
    s.setPermissionRequestHandler((wc, what, done) => done(ours(wc) && (what === 'media' || what === 'display-capture')));
    s.setPermissionCheckHandler((wc, what) => ours(wc) && what === 'media');
    s.on('will-download', (e) => e.preventDefault());
    s.setDisplayMediaRequestHandler(async (q, done) => {
      const no = () => done(null as unknown as Electron.Streams);
      try {
        const { what, id } = this.#chosen;
        if (what === 'page') {
          const page = this.#page ? this.#to.pages.get(this.#page) : undefined;
          const at = page && this.#to.windowOf(this.#page!);
          if (!page || page.gone || !at || this.#to.locks.is(at.profile)) return no();
          const frame = page.contents.mainFrame;
          return done({ video: frame, ...(q.audioRequested ? { audio: frame, enableLocalEcho: true } : {}) });
        }
        const it = (await desktopCapturer.getSources({ types: [what === 'window' ? 'window' : 'screen'], thumbnailSize: { width: 0, height: 0 } })).find((x) => x.id === id);
        if (!it) return no();
        done({ video: it, ...(q.audioRequested ? { audio: 'loopback' } : {}) });
      } catch { no(); }
    });
  }
  /** A part of a film, so that one can jump in it */
  async #film(id: string, range: string | null): Promise<Response> {
    if (!isId(id)) return new Response(null, { status: 404 });
    const file = path.join(this.#dir, id);
    const size = (await fs.promises.stat(file).catch(() => null))?.size;
    if (!size) return new Response(null, { status: 404 });
    const [, a, b] = /^bytes=(\d+)-(\d*)$/.exec(range ?? '') ?? [];
    const from = Math.min(Number(a ?? 0), size - 1);
    const to = Math.min(b ? Number(b) : size - 1, size - 1);
    if (to < from) return new Response(null, { status: 416 });
    const body = Readable.toWeb(fs.createReadStream(file, { start: from, end: to })) as unknown as ReadableStream;
    return new Response(body, { status: a === undefined ? 200 : 206, headers: { 'content-type': MIMES[id.slice(id.lastIndexOf('.') + 1) as Ext], 'accept-ranges': 'bytes', 'content-length': String(to - from + 1), ...(a === undefined ? {} : { 'content-range': `bytes ${from}-${to}/${size}` }) } });
  }

  // ---------- what its page asks for ----------

  #listen(): void {
    const on = <T>(what: string, run: (...all: unknown[]) => T) => ipcMain.handle(`rec:${what}`, (e: IpcMainInvokeEvent, ...all) => {
      if (!this.#win || e.sender !== this.#win.webContents || e.senderFrame !== e.sender.mainFrame) throw new Error('Not for this page');
      return run(...all);
    });
    /** What goes wrong comes as words, because an error loses its own on the way */
    const words = (x: unknown) => ((x as NodeJS.ErrnoException)?.code === 'ENOSPC' ? 'The disk is full.' : x instanceof Error ? x.message : 'That didn’t work.');
    const where = (id: unknown) => { if (!isId(id)) throw new Error('Not a recording'); return path.join(this.#dir, id); };
    const bytes = (x: unknown) => { if (!(x instanceof Uint8Array)) throw new Error('Not a piece of a film'); return x; };

    on('ready', async () => {
      const dark = this.#dark();
      const page = this.#page ? this.#to.find(this.#page) : undefined;
      const shut = page ? this.#to.locks.is(page.profile.id) : true;
      return {
        colors: palette(this.#look(), dark), dark, mac: MAC, how: readHow(this.#to.state.kit.recorder), stop: STOP.says,
        /** Only these two let a program hear the whole computer */ hears: process.platform !== 'linux',
        page: page && !shut ? page.app.name : '', left: await this.#left(),
      };
    });
    on('keep', (how) => { this.#to.state.kit.recorder = readHow(how); this.#to.store.save(); });
    on('sources', async (what): Promise<Source[] | { error: string }> => {
      try {
        const own = this.#win?.getMediaSourceId();
        const all = await desktopCapturer.getSources({ types: [what === 'window' ? 'window' : 'screen'], thumbnailSize: { width: 480, height: 300 } });
        return all.filter((x) => x.id !== own && x.name && !x.thumbnail.isEmpty()).slice(0, 60).map((x) => ({ id: x.id, name: x.name, src: x.thumbnail.toDataURL() }));
      } catch { return { error: 'screen' }; }
    });
    on('choose', (what, id) => { this.#chosen = { what: what === 'screen' || what === 'window' || what === 'voice' ? what : 'page', id: String(id ?? '') }; });
    on('start', async (ext) => {
      if (!EXTS.includes(ext as Ext)) throw new Error('Not a kind of film');
      await this.#close();
      await fs.promises.mkdir(this.#dir, { recursive: true, mode: 0o700 });
      const id = idOf(new Date(), ext as Ext);
      this.#file = { id, h: await fs.promises.open(path.join(this.#dir, id), 'w', 0o600), at: 0 };
      return id;
    });
    on('piece', async (raw) => {
      const f = this.#file;
      if (!f) return 'There is no recording.';
      const b = bytes(raw);
      const at = f.at;
      f.at += b.length;
      try { await f.h.write(b, 0, b.length, at); return null; } catch (x) { return words(x); }
    });
    on('end', async () => { const f = this.#file; this.#file = null; await f?.h.close(); return f?.at ?? 0; });
    on('doing', (raw) => { const x = raw as Doing; this.#set({ on: Boolean(x.on), paused: Boolean(x.paused), seconds: Number(x.seconds) || 0 }); });
    on('size', (raw) => this.#size(raw === 'bar' || raw === 'look' ? raw : 'full'));

    on('read', async (id, from, to) => {
      const [a, b] = [Number(from), Number(to)];
      if (!(a >= 0) || !(b > a) || b - a > 80_000_000) throw new Error('Not a part of it');
      const h = await fs.promises.open(where(id), 'r');
      try { const out = new Uint8Array(b - a); const { bytesRead } = await h.read(out, 0, out.length, a); return out.subarray(0, bytesRead); } finally { await h.close(); }
    });
    on('put', async (at, raw) => {
      const b = bytes(raw);
      const to = `${path.join(this.#dir, 'cut')}.part`;
      try {
        if (!this.#out) { await fs.promises.mkdir(this.#dir, { recursive: true, mode: 0o700 }); this.#out = { to, h: await fs.promises.open(to, 'w', 0o600) }; }
        await this.#out.h.write(b, 0, b.length, Number(at));
        return null;
      } catch (x) { return words(x); }
    });
    // `tidy`: the same film, written again so that one can jump in it. Else what was cut, or the film as it is, goes where downloads go
    on('save', async (id, how) => {
      const from = where(id);
      const made = this.#out;
      this.#out = null;
      try {
        await made?.h.close();
        if (how === 'not') { if (made) await fs.promises.rm(made.to, { force: true }); return {}; }
        if (how === 'tidy') { if (!made) throw new Error('There is nothing'); await fs.promises.rename(made.to, from); return {}; }
        const to = freeName(electron.getPath('downloads'), named(String(id)));
        await move(made?.to ?? from, to);
        if (made) await fs.promises.rm(from, { force: true });
        this.#saved = to;
        return { name: path.basename(to) };
      } catch (x) { return { error: words(x) }; }
    });
    on('drop', async (id) => { const f = where(id); if (path.basename(f) === this.#file?.id) throw new Error('It is being recorded'); await fs.promises.rm(f, { force: true }); return this.#left(); });
    on('canLink', () => this.#to.sync.storage() !== null);
    on('link', async () => { try { if (this.#saved) await this.#to.files.share({ path: this.#saved }, 'week'); return null; } catch (e) { return e instanceof Error ? e.message : 'That didn’t work.'; } });
    on('show', () => { if (this.#saved) shell.showItemInFolder(this.#saved); });
    on('allow', (what) => { const k = PRIVACY[what as keyof typeof PRIVACY]; if (k && MAC) void shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?Privacy_${k}`); return k && MAC && what !== 'screen' ? systemPreferences.getMediaAccessStatus(what as 'camera') : null; });
    /** Whether it may go on. What is locked now isn't recorded */
    on('may', () => { const at = this.#chosen.what === 'page' ? this.#to.windowOf(this.#page ?? '') : null; return !at || !this.#to.locks.is(at.profile); });
    on('close', () => { this.#win?.close(); });
  }

  async #left(): Promise<Left[]> {
    const all = await fs.promises.readdir(this.#dir).catch(() => []);
    const out = await Promise.all(all.filter((x) => isId(x) && x !== this.#file?.id).map(async (id) => { const s = await fs.promises.stat(path.join(this.#dir, id)).catch(() => null); return s?.size ? { id, size: s.size, at: s.birthtimeMs || s.mtimeMs } : null; }));
    return out.filter((x) => x !== null).sort((a, b) => b.id.localeCompare(a.id));
  }

  /** A few buttons at the bottom of the screen, or the window that it was */
  #size(to: 'full' | 'bar' | 'look'): void {
    const w = this.#win;
    if (!w) return;
    const small = to !== 'full';
    if (small && !this.#was) this.#was = w.getBounds();
    w.setResizable(!small);
    w.setAlwaysOnTop(small, 'screen-saver');
    w.setVisibleOnAllWorkspaces(small, { visibleOnFullScreen: true, skipTransformProcessType: true });
    w.setSkipTaskbar(false);
    if (!small) { if (this.#was) w.setBounds(this.#was); this.#was = null; w.show(); return; }
    const now = w.getBounds();
    const size = BARS[to];
    const area = screen.getDisplayMatching(now).workArea;
    const bar = now.width === BARS.bar.width;
    // It grows upwards from where somebody put it, and is never off the screen
    const x = bar ? now.x : Math.round(area.x + (area.width - size.width) / 2);
    const y = bar ? now.y + now.height - size.height : area.y + area.height - size.height - 24;
    w.setBounds({ ...size, x: Math.min(Math.max(x, area.x), area.x + area.width - size.width), y: Math.min(Math.max(y, area.y), area.y + area.height - size.height) });
  }

  /** What is cut off when Dockyard ends. What was recorded until then is kept all the same */
  get says(): string | null { return this.#doing.on ? `A recording of ${lasting(this.#doing.seconds)} would stop here.` : null; }
}

/** To another disk it has to be copied */
async function move(from: string, to: string): Promise<void> {
  try { await fs.promises.rename(from, to); }
  catch (x) {
    if ((x as NodeJS.ErrnoException).code !== 'EXDEV') throw x;
    try { await fs.promises.copyFile(from, `${to}.part`); await fs.promises.rename(`${to}.part`, to); } catch (y) { await fs.promises.rm(`${to}.part`, { force: true }); throw y; }
    await fs.promises.rm(from, { force: true });
  }
  await fs.promises.chmod(to, 0o644).catch(() => {});
}
