import { app as electron, dialog } from 'electron';
import type { Dockyard } from './dockyard.ts';

/** What rings within this time is worth a word */
const SOON = 60 * 60_000;

/**
 * The question before Dockyard ends. Only Dockyard's own ways out come through here: the menu, its keys, ⌘K, the tray and
 * the last window. A shutdown, logging out, SIGTERM and the restart after an update go straight to `app.quit`, so this
 * can't stand in their way.
 */
export class Leave {
  readonly #to: Dockyard;
  #asking: AbortController | null = null;
  /** The system is about to end everything */
  ending = false;
  constructor(to: Dockyard) { this.#to = to; }

  /** Somebody wants to end it */
  async quit(): Promise<void> { if (await this.#may()) electron.quit(); }
  /** Something else ends it, so the question is over */
  over(): void { this.#asking?.abort(); }

  async #may(): Promise<boolean> {
    if (this.ending || this.#to.quitting) return true;
    if (this.#asking) return false; // it is being asked already
    const stop = this.#asking = new AbortController();
    try {
      const unsaved = await this.#to.rooms.unsaved();
      const cut = this.#cut();
      const hard = unsaved.length + cut.length > 0;
      if (stop.signal.aborted || (!hard && !this.#to.state.askQuit)) return true;
      const all = [...unsaved, ...cut, ...this.#rings()];
      const options = {
        type: 'question' as const, message: 'Quit Dockyard?', ...(all.length ? { detail: all.join('\n') } : {}), buttons: ['Quit', 'Cancel'], defaultId: hard ? 1 : 0, cancelId: 1,
        // What would be cut off is always asked about, so there this would promise too much
        ...(hard ? {} : { checkboxLabel: 'Don’t ask again' }), signal: stop.signal,
      };
      const w = this.#to.front();
      const { response, checkboxChecked } = await (w && !w.win.isDestroyed() ? dialog.showMessageBox(w.win, options) : dialog.showMessageBox(options));
      if (stop.signal.aborted) return true;
      if (response !== 0) return false;
      if (checkboxChecked) { this.#to.state.askQuit = false; this.#to.changed(true); }
      this.#to.rooms.sure = true; // they have said so, and aren't asked by each tool again
      return true;
    } finally { this.#asking = null; }
  }

  /** What would be cut off in the middle */
  #cut(): string[] {
    const { downloads, pages, recorder } = this.#to;
    const n = downloads.size;
    const calls = [...pages].filter(([, p]) => !p.gone && this.#to.inCall(p.contents)).map(([id]) => { const at = this.#to.find(id); return at && !this.#to.locks.is(at.profile.id) ? at.app.name : 'An app'; });
    return [
      ...(recorder.says ? [recorder.says] : []),
      ...(n ? [n === 1 ? 'A download isn’t finished.' : `${n} downloads aren’t finished.`] : []),
      ...[...new Set(calls)].map((name) => `${name} may be in a call.`),
    ];
  }
  #rings(): string[] {
    const next = this.#to.nextRing();
    if (!next || next.at - Date.now() > SOON) return [];
    const min = Math.max(1, Math.round((next.at - Date.now()) / 60_000));
    return [`${next.name} wouldn’t ring. It is due in ${min} minute${min === 1 ? '' : 's'}.`];
  }
}
