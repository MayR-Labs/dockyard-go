import { app as electron, net } from 'electron';
import { newer } from '../shared/newer.ts';
import type { Dockyard } from './dockyard.ts';

const LATEST = 'https://api.github.com/repos/MayR-Labs/dockyard-go/releases/latest';
/** The tests have an internet of their own, and can't wait */
const TEST = process.env.DOCKYARD_TEST_NEWS;
const DAY = 24 * 60 * 60_000;

/** Whether there is a newer Dockyard. A hole that was closed helps only those who hear of it. Nothing is loaded or installed by itself */
export class News {
  readonly #to: Dockyard;
  #version: string | null = null;
  #asked = 0;

  constructor(to: Dockyard) {
    this.#to = to;
    // Once a day, also for a computer that sleeps in between. Not while everything else starts
    setTimeout(() => void this.ask(), TEST ? 200 : 60_000).unref?.();
    setInterval(() => void this.ask(), 60 * 60_000).unref?.();
  }

  view(): { on: boolean; version: string | null } { return { on: this.#to.state.news, version: this.#to.state.news ? this.#version : null }; }

  async ask(): Promise<void> {
    if (!this.#to.state.news || Date.now() - this.#asked < DAY) return;
    this.#asked = Date.now();
    try {
      const r = await net.fetch(TEST ?? LATEST, { credentials: 'omit', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Dockyard' }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(String(r.status));
      const tag: unknown = ((await r.json()) as { tag_name?: unknown }).tag_name;
      const version = typeof tag === 'string' && newer(tag, TEST ? '0.4.0' : electron.getVersion()) ? tag.replace(/^v/, '') : null;
      if (version === this.#version) return;
      this.#version = version;
      this.#to.changed();
    } catch { this.#asked -= DAY - 60 * 60_000; } // no internet at the moment. In an hour it is asked again
  }
}
