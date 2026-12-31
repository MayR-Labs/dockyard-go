// The window in which somebody sets up another profile. Nothing of it is there before they are done

import path from 'node:path';
import { BrowserWindow, type WebContents } from 'electron';
import { addressFrom } from '../shared/web.ts';
import * as m from '../shared/model.ts';
import { cleanName, isArt, list, rec, str } from '../shared/read.ts';
import { LEAST } from '../shared/lock.ts';
import type { Dockyard } from './dockyard.ts';

export class Fresh {
  readonly #to: Dockyard;
  #win: BrowserWindow | null = null;
  constructor(to: Dockyard) { this.#to = to; }

  open(): void {
    if (this.#win) return this.#win.focus();
    const at = this.#to.front()?.win.getBounds();
    const [width, height] = [Math.min(1080, at?.width ?? 1080), Math.min(780, at?.height ?? 780)];
    const win = new BrowserWindow({
      width, height, minWidth: 620, minHeight: 540, title: 'New profile, Dockyard', autoHideMenuBar: true, backgroundColor: '#1c2b33',
      ...(at ? { x: Math.round(at.x + (at.width - width) / 2), y: Math.round(at.y + (at.height - height) / 2) } : {}),
      ...(process.platform === 'darwin' ? { titleBarStyle: 'hidden' as const, trafficLightPosition: { x: 18, y: 22 } } : {}),
      ...(process.platform === 'linux' ? { icon: path.join(import.meta.dirname, 'icon.png') } : {}),
      webPreferences: { preload: path.join(import.meta.dirname, 'window.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, partition: 'dockyard' },
    });
    this.#win = win;
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('closed', () => { if (this.#win === win) this.#win = null; });
    void win.loadFile(path.join(import.meta.dirname, 'index.html'), { hash: 'new' });
  }
  owns(wc: WebContents): boolean { return this.#win?.webContents === wc; }

  /** All that its page may ask for */
  async act(name: string, args: unknown[]): Promise<unknown> {
    if (name === 'freshFacts') return { color: m.freeColor(this.#to.state), names: this.#to.state.profiles.map((p) => p.name), off: this.#to.state.off };
    if (name === 'freshDone') { this.#win?.close(); return; }
    if (name === 'freshMake') return this.#make(rec(args[0]));
    throw new Error(`There is no ${name}`);
  }

  async #make(x: Record<string, unknown>): Promise<unknown> {
    const s = this.#to.state;
    const p = m.newProfile(cleanName(str(x.name, ''), 'New profile'), m.freeColor(s));
    if (isArt(x.art)) p.art = x.art;
    p.look = m.readLook(x.look, p.look);
    const w = p.workspaces[0]!;
    w.name = cleanName(str(x.place, ''), w.name);
    for (const a of list(x.apps).slice(0, 24).map(rec)) {
      const url = addressFrom(str(a.url, ''));
      if (url) m.addApp(p, w, { name: str(a.name, ''), url, color: str(a.color, '#26323a') });
    }
    if (w.apps[0]) m.openApp(w, w.apps[0].id);
    const lock = rec(x.lock);
    const text = str(lock.text, '').slice(0, 200);
    if (text && text.length < LEAST) return { error: `At least ${LEAST} digits or letters.` };
    s.profiles.push(p);
    // It opens by itself, because the person who made it is there. The key for a forgotten PIN is shown before
    const safe = text ? await this.#to.locks.set(p.id, text, Number(lock.minutes)) : null;
    this.#to.changed(true);
    this.#to.openProfile(p.id);
    if (safe) this.#win?.focus();
    return { recovery: safe?.recovery ?? null };
  }
}
