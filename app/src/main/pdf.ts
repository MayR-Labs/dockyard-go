import fs from 'node:fs';
import path from 'node:path';
import { app as electron, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, Menu, type MenuItemConstructorOptions, nativeTheme, protocol, session, shell, type WebContents } from 'electron';
import { type Doc, fileBase, MOST, type Pic, readDoc, readPics, used, written } from '../shared/docs.ts';
import * as m from '../shared/model.ts';
import { PAPERS, readPrint, readPrinters, toPaper, toPdf } from '../shared/print.ts';
import { newId } from '../shared/read.ts';
import { palette } from '../shared/theme.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';
import { get, stopAll, visit } from './seo.ts';

const SCHEME = 'dockyard-pdf';
const BIGGEST = 400_000_000;
const KINDS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const RULES = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'";

/** Has to come before Electron is ready */
export const announcePdf = (): void => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** A tool with a window of its own: the title, and the size that it opens with */
const ROOMS = {
  pdf: { title: 'PDF', width: 1160, height: 840 },
  print: { title: 'Print', width: 1080, height: 780 },
  draw: { title: 'Drawing board', width: 1180, height: 800 },
  docs: { title: 'Markdown', width: 1280, height: 860 },
  data: { title: 'Data', width: 1160, height: 800 },
  seo: { title: 'SEO audit', width: 1240, height: 860 },
} as const;
export type Room = keyof typeof ROOMS;
interface Open { win: BrowserWindow; room: Room; file: string | null; /** What it opens in place of a file */ data: { name: string; data: Uint8Array } | null; saved: string | null; dirty: boolean; /** The page that goes on paper, and what it is called */ paper: { from: WebContents; name: string } | null; made: Uint8Array | null; /** The page that is looked at, and the login it has */ look: { url: string; app: string; partition: string } | null }

/**
 * PDFs and other tools are opened in windows of their own. A file may come from anyone, so what reads it is shut in:
 * it has a sandbox, no internet, no logins, and can do no more than hand over a finished copy.
 */
export class Rooms {
  readonly #open = new Map<number, Open>();
  readonly #to: Dockyard;

