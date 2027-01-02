// The small windows over the apps of one window. Each is a page of its own, because a page of an app is a view
// that covers Dockyard's own one: only what is a view too can lie on it and leave the rest of it to the mouse.
// There is none until somebody opens one, and it is gone when it is closed.

import path from 'node:path';
import { type WebContents, WebContentsView } from 'electron';
import { type Afloat, type FloatId, type FloatView, grown, isFloat, spotOf, type Wish } from '../shared/float.ts';
import { isPart } from '../shared/clocktool.ts';
import { GAMES, type GameId } from '../shared/games/index.ts';
import * as m from '../shared/model.ts';
import { isPrefs } from '../shared/prefs.ts';
import type { Command, Toast, View } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import type { ProfileWindow } from './window.ts';

interface One { id: FloatId; view: WebContentsView; number: number; wish: Required<Wish>; n: number; size: { w: number; h: number } | null; ready: boolean; sent: string; nth: number; /** Where it was when somebody took hold of it */ held: { x: number; y: number } }

const text = (x: unknown, most: number) => (typeof x === 'string' ? x.slice(0, most) : null);
const gameOf = (x: unknown): GameId | null => GAMES.find((g) => g === x) ?? null;

/** As far to the right and down as it goes, so that the page it is about can be read */
const BESIDE = { x: 1e6, y: 1e6 };

export class Floats {
  readonly #to: Dockyard;
  readonly #w: ProfileWindow;
  /** The last one is on top */
  readonly #all = new Map<FloatId, One>();
  /** Those that are on their way out, and may still write something down */
  readonly #going = new Map<number, One>();
  /** Where somebody put them. Until Dockyard ends */
  readonly #spots = new Map<FloatId, { x: number; y: number }>();
  /** How large somebody made them, as long */
  readonly #sizes = new Map<FloatId, { w: number; h: number }>();
  /** The one that has the keyboard */
  #front: FloatId | null = null;

  constructor(to: Dockyard, w: ProfileWindow) {
    this.#to = to;
    this.#w = w;
  }

