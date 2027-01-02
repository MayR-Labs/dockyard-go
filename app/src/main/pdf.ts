import fs from 'node:fs';
import path from 'node:path';
import { app as electron, BaseWindow, safeStorage, clipboard, ClipboardItem, dialog, ipcMain, Menu, type MenuItemConstructorOptions, nativeTheme, protocol, session, shell, type WebContents, WebContentsView } from 'electron';
import { type Doc, fileBase, MOST, type Pic, readDoc, readPics, used, written } from '../shared/docs.ts';
import { keyboardTo } from './keyboard.ts';
import { type Attached, MailTrouble } from './mail.ts';
import { keepContact, mailsFor, MOST_CONTACTS, readContacts } from '../shared/contacts.ts';
import { freshColor, lookOfLink, withLook } from '../shared/accounts.ts';
import { calendarFrom } from '../shared/calendar.ts';
import { LIMIT } from '../shared/home.ts';
import { keepEv, MOST_EVENTS, readEvents } from '../shared/events.ts';
import { DavTrouble } from './dav.ts';
import { isMoneyKind, keepIn, moneyOf, takeFrom } from '../shared/money.ts';
import { isShopKind, putIn, shopOf, takeOut } from '../shared/shop.ts';
import { small } from '../shared/games/index.ts';
import * as m from '../shared/model.ts';
import { PAPERS, readPrint, readPrinters, toPaper, toPdf } from '../shared/print.ts';
import { kindOf } from '../shared/images.ts';
import { Langs } from './ocr.ts';
import { Requests, sendAsk, stopAsk } from './api.ts';
import { list, newId, rec } from '../shared/read.ts';
import { type Signature, viewOf } from '../shared/signs.ts';
import { palette } from '../shared/theme.ts';
import type { ToolView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';
import { get, stopAll, visit } from './seo.ts';
import { lockSign, openSign, relockSign, room as roomFor } from './signs.ts';
import { replace } from './store.ts';

export const SCHEME = 'dockyard-pdf';
const BIGGEST = 400_000_000;
export const KINDS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const RULES = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'";

/** Nothing in a page can run, whatever was written in the document. And those who don't have the link don't find it */
const asPage = (html: string): string => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:; base-uri 'none'; form-action 'none'">\n<meta name="robots" content="noindex">`);

/** Has to come before Electron is ready */
export const announcePdf = (): void => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** What each tool is called, and the size that it has in a window of its own */
const ROOMS = {
  pdf: { title: 'PDF', width: 1160, height: 840 },
  print: { title: 'Print', width: 1080, height: 780 },
  draw: { title: 'Drawing board', width: 1180, height: 800 },
  docs: { title: 'Markdown', width: 1280, height: 860 },
  data: { title: 'Data', width: 1160, height: 800 },
  seo: { title: 'SEO audit', width: 1240, height: 860 },
  preview: { title: 'Link preview', width: 1180, height: 860 },
  image: { title: 'Image tools', width: 1140, height: 780 },
  words: { title: 'Text from pictures', width: 1160, height: 800 },
  contacts: { title: 'Contacts', width: 1180, height: 820 },
  calendar: { title: 'Calendar', width: 1280, height: 860 },
  files: { title: 'Files', width: 1180, height: 820 },
  api: { title: 'API client', width: 1320, height: 880 },
  bills: { title: 'Business', width: 1320, height: 880 },
  money: { title: 'Personal finance', width: 1240, height: 860 },
  devkit: { title: 'Developer kit', width: 1120, height: 780 },
} as const satisfies Record<m.RoomId | 'print', unknown>;
export type Room = m.RoomId | 'print';
/** Of these there is one, because two would write over each other. Of the others there is one for each file, picture or page */
const ONE: readonly Room[] = m.ROOMS.filter((r) => !m.MANY.includes(r));
/** These save by themselves */
const KEEPS: readonly Room[] = ['draw', 'docs', 'bills', 'money', 'contacts', 'calendar', 'api'];
const floats = (r: Room) => r !== 'print' && m.FLOATS.includes(r);
interface Open {
  id: string; view: WebContentsView;
  /** The profile that it is in */
  profile: string;
  /** The window that it has for itself. Without, it is a screen in the window of the profile */
  own: BaseWindow | null;
  title: string; /** When somebody last had it in front */ used: number;
  /** Somebody is asked whether it may close */ going: Promise<boolean> | null; look_: string;
  room: Room; file: string | null; /** What it opens in place of a file */ data: { name: string; data: Uint8Array } | null; saved: string | null; dirty: boolean; /** The page that goes on paper, and what it is called */ paper: { from: WebContents; name: string } | null; made: Uint8Array | null; /** The page that is looked at, and the login it has */ look: { url: string; app: string; partition: string } | null }

/**
 * PDFs and other tools are pages of their own, each a screen in the window of a profile, or in a window for itself.
 * A file may come from anyone, so what reads it is shut in: it has a sandbox, no internet, no logins, and can do no
 * more than hand over a finished copy.
 */
export class Rooms {
  readonly #open = new Map<number, Open>();
  readonly #to: Dockyard;

  /** Who asks. Only a page that may */
  readonly from = (e: Electron.IpcMainInvokeEvent, ...rooms: Room[]): Open => {
    const o = this.#open.get(e.sender.id);
    if (!o || e.senderFrame !== e.sender.mainFrame || (rooms.length && !rooms.includes(o.room))) throw new Error('Not for this page');
    return o;
  };

  constructor(to: Dockyard) {
    this.#to = to;
    const dir = path.join(import.meta.dirname, 'pdf');
    const langs = new Langs(path.join(dir, 'ocr'), path.join(to.store.dir, 'languages'));
    for (const [part, rules, may] of [['pdf', RULES, /^(dockyard-pdf|data|blob|devtools):/], ['docs', RULES.replace('img-src', 'img-src https:'), /^(dockyard-pdf|data|blob|devtools|https):/], ['files', `${RULES}; media-src 'self'`, /^(dockyard-pdf|data|blob|devtools):/]] as const) {
      const s = session.fromPartition(part);
      s.protocol.handle(SCHEME, async (q) => {
        const name = decodeURIComponent(new URL(q.url).pathname).slice(1);
        // Only the page of Files gets what is in the storage
        const stored = /^cloud\/([a-z0-9]{6,32})$/.exec(name)?.[1];
        if (stored) return part === 'files' ? to.files.answer(stored, q.headers.get('range')) : new Response(null, { status: 404 });
        const lang = /^ocr\/(\w+)\.traineddata$/.exec(name)?.[1];
        const file = lang ? langs.fileOf(lang) : path.resolve(/^(font|round|hand)-[a-z-]+\.woff2$/.test(name) ? import.meta.dirname : dir, name);
        if (!lang && !file.startsWith(import.meta.dirname + path.sep)) return new Response(null, { status: 404 });
        const body = await fs.promises.readFile(file).catch(() => null);
        return body ? new Response(new Uint8Array(body), { headers: { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': rules } }) : new Response(null, { status: 404 });
      });
      // A document may show a picture from the web. Everything else has no internet at all
      s.webRequest.onBeforeRequest((d, done) => done({ cancel: !may.test(d.url) || (d.url.startsWith('https:') && d.resourceType !== 'image') }));
      s.setPermissionRequestHandler((_, __, done) => done(false));
      s.on('will-download', (e) => e.preventDefault());
    }

    const of = this.from;
    const keep = async (o: Open, name: string, data: Uint8Array) => {
      o.saved ??= freeName(electron.getPath('downloads'), name);
      await fs.promises.writeFile(`${o.saved}.part`, data);
      await replace(`${o.saved}.part`, o.saved);
      return path.basename(o.saved);
    };
    const stem = (name: unknown) => path.parse(path.basename(String(name).replace(/[/\\:]/g, '-'))).name.replace(/ \(edited\)$/, '').slice(0, 120) || 'Document';
    ipcMain.handle('pdf:ready', async (e) => {
      const o = of(e);
      const p = m.profileOf(this.#to.state, o.profile) ?? this.#to.state.profiles[0]!;
      const dark = p.look.mode === 'dark' || (p.look.mode === 'system' && nativeTheme.shouldUseDarkColors);
      const data = o.file ? await fs.promises.readFile(o.file).catch(() => null) : null;
      return { colors: palette(p.look, dark), dark, mac: process.platform === 'darwin', file: o.data ?? (o.file && data ? { name: path.basename(o.file), data: new Uint8Array(data) } : null), gone: Boolean(o.file && !data) };
    });
    ipcMain.handle('pdf:dirty', (e, on: unknown) => {
      const o = of(e);
      o.dirty = Boolean(on);
      o.own?.setDocumentEdited(o.dirty);
      this.#to.changed();
    });
    ipcMain.handle('pdf:name', (e, name: unknown) => { const o = of(e); o.title = m.cleanName(String(name), ROOMS[o.room].title, 120); o.own?.setTitle(`${o.title}, Dockyard`); this.#to.changed(); });
    // Always a copy, and never over a file that was there. Saving again replaces the copy of this window
    ipcMain.handle('pdf:save', async (e, name: unknown, data: unknown) => {
      const o = of(e, 'pdf');
      if (!(data instanceof Uint8Array) || data.length > BIGGEST || Buffer.from(data.subarray(0, 5)).toString('latin1') !== '%PDF-') throw new Error('Not a PDF');
      return keep(o, `${stem(name)} (edited).pdf`, data);
    });
    ipcMain.handle('pdf:show', (e) => { const { saved } = of(e); if (saved) shell.showItemInFolder(saved); });

    // ---------- signatures ----------
    const answer = async (f: () => unknown) => { try { return await f(); } catch (x) { return { error: x instanceof Error ? x.message : 'That didn’t work.' }; } };
    const signs = () => this.#to.state.signs.map(viewOf);
    const signOf = (id: unknown) => { const x = this.#to.state.signs.find((y) => y.id === id); if (!x) throw new Error('It isn’t here any more.'); return x; };
    const writeSigns = (all: Signature[]) => { this.#to.state.signs = all; this.#to.store.save(); return signs(); };
    ipcMain.handle('sign:list', (e) => { of(e, 'pdf'); return signs(); });
    ipcMain.handle('sign:keep', (e, name: unknown, ink: unknown, password: unknown, hint: unknown) => { of(e, 'pdf'); return answer(async () => { roomFor(this.#to.state.signs); const s = await lockSign(String(name), ink, String(password), String(hint)); return writeSigns([...this.#to.state.signs, s]); }); });
    ipcMain.handle('sign:open', (e, id: unknown, password: unknown) => { of(e, 'pdf'); return answer(() => openSign(signOf(id), String(password))); });
    ipcMain.handle('sign:change', (e, id: unknown, old: unknown, password: unknown, hint: unknown) => { of(e, 'pdf'); return answer(async () => { const s = await relockSign(signOf(id), String(old), String(password), String(hint)); return writeSigns(this.#to.state.signs.map((x) => (x.id === s.id ? s : x))); }); });
    ipcMain.handle('sign:remove', (e, id: unknown) => { of(e, 'pdf'); return writeSigns(this.#to.state.signs.filter((x) => x.id !== id)); });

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
      await replace(`${drawing}.part`, drawing);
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
    this.#listed = listed;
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
    const printed = (o: Open) => {
      o.view.setBackgroundColor('#ffffff'); // it is under the page on paper too
      return o.view.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
    };
    ipcMain.handle('docs:pdf', async (e, name: unknown) => {
      const o = of(e, 'docs', 'seo', 'bills');
      const made = await printed(o);
      o.saved = null;
      return keep(o, `${fileBase(String(name))}.pdf`, made);
    });
    ipcMain.handle('docs:paper', (e) => new Promise<void>((done, no) => { of(e, 'docs', 'seo', 'bills'); e.sender.print({ printBackground: true }, (ok, why) => (ok || /cancel/i.test(why) ? done() : no(new Error(why)))); }));
    ipcMain.handle('docs:file', (e, kind: unknown, name: unknown, text: unknown, again: unknown) => {
      const o = of(e, 'docs', 'seo', 'data');
      const may = ['html', 'md', 'csv', ...(o.room === 'data' ? ['json', 'yaml', 'toml', 'xml', 'tsv'] : o.room === 'docs' ? ['docx', 'rtf'] : [])].includes(kind as string);
      if (!may || !(kind === 'docx' ? text instanceof Uint8Array : typeof text === 'string') || (text as string | Uint8Array).length > BIGGEST) throw new Error('That can’t be saved');
      // Again means over the copy that this window made before
      if (!again || !o.saved?.endsWith(`.${kind}`)) o.saved = null;
      return keep(o, `${fileBase(String(name))}.${kind}`, Buffer.from(text as string));
    });
    ipcMain.handle('docs:copy', (e, html: unknown, text: unknown) => { const o = of(e, 'docs', 'seo', 'data'); if (o.room === 'data') return clipboard.writeText(String(text)); return clipboard.write([new ClipboardItem({ 'text/html': new Blob([String(html)], { type: 'text/html' }), 'text/plain': new Blob([String(text)], { type: 'text/plain' }) })]); });
    ipcMain.handle('docs:link', (e, url: unknown) => { of(e, 'docs', 'seo', 'data', 'preview', 'contacts', 'calendar'); if (/^(https?|mailto|tel):/i.test(String(url))) this.#to.browsers.outside(String(url)); });
    // ---------- the SEO audit ----------
    ipcMain.handle('seo:start', (e) => { const { look } = of(e, 'seo', 'preview'); return { url: look?.url ?? '', app: look?.app ?? '' }; });
    ipcMain.handle('seo:get', (e, url: unknown, from: unknown, how: unknown) => { of(e, 'seo', 'preview'); return get(String(url), String(from), how === 'head' || how === 'picture' ? how : 'page'); });
    ipcMain.handle('seo:visit', (e, url: unknown, signed: unknown) => {
      const { look } = of(e, 'seo');
      // The login goes only to the site that it belongs to
      const own = signed && look && URL.parse(String(url))?.origin === URL.parse(look.url)?.origin;
      if (signed && !own) throw new Error('Your login isn’t for this site');
      return visit(String(url), own ? look.partition : null);
    });
    ipcMain.handle('seo:stop', (e) => { of(e, 'seo', 'preview'); stopAll(); });
    ipcMain.handle('seo:keep', (e, title: unknown, text: unknown) => {
      of(e, 'seo', 'data');
      this.write(String(title), String(text));
    });
    // ---------- email ----------
    const MAILS = ['bills', 'pdf', 'image', 'docs', 'contacts'] as const;
    ipcMain.handle('mail:who', (e, text: unknown) => { of(e, ...MAILS); return state().off.includes('contacts') ? [] : mailsFor(state().contacts, String(text).slice(0, 100)); });
    ipcMain.handle('mail:ready', (e, brand: unknown) => { of(e, ...MAILS); return this.#to.mail.ready(String(brand)); });
    ipcMain.handle('mail:paper', async (e) => { const o = of(e, 'bills', 'docs'); return new Uint8Array(await printed(o)); });
    ipcMain.handle('mail:send', (e, from: unknown, letter: unknown, raw: unknown) => {
      of(e, ...MAILS);
      return this.#to.mail.answer(() => {
        const files = list(raw).map(rec).map((f) => ({ name: path.basename(String(f.name).replace(/[/\\:]/g, '-')), data: f.data }));
        // Only what a tool makes: PDFs and pictures
        if (files.some((f) => !(f.data instanceof Uint8Array) || !(f.name.endsWith('.pdf') ? Buffer.from(f.data.subarray(0, 5)).toString('latin1') === '%PDF-' : /\.(jpg|png|webp)$/.test(f.name) && ['jpeg', 'png', 'webp'].includes(kindOf(f.data) ?? '')))) throw new MailTrouble('That file can’t go with an email.');
        return this.#to.mail.send(from, letter, files as Attached[]);
      });
    });
    /** What is set up in the window itself */
    ipcMain.handle('room:go', (e, where: unknown) => { const o = of(e, ...MAILS, 'money'); const w = this.#to.windows.get(o.profile); if (!w || (where !== 'sync' && where !== 'mail')) return; if (o.own) w.show(); w.tell('command', where); });
    // ---------- the business ----------
    const shop = () => ({ ...shopOf(state()), sync: this.#to.sync.on, mail: this.#to.mail.view().senders.length > 0 });
    ipcMain.handle('bills:load', (e) => { of(e, 'bills'); return shop(); });
    ipcMain.handle('bills:put', (e, kind: unknown, raw: unknown) => { of(e, 'bills'); if (!isShopKind(kind)) throw new Error('There is nothing like that'); Object.assign(state(), { [kind]: putIn(state(), kind, raw) }); this.#to.store.save(); if (kind === 'brands') this.#to.changed(); });
    ipcMain.handle('bills:drop', (e, kind: unknown, id: unknown) => { of(e, 'bills'); if (!isShopKind(kind)) throw new Error('There is nothing like that'); Object.assign(state(), takeOut(shopOf(state()), kind, String(id))); this.#to.store.save(); return shop(); });
    // ---------- the money of the person ----------
    const money = () => ({ ...moneyOf(state()), sync: this.#to.sync.on });
    ipcMain.handle('money:load', (e) => { of(e, 'money'); return money(); });
    ipcMain.handle('money:put', (e, kind: unknown, raw: unknown) => { of(e, 'money'); if (!isMoneyKind(kind)) throw new Error('There is nothing like that'); Object.assign(state(), { [kind]: keepIn(state(), kind, raw) }); this.#to.store.save(); });
    ipcMain.handle('money:drop', (e, kind: unknown, id: unknown) => { of(e, 'money'); if (!isMoneyKind(kind)) throw new Error('There is nothing like that'); Object.assign(state(), takeFrom(moneyOf(state()), kind, String(id))); this.#to.store.save(); return money(); });
    // ---------- contacts ----------
    const people = () => ({ contacts: state().contacts, accounts: this.#to.people.view(), sync: this.#to.sync.on });
    const keepPeople = (all: m.Saved['contacts']) => { state().contacts = all; this.#to.store.save(); this.#to.people.changed(); };
    const tried = async <T>(f: () => Promise<T> | T): Promise<T | { error: string }> => { try { return await f(); } catch (x) { if (!(x instanceof DavTrouble)) console.error(x); return { error: x instanceof DavTrouble ? x.message : 'That didn’t work. Try it again.' }; } };
    ipcMain.handle('contacts:load', (e) => { of(e, 'contacts'); return people(); });
    ipcMain.handle('contacts:put', (e, _: unknown, raw: unknown) => { of(e, 'contacts'); keepPeople(keepContact(state().contacts, raw)); });
    ipcMain.handle('contacts:drop', (e, _: unknown, raw: unknown) => { of(e, 'contacts'); const gone = new Set(list(raw).length ? list(raw) : [raw]); keepPeople(state().contacts.filter((c) => !gone.has(c.id))); return people(); });
    /** Many at once, such as from a file */
    ipcMain.handle('contacts:bring', (e, raw: unknown) => { of(e, 'contacts'); const by = new Map(state().contacts.map((c) => [c.id, c])); for (const c of readContacts(raw)) by.set(c.id, c); if (by.size > MOST_CONTACTS) return { error: `Dockyard keeps ${MOST_CONTACTS.toLocaleString('en')} contacts at most.` }; keepPeople([...by.values()]); return people(); });
    ipcMain.handle('contacts:save', (e, name: unknown, text: unknown) => { const o = of(e, 'contacts'); o.saved = null; const file = path.basename(String(name).replace(/[/\\:]/g, '-')); if (!/^[^.].*\.(vcf|csv)$/.test(file)) throw new Error('Not a file of contacts'); return keep(o, file, Buffer.from(String(text))); });
    ipcMain.handle('contacts:wanted', (e) => { of(e, 'contacts'); const id = this.#who; this.#who = null; return id; });
    ipcMain.handle('contacts:look', (e, raw: unknown) => { of(e, 'contacts'); return tried(() => this.#to.people.look(raw)); });
    ipcMain.handle('contacts:add', (e, raw: unknown) => { of(e, 'contacts'); return tried(() => this.#to.people.add(raw)); });
    ipcMain.handle('contacts:forget', (e, id: unknown) => { of(e, 'contacts'); this.#to.people.forget(String(id)); return people(); });
    ipcMain.handle('contacts:again', async (e, id: unknown, answer: unknown) => { of(e, 'contacts'); if (typeof id === 'string') await this.#to.people.sync(id, answer === 'yes' || answer === 'no' ? answer : undefined); else await this.#to.people.all(); return people(); });
    // ---------- the calendar ----------
    const diary = (o: Open) => ({ events: state().events, accounts: this.#to.diary.view(), sync: this.#to.sync.on, tasks: this.#to.reminders.timed(o.profile), links: state().me.calendars.map((url, n) => ({ n, ...lookOfLink(state().me.looks, url) })), h24: state().me.h24, behind: state().behind });
    const keepDiary = (all: m.Saved['events']) => { state().events = all; this.#to.diary.changed(); this.#to.changed(true); this.#to.nearing.look(); };
    ipcMain.handle('calendar:load', (e) => diary(of(e, 'calendar')));
    ipcMain.handle('calendar:put', (e, _: unknown, raw: unknown) => { of(e, 'calendar'); keepDiary(keepEv(state().events, raw)); });
    ipcMain.handle('calendar:drop', (e, _: unknown, raw: unknown) => { const o = of(e, 'calendar'); const gone = new Set(list(raw).length ? list(raw) : [raw]); keepDiary(state().events.filter((x) => !gone.has(x.id))); return diary(o); });
    /** Several at once: of a file, or the two that one becomes */
    ipcMain.handle('calendar:bring', (e, raw: unknown) => { const o = of(e, 'calendar'); const by = new Map(state().events.map((x) => [x.id, x])); for (const x of readEvents(raw)) by.set(x.id, x); if (by.size > MOST_EVENTS) return { error: `Dockyard keeps ${MOST_EVENTS.toLocaleString('en')} events at most.` }; keepDiary([...by.values()]); return diary(o); });
    ipcMain.handle('calendar:save', (e, name: unknown, text: unknown) => { const o = of(e, 'calendar'); o.saved = null; const file = path.basename(String(name).replace(/[/\\:]/g, '-')); if (!/^[^.].*\.ics$/.test(file)) throw new Error('Not a file of a calendar'); return keep(o, file, Buffer.from(String(text))); });
    ipcMain.handle('calendar:wanted', (e) => { of(e, 'calendar'); const x = this.#day; this.#day = null; return x; });
    ipcMain.handle('calendar:tick', (e, id: unknown) => { const o = of(e, 'calendar'); this.#to.reminders.tick(o.profile, String(id)); return diary(o); });
    /** What is in the calendars of links, which are only looked at */
    ipcMain.handle('calendar:links', async (e, from: unknown, to: unknown, again: unknown) => {
      of(e, 'calendar');
      const { calendars } = state().me;
      const each = await Promise.all(calendars.map(async (url, n) => { const x = await this.#to.online.events([url], Number(from), Number(to), again === true); return { n, bad: x.bad.length > 0, all: x.all }; }));
      return { all: each.flatMap((x) => x.all.map((h) => ({ ...h, link: x.n }))), bad: each.filter((x) => x.bad).map((x) => x.n) };
    });
    ipcMain.handle('calendar:link', (e, text: unknown, drop: unknown, look: unknown) => {
      const o = of(e, 'calendar');
      const { me } = state();
      const url = typeof text === 'string' ? calendarFrom(text) : null;
      const named = (to: string) => { const was = lookOfLink(me.looks, to); const x = rec(look); me.looks = withLook(me.looks, me.calendars, to, { name: typeof x.name === 'string' ? x.name : was.name, color: typeof x.color === 'string' ? x.color : was.color }); };
      const at = typeof drop === 'number' ? me.calendars[drop] : undefined;
      if (at && look) named(at);
      else if (typeof drop === 'number') me.calendars = me.calendars.filter((_, n) => n !== drop);
      else if (!url) return { error: 'That isn’t the link of a calendar. It begins with https:// or webcal://, and often ends in .ics' };
      else if (me.calendars.length >= LIMIT.calendars) return { error: `There are ${LIMIT.calendars} already.` };
      else {
        const had = me.calendars.includes(url);
        const used = [...me.calendars.map((c) => lookOfLink(me.looks, c).color), ...this.#to.diary.view().map((a) => a.color)];
        me.calendars = [...new Set([...me.calendars, url])];
        look = { ...(had ? {} : { color: freshColor(used) }), ...rec(look) };
        named(url);
      }
      this.#to.changed(true);
      return diary(o);
    });
    ipcMain.handle('calendar:look', (e, raw: unknown) => { of(e, 'calendar'); return tried(() => this.#to.diary.look(raw)); });
    ipcMain.handle('calendar:add', (e, raw: unknown, books: unknown) => { of(e, 'calendar'); return tried(() => { for (const b of list(books)) this.#to.diary.add({ ...rec(raw), ...rec(b) }); return 'ok'; }); });
    ipcMain.handle('calendar:call', (e, id: unknown, raw: unknown) => { const o = of(e, 'calendar'); this.#to.diary.call(String(id), raw); return diary(o); });
    ipcMain.handle('calendar:forget', (e, id: unknown, drop: unknown) => { const o = of(e, 'calendar'); this.#to.diary.forget(String(id)); keepDiary(drop === true ? state().events.filter((x) => x.home !== id) : state().events.map((x) => (x.home === id ? { ...x, home: '' } : x))); return diary(o); });
    ipcMain.handle('calendar:again', async (e, id: unknown, answer: unknown) => { const o = of(e, 'calendar'); if (typeof id === 'string') await this.#to.diary.sync(id, answer === 'yes' || answer === 'no' ? answer : undefined); else await this.#to.diary.all(); return diary(o); });
    // ---------- pictures ----------
    for (const room of ['image', 'words'] as const) ipcMain.handle(`${room}:wanted`, (e) => { of(e, room); return this.#pictures[room].splice(0); });
    ipcMain.handle('words:how', (e, x: unknown) => { of(e, 'image'); if (x && small(x)) { state().kit.words = x; this.#to.store.save(); } return state().kit.words ?? null; });
    ipcMain.handle('words:langs', (e) => { of(e, 'words', 'image'); return langs.has(); });
    ipcMain.handle('words:get', (e, lang: unknown) => { of(e, 'words', 'image'); return answer(() => langs.get(lang)); });
    ipcMain.handle('words:save', (e, name: unknown, text: unknown) => { const o = of(e, 'words', 'image'); o.saved = null; return keep(o, `${stem(name)}.txt`, Buffer.from(String(text).slice(0, 5_000_000))); });
    ipcMain.handle('words:write', (e, name: unknown, text: unknown) => { of(e, 'words', 'image'); this.write(stem(name), String(text)); });
    /** One goes to the Downloads. Many go into a folder of their own there */
    ipcMain.handle('image:save', async (e, raw: unknown) => {
      const o = of(e, 'image');
      const files = list(raw).slice(0, 200).map(rec).map((f) => ({ name: path.basename(String(f.name).replace(/[/\\:]/g, '-')), data: f.data }));
      if (!files.length || files.some((f) => !(f.data instanceof Uint8Array) || f.data.length > BIGGEST || !/^[^.].*\.(jpg|png|webp)$/.test(f.name) || !['jpeg', 'png', 'webp'].includes(kindOf(f.data)))) throw new Error('Not a picture');
      o.saved = null;
      if (files.length === 1) return keep(o, files[0]!.name, files[0]!.data as Uint8Array);
      const dir = freeName(electron.getPath('downloads'), 'Pictures');
      await fs.promises.mkdir(dir);
      for (const f of files) await fs.promises.writeFile(path.join(dir, f.name), f.data as Uint8Array, { flag: 'wx' });
      o.saved = dir;
      return path.basename(dir);
    });
    ipcMain.handle('image:copy', (e, png: unknown) => { of(e, 'image'); if (!(png instanceof Uint8Array) || kindOf(png) !== 'png') throw new Error('Not a picture'); return clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]); });
    // ---------- the API client ----------
    let asks: Requests | null = null; // read when it is first opened
    const requests = () => (asks ??= new Requests(this.#to.store.dir, safeStorage));
    ipcMain.handle('api:load', (e) => { of(e, 'api'); return requests().kept; });
    ipcMain.handle('api:keep', (e, all: unknown) => { of(e, 'api'); requests().keep(all); });
    ipcMain.handle('api:send', (e, raw: unknown) => { const o = of(e, 'api'); return sendAsk(o.id, raw); });
    ipcMain.handle('api:stop', (e) => { stopAsk(of(e, 'api').id); });
    ipcMain.handle('api:save', (e, name: unknown, data: unknown) => {
      const o = of(e, 'api');
      const file = path.basename(String(name).replace(/[/\\:]/g, '-')).replace(/^\.+/, '').slice(0, 160) || 'Answer';
      if (!(data instanceof Uint8Array) || data.length > BIGGEST) throw new Error('That can’t be saved');
      o.saved = null;
      // Nothing that a double click would run
      return keep(o, /\.(json|txt|csv|xml|html|ya?ml|pdf|png|jpe?g|webp|gif|svg|zip|bin|md|log|ico|avif|bmp|mp[34]|wav|ogg|webm|woff2?|gz|tar|xlsx|docx|pptx)$/i.test(file) ? file : `${file}.bin`, data);
    });
    /** As a tree or a table */
    ipcMain.handle('api:look', (e, name: unknown, data: unknown) => { of(e, 'api'); if (data instanceof Uint8Array && data.length < BIGGEST) this.open('data', { data: { name: `${stem(name)}.json`, data } }); });
    // ---------- the other tools ----------
    ipcMain.handle('room:kit', (e) => state().kit[of(e).room] ?? null);
    ipcMain.handle('room:keep', (e, what: unknown) => { const o = of(e, 'image', 'devkit', 'preview', 'bills', 'money', 'words', 'contacts', 'calendar', 'api', 'files'); if (!small(what)) throw new Error('That is too much to keep'); state().kit[o.room] = what; this.#to.store.save(); });
    ipcMain.handle('room:copy', (e, text: unknown) => { of(e, 'image', 'devkit', 'preview', 'bills', 'words', 'contacts', 'api'); return clipboard.writeText(String(text).slice(0, 20_000_000)); });
    // What was tried in the developer kit goes on in the Data editor
    ipcMain.handle('room:data', (e, text: unknown) => { of(e, 'devkit'); if (typeof text === 'string' && text.length < BIGGEST && !state().off.includes('json')) this.data('Data.json', text); });
    /** Out of sight, and still open */
    ipcMain.handle('room:canLink', (e) => { of(e); return to.sync.storage() !== null; });
    ipcMain.handle('room:link', async (e) => { const { saved } = of(e); try { if (saved) await to.files.share({ path: saved }, 'week'); return null; } catch (x) { return x instanceof Error ? x.message : 'That didn’t work.'; } });
    ipcMain.handle('docs:page', (e, id: unknown) => { of(e, 'docs'); return { on: to.sync.storage() !== null, link: state().pages.find((p) => p.id === id)?.link ?? '' }; });
    ipcMain.handle('docs:publish', async (e, id: unknown, title: unknown, html: unknown) => {
      of(e, 'docs');
      if (!state().docs.some((d) => d.id === id) || typeof html !== 'string' || html.length > BIGGEST) throw new Error('That can’t be a page');
      try { const link = await to.files.cloud.publish(String(id), String(title).trim() || 'Page', asPage(html)); clipboard.writeText(link); return { link }; } catch (x) { return { error: x instanceof Error ? x.message : 'That didn’t work.' }; }
    });
    ipcMain.handle('room:away', (e) => { const o = of(e, ...m.FLOATS); if (!o.own) this.#to.windows.get(o.profile)?.tell('command', 'away'); });
    ipcMain.handle('room:close', (e) => { void this.close(of(e).id); });
  }

  /** Pictures that wait for the image tools. They join those that somebody had there last */
  readonly #pictures: Record<'image' | 'words', { name: string; type: string; data: Uint8Array }[]> = { image: [], words: [] };
  picture(what: { name: string; type: string; data: Uint8Array }, room: 'image' | 'words' = 'image'): void {
    this.#pictures[room].push(what);
    const last = this.#last(room);
    if (!last) return this.open(room);
    this.show(last.id);
    last.view.webContents.send('docs:tell', 'open');
  }

  #listed: (docs: Doc[]) => Doc[] = (docs) => docs;
  /** A new document, from text that came from elsewhere */
  /** In the Data editor, as if it was a file that was never saved */
  data(name: string, text: string): void {
    if (text.length > BIGGEST) throw new Error('It is too long');
    this.open('data', { data: { name, data: new Uint8Array(Buffer.from(text)) } });
  }
  write(title: string, text: string): void {
    const { docs } = this.#to.state;
    if (text.length > MOST.text) throw new Error('It is too long');
    if (docs.length >= MOST.docs) throw new Error('There are too many documents');
    const doc = readDoc({ id: newId(), title, text, at: Date.now(), style: {} });
    this.#listed([...docs, doc]);
    this.arrived();
    this.doc(doc.id);
  }

  /** Somebody that is opened by their name */
  #who: string | null = null;
  person(id: string): void { this.#who = id; this.open('contacts'); for (const o of this.#open.values()) if (o.room === 'contacts') o.view.webContents.send('docs:tell', 'open'); }

  /** A day of the calendar that is opened, and an event on it. `new` writes one */
  #day: { at: number; id: string | null } | null = null;
  day(at: number, id: string | null): void { this.#day = { at, id }; this.open('calendar'); for (const o of this.#open.values()) if (o.room === 'calendar') o.view.webContents.send('docs:tell', 'open'); }

  /** A document that is opened by its name. Its window asks for it when it is there */
  #wanted: string | null = null;
  doc(id: string): void {
    if (!this.#to.state.docs.some((d) => d.id === id)) return;
    this.#wanted = id;
    this.open('docs');
    for (const o of this.#open.values()) if (o.room === 'docs') o.view.webContents.send('docs:tell', 'open');
  }

  #last(room: Room): Open | undefined { return [...this.#open.values()].filter((o) => o.room === room).sort((a, b) => b.used - a.used)[0]; }
  #of(id: string): Open | undefined { return [...this.#open.values()].find((o) => o.id === id); }

  /** What somebody asked for by its name: the one that they had last, or a new one */
  go(room: Room): void { const last = this.#last(room); if (last) this.show(last.id); else this.open(room); }

  open(room: Room = 'pdf', what: { file?: string; data?: Open['data']; paper?: Open['paper']; look?: Open['look'] } = {}): void {
    const same = [...this.#open.values()].find((x) => x.room === room && (ONE.includes(room) || (what.file !== undefined && x.file === what.file) || (what.look && x.look?.url === what.look.url && x.look.partition === what.look.partition)));
    if (same) return this.show(same.id);
    // One is enough for what is printed
    if (room === 'print') for (const x of this.#open.values()) if (x.room === room) this.#remove(x);
    const at = this.#to.front();
    const view = new WebContentsView({ webPreferences: { preload: path.join(import.meta.dirname, 'pdf.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: room === 'docs' && process.platform === 'darwin', partition: room === 'docs' || room === 'data' ? 'docs' : room === 'files' ? 'files' : 'pdf' } });
    const wc = view.webContents;
    const key = wc.id;
    const o: Open = { id: `${floats(room) ? 'float' : 'tool'}${key}`, view, profile: at?.profile ?? this.#to.state.profiles[0]!.id, own: null, title: '', used: Date.now(), going: null, look_: '', room, file: what.file ?? null, data: what.data ?? null, paper: what.paper ?? null, look: what.look ?? null, saved: null, dirty: false, made: null };
    this.#open.set(key, o);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('focus', () => { o.used = Date.now(); });
    if (room === 'docs') wc.on('context-menu', (_, p) => {
      const words: MenuItemConstructorOptions[] = p.dictionarySuggestions.slice(0, 5).map((w) => ({ label: w, click: () => wc.replaceMisspelling(w) }));
      if (words.length) words.push({ type: 'separator' });
      if (p.isEditable || p.selectionText.trim()) Menu.buildFromTemplate([...words, ...(p.isEditable ? [{ role: 'cut' as const }] : []), { role: 'copy' }, ...(p.isEditable ? [{ role: 'paste' as const }, { role: 'pasteAndMatchStyle' as const }, { role: 'selectAll' as const }] : [])]).popup();
    });
    // It crashed. There is nothing left to save, and a white page helps nobody
    wc.on('render-process-gone', (_, d) => { if (d.reason === 'clean-exit' || !this.#open.has(key)) return; this.#remove(o); this.#to.front()?.tell('toast', { text: `${o.title || ROOMS[room].title} had to be closed`, detail: 'Something in it went wrong. Open it again' }); });
    void wc.loadURL(`${SCHEME}://app/${room}.html`);
    // What goes on paper is a question about the page behind it. And without a window there is nowhere else
    if (room === 'print' || !at || this.#to.locks.is(at.profile)) this.apart(o.id);
    else { at.host(view); this.show(o.id); }
  }

  // ---------- where they are ----------

  /** To the front, in the window that somebody is at. One that has a window of its own stays there */
  show(id: string): void {
    const o = this.#of(id);
    if (!o) return;
    o.used = Date.now();
    if (o.own) { if (o.own.isMinimized()) o.own.restore(); return o.own.focus(); }
    const at = this.#to.front();
    if (at && at.profile !== o.profile && !this.#to.locks.is(at.profile)) this.#move(o, at.profile);
    this.#to.changed();
    const w = this.#to.windows.get(o.profile);
    w?.tell('show', o.id);
    if (w && !w.focused) w.show();
  }
  #move(o: Open, profile: string): void {
    this.#to.windows.get(o.profile)?.unhost(o.view);
    o.profile = profile;
    this.#to.windows.get(profile)?.host(o.view);
  }

  /** Into a window of its own, such as for a second screen */
  apart(id: string): void {
    const o = this.#of(id);
    if (!o || o.own) return;
    this.#to.windows.get(o.profile)?.unhost(o.view);
    const { title, width, height } = ROOMS[o.room];
    const win = new BaseWindow({ width, height, minWidth: 640, minHeight: 480, title: `${o.title || title}, Dockyard`, autoHideMenuBar: true, backgroundColor: '#e9ebea', ...(process.platform === 'linux' ? { icon: path.join(import.meta.dirname, 'icon.png') } : {}) });
    o.own = win;
    o.view.setBorderRadius(0);
    const fit = () => { const b = win.getContentBounds(); o.view.setBounds({ x: 0, y: 0, width: b.width, height: b.height }); };
    win.contentView.addChildView(o.view);
    o.view.setVisible(true);
    fit();
    win.on('resize', fit);
    win.on('focus', () => { o.used = Date.now(); });
    keyboardTo(win, () => o.view.webContents?.focus()); // it may be closed by then
    win.on('close', (e) => { if (o.own !== win || !this.#open.has(o.view.webContents.id)) return; e.preventDefault(); void this.close(o.id).then((gone) => { if (gone && this.#to.quitting) electron.quit(); }); });
    if (o.dirty) win.setDocumentEdited(true);
    o.view.webContents.focus();
    this.#to.changed();
  }
  /** Back into the window of the profile */
  back(id: string): void {
    const o = this.#of(id);
    const at = this.#to.front();
    if (!o?.own || !at || this.#to.locks.is(at.profile)) return;
    const win = o.own;
    o.own = null;
    win.contentView.removeChildView(o.view);
    win.destroy();
    o.profile = at.profile;
    at.host(o.view);
    this.show(o.id);
  }

  // ---------- when they go ----------

  /** Whether it may go. What saves by itself does that first, also what was done in the last moment. A page that hangs isn't waited for */
  async #may(o: Open): Promise<boolean> {
    const wc = o.view.webContents;
    const ask = (message: string, detail: string) => {
      if (this.sure) return true;
      const win = o.own ?? this.#to.windows.get(o.profile)?.win;
      if (!o.own) this.show(o.id);
      const options = { type: 'question' as const, message, detail, buttons: ['Close it', 'Cancel'], defaultId: 1, cancelId: 1 };
      return (win ? dialog.showMessageBoxSync(win, options) : dialog.showMessageBoxSync(options)) === 0;
    };
    if (KEEPS.includes(o.room)) {
      const kept = await Promise.race([wc.executeJavaScript('window.leave?.()').catch((x: unknown) => console.error(x)), new Promise((done) => setTimeout(done, 2000))]);
      if (kept === 'form') return ask('Close it without saving?', 'What you typed in the form is lost.');
      return kept !== false || ask(`Close ${ROOMS[o.room].title} without the last changes?`, 'They couldn’t be saved. Is the disk full?');
    }
    return !o.dirty || ask('Close it without saving?', `What you changed in ${o.title || 'this PDF'} is lost.`);
  }
  /** They have said that everything may go, when Dockyard asked */
  sure = false;
  /** What would be lost if all of them closed now. What saves by itself does so first */
  async unsaved(): Promise<string[]> {
    const said = await Promise.all([...new Set(this.#open.values())].map(async (o) => {
      const name = this.#to.locks.is(o.profile) ? 'a tool' : o.title || ROOMS[o.room].title;
      if (!KEEPS.includes(o.room)) return o.dirty ? `What you changed in ${name} isn’t saved.` : null;
      const kept = await Promise.race([o.view.webContents.executeJavaScript('window.leave?.()').catch(() => undefined), new Promise((done) => setTimeout(done, 2000))]);
      return kept === 'form' ? `What you typed in a form in ${name} isn’t saved.` : kept === false ? `The last changes in ${name} couldn’t be saved.` : null;
    }));
    return said.filter((x) => x !== null);
  }
  /** It says whether it is gone */
  close(id: string): Promise<boolean> {
    const o = this.#of(id);
    if (!o) return Promise.resolve(true);
    o.going ??= this.#may(o).then((yes) => { if (yes) this.#remove(o); else this.#to.stay(); return yes; }).finally(() => { o.going = null; });
    return o.going;
  }
  /** The window of a profile closes. One after the other, because each may ask */
  async leaveAll(profile: string): Promise<boolean> {
    for (const o of this.#in(profile)) if (!(await this.close(o.id))) return false;
    return true;
  }
  #in(profile: string): Open[] { return [...this.#open.values()].filter((o) => o.profile === profile && !o.own); }
  has(profile: string): boolean { return this.#in(profile).length > 0; }
  #remove(o: Open): void {
    const wc = o.view.webContents;
    for (const [key, x] of this.#open) if (x === o) this.#open.delete(key);
    if (o.own) { if (!o.own.isDestroyed()) { o.own.contentView.removeChildView(o.view); o.own.destroy(); } } else this.#to.windows.get(o.profile)?.unhost(o.view);
    if (wc && !wc.isDestroyed()) wc.close();
    if ((o.room === 'seo' || o.room === 'preview') && ![...this.#open.values()].some((x) => x.room === 'seo' || x.room === 'preview')) stopAll();
    this.#to.changed();
  }
  /** Which tool a page is, if it is one */
  roomOf(wc: WebContents): Room | null { return this.#open.get(wc.id)?.room ?? null; }

  /** The window that they were in went without a question, such as when its profile was deleted at another computer */
  left(profile: string): void {
    for (const o of this.#in(profile)) {
      if (this.#to.quitting) this.#remove(o);
      else if (this.#to.windows.has(profile)) this.#move(o, profile);
      else this.apart(o.id);
    }
  }

  // ---------- what the window of a profile knows of them ----------

  view(profile: string): ToolView[] {
    return [...this.#open.values()].filter((o) => o.profile === profile && o.room !== 'print').map((o) => ({ id: o.id, room: o.room as m.RoomId, title: o.title, dirty: o.dirty && !KEEPS.includes(o.room), own: o.own !== null, used: o.used }));
  }
  /** Those that are screens there */
  pages(profile: string): { id: string; view: WebContentsView; floats: boolean }[] { return this.#in(profile).map((o) => ({ id: o.id, view: o.view, floats: floats(o.room) })); }
  /** The one that has the keyboard: a window of its own, or the screen in front */
  front(): { id: string; own: boolean } | null {
    const own = [...this.#open.values()].find((o) => o.own?.isFocused());
    const id = own?.id ?? this.#to.front()?.tool;
    return id ? { id, own: Boolean(own) } : null;
  }
  /** The profile has other colours */
  dye(profile: string, colors: Record<string, string>, dark: boolean): void {
    const look = JSON.stringify([colors, dark]);
    for (const o of this.#open.values()) {
      if (o.profile !== profile || o.look_ === look) continue;
      const first = !o.look_;
      o.look_ = look;
      if (first) continue; // it asked for them itself
      const wc = o.view.webContents;
      void wc.insertCSS(`#root > * { ${Object.entries(colors).map(([k, x]) => `--${k}: ${x} !important;`).join(' ')} }`).catch(() => {});
      void wc.executeJavaScript(`document.querySelector('#root > *')?.classList.toggle('dark', ${dark})`).catch(() => {});
    }
  }

  /** Closes what shows a page of a profile that is locked now */
  leave(is: (wc: WebContents) => boolean): void { for (const o of [...this.#open.values()]) if (o.paper && !o.paper.from.isDestroyed() && is(o.paper.from)) this.#remove(o); }
  /** Something came from another computer */
  arrived(): void { for (const o of this.#open.values()) if (o.room === 'docs' || o.room === 'bills' || o.room === 'money' || o.room === 'contacts' || o.room === 'calendar') o.view.webContents.send('docs:tell', 'changed'); }
  /** Tasks with a time, and the links, are in the calendar too */
  /** Something about the files is new, or one of them is to be shown */
  stored(what: 'changed' | 'open' = 'changed'): void { for (const o of this.#open.values()) if (o.room === 'files' || (o.room === 'bills' && what === 'changed')) o.view.webContents.send('docs:tell', what === 'open' ? 'open' : 'stored'); }
  timed(): void { for (const o of this.#open.values()) if (o.room === 'calendar') o.view.webContents.send('docs:tell', 'changed'); }
  /** ⌘P in one of them */
  print(id: string): void { this.#of(id)?.view.webContents.send('docs:tell', 'print'); }
}
