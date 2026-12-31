import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { net, type Session, type WebContents, webContents } from 'electron';
import { isOwnSite } from '../shared/fake.ts';
import type { AdsView } from '../shared/view.ts';
import { sameSite } from '../shared/web.ts';
import type { Engine } from './adengine.ts';
import type { Dockyard } from './dockyard.ts';
import { hushed, openerOf } from './page.ts';

const need = createRequire(import.meta.url);
const TEST = process.env.DOCKYARD_TEST_ADS;
const DAY = 86_400_000;
/** Kept by people for everybody, and fetched from their own home. Dockyard brings none along */
const ADS = ['https://easylist.to/easylist/easylist.txt', 'https://ublockorigin.github.io/uAssets/filters/filters.min.txt', 'https://ublockorigin.github.io/uAssets/filters/unbreak.min.txt'];
const TRACKERS = ['https://easylist.to/easylist/easyprivacy.txt'];
const file = 'engine-1.bin'; // another number when what is in it changes

/** Reads what a page is made of, so that only rules for that are looked up. It runs beside the page, where the page can't see it */
const LOOK = `(() => { const s = (globalThis.seen ??= { c: new Set(), i: new Set(), h: new Set() }); const o = { classes: [], ids: [], hrefs: [] }; const add = (set, list, x) => { if (x && typeof x === 'string' && x.length < 200 && !set.has(x) && set.size < 20000) { set.add(x); list.push(x); } }; for (const e of document.querySelectorAll('[class], [id], a[href]')) { for (const c of e.classList) add(s.c, o.classes, c); add(s.i, o.ids, e.id); if (e.localName === 'a') add(s.h, o.hrefs, e.getAttribute('href')); } return o; })()`;

