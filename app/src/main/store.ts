import fs from 'node:fs';
import path from 'node:path';
import { firstState, readState, type Saved } from '../shared/model.ts';
import { newId, rec, str } from '../shared/read.ts';
import { MONEY_KINDS } from '../shared/money.ts';
import { CLOUD } from '../shared/cloud.ts';
import { KINDS } from '../shared/shop.ts';

/** Lists that have a file of their own beside the first one. `key` is where that one says which of them it belongs to */
class Apart {
  readonly file: string;
  readonly key: 'pair' | 'purse' | 'book' | 'diary' | 'drive';
  readonly #kinds: readonly (keyof Saved)[];
  /** What is in the file now */
  #kept: readonly unknown[] = [];
  pair = '';
  constructor(file: string, key: 'pair' | 'purse' | 'book' | 'diary' | 'drive', kinds: readonly (keyof Saved)[]) { this.file = file; this.key = key; this.#kinds = kinds; }

  /** What is in it, or nothing if there is no such file, as before there were any. `spared`: the first file is the spare one, which may be from then */
  read(from: Record<string, unknown>, spared: boolean): { lists: Record<string, unknown>; pairs: boolean; broken: string | null } | null {
    const pair = str(from[this.key], '');
    if (!pair && !(spared && fs.existsSync(this.file))) return null;
    let is: Record<string, unknown> | null = null;
    let broken: string | null = null;
    const spare = `${this.file}.bak`;
    try {
      is = rec(JSON.parse(fs.readFileSync(this.file, 'utf8')));
      fs.copyFileSync(this.file, spare);
    } catch {
      if (fs.existsSync(this.file)) { broken = `${this.file}.broken-${Date.now()}`; fs.copyFileSync(this.file, broken); }
      try { is = rec(JSON.parse(fs.readFileSync(spare, 'utf8'))); } catch { /* nothing is left of it */ }
    }
    if (!is && !pair) return null;
    const pairs = Boolean(pair) && is?.pair === pair;
    if (pairs) this.pair = pair;
    return { lists: Object.fromEntries(this.#kinds.map((k) => [k, is?.[k]])), pairs, broken };
  }
  /** The state has what was read, so there is nothing to write */
  has(s: Saved): void { this.#kept = this.#kinds.map((k) => s[k]); }
  /** A list is never changed in its place, so the same list has the same in it */
  write(s: Saved): void {
    if (!this.#kinds.some((k, i) => s[k] !== this.#kept[i] && ((s[k] as unknown[]).length > 0 || this.pair))) return;
    const pair = newId();
    writeSafely(this.file, `${JSON.stringify({ version: 1, pair, ...Object.fromEntries(this.#kinds.map((k) => [k, s[k]])) })}\n`);
    this.pair = pair;
    this.has(s);
  }
  /** What the first file has without these lists */
  without(s: Record<string, unknown>): Record<string, unknown> { return Object.fromEntries(Object.entries(s).filter(([k]) => !(this.#kinds as readonly string[]).includes(k))); }
}

/**
 * Keeps the state in a file. There is never half a file, and one from before is kept beside it.
 *
 * The businesses are in a second one, the money of the person in a third, the people they know in a fourth, their calendar in a fifth, and the list of their files in a sixth. They may be large, and most of what is
 * saved has nothing to do with them. Each has the same `pair` as the first file, so one that is older than the other
 * is noticed: then the sync, which would take what is missing for deleted, begins anew with what it has.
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
  readonly #shop: Apart;
  readonly #money: Apart;
  readonly #people: Apart;
  readonly #diary: Apart;
  readonly #drive: Apart;

  /** The folder of everything that is kept */
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
    this.#file = path.join(dir, 'dockyard.json');
    this.#shop = new Apart(path.join(dir, 'business.json'), 'pair', KINDS);
    this.#money = new Apart(path.join(dir, 'money.json'), 'purse', MONEY_KINDS);
    this.#people = new Apart(path.join(dir, 'contacts.json'), 'book', ['contacts']);
    this.#diary = new Apart(path.join(dir, 'calendar.json'), 'diary', ['events']);
    this.#drive = new Apart(path.join(dir, 'files.json'), 'drive', CLOUD);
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

  /** Puts them together. The spare one may be from before there was a second file, and that has more in it by now */
  #whole(raw: unknown, spared = false): Saved {
    const from = rec(raw);
    const all = [this.#shop, this.#money, this.#people, this.#diary, this.#drive].map((a) => ({ a, is: a.read(from, spared) }));
    const s = readState(Object.assign({}, from, ...all.map(({ is }) => is?.lists)));
    for (const { a, is } of all) {
      if (is?.broken) this.broken = is.broken;
      if (is?.pairs) a.has(s);
      else if (is) s.mark = 0;
    }
    return s;
  }

  /** The files as they are now stay, under another name */
  copy(why: string): void {
    this.flush();
    for (const f of [this.#file, this.#shop.file, this.#money.file, this.#people.file, this.#diary.file, this.#drive.file]) if (fs.existsSync(f)) fs.copyFileSync(f, `${f}.${why}-${Date.now()}`);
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
    for (const a of [this.#shop, this.#money, this.#people, this.#diary, this.#drive]) a.write(this.state);
    const rest = this.#drive.without(this.#diary.without(this.#people.without(this.#money.without(this.#shop.without({ ...this.state })))));
    const [pair, purse, book, diary, drive] = [this.#shop.pair, this.#money.pair, this.#people.pair, this.#diary.pair, this.#drive.pair];
    // An older Dockyard would open it without what it doesn't know, and take all of that for deleted. It leaves alone what has a higher number
    writeSafely(this.#file, `${JSON.stringify({ ...rest, ...(pair ? { version: 2, pair } : {}), ...(purse ? { version: 3, purse } : {}), ...(book ? { version: 4, book } : {}), ...(diary ? { version: 5, diary } : {}), ...(drive ? { version: 6, drive } : {}) }, null, 1)}\n`);
  }
}

// On Windows a file can't be replaced while a virus scanner or a backup reads it
const isHeld = (e: unknown): boolean => ['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '');
/** Puts a file that is whole in the place of another one. If something reads that one, this waits up to three seconds for it */
export async function replace(from: string, to: string): Promise<void> {
  for (let left = 30; ; left--) {
    try { return await fs.promises.rename(from, to); } catch (e) { if (!left || !isHeld(e)) throw e; }
    await new Promise((r) => setTimeout(r, 100));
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
      if (!left || !isHeld(e)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
}