  get views(): WebContentsView[] { return [...this.#all.values()].map((o) => o.view); }
  get front(): FloatId | null { return this.#front; }
  owns(wc: WebContents): boolean { return this.#of(wc) !== undefined; }
  #of(wc: WebContents): One | undefined { return [...this.#all.values()].find((o) => o.number === wc.id) ?? this.#going.get(wc.id); }
  view(): Afloat[] { return [...this.#all.values()].map((o) => ({ id: o.id, workspace: o.id === 'jots' ? o.wish.workspace : null, game: o.wish.game, part: o.wish.part })); }

  open(id: unknown, raw: Wish = {}): void {
    if (!isFloat(id)) return;
    const p = m.profileOf(this.#to.state, this.#w.profile)!;
    const wish: Required<Wish> = { workspace: p.workspaces.some((x) => x.id === raw.workspace) ? raw.workspace! : m.workspaceOf(p).id, first: text(raw.first, 40), game: gameOf(raw.game), part: isPart(raw.part) ? raw.part : null, app: text(raw.app, 60), page: isPrefs(raw.page) ? raw.page : null };
    let o = this.#all.get(id);
    if (o) { o.wish = wish; o.n++; }
    else {
      const view = new WebContentsView({ webPreferences: { preload: path.join(import.meta.dirname, 'window.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', partition: 'dockyard' } });
      view.setBackgroundColor('#00000000');
      view.setBorderRadius(18);
      view.setVisible(false);
      const wc = view.webContents;
      const taken = new Set([...this.#all.values()].map((x) => x.nth));
      o = { id, view, number: wc.id, wish, n: 0, size: null, ready: false, sent: '', nth: [0, 1, 2, 3, 4].find((n) => !taken.has(n)) ?? 0, held: { x: 0, y: 0 } };
      this.#all.set(id, o);
      wc.setWindowOpenHandler(({ url }) => { if (/^(https|mailto):/.test(url)) this.#to.browsers.outside(url); return { action: 'deny' }; });
      wc.on('will-navigate', (e) => e.preventDefault());
      wc.on('render-process-gone', () => this.end(id));
      this.#w.win.contentView.addChildView(view);
      this.#w.listen(wc);
      void wc.loadFile(path.join(import.meta.dirname, 'float.html'), { hash: id });
    }
    this.#front = id;
    this.raise(id);
    this.#to.changed();
  }

  /** It goes out of sight at once. What is in it has a moment to write down what was typed last */
  end(id: unknown): void {
    const o = this.#all.get(id as FloatId);
    if (!o) return;
    this.#all.delete(o.id);
    const had = this.#front === o.id;
    if (had) this.#front = null;
    if (this.#w.win.isDestroyed() || o.view.webContents.isDestroyed()) return;
    o.view.setVisible(false);
    this.#going.set(o.number, o);
    o.view.webContents.send('command', 'close');
    setTimeout(() => this.#gone(o), 1500).unref();
    if (had) this.#w.focusPage();
    this.#to.changed();
  }
  #gone(o: One): void {
    if (!this.#going.delete(o.number)) return;
    if (!this.#w.win.isDestroyed()) this.#w.win.contentView.removeChildView(o.view);
    if (!o.view.webContents.isDestroyed()) o.view.webContents.close();
  }
  endAll(): void { for (const id of [...this.#all.keys()]) this.end(id); }
  /** The window is gone, and a view isn't closed with it */
  left_(): void {
    for (const o of [...this.#all.values(), ...this.#going.values()]) if (!o.view.webContents.isDestroyed()) o.view.webContents.close();
    this.#all.clear();
    this.#going.clear();
  }

  raise(id: FloatId): void {
    const o = this.#all.get(id);
    if (!o) return;
    this.#all.delete(id);
    this.#all.set(id, o);
    this.#w.stack();
  }

  /** The keyboard went to a page, or to one of these. Those that don't stay are put away when somebody goes on elsewhere */
  heard(wc: WebContents): void {
    const o = this.#of(wc);
    this.#front = o && this.#all.has(o.id) ? o.id : null;
    for (const x of [...this.#all.values()]) if (x !== o && x.size && this.#to.state.passing.includes(x.id)) this.end(x.id);
  }
  /** False if none of them has the keyboard */
  focus(): boolean {
    const o = this.#front && this.#all.get(this.#front);
    if (!o) return false;
    o.view.webContents.focus();
    return true;
  }

  /** The window has another size */
  fit(): void { for (const o of this.#all.values()) this.#place(o); }
  #place(o: One): void {
    if (!o.size || this.#w.win.isDestroyed()) return;
    o.view.setBounds(spotOf(this.#w.win.getContentBounds(), o.size, this.#spots.get(o.id) ?? (o.id === 'ai' ? BESIDE : undefined), o.nth));
  }

  draw(v: View): void {
    for (const o of [...this.#all.values()]) {
      const tools = o.id === 'games' ? (['typing', 'games'] as const) : ([o.id] as const);
      const place = v.workspaces.find((x) => x.id === o.wish.workspace);
      // Its tool was turned off, or the workspace of the notes is gone
      if ((o.id !== 'css' && o.id !== 'prefs' && o.id !== 'guide' && o.id !== 'ai' && tools.every((t) => v.off.includes(t as m.Tool))) || (o.id === 'jots' && !place)) { this.end(o.id); continue; }
      // The CSS of an app goes with that app
      if (o.id === 'css' && !v.workspaces.some((w) => w.apps.some((a) => a.id === o.wish.app))) { this.end(o.id); continue; }
      if (o.id === 'ai' && !v.ai.on) { this.end(o.id); continue; }
      if (!o.ready) continue;
      const all = [...v.workspaces.flatMap((x) => [...x.apps, ...x.tabs]), ...v.reads, ...(v.peek ? [v.peek] : [])];
      const was = o.sent && o.wish.app ? (JSON.parse(o.sent) as FloatView) : null;
      const x: FloatView = {
        id: o.id, stays: !this.#to.state.passing.includes(o.id), mac: v.platform === 'darwin', dark: v.dark, look: v.profile.look, workspace: place ? { id: place.id, name: place.name } : null, first: o.wish.first, game: o.wish.game, n: o.n,
        clock: o.id === 'clock' ? { part: o.wish.part, timer: v.timer, count: v.count, clock: v.clock, focusing: v.focusing, off: v.off, behind: v.behind, apps: v.workspaces.flatMap((w) => w.apps).map(({ id, name, label, color, url, icon, art, away }) => ({ id, name, label, color, url, icon, art, away })) } : null,
        // As it was when it was asked for, and not each time that page does something
        app: was?.n === o.n ? was.app : (all.find((a) => a.id === o.wish.app) ?? null),
        prefs: o.id === 'prefs' ? { page: o.wish.page ?? 'you', all: v } : null,
        guide: o.id === 'guide' ? v : null,
        ai: o.id === 'ai' ? { all: v, page: all.find((a) => a.id === o.wish.app) ?? null } : null,
        stored: o.id === 'jots' ? { attached: v.attached, cloud: v.cloud, off: v.off } : null,
      };
      const said = JSON.stringify(x);
      if (said === o.sent) continue;
      o.sent = said;
      o.view.webContents.send('view', x);
    }
  }
  /** The page in front is another one now */
  about(app: string | null): void {
    const o = this.#all.get('ai');
    if (!o || o.wish.app === app) return;
    o.wish.app = app;
    this.#to.changed();
  }
  /** Something that they may show is different now */
  fresh(): void { for (const o of this.#all.values()) if (o.ready) o.view.webContents.send('command', 'fresh'); }

  /** What only the page of one of them asks for. False if it is for the window as well */
  act(wc: WebContents, name: string, args: unknown[]): boolean {
    const o = this.#of(wc);
    if (!o) return false;
    const [a, b] = args.map(Number);
    const here = this.#all.has(o.id) && !this.#going.has(o.number);
    if (name === 'ready') { o.ready = true; this.#to.changed(); }
    else if (name === 'floatGone') { if (here) this.end(o.id); this.#gone(o); }
    else if (name === 'layout' || name === 'focusPage') return true;
    else if (name === 'aiFocus') { if (here) o.view.webContents.focus(); return true; }
    else if (!name.startsWith('float')) return false;
    else if (!here) return true;
    else if (name === 'floatSize' && a! > 0 && b! > 0) {
      const first = !o.size;
      o.size = this.#sizes.get(o.id) ?? { w: a!, h: b! };
      this.#place(o);
      if (first) { o.view.setVisible(true); o.view.webContents.setBackgroundThrottling(true); if (this.#front === o.id) this.#w.focusPage(); }
    } else if (name === 'floatHold') { const { x, y } = o.view.getBounds(); o.held = { x, y }; }
    else if (name === 'floatMove' && Number.isFinite(a) && Number.isFinite(b)) { this.#spots.set(o.id, { x: o.held.x + a!, y: o.held.y + b! }); this.#place(o); }
    else if (name === 'floatGrow' && Number.isFinite(a) && Number.isFinite(b)) {
      // It grows to the right and down, so it stays where it is
      this.#spots.set(o.id, o.held);
      o.size = grown(a!, b!);
      this.#sizes.set(o.id, o.size);
      this.#place(o);
    } else if (name === 'floatRaise') this.raise(o.id);
    // What a button in the settings opens is over the window, and so over them too
    else if (name === 'floatRun' && (o.id === 'prefs' || o.id === 'guide' || o.id === 'ai') && typeof args[0] === 'string') {
      if (args[1] === true) this.end(o.id); // a screen of its own, which would be behind them
      this.#w.tell('command', args[0].slice(0, 80) as Command);
    }
    else if (name === 'floatStay') {
      const rest = this.#to.state.passing.filter((x) => x !== o.id);
      this.#to.state.passing = args[0] === true ? rest : [...rest, o.id];
      this.#to.changed(true);
    } else if (name === 'floatPart') { if (isPart(args[0])) { o.wish.part = args[0]; this.#to.changed(); } }
    else if (name === 'floatGame') { o.wish.game = gameOf(args[0]); this.#to.changed(); }
    else if (name === 'floatSay') {
      const t = (args[0] ?? {}) as Toast;
      const [say, detail, file] = [text(t.text, 200), text(t.detail, 300), text(t.file, 4000)];
      if (say) this.#w.tell('toast', { text: say, ...(detail ? { detail } : {}), ...(file ? { file } : {}) });
    }
    return true;
  }
}
