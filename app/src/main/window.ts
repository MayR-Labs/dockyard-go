import path from 'node:path';
import { app as electron, BaseWindow, type Rectangle, screen, type WebContents, WebContentsView, webContents } from 'electron';
import * as m from '../shared/model.ts';
import { blendOf, colorAt, palette } from '../shared/theme.ts';
import type { Rules } from '../shared/timer.ts';
import type { Behind, Command, FindResult, Layout, Toast } from '../shared/view.ts';
import { Holding, type Held } from '../shared/held.ts';
import { keyboardTo } from './keyboard.ts';
import { type Dockyard, ENDS } from './dockyard.ts';
import { Floats } from './floats.ts';
import type { Inside } from './inside.ts';
import type { Page } from './page.ts';

const BAR = 56;

/**
 * The window of a profile. Dockyard's own page fills it, and the pages of apps
 * lie on top where that page has left room for them. When it has something to
 * show over them, such as ⌘K, it goes on top itself: it is see-through there.
 */
export class ProfileWindow {
  readonly win: BaseWindow;
  readonly ui: WebContentsView;
  readonly profile: string;
  readonly floats: Floats;
  readonly #to: Dockyard;
  #layout: Layout = { over: true, panes: [] };
  #ready = false;
  #queue: [string, unknown][] = [];
  #sent = '';
  #frame = '';
  lastFocus = Date.now();
  /** What the AI said, on its way between its two places */
  moved: unknown = null;
  readonly #holding = new Holding((x) => { if (this.#ready && !this.win.isDestroyed()) this.tell('held', x); }, process.platform === 'darwin');
  /** The app that had the focus before this one */
  before: string | null = null;
  /** One that was opened with its password, and may be brought back */
  backup: Inside | null = null;
  /** A folder that was chosen in the window of the system */
  folder: string | null = null;

