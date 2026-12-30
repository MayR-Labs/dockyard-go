import fs from 'node:fs';
import path from 'node:path';
import { app as electron, BrowserWindow, dialog, ipcMain, nativeTheme, protocol, session, shell } from 'electron';
import * as m from '../shared/model.ts';
import { palette } from '../shared/theme.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';

const SCHEME = 'dockyard-pdf';
const PAGE = `${SCHEME}://app/pdf.html`;
const BIGGEST = 400_000_000;
const KINDS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const RULES = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'";

/** Has to come before Electron is ready */
export const announcePdf = (): void => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

interface Open { win: BrowserWindow; file: string | null; saved: string | null; dirty: boolean }

/**
 * PDFs are opened in windows of their own. A file may come from anyone, so what reads it is shut in:
 * it has a sandbox, no internet, no logins, and can do no more than hand over a finished copy.
 */
export class Pdfs {
  readonly #open = new Map<number, Open>();
  readonly #to: Dockyard;

  constructor(to: Dockyard) {
    this.#to = to;
    const s = session.fromPartition('pdf');
    const dir = path.join(import.meta.dirname, 'pdf');
    s.protocol.handle(SCHEME, async (q) => {
      const name = decodeURIComponent(new URL(q.url).pathname).slice(1);
      const file = path.resolve(/^(font|round)-[a-z-]+\.woff2$/.test(name) ? import.meta.dirname : dir, name);
      if (!file.startsWith(import.meta.dirname + path.sep)) return new Response(null, { status: 404 });
      const body = await fs.promises.readFile(file).catch(() => null);
      return body ? new Response(new Uint8Array(body), { headers: { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': RULES } }) : new Response(null, { status: 404 });
    });
    s.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(dockyard-pdf|data|blob|devtools):/.test(d.url) }));
    s.setPermissionRequestHandler((_, __, done) => done(false));
    s.on('will-download', (e) => e.preventDefault());

    const of = (e: Electron.IpcMainInvokeEvent): Open => {
      const o = this.#open.get(e.sender.id);
      if (!o || e.senderFrame !== e.sender.mainFrame) throw new Error('Not for this page');
      return o;
    };
    ipcMain.handle('pdf:ready', async (e) => {
      const o = of(e);
      const p = this.#to.state.profiles.find((x) => x.id === this.#to.front()?.profile) ?? this.#to.state.profiles[0]!;
      const dark = p.look.mode === 'dark' || (p.look.mode === 'system' && nativeTheme.shouldUseDarkColors);
      const data = o.file ? await fs.promises.readFile(o.file).catch(() => null) : null;
      return { colors: palette(p.look, dark), dark, mac: process.platform === 'darwin', file: o.file && data ? { name: path.basename(o.file), data: new Uint8Array(data) } : null, gone: Boolean(o.file && !data) };
    });
    ipcMain.handle('pdf:dirty', (e, on: unknown) => {
      const o = of(e);
      o.dirty = Boolean(on);
      o.win.setDocumentEdited(o.dirty);
    });
    ipcMain.handle('pdf:name', (e, name: unknown) => of(e).win.setTitle(`${m.cleanName(String(name), 'PDF', 120)}, Dockyard`));
    // Always a copy, and never over a file that was there. Saving again replaces the copy of this window
    ipcMain.handle('pdf:save', async (e, name: unknown, data: unknown) => {
      const o = of(e);
      if (!(data instanceof Uint8Array) || data.length > BIGGEST || Buffer.from(data.subarray(0, 5)).toString('latin1') !== '%PDF-') throw new Error('Not a PDF');
      const stem = path.parse(path.basename(String(name).replace(/[/\\:]/g, '-'))).name.replace(/ \(edited\)$/, '').slice(0, 120) || 'Document';
      o.saved ??= freeName(electron.getPath('downloads'), `${stem} (edited).pdf`);
      await fs.promises.writeFile(`${o.saved}.part`, data);
      await fs.promises.rename(`${o.saved}.part`, o.saved);
      return path.basename(o.saved);
    });
    ipcMain.handle('pdf:show', (e) => { const { saved } = of(e); if (saved) shell.showItemInFolder(saved); });
  }

  open(file: string | null = null): void {
    const win = new BrowserWindow({
      width: 1160, height: 840, minWidth: 640, minHeight: 480, title: 'PDF, Dockyard', autoHideMenuBar: true, backgroundColor: '#e9ebea',
      ...(process.platform === 'linux' ? { icon: path.join(import.meta.dirname, 'icon.png') } : {}),
      webPreferences: { preload: path.join(import.meta.dirname, 'pdf.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, partition: 'pdf' },
    });
    const wc = win.webContents;
    const { id } = wc;
    const o: Open = { win, file, saved: null, dirty: false };
    this.#open.set(id, o);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    win.on('page-title-updated', (e) => e.preventDefault());
    win.on('close', (e) => {
      if (!o.dirty) return;
      const leave = dialog.showMessageBoxSync(win, { type: 'question', message: 'Close it without saving?', detail: 'What you changed in this PDF is lost.', buttons: ['Close it', 'Cancel'], defaultId: 1, cancelId: 1 }) === 0;
      if (leave) return;
      e.preventDefault();
      this.#to.quitting = false;
    });
    win.on('closed', () => this.#open.delete(id));
    void wc.loadURL(PAGE);
  }
}
