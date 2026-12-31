import fs from 'node:fs';
import path from 'node:path';
import { net, type Session } from 'electron';

const MAX = 96 * 1024;
const TYPES = /^image\/(png|jpeg|gif|webp|svg\+xml|x-icon|vnd\.microsoft\.icon)$/;

/** The icons that sites gave their pages, kept so that they are there before the page is */
export class Icons {
  readonly #dir: string;
  readonly #known = new Map<string, { from: string; data: string }>();
  readonly #changed: () => void;

  constructor(dir: string, changed: () => void) {
    this.#dir = path.join(dir, 'icons');
    this.#changed = changed;
    fs.mkdirSync(this.#dir, { recursive: true });
    for (const f of fs.readdirSync(this.#dir)) {
      try {
        this.#known.set(path.parse(f).name, JSON.parse(fs.readFileSync(path.join(this.#dir, f), 'utf8')));
      } catch { /* it is fetched again */ }
    }
  }

  get(id: string): string | null { return this.#known.get(id)?.data ?? null; }

  /** `write`: not for a private tab. That one is only in memory */
  async keep(id: string, s: Session, icons: string[], write = true): Promise<void> {
    // A drawing is sharp at every size. Otherwise the last is mostly the largest.
    const from = icons.find((u) => /\.svg($|\?)/.test(u)) ?? icons.at(-1);
    if (!from || this.#known.get(id)?.from === from || !/^(https?|data):/.test(from)) return;
    // A site that shows a count in its icon makes a new one each time. One is enough.
    if (from.startsWith('data:') && this.#known.has(id)) return;
    try {
      const res = from.startsWith('data:') ? await net.fetch(from) : await s.fetch(from, { signal: AbortSignal.timeout(15_000) });
      const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!res.ok || !TYPES.test(type) || bytes.length === 0 || bytes.length > MAX) return;
      const kept = { from: from.slice(0, 2000), data: `data:${type};base64,${bytes.toString('base64')}` };
      this.#known.set(id, kept);
      if (write) fs.writeFileSync(path.join(this.#dir, `${id}.json`), JSON.stringify(kept));
      this.#changed();
    } catch { /* the letter stays */ }
  }

  forget(id: string): void {
    this.#known.delete(id);
    fs.rmSync(path.join(this.#dir, `${id}.json`), { force: true });
  }
}