  constructor(to: Dockyard, profile: string) {
    this.#to = to;
    this.profile = profile;
    this.floats = new Floats(to, this);
    const p = m.profileOf(to.state, profile)!;
    const mac = process.platform === 'darwin';
    const { max = false, ...bounds } = p.bounds && onScreen(p.bounds) ? p.bounds : firstSize();
    this.win = new BaseWindow({
      ...bounds, minWidth: 560, minHeight: 480, title: `${p.name}, Dockyard`,
      ...(mac ? { titleBarStyle: 'hidden' as const, trafficLightPosition: { x: 18, y: 22 } } : { titleBarStyle: 'hidden' as const, titleBarOverlay: { height: BAR - 1 } }),
      ...(process.platform === 'linux' ? { icon: path.join(import.meta.dirname, 'icon.png') } : {}),
    });
    this.ui = new WebContentsView({ webPreferences: { preload: path.join(import.meta.dirname, 'window.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required', partition: 'dockyard' } });
    this.ui.setBackgroundColor('#00000000');
    const wc = this.ui.webContents;
    wc.setWindowOpenHandler(({ url }) => {
      if (/^(https|mailto):/.test(url)) to.browsers.outside(url);
      return { action: 'deny' };
    });
    wc.on('will-navigate', (e) => e.preventDefault());
    this.listen(wc);
    void wc.loadFile(path.join(import.meta.dirname, 'index.html'));
    this.win.contentView.addChildView(this.ui);
    if (max) this.win.maximize();
    this.#fit();
    const moved = () => {
      const now = m.profileOf(to.state, profile);
      if (!now || this.win.isFullScreen() || this.win.isMinimized()) return;
      now.bounds = { ...this.win.getNormalBounds(), ...(this.win.isMaximized() ? { max: true } : {}) };
      to.store.save();
    };
    // Not `resized` and `moved`: those are only for a person's own dragging, and not for
    // maximising, snapping to a side, or an app that arranges windows
    this.win.on('resize', () => { this.#fit(); this.floats.fit(); moved(); });
    this.win.on('move', moved);
    keyboardTo(this.win, () => this.focusPage());
    this.win.on('focus', () => {
      void to.browsers.look();
      this.lastFocus = Date.now();
      to.sync.looked();
    });
    this.win.on('blur', () => { this.#holding.end(); setTimeout(() => to.sync.left(), 200); }); // another window of ours may have it by then
    this.win.on('enter-full-screen', () => to.changed());
    this.win.on('leave-full-screen', () => to.changed());
    // Windows shuts down without asking the app to quit
    if (process.platform === 'win32') this.win.on('query-session-end', () => { to.keep(); to.leave.ending = true; setTimeout(() => { to.leave.ending = false; }, 60_000).unref(); });
    // The tools that are screens in it go first, and may have something to save or to ask
    this.win.on('close', (e) => {
      // Without this window, Dockyard would end
      if (ENDS && !to.quitting && !to.state.behind && !to.restoring && !to.leave.ending && BaseWindow.getAllWindows().every((x) => x === this.win)) { e.preventDefault(); void to.leave.quit(); return; }
      if (!to.rooms.has(profile)) return;
      e.preventDefault();
      void to.rooms.leaveAll(profile).then((gone) => {
        if (!gone) return;
        const all = to.quitting;
        if (!this.win.isDestroyed()) this.win.close();
        if (all) electron.quit();
      });
    });
    this.win.on('closed', () => {
      this.#holding.end();
      to.closed(profile, this);
      to.rooms.left(profile);
      this.floats.left_();
      if (!wc.isDestroyed()) wc.close(); // a view isn't closed with its window
    });
  }

  get focused(): boolean { return !this.win.isDestroyed() && this.win.isFocused(); }

  show(): void {
    if (this.win.isMinimized()) this.win.restore();
    this.win.show();
    this.win.focus();
  }

  #fit(): void {
    const { width, height } = this.win.getContentBounds();
    this.ui.setBounds({ x: 0, y: 0, width, height });
  }

  /** The keyboard is in the window's own page or in that of an app, so the keys that are held are heard in each */
  listen(wc: WebContents): void {
    // An app may go on after this window, and come into another one
    wc.on('before-input-event', (_, x) => { if (!this.win.isDestroyed()) this.#holding.press(x); });
    wc.on('focus', () => { if (!this.win.isDestroyed()) this.floats.heard(wc); });
  }

  attach(page: Page): void {
    this.win.contentView.addChildView(page.view);
    this.listen(page.contents);
    this.place();
  }

  detach(page: Page): void {
    if (!this.win.isDestroyed()) this.win.contentView.removeChildView(page.view);
  }

  /** A tool that is a screen here */
  host(view: WebContentsView): void {
    view.setVisible(false);
    this.win.contentView.addChildView(view);
    if (!this.#heard.has(view.webContents)) { this.#heard.add(view.webContents); this.listen(view.webContents); }
    this.place();
  }
  readonly #heard = new WeakSet<WebContents>();
  unhost(view: WebContentsView): void { if (!this.win.isDestroyed()) this.win.contentView.removeChildView(view); }
  /** The tool that is in front, in place of the apps */
  get tool(): string | null { const all = this.#to.rooms.pages(this.profile); return this.#layout.panes.findLast((p) => all.some((t) => t.id === p.id))?.id ?? null; }
  /** The one that floats over the page */
  get #float(): WebContentsView | undefined { return this.#to.rooms.pages(this.profile).find((t) => t.floats && this.shows(t.id))?.view; }

  shows(id: string): boolean { return this.#layout.panes.some((p) => p.id === id); }

  /** The page that is in front in place of the apps: one to read, or a tab */
  get apart(): string | null { return this.#layout.panes.findLast((p) => this.#to.isApart(p.id))?.id ?? null; }

  /** Called by Dockyard's page, which knows where it left room */
  layout(l: Layout): void {
    const { over: was, lift } = this.#layout;
    const { tool } = this;
    // Whatever it asks for, nothing of a locked profile is in sight
    if (this.#to.locks.is(this.profile)) l = { over: true, panes: [] };
    this.#layout = l;
    // Adding a view again puts it at that place
    if (l.over !== was && !l.over) this.win.contentView.addChildView(this.ui, 0);
    this.place();
    if ((l.over !== was || l.lift !== lift || this.tool !== tool) && this.focused) this.#focusRight();
    else this.#nobody(); // the page that had it is out of sight, or the one that was given it wasn’t in sight yet
  }

  /**
   * The window's own things over the pages. A link that somebody peeks at, or a tool that floats, is over those again, unless something else is open.
   * The small windows are over all of it, but under what is opened for a moment, such as ⌘K or a menu
   */
  stack(): void {
    if (this.win.isDestroyed()) return;
    const { over, lift, under } = this.#layout;
    const high = over ? (this.#float ?? this.#peek?.view) : undefined;
    const all = this.win.contentView.children;
    const own = !over ? [] : high ? (lift ? [this.ui, high] : [high, this.ui]) : [this.ui];
    const want = under ? [...this.floats.views, ...own] : [...own, ...this.floats.views];
    if (want.every((x, i) => all[all.length - want.length + i] === x)) return;
    for (const x of want) this.win.contentView.addChildView(x);
  }
  get #peek(): Page | undefined {
    const id = this.#to.tabs.peekOf(this.profile);
    const page = id && this.shows(id) ? this.#to.pages.get(id) : undefined;
    return page?.gone ? undefined : page;
  }

  /** It was locked, or opened. The page draws the rest anew */
  locked(): void {
    if (this.win.isDestroyed()) return;
    this.backup = null;
    this.#queue = [];
    this.floats.endAll();
    this.layout({ over: true, panes: [] });
    this.focusPage();
    this.draw();
  }

  /** Puts the pages where there is room for them */
  place(): void {
    if (this.win.isDestroyed()) return;
    const { width, height } = this.win.getContentBounds();
    const p = m.profileOf(this.#to.state, this.profile);
    if (!p) return;
    const put = (view: WebContentsView, r: { x: number; y: number; width: number; height: number }) => {
      const x = Math.max(0, Math.round(r.x));
      const y = Math.max(0, Math.round(r.y));
      view.setBounds({ x, y, width: Math.max(0, Math.min(width - x, Math.round(r.width))), height: Math.max(0, Math.min(height - y, Math.round(r.height))) });
    };
    for (const { id, view, floats } of this.#to.rooms.pages(p.id)) {
      const pane = this.#layout.panes.find((x) => x.id === id);
      if (pane) put(view, pane.rect);
      view.setBorderRadius(floats ? 14 : 0);
      view.setVisible(Boolean(pane));
    }
    for (const id of [...m.appsOf(p).map((a) => a.id), ...this.#to.reads.of(p.id), ...this.#to.tabs.of(p.id), ...[this.#to.tabs.peekOf(p.id)].filter((x) => x !== null)]) {
      const page = this.#to.pages.get(id);
      if (!page || page.gone) continue;
      const pane = this.#layout.panes.find((x) => x.id === id);
      if (pane && !page.failed) {
        const r = pane.rect;
        put(page.view, r);
        const s = pane.size;
        const fits = (n: number) => Number.isFinite(n) && n >= 100 && n <= 8000;
        page.resize(s && fits(s.w) && fits(s.h) ? s : undefined, s ? r.width / s.w : 1);
      }
      page.view.setVisible(Boolean(pane) && !page.failed);
      if (pane) page.hiddenSince = Date.now();
    }
    this.stack();
  }

  /**
   * What is in sight behind the window's own things. A page is a view of its own, so CSS can't
   * blur it: glass that lies over it is given a small picture of it, which is all that blur needs.
   */
  async behind(raw?: unknown): Promise<Behind[]> {
    const near = (raw ?? {}) as Partial<Rectangle>;
    /** The part of a view that is asked for, in the window and in the view itself */
    const part = (r: Rectangle): { rect: Rectangle; of: Rectangle } | null => {
      const ok = [near.x, near.y, near.width, near.height].every((n) => Number.isFinite(n));
      const [x, y] = ok ? [Math.max(r.x, Math.floor(near.x!)), Math.max(r.y, Math.floor(near.y!))] : [r.x, r.y];
      const [width, height] = ok ? [Math.min(r.x + r.width, Math.ceil(near.x! + near.width!)) - x, Math.min(r.y + r.height, Math.ceil(near.y! + near.height!)) - y] : [r.width, r.height];
      return width > 0 && height > 0 ? { rect: { x, y, width, height }, of: { x: x - r.x, y: y - r.y, width, height } } : null;
    };
    const small = (image: Electron.NativeImage) => `data:image/jpeg;base64,${image.resize({ width: 200, quality: 'good' }).toJPEG(72).toString('base64')}`;
    const all = await Promise.all(this.#layout.panes.map(async ({ id }): Promise<Behind | null> => {
      const page = this.#to.pages.get(id);
      const wc = this.#to.rooms.pages(this.profile).find((t) => t.id === id)?.view.webContents ?? (page && !page.gone && !page.failed ? page.contents : null);
      if (!wc) return null;
      const view = this.#to.rooms.pages(this.profile).find((t) => t.id === id)?.view ?? page!.view;
      const it = part(view.getBounds());
      if (!it) return null;
      if (page) page.glass++;
      const image = await wc.capturePage(it.of).catch(() => null).finally(() => { if (page) page.glass--; });
      return !image || image.isEmpty() ? null : { rect: it.rect, src: small(image) };
    }));
    for (const view of this.floats.views) {
      const it = part(view.getBounds());
      const image = it && await view.webContents.capturePage(it.of).catch(() => null);
      if (it && image && !image.isEmpty() && !view.webContents.isDestroyed()) all.push({ rect: it.rect, src: small(image) });
    }
    return all.filter((x) => x !== null);
  }

  /** The keyboard belongs to what is on top, or to the pane that was used last */
  #focusRight(): void {
    if (!this.#layout.under && this.floats.focus()) return;
    if (this.#layout.lift && this.#float) return this.#float.webContents.focus();
    const peek = this.#layout.lift ? this.#peek : undefined;
    if (peek && !peek.failed) return peek.contents.focus();
    if (this.#layout.over) return this.ui.webContents.focus();
    const { tool } = this;
    if (tool) return this.#to.rooms.pages(this.profile).find((t) => t.id === tool)!.view.webContents.focus();
    const p = m.profileOf(this.#to.state, this.profile);
    if (!p) return;
    const w = m.workspaceOf(p);
    const id = this.apart ?? m.active(w);
    const page = id ? this.#to.pages.get(id) : undefined;
    if (page && !page.gone && !page.failed && this.shows(id!)) page.contents.focus();
    else this.ui.webContents.focus();
  }

  focusPage(): void { if (this.focused) this.#focusRight(); }
  /** A page that was given the keyboard before its site came has lost it on the way. Nobody else who has it loses it */
  arrived(id: string): void { if (this.shows(id)) this.#nobody(); }
  #nobody(): void { if (this.focused && !webContents.getAllWebContents().some((x) => x.isFocused())) this.#focusRight(); }

  draw(): void {
    if (this.win.isDestroyed()) return;
    const p = m.profileOf(this.#to.state, this.profile);
    if (!p) return;
    const v = this.#to.view(this.profile, this.win.isFullScreen());
    const c = palette(v.profile.look, v.dark);
    this.#to.rooms.dye(this.profile, c as unknown as Record<string, string>, v.dark);
    // The system draws its own buttons at the top right, on one colour
    const { width, height } = this.win.getContentBounds();
    const blend = blendOf(v.profile.look, v.dark);
    const corner = blend ? colorAt(blend, width - 70, BAR / 2, width, height) : c.frame;
    if (this.#frame !== c.frame + c.on + corner) {
      this.#frame = c.frame + c.on + corner;
      this.win.setBackgroundColor(c.frame);
      if (process.platform !== 'darwin') this.win.setTitleBarOverlay({ color: corner, symbolColor: c.on, height: BAR - 1 });
    }
    this.win.setTitle(`${p.name}, Dockyard`);
    this.place();
    this.floats.draw(v);
    const text = JSON.stringify(v);
    if (!this.#ready || text === this.#sent) return;
    this.#sent = text;
    this.ui.webContents.send('view', v);
  }

  /** The page is there and listens */
  ready(): void {
    this.#ready = true;
    this.#sent = '';
    this.draw();
    for (const [channel, x] of this.#queue.splice(0)) this.ui.webContents.send(channel, x);
  }

  /** What it asked for before may be different now */
  fresh(): void { this.tell('command', 'fresh'); this.floats.fresh(); }

  tell(channel: 'command', x: Command): void;
  tell(channel: 'show', x: string): void;
  tell(channel: 'toast', x: Toast): void;
  tell(channel: 'find', x: FindResult): void;
  tell(channel: 'ring', x: Rules): void;
  tell(channel: 'held', x: Held | null): void;
  tell(channel: string, x: unknown): void {
    if (this.#to.locks.is(this.profile)) return; // there is nobody who may see it
    if (this.#ready) this.ui.webContents.send(channel, x);
    else this.#queue.push([channel, x]);
  }
}

/** Most of the screen that the pointer is on, but not more than is comfortable */
function firstSize(): Partial<m.Bounds> & { width: number; height: number } {
  const { width, height } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  return { width: Math.round(Math.min(2000, width * 0.9)), height: Math.round(Math.min(1300, height * 0.9)) };
}

/** A window that was on a screen that is gone now would be nowhere */
function onScreen(b: m.Bounds): boolean {
  return b.width >= 400 && b.height >= 300 && screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 80 && b.x < a.x + a.width - 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80);
}
