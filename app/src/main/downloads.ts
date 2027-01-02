import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app, type DownloadItem, type Session, shell, type WebContents } from 'electron';
import { formatOf } from '../shared/data.ts';
import { canAgain, isOver, type Load, type LoadState, partOf, readLoads, siteOfLoad, trimmed } from '../shared/loads.ts';
import * as m from '../shared/model.ts';
import type { LoadsView, LoadView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';
import { writeSafely } from './store.ts';

interface Live { item: DownloadItem; wc: WebContents | undefined; /** From a private tab: it is forgotten as soon as it is over */ secret: boolean; /** When something last came. The browser goes on telling the speed of a site that stopped sending */ came: number }

/** What is downloaded, and what was. In a file of its own that goes nowhere else: not into a sync, and not into a backup */
export class Downloads {
  readonly #to: Dockyard;
  readonly #file: string;
  /** Where the computer puts them, if nobody chose another folder */
  readonly #usual = app.getPath('downloads');
  #all: Load[] = [];
  readonly #live = new Map<string, Live>();
  /** Asked for once more: whose it is, by its address */
  readonly #again = new Map<string, Load>();
  #clock: NodeJS.Timeout | null = null;
  #turn = 0;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.#file = path.join(dir, 'downloads.json');
    try { this.#all = readLoads(JSON.parse(fs.readFileSync(this.#file, 'utf8'))); } catch { /* there is none yet */ }
  }
  flush(): void {
    const kept = this.#all.filter((x) => !this.#live.get(x.id)?.secret);
    try {
      if (kept.length) writeSafely(this.#file, JSON.stringify({ version: 1, all: kept }));
      else fs.rmSync(this.#file, { force: true });
    } catch { /* the files themselves are there */ }
  }

  /** The folder that was chosen, as long as it is there. Every tool that saves a file asks the app for it */
  apply(): string {
    const { folder } = this.#to.state;
    const there = folder !== null && (() => { try { fs.accessSync(folder, fs.constants.W_OK); return fs.statSync(folder).isDirectory(); } catch { return false; } })();
    const dir = there ? folder : this.#usual;
    if (app.getPath('downloads') !== dir) app.setPath('downloads', dir);
    return dir;
  }
  /** Only these may be opened or shown because a page of Dockyard asks for it */
  holds(file: unknown): file is string {
    return typeof file === 'string' && (path.dirname(path.resolve(file)) === path.resolve(app.getPath('downloads')) || this.#all.some((x) => x.file === file));
  }

  get size(): number { return this.#live.size; }
  busy(wc: WebContents): boolean { return [...this.#live.values()].some((x) => x.wc === wc); }
  view(profile: string): LoadsView { const on = this.#all.filter((x) => x.profile === profile && !isOver(x)); return { on: on.length, part: partOf(on), turn: this.#turn }; }
  async list(profile: string): Promise<LoadView[]> {
    const { off } = this.#to.state;
    return Promise.all(this.#all.filter((x) => x.profile === profile).map(async ({ login: _, profile: __, url, ...x }) => {
      const gone = x.state === 'done' && !(await fs.promises.access(x.file).then(() => true, () => false));
      const live = this.#live.get(x.id);
      return { ...x, gone, speed: x.state === 'going' && live && Date.now() - live.came < 3000 ? live.item.getCurrentBytesPerSecond() : 0, again: canAgain({ ...x, url, login: '', profile }), tool: gone || x.state !== 'done' ? null : /\.pdf$/i.test(x.file) && !off.includes('pdf') ? 'pdf' as const : formatOf(x.file) && !off.includes('json') ? 'data' as const : null };
    }));
  }

  started(item: DownloadItem, wc: WebContents | undefined, login: string): void {
    const url = item.getURLChain()[0] ?? item.getURL();
    const was = this.#again.get(url);
    this.#again.delete(url);
    const at = was ? null : wc && !wc.isDestroyed() ? this.#to.tabs.placeOf(wc) : null;
    const mine = was?.profile ?? at?.profile ?? this.#to.state.profiles.find((p) => m.loginsOf({ ...this.#to.state, profiles: [p] }).has(login))?.id;
    const dir = this.apply();
    const live: Live = { item, wc, secret: at?.secret ?? !mine, came: Date.now() };
    const ask = this.#to.state.askWhere;
    const name = item.getFilename();
    // Another one with that name may be on its way, and not be there yet
    const taken = new Set([...this.#live.keys()].map((id) => this.#all.find((x) => x.id === id)?.file));
    let file = freeName(dir, name);
    for (let n = 2; taken.has(file); n++) { const { name: stem, ext } = path.parse(name); file = freeName(dir, `${stem} (${n})${ext}`); }
    if (ask) item.setSaveDialogOptions({ title: 'Save', defaultPath: file });
    else item.setSavePath(file);
    const x: Load = { id: was?.id ?? randomUUID(), profile: mine ?? this.#to.front()?.profile ?? this.#to.state.profiles[0]!.id, login, name: path.basename(file), file, url, site: was?.site ?? siteOfLoad(at?.address ?? '', url), at: Date.now(), size: item.getTotalBytes(), got: 0, state: 'going' };
    this.#all = trimmed([x, ...this.#all.filter((y) => y.id !== x.id)]);
    this.#live.set(x.id, live);
    this.#run();
    if (!live.secret) this.flush();

    const look = (state: LoadState) => { if (item.getReceivedBytes() !== x.got) live.came = Date.now(); Object.assign(x, { got: item.getReceivedBytes(), size: item.getTotalBytes(), state }); const to = item.getSavePath(); if (to) Object.assign(x, { file: to, name: path.basename(to) }); };
    item.on('updated', (_, how) => look(how === 'interrupted' ? 'lost' : item.isPaused() ? 'paused' : 'going'));
    item.once('done', (_, how) => {
      look(how === 'completed' ? 'done' : how === 'cancelled' ? 'stopped' : 'failed');
      if (how === 'completed') x.size = x.got;
      this.#live.delete(x.id);
      if (live.secret) this.#all = this.#all.filter((y) => y !== x);
      this.#run();
      this.flush();
      // Whoever stopped it knows
      if (how === 'cancelled') return;
      const { off } = this.#to.state;
      this.#to.toast(wc, how === 'completed' ? { text: `${x.name} is in ${ask || dir !== this.#usual ? path.basename(path.dirname(x.file)) : 'your Downloads'}`, detail: 'Click to show it', file: x.file, ...(/\.pdf$/i.test(x.file) && !off.includes('pdf') ? { pdf: true } : {}), ...(formatOf(x.file) && !off.includes('json') ? { data: true } : {}) } : { text: `${x.name} was not downloaded`, detail: 'Try it again under Downloads' });
    });
  }
  /** The windows hear of it each second while something runs */
  #run(): void {
    this.#turn++;
    this.#to.changed();
    if (this.#live.size) this.#clock ??= setInterval(() => { this.#turn++; this.#to.changed(); }, 1000);
    else if (this.#clock) { clearInterval(this.#clock); this.#clock = null; }
  }

  /** `session` finds the one of a login */
  async act(profile: string, how: unknown, id: string, session: (login: string) => Session): Promise<void> {
    if (how === 'clear') { this.#all = this.#all.filter((x) => x.profile !== profile || !isOver(x)); this.#run(); this.flush(); return; }
    const x = this.#all.find((y) => y.id === id && y.profile === profile);
    if (!x) return;
    const item = this.#live.get(id)?.item;
    if (how === 'pause' && item) { item.pause(); x.state = 'paused'; }
    else if (how === 'resume' && item) { if (item.canResume() || item.isPaused()) { item.resume(); x.state = 'going'; } }
    else if (how === 'cancel' && item) item.cancel();
    else if (how === 'again' && !item && canAgain(x)) { this.#again.set(x.url, x); session(x.login).downloadURL(x.url); }
    else if (how === 'open' && x.state === 'done') await shell.openPath(x.file);
    else if (how === 'show' && x.state === 'done') shell.showItemInFolder(x.file);
    else if ((how === 'remove' || how === 'trash') && !item) {
      if (how === 'trash' && x.state === 'done') await shell.trashItem(x.file);
      this.#all = this.#all.filter((y) => y !== x);
    } else return;
    this.#run();
    this.flush();
  }
  one(profile: string, id: string): Load | undefined { return this.#all.find((x) => x.id === id && x.profile === profile); }
  /** The profile is gone */
  forget(profile: string): void { this.#all = this.#all.filter((x) => x.profile !== profile); this.flush(); }
}
