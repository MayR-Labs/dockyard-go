import fs from 'node:fs';
import path from 'node:path';
import { rec } from '../shared/read.ts';
import { isPage, readVisits, suggested, type Visit, visited } from '../shared/tabs.ts';
import { writeSafely } from './store.ts';

/** The pages that were open in tabs, for suggestions. In a file of its own that goes nowhere else: not into a sync, and not into a backup */
export class History {
  readonly #file: string;
  readonly #on: () => boolean;
  #all: Record<string, Visit[]> = {};
  #timer: NodeJS.Timeout | null = null;

  constructor(dir: string, on: () => boolean) {
    this.#file = path.join(dir, 'history.json');
    this.#on = on;
    try { this.#all = Object.fromEntries(Object.entries(rec(rec(JSON.parse(fs.readFileSync(this.#file, 'utf8'))).profiles)).map(([id, all]) => [id, readVisits(all, Date.now())])); } catch { /* there is none yet */ }
  }

  of(profile: string): Visit[] { return this.#all[profile] ?? []; }
  visit(profile: string, url: string, title = ''): void {
    if (!this.#on() || !isPage(url)) return;
    this.#all[profile] = visited(this.of(profile), url, title, Date.now());
    this.#soon();
  }
  /** The name of a page comes a moment after it */
  titled(profile: string, url: string, title: string): void {
    const v = this.of(profile).find((x) => x.url === url);
    if (!v || v.title === title) return;
    v.title = title.slice(0, 200);
    this.#soon();
  }
  suggest(profile: string, text: string): Visit[] { return suggested(this.of(profile), text, Date.now()); }
  forget(profile: string, url: string): void { this.#all[profile] = this.of(profile).filter((v) => v.url !== url); this.#soon(); }
  clear(profile: string): void { delete this.#all[profile]; this.flush(); }

  #soon(): void { this.#timer ??= setTimeout(() => this.flush(), 2000); }
  flush(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    try {
      if (Object.values(this.#all).some((x) => x.length)) writeSafely(this.#file, JSON.stringify({ version: 1, profiles: this.#all }));
      else fs.rmSync(this.#file, { force: true });
    } catch { /* it is only for suggestions */ }
  }
}
