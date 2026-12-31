import fs from 'node:fs';
import path from 'node:path';
import { net } from 'electron';
import type { LinksView } from '../shared/view.ts';
import { atHome, hostOf } from '../shared/web.ts';
import { type DangerList, openList } from './dangerlist.ts';
import type { Dockyard } from './dockyard.ts';

const FROM = 'https://github.com/MayR-Labs/dockyard-go/releases/download/danger/danger.bin';
/** Only for the tests, which have an internet of their own */
const asked = process.env.DOCKYARD_TEST_DANGER;
const TEST = asked && process.env.DOCKYARD_HOME && /^http:\/\/127\.0\.0\.1:\d+\//.test(asked) ? asked : null;
const HOUR = 3_600_000;
const MOST = 40_000_000;

/**
 * Warns before a site that is known to steal. The list is on this computer, and what somebody opens is looked up
 * there, so nobody is told about it
 */
export class Danger {
  readonly #to: Dockyard;
  readonly #file: string;
  #list: DangerList | null = null;
  #state: LinksView['list']['state'] = 'none';
  #got = 0;
  #work: Promise<void> | null = null;
  /** Those that somebody opened all the same. Only until Dockyard ends */
  readonly #fine = new Set<string>();

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.#file = path.join(dir, 'danger.bin');
    try { this.#list = openList(fs.readFileSync(this.#file)); this.#got = fs.statSync(this.#file).mtimeMs; } catch { /* there is none yet */ }
    if (this.#list) this.#state = 'ready';
    setTimeout(() => this.#ready(), TEST ? 100 : 5000).unref?.();
    setInterval(() => this.#ready(), HOUR).unref?.();
  }
  get on(): boolean { return this.#to.state.links.safe; }
  view(): LinksView['list'] { return { state: this.#state, at: this.#list?.at ?? 0, count: this.#list?.count ?? 0 }; }

  /** After the switch was turned */
  apply(): void { this.#to.ads.apply(); this.#ready(); }
  #ready(): void { if (this.on && (!this.#list || Math.abs(Date.now() - this.#got) > 20 * HOUR)) void this.fresh(); }
  /** Gets the list of today */
  async fresh(): Promise<void> {
    this.#work ??= (async () => {
      if (!this.#list) { this.#state = 'loading'; this.#to.changed(); }
      try {
        const r = await net.fetch(TEST ?? FROM, { credentials: 'omit', signal: AbortSignal.timeout(120_000) });
        if (!r.ok || Number(r.headers.get('content-length')) > MOST) throw new Error(String(r.status));
        const bytes = new Uint8Array(await r.arrayBuffer());
        const list = openList(bytes);
        if (!list) throw new Error('That is no list');
        await fs.promises.writeFile(`${this.#file}.part`, bytes);
        await fs.promises.rename(`${this.#file}.part`, this.#file);
        [this.#list, this.#got, this.#state] = [list, Date.now(), 'ready'];
      } catch (e) {
        console.error('The list of dangerous sites:', e instanceof Error ? e.message : e);
        this.#state = this.#list ? 'old' : 'failed';
      }
    })().finally(() => { this.#work = null; this.#to.changed(); });
    await this.#work;
  }

  /** The name of the site, if it should not open */
  hit(url: string): string | null {
    if (!this.on || !this.#list || atHome(url) || !this.#list.has(url)) return null;
    const host = hostOf(url);
    return this.#fine.has(host) ? null : host;
  }
  allow(url: string): void { this.#fine.add(hostOf(url)); }
}
