import fs from 'node:fs';
import path from 'node:path';
import { firstState, readState, type Saved } from '../shared/model.ts';
import { newId, rec, str } from '../shared/read.ts';
import { emptyShop, KINDS, type Shop, shopOf } from '../shared/shop.ts';

/**
 * Keeps the state in a file. There is never half a file, and one from before is kept beside it.
 *
 * The businesses are in a second one. They may be large, and most of what is saved has nothing to do with them.
 * Both have the same `pair`, so one that is older than the other is noticed: then the sync, which would take
 * what is missing for deleted, begins anew with what it has.
 */
export class Store {
  state: Saved;
  /** Set when the file could not be read, with where it was put */
  broken: string | null = null;
  /** Told once when saving doesn't work. It goes on trying */
  trouble: ((e: unknown) => void) | null = null;
  #told = false;
  readonly #file: string;
  #timer: NodeJS.Timeout | null = null;
  readonly #shop: string;
  /** What is in that file now */
  #kept: Shop = emptyShop();
  #pair = '';

  /** The folder of everything that is kept */
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
    this.#file = path.join(dir, 'dockyard.json');
    this.#shop = path.join(dir, 'business.json');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.state = this.#read();
  }

  #read(): Saved {
    const spare = `${this.#file}.bak`;
    if (!fs.existsSync(this.#file)) return firstState();
    try {
      const s = this.#whole(JSON.parse(fs.readFileSync(this.#file, 'utf8')));
      fs.copyFileSync(this.#file, spare);
      return s;
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e; // from a newer Dockyard, or the disk: touch nothing
      this.broken = `${this.#file}.broken-${Date.now()}`;
      fs.copyFileSync(this.#file, this.broken);
      try {
        return this.#whole(JSON.parse(fs.readFileSync(spare, 'utf8')), true);
      } catch {
        return firstState();
      }
    }
  }

  /** Puts the two together. The spare one may be from before there was a second file, and that has more in it by now */
  #whole(raw: unknown, spared = false): Saved {
    const from = rec(raw);
    const pair = str(from.pair, '');
    if (!pair && !(spared && fs.existsSync(this.#shop))) return readState(from); // from before there were two, or there is no business
    let shop: Record<string, unknown> | null = null;
    const spare = `${this.#shop}.bak`;
    try {
      shop = rec(JSON.parse(fs.readFileSync(this.#shop, 'utf8')));
      fs.copyFileSync(this.#shop, spare);
    } catch {
      if (fs.existsSync(this.#shop)) { this.broken = `${this.#shop}.broken-${Date.now()}`; fs.copyFileSync(this.#shop, this.broken); }
      try { shop = rec(JSON.parse(fs.readFileSync(spare, 'utf8'))); } catch { /* nothing is left of it */ }
    }
    if (!shop && !pair) return readState(from);
    const s = readState({ ...from, ...Object.fromEntries(KINDS.map((k) => [k, shop?.[k]])) });
    if (pair && shop?.pair === pair) { this.#pair = pair; this.#kept = shopOf(s); } else s.mark = 0;
    return s;
  }

  /** The files as they are now stay, under another name */
  copy(why: string): void {
    this.flush();
    for (const f of [this.#file, this.#shop]) if (fs.existsSync(f)) fs.copyFileSync(f, `${f}.${why}-${Date.now()}`);
  }

  /** Takes another state */
  replace(state: Saved): void {
    this.copy('before-restore');
    this.state = state;
    this.flush();
  }

  /** Told whenever something is about to be saved */
  onSave: (() => void) | null = null;

  save(): void {
    this.onSave?.();
    this.#timer ??= setTimeout(() => this.#later(), 400);
  }

  /** A disk that is full, or a program that holds the file, may be over in a while. Nothing is lost until Dockyard ends. */
  #later(): void {
    try {
      this.flush();
      this.#told = false;
    } catch (e) {
      this.#timer = setTimeout(() => this.#later(), 5000);
      if (!this.#told) this.trouble?.(e);
      this.#told = true;
    }
  }

  flush(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    const { bills, brands, clients, goods, moves, pays, costs, ...rest } = this.state;
    const shop: Shop = { bills, brands, clients, goods, moves, pays, costs };
    // A list is never changed in its place, so the same list is the same business
    if (KINDS.some((k) => shop[k] !== this.#kept[k] && (shop[k].length > 0 || this.#pair))) {
      const pair = newId();
      writeSafely(this.#shop, `${JSON.stringify({ version: 1, pair, ...shop })}\n`);
      this.#pair = pair;
      this.#kept = shop;
    }
    // An older Dockyard would open it without the business, and take all of it for deleted. It leaves alone what has a higher number
    writeSafely(this.#file, `${JSON.stringify(this.#pair ? { ...rest, version: 2, pair: this.#pair } : rest, null, 1)}\n`);
  }
}

/** There is never half a file. Only this user of the computer can read it. `sure`: it is on the disk itself before this ends, also if the power fails */
export function writeSafely(file: string, text: string, sure = false): void {
  const next = `${file}.next`;
  fs.writeFileSync(next, text, { mode: 0o600, flush: sure });
  for (let left = 12; ; left--) {
    try {
      return fs.renameSync(next, file);
    } catch (e) {
      // On Windows a file can't be replaced while a virus scanner or a backup reads it
      if (!left || !['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
}