async function fetched(url: string): Promise<string> {
  const r = await net.fetch(TEST ? `${TEST}?${encodeURIComponent(url)}` : url, { credentials: 'omit', signal: AbortSignal.timeout(60_000) });
  const text = r.ok ? await r.text() : '';
  // A page that says “sign in to the network” isn't a list
  if (!r.ok || text.length > 20_000_000 || !/^\s*[![]/.test(text)) throw new Error(`No list at ${url}`);
  return text;
}

/** Stops ads and trackers, if somebody asked for it. Everything is decided on this computer, by lists that it keeps */
export class Ads {
  readonly #to: Dockyard;
  readonly #dir: string;
  #engine: Engine | null = null;
  #state: AdsView['state'] = 'off';
  #at = 0;
  #with = false; // whether trackers are in the lists that are there
  #work: Promise<void> | null = null;
  /** The lists that are here are being read. What the first pages ask for waits for that, or they would show ads until somebody reloads them */
  #opening: Promise<unknown> | null = null;
  /** When something was stopped, for each app, since its page is there */
  readonly #here = new Map<string, number[]>();
  readonly #sessions = new Map<string, Session>();
  #soon: ReturnType<typeof setTimeout> | null = null;

  constructor(to: Dockyard) {
    this.#to = to;
    this.#dir = path.join(to.dir, 'ads');
    setInterval(() => { if (this.#on) this.#ready(); }, 6 * 3_600_000).unref();
  }

  get #on() { const s = this.#to.state; return s.ads.on && !s.off.includes('ads'); }
  view(): AdsView { const { on, trackers, except } = this.#to.state.ads; return { on, trackers, except, state: this.#on ? this.#state : 'off', at: this.#at, here: Object.fromEntries([...this.#here].map(([id, all]) => [id, all.length])) }; }

  /** After the setting changed, and when Dockyard starts */
  apply(): void {
    if (this.#on) this.#ready();
    else { this.#engine = null; this.#state = 'off'; this.#here.clear(); }
    for (const [login, s] of this.#sessions) this.#watch(login, s);
  }
  attach(login: string, s: Session): void { this.#sessions.set(login, s); this.#watch(login, s); }

  /** Opens the lists that are here, and gets new ones after some days */
  #ready(fresh = false): void {
    this.#work ??= (async () => {
      const { trackers } = this.#to.state.ads;
      if (!this.#engine) {
        this.#state = 'loading';
        let read = () => {};
        this.#opening = Promise.race([new Promise<void>((r) => { read = r; }), new Promise((r) => setTimeout(r, 5000))]);
        this.#to.changed();
        try {
          const is = JSON.parse(await fs.promises.readFile(path.join(this.#dir, 'lists.json'), 'utf8')) as { at: number; trackers: boolean; file: string };
          if (is.file === file) { this.#open(await fs.promises.readFile(path.join(this.#dir, file))); this.#at = is.at; this.#with = is.trackers; }
        } catch { /* there are none yet, or they are of another version */ }
        this.#opening = null;
        read();
      }
      if (this.#engine && !fresh && this.#with === trackers && Date.now() - this.#at < 4 * DAY && this.#at <= Date.now()) return;
      const lists = await Promise.all([...ADS, ...(trackers ? TRACKERS : [])].map(fetched));
      const bytes = await new Promise<Uint8Array>((done, no) => { const w = new Worker(path.join(import.meta.dirname, 'ads', 'adengine.cjs'), { workerData: { lists } }); w.once('message', done); w.once('error', no); w.once('exit', () => no(new Error('It ended early'))); });
      this.#open(bytes);
      [this.#at, this.#with] = [Date.now(), trackers];
      await fs.promises.mkdir(this.#dir, { recursive: true });
      await fs.promises.writeFile(path.join(this.#dir, `${file}.part`), bytes);
      await fs.promises.rename(path.join(this.#dir, `${file}.part`), path.join(this.#dir, file));
      await fs.promises.writeFile(path.join(this.#dir, 'lists.json'), JSON.stringify({ at: this.#at, trackers, file }));
    })().then(() => { this.#state = 'ready'; }, (e) => { console.error(e); this.#state = this.#engine ? 'old' : 'failed'; }).finally(() => {
      this.#work = null;
      if (!this.#on) { this.#engine = null; this.#state = 'off'; } else if (this.#state === 'ready' && this.#with !== this.#to.state.ads.trackers) this.#ready();
      this.#to.changed();
    });
  }
  #open(bytes: Uint8Array): void { this.#engine = (need('./ads/adengine.cjs') as typeof import('./adengine.ts')).open(bytes); }
  /** Gets new lists now */
  async fresh(): Promise<void> { if (!this.#on) return; this.#ready(true); await this.#work; }

  /** The app that a page belongs to, or null if it may show ads */
  #appOf(id: number | undefined, login: string, from: string): string | null {
    const { except } = this.#to.state.ads;
    const wc = id === undefined ? undefined : webContents.fromId(id);
    const page = wc && !wc.isDestroyed() ? this.#to.pageOf(openerOf(wc)) : undefined;
    if (page) return except.includes(page.id) ? null : page.id;
    // Work in the background. It goes with the apps of the same site and login
    return except.some((x) => { const app = this.#to.find(x)?.app; return app?.login === login && sameSite(app.url, from); }) ? null : '';
  }

  #watch(login: string, s: Session): void {
    const { danger } = this.#to;
    if (!this.#on && !danger.on) return s.webRequest.onBeforeRequest(null);
    // There can be only one who listens, so this also stops the pages of dangerous sites. For that alone it need not hear of the rest
    s.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'], ...(this.#on ? {} : { types: ['mainFrame'] }) }, async (d, done) => {
      let stop = false;
      try {
        if (d.resourceType === 'mainFrame') stop = danger.hit(d.url) !== null;
        if (this.#opening && d.resourceType !== 'mainFrame') await this.#opening;
        if (this.#engine && d.resourceType !== 'mainFrame' && !(d.webContentsId !== undefined && hushed.has(d.webContentsId))) {
          const from = d.frame?.url || d.webContents?.getURL() || d.referrer || '';
          const app = this.#appOf(d.webContentsId, login, from);
          const top = d.webContents?.getURL() || from;
          if (app !== null && from && !isOwnSite(URL.parse(top)?.hostname ?? '')) {
            stop = this.#engine.stops(d.url, /^https?:/.test(from) ? from : top, d.resourceType);
            if (stop && app) { this.#here.set(app, [...(this.#here.get(app) ?? []), Date.now()]); this.#tell(); }
          }
        }
      } catch (e) { console.error(e); } // a page is never held up by a mistake here
      done({ cancel: stop });
    });
  }
  /** A page may ask for hundreds at once. The number is drawn once a second */
  #tell(): void { this.#soon ??= setTimeout(() => { this.#soon = null; this.#to.changed(); }, 1000); }

  /** Hides the holes that ads leave, and those that come from the site itself */
  dress(id: string, wc: WebContents): void {
    const url = () => { const u = wc.isDestroyed() ? '' : wc.getURL(); return this.#engine && this.#on && !this.#to.state.ads.except.includes(id) && /^https?:/.test(u) && !isOwnSite(new URL(u).hostname) ? u : ''; };
    const hide = (css: string) => { if (css && !wc.isDestroyed()) void wc.insertCSS(css, { cssOrigin: 'user' }).catch(() => {}); };
    const look = async () => {
      const u = url();
      if (!u) return;
      const parts = (await wc.executeJavaScriptInIsolatedWorld(991, [{ code: LOOK }]).catch(() => null)) as Record<'classes' | 'ids' | 'hrefs', unknown> | null;
      const all = parts && Object.values(parts).every((x) => Array.isArray(x) && x.every((y) => typeof y === 'string')) ? (parts as { classes: string[]; ids: string[]; hrefs: string[] }) : null;
      if (all && u === url() && (all.classes.length || all.ids.length || all.hrefs.length)) hide(this.#engine!.hides(u, all));
    };
    let later: ReturnType<typeof setTimeout>[] = [];
    // Pages go on putting things in after they are there
    const again = () => { later.forEach(clearTimeout); later = [0, 1500, 5000].map((t) => setTimeout(() => void look(), t)); };
    // What a new page asks for first may be here before the word that it is there
    const anew = () => { const all = (this.#here.get(id) ?? []).filter((t) => t > Date.now() - 100); if (all.length) this.#here.set(id, all); else this.#here.delete(id); };
    wc.on('did-navigate', async () => { anew(); await this.#opening; const u = url(); if (u) hide(this.#engine!.hides(u, null)); });
    wc.on('dom-ready', () => void look());
    wc.on('did-stop-loading', again);
    wc.on('did-navigate-in-page', again);
    wc.once('destroyed', () => { later.forEach(clearTimeout); this.#here.delete(id); });
  }
}
