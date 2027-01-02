import path from 'node:path';
import { WebContentsView } from 'electron';
import type { Rules } from '../shared/timer.ts';

/** It rings when there is no window to do it: a page that nobody sees, for as long as the sound takes. It isn't a window, so Dockyard doesn't take it for one */
export class Bell {
  #view: WebContentsView | null = null;
  #waits: Rules[] | null = null;
  #end: NodeJS.Timeout | null = null;

  ring(how: Rules): void {
    if (how.sound === 'none' || !how.volume) return;
    if (this.#end) clearTimeout(this.#end);
    this.#end = setTimeout(() => this.#stop(), 20_000);
    if (this.#waits) { this.#waits.push(how); return; }
    if (this.#view) { this.#view.webContents.send('ring', how); return; }
    const view = new WebContentsView({ webPreferences: { preload: path.join(import.meta.dirname, 'window.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false, partition: 'dockyard' } });
    this.#view = view;
    this.#waits = [how];
    const wc = view.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.once('did-finish-load', () => { for (const x of this.#waits ?? []) wc.send('ring', x); this.#waits = null; });
    void wc.loadFile(path.join(import.meta.dirname, 'ring.html')).catch(() => this.#stop());
  }
  #stop(): void {
    if (this.#view && !this.#view.webContents.isDestroyed()) this.#view.webContents.close();
    [this.#view, this.#waits] = [null, null];
  }
}