  constructor(to: Dockyard) {
    this.#to = to;
    const dir = path.join(import.meta.dirname, 'pdf');
    for (const [name, rules, may] of [['pdf', RULES, /^(dockyard-pdf|data|blob|devtools):/], ['docs', RULES.replace('img-src', 'img-src https:'), /^(dockyard-pdf|data|blob|devtools|https):/]] as const) {
      const s = session.fromPartition(name);
      s.protocol.handle(SCHEME, async (q) => {
        const name = decodeURIComponent(new URL(q.url).pathname).slice(1);
        const file = path.resolve(/^(font|round|hand)-[a-z-]+\.woff2$/.test(name) ? import.meta.dirname : dir, name);
        if (!file.startsWith(import.meta.dirname + path.sep)) return new Response(null, { status: 404 });
        const body = await fs.promises.readFile(file).catch(() => null);
        return body ? new Response(new Uint8Array(body), { headers: { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': rules } }) : new Response(null, { status: 404 });
      });
      // A document may show a picture from the web. Everything else has no internet at all
      s.webRequest.onBeforeRequest((d, done) => done({ cancel: !may.test(d.url) || (d.url.startsWith('https:') && d.resourceType !== 'image') }));
      s.setPermissionRequestHandler((_, __, done) => done(false));
      s.on('will-download', (e) => e.preventDefault());
    }

    const of = (e: Electron.IpcMainInvokeEvent, ...rooms: Room[]): Open => {
      const o = this.#open.get(e.sender.id);
      if (!o || e.senderFrame !== e.sender.mainFrame || (rooms.length && !rooms.includes(o.room))) throw new Error('Not for this page');
      return o;
    };
    const keep = async (o: Open, name: string, data: Uint8Array) => {
      o.saved ??= freeName(electron.getPath('downloads'), name);
      await fs.promises.writeFile(`${o.saved}.part`, data);
      await fs.promises.rename(`${o.saved}.part`, o.saved);
      return path.basename(o.saved);
    };
    const stem = (name: unknown) => path.parse(path.basename(String(name).replace(/[/\\:]/g, '-'))).name.replace(/ \(edited\)$/, '').slice(0, 120) || 'Document';
    ipcMain.handle('pdf:ready', async (e) => {
      const o = of(e);
      const p = this.#to.state.profiles.find((x) => x.id === this.#to.front()?.profile) ?? this.#to.state.profiles[0]!;
      const dark = p.look.mode === 'dark' || (p.look.mode === 'system' && nativeTheme.shouldUseDarkColors);
      const data = o.file ? await fs.promises.readFile(o.file).catch(() => null) : null;
      return { colors: palette(p.look, dark), dark, mac: process.platform === 'darwin', file: o.data ?? (o.file && data ? { name: path.basename(o.file), data: new Uint8Array(data) } : null), gone: Boolean(o.file && !data) };
    });
    ipcMain.handle('pdf:dirty', (e, on: unknown) => {
      const o = of(e);
      o.dirty = Boolean(on);
      o.win.setDocumentEdited(o.dirty);
    });
    ipcMain.handle('pdf:name', (e, name: unknown) => of(e).win.setTitle(`${m.cleanName(String(name), 'PDF', 120)}, Dockyard`));
    // Always a copy, and never over a file that was there. Saving again replaces the copy of this window
    ipcMain.handle('pdf:save', async (e, name: unknown, data: unknown) => {
      const o = of(e, 'pdf');
      if (!(data instanceof Uint8Array) || data.length > BIGGEST || Buffer.from(data.subarray(0, 5)).toString('latin1') !== '%PDF-') throw new Error('Not a PDF');
      return keep(o, `${stem(name)} (edited).pdf`, data);
    });
    ipcMain.handle('pdf:show', (e) => { const { saved } = of(e); if (saved) shell.showItemInFolder(saved); });

    // ---------- on paper ----------
    const page = (o: Open): WebContents => {
      if (!o.paper || o.paper.from.isDestroyed()) throw new Error('GONE');
      return o.paper.from;
    };
    ipcMain.handle('print:look', async (e) => {
      const o = of(e, 'print');
      // Where people use Letter, that is what is in the printer
      const usual = /^en-(US|CA)|^es-(MX|US)|^fr-CA/.test(electron.getLocale()) ? { paper: 'Letter' } : {};
      return { look: { ...readPrint({ ...usual, ...(this.#to.state.kit.print as object | undefined) }), pages: '', copies: 1 }, name: o.paper?.name ?? '', printers: readPrinters(await page(o).getPrintersAsync().catch(() => [])), papers: Object.keys(PAPERS) };
    });
    ipcMain.handle('print:make', async (e, raw: unknown) => {
      const o = of(e, 'print');
      const look = readPrint(raw);
      this.#to.state.kit.print = look;
      this.#to.store.save();
      o.made = new Uint8Array(await page(o).printToPDF(toPdf(look, new Date().toLocaleString()) as Electron.PrintToPDFOptions));
      return o.made;
    });
    ipcMain.handle('print:save', async (e) => {
      const o = of(e, 'print');
      if (!o.made) throw new Error('There is nothing yet');
      o.saved = null; // another one each time: it may have other pages in it
      return keep(o, `${stem(o.paper!.name.replace(/\./g, ' '))}.pdf`, o.made);
    });
    ipcMain.handle('print:edit', (e) => { const o = of(e, 'print'); if (o.made) this.open('pdf', { data: { name: `${stem(o.paper!.name.replace(/\./g, ' '))}.pdf`, data: o.made } }); });
    /** Without the name of a printer, the window of the system asks for the rest */
    ipcMain.handle('print:paper', (e, raw: unknown, printer: unknown) => new Promise<string>((done, no) => {
      const o = of(e, 'print');
      const { silent, deviceName, ...rest } = toPaper(readPrint(raw), String(printer ?? ''));
      page(o).print({ ...rest, silent: deviceName ? silent : false, ...(deviceName ? { deviceName } : {}) }, (ok, why) => (ok || /cancel/i.test(why) ? done(ok ? 'sent' : 'left') : no(new Error(why))));
    }));
    // ---------- the drawing board ----------
    const drawing = path.join(this.#to.store.dir, 'board.json');
    ipcMain.handle('board:load', async (e) => { of(e, 'draw'); try { return JSON.parse(await fs.promises.readFile(drawing, 'utf8')); } catch { return null; } });
    ipcMain.handle('board:keep', async (e, scene: unknown) => {
      of(e, 'draw');
      const text = JSON.stringify(scene);
      if (!scene || typeof scene !== 'object' || text.length > 60_000_000) throw new Error('Not a drawing');
      await fs.promises.writeFile(`${drawing}.part`, text, { mode: 0o600 });
      await fs.promises.rename(`${drawing}.part`, drawing);
    });
    ipcMain.handle('board:save', (e, kind: unknown, data: unknown) => {
      const o = of(e, 'draw');
      const bytes = kind === 'svg' && typeof data === 'string' && data.startsWith('<svg') ? Buffer.from(data) : kind === 'png' && data instanceof Uint8Array && data[0] === 0x89 && data[1] === 0x50 ? data : null;
      if (!bytes || bytes.length > BIGGEST) throw new Error('Not a picture');
      o.saved = null;
      return keep(o, `Drawing.${kind}`, bytes);
    });
    ipcMain.handle('board:copy', (e, png: unknown) => { of(e, 'draw'); if (!(png instanceof Uint8Array)) throw new Error('Not a picture'); return clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]); });
    // ---------- documents in Markdown ----------
    const state = () => this.#to.state;
    const listed = (docs: Doc[]) => { state().docs = docs; Object.assign(state(), used(docs, state().pics, state().loose, Date.now())); this.#to.store.save(); return docs; };
    const full = (pics: Pic[]) => pics.reduce((n, p) => n + p.src.length, 0) > MOST.pics;
    ipcMain.handle('docs:load', (e) => { of(e, 'docs'); return { docs: state().docs, pics: state().pics, mode: (state().kit.docs as { mode?: string } | undefined)?.mode }; });
    ipcMain.handle('docs:wanted', (e) => { of(e, 'docs'); const id = this.#wanted; this.#wanted = null; return id; });
    ipcMain.handle('docs:mode', (e, mode: unknown) => { of(e, 'docs'); state().kit.docs = { mode: String(mode).slice(0, 10) }; this.#to.store.save(); });
    ipcMain.handle('docs:save', (e, doc: unknown, was: unknown) => { of(e, 'docs'); const next = readDoc(doc); if (!was && state().docs.length >= MOST.docs) throw new Error('There are too many documents'); return listed(written(state().docs, next, was ? readDoc(was) : null)); });
    ipcMain.handle('docs:remove', (e, id: unknown) => { of(e, 'docs'); return listed(state().docs.filter((d) => d.id !== id)); });
    ipcMain.handle('docs:picture', (e, raw: unknown) => {
      of(e, 'docs');
      const [pic] = readPics([{ ...(raw as object), at: Date.now() }]);
      if (!pic) return false;
      let pics = [...state().pics, pic];
      // Those that no document has make room first, but not one that was cut a moment ago
      if (full(pics)) pics = [...used(state().docs, state().pics, state().loose, Date.now(), 3_600_000).pics, pic];
      if (full(pics)) return false;
      state().pics = pics;
      this.#to.store.save();
      return true;
    });
    ipcMain.handle('docs:pdf', async (e, name: unknown) => {
      const o = of(e, 'docs', 'seo');
      o.win.setBackgroundColor('#ffffff'); // it is under the page on paper too
      const made = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
      o.saved = null;
      return keep(o, `${fileBase(String(name))}.pdf`, made);
    });
    ipcMain.handle('docs:paper', (e) => new Promise<void>((done, no) => { of(e, 'docs', 'seo'); e.sender.print({ printBackground: true }, (ok, why) => (ok || /cancel/i.test(why) ? done() : no(new Error(why)))); }));
    ipcMain.handle('docs:file', (e, kind: unknown, name: unknown, text: unknown) => {
      const o = of(e, 'docs', 'seo', 'data');
      if (!['html', 'md', 'csv'].includes(kind as string) || typeof text !== 'string' || text.length > BIGGEST) throw new Error('That can’t be saved');
      o.saved = null;
      return keep(o, `${fileBase(String(name))}.${kind}`, Buffer.from(text));
    });
    ipcMain.handle('docs:copy', (e, html: unknown, text: unknown) => { const o = of(e, 'docs', 'seo', 'data'); if (o.room === 'data') return clipboard.writeText(String(text)); return clipboard.write([new ClipboardItem({ 'text/html': new Blob([String(html)], { type: 'text/html' }), 'text/plain': new Blob([String(text)], { type: 'text/plain' }) })]); });
    ipcMain.handle('docs:link', (e, url: unknown) => { of(e, 'docs', 'seo', 'data'); if (/^(https?|mailto):/i.test(String(url))) void shell.openExternal(String(url)); });
    // ---------- the SEO audit ----------
    ipcMain.handle('seo:start', (e) => { const { look } = of(e, 'seo'); return { url: look?.url ?? '', app: look?.app ?? '' }; });
    ipcMain.handle('seo:get', (e, url: unknown, from: unknown, how: unknown) => { of(e, 'seo'); return get(String(url), String(from), how === 'head' || how === 'picture' ? how : 'page'); });
    ipcMain.handle('seo:visit', (e, url: unknown, signed: unknown) => {
      const { look } = of(e, 'seo');
      // The login goes only to the site that it belongs to
      const own = signed && look && URL.parse(String(url))?.origin === URL.parse(look.url)?.origin;
      if (signed && !own) throw new Error('Your login isn’t for this site');
      return visit(String(url), own ? look.partition : null);
    });
    ipcMain.handle('seo:stop', (e) => { of(e, 'seo'); stopAll(); });
    ipcMain.handle('seo:keep', (e, title: unknown, text: unknown) => {
      of(e, 'seo', 'data');
      if (String(text).length > MOST.text) throw new Error('It is too long');
      const doc = readDoc({ id: newId(), title: String(title), text: String(text), at: Date.now(), style: {} });
      if (state().docs.length >= MOST.docs) throw new Error('There are too many documents');
      listed([...state().docs, doc]);
      this.arrived();
      this.open('docs');
    });
    ipcMain.handle('room:close', (e) => of(e).win.close());
  }

  /** A document that is opened by its name. Its window asks for it when it is there */
  #wanted: string | null = null;
  doc(id: string): void {
    if (!this.#to.state.docs.some((d) => d.id === id)) return;
    this.#wanted = id;
    this.open('docs');
    for (const o of this.#open.values()) if (o.room === 'docs') o.win.webContents.send('docs:tell', 'open');
  }

  open(room: Room = 'pdf', what: { file?: string; data?: Open['data']; paper?: Open['paper']; look?: Open['look'] } = {}): void {
    // There is one of these, because two windows would write over each other
    if (room === 'draw' || room === 'docs') for (const x of this.#open.values()) if (x.room === room) { if (x.win.isMinimized()) x.win.restore(); return x.win.focus(); }
    // One is enough for what is printed
    if (room === 'print' || room === 'seo') for (const x of this.#open.values()) if (x.room === room) x.win.close();
    const { title, width, height } = ROOMS[room];
    const win = new BrowserWindow({
      width, height, minWidth: 640, minHeight: 480, title: `${title}, Dockyard`, autoHideMenuBar: true, backgroundColor: '#e9ebea',
      ...(process.platform === 'linux' ? { icon: path.join(import.meta.dirname, 'icon.png') } : {}),
      webPreferences: { preload: path.join(import.meta.dirname, 'pdf.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: room === 'docs' && process.platform === 'darwin', partition: room === 'docs' || room === 'data' ? 'docs' : 'pdf' },
    });
    const wc = win.webContents;
    const { id } = wc;
    const o: Open = { win, room, file: what.file ?? null, data: what.data ?? null, paper: what.paper ?? null, look: what.look ?? null, saved: null, dirty: false, made: null };
    this.#open.set(id, o);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    if (room === 'docs') wc.on('context-menu', (_, p) => {
      const words: MenuItemConstructorOptions[] = p.dictionarySuggestions.slice(0, 5).map((w) => ({ label: w, click: () => wc.replaceMisspelling(w) }));
      if (words.length) words.push({ type: 'separator' });
      if (p.isEditable || p.selectionText.trim()) Menu.buildFromTemplate([...words, ...(p.isEditable ? [{ role: 'cut' as const }] : []), { role: 'copy' }, ...(p.isEditable ? [{ role: 'paste' as const }, { role: 'pasteAndMatchStyle' as const }, { role: 'selectAll' as const }] : [])]).popup();
    });
    win.on('page-title-updated', (e) => e.preventDefault());
    let left: 'asked' | 'saved' | null = null;
    win.on('close', (e) => {
      if ((room === 'docs' || room === 'draw') && left !== 'saved') {
        // These save by themselves, and what was done in the last moment has to be kept too. A page that hangs isn't waited for
        e.preventDefault();
        if (left) return;
        left = 'asked';
        const saved = wc.executeJavaScript('window.leave?.()').catch((x: unknown) => console.error(x));
        void Promise.race([saved, new Promise((done) => setTimeout(done, 2000))]).then((kept) => {
          if (kept === false && !win.isDestroyed() && dialog.showMessageBoxSync(win, { type: 'question', message: 'Close it without the last changes?', detail: 'They couldn’t be saved. Is the disk full?', buttons: ['Close it', 'Cancel'], defaultId: 1, cancelId: 1 }) !== 0) { left = null; this.#to.quitting = false; return; }
          left = 'saved'; if (!win.isDestroyed()) win.close();
          if (this.#to.quitting) electron.quit();
        });
        return;
      }
      if (!o.dirty) return;
      const leave = dialog.showMessageBoxSync(win, { type: 'question', message: 'Close it without saving?', detail: 'What you changed in this PDF is lost.', buttons: ['Close it', 'Cancel'], defaultId: 1, cancelId: 1 }) === 0;
      if (leave) return;
      e.preventDefault();
      this.#to.quitting = false;
    });
    win.on('closed', () => { this.#open.delete(id); if (room === 'seo') stopAll(); });
    void wc.loadURL(`${SCHEME}://app/${room}.html`);
  }

  /** Closes what shows a page of a profile that is locked now */
  leave(is: (wc: WebContents) => boolean): void { for (const o of [...this.#open.values()]) if (o.paper && !o.paper.from.isDestroyed() && is(o.paper.from)) o.win.destroy(); }
  /** Something came from another computer */
  arrived(): void { for (const o of this.#open.values()) if (o.room === 'docs') o.win.webContents.send('docs:tell', 'changed'); }
  /** ⌘P in one of them */
  print(win: BrowserWindow): void { win.webContents.send('docs:tell', 'print'); }

  /** Whether a window is one of these, so that ⌘P in it isn't for the page behind */
  is(win: BrowserWindow | null): Room | null { return (win && [...this.#open.values()].find((o) => o.win === win)?.room) ?? null; }
}
