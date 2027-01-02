// Whether somebody still has their recovery key. Dockyard doesn't keep it, so all it can do is ask now and then

import fs from 'node:fs';
import path from 'node:path';
import { ASK_AFTER, ASK_AGAIN, ASK_LATER, type Asking, isAsked, type KeyOf, readAsking } from '../shared/recovery.ts';
import type { RecoveryView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { writeSafely } from './store.ts';

export class Drawer {
  readonly #to: Dockyard;
  readonly #file: string;
  #is: Asking;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.#file = path.join(dir, 'recovery.json');
    let raw: unknown = null;
    try { raw = JSON.parse(fs.readFileSync(this.#file, 'utf8')); } catch { /* the first time */ }
    this.#is = readAsking(raw, Date.now());
    if (raw === null) this.#keep();
  }
  #keep(): void { writeSafely(this.#file, JSON.stringify({ version: 1, ...this.#is })); }

  /** What the key opens that they were given, if there is one */
  #of(): KeyOf | null {
    const [sync, pass] = [this.#to.sync.view(), this.#to.keeper.view()];
    const [synced, kept] = [sync.state !== 'off' && sync.recovery, pass.state === 'open' || pass.state === 'locked'];
    return synced ? (kept && !pass.apart ? 'both' : 'sync') : kept ? 'pass' : null;
  }
  view(): RecoveryView { const of = this.#of(); return { ask: of && isAsked(this.#is, Date.now()) ? of : null, never: this.#is.never }; }

  /** A new one was just shown */
  made(): void { this.#to_(Date.now() + ASK_AFTER); }
  answered(how: unknown): void {
    if (how === 'never') this.#is.never = true;
    this.#to_(Date.now() + (how === 'later' ? ASK_LATER : ASK_AGAIN));
  }
  asks(on: boolean): void { this.#is.never = !on; this.#to_(Date.now() + ASK_AFTER); }
  #to_(next: number): void { this.#is.next = next; this.#keep(); this.#to.changed(); }
}
