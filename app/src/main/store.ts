import fs from 'node:fs';
import path from 'node:path';
import { firstState, readState, type Saved } from '../shared/model.ts';

/** Keeps the state in a file. There is never half a file, and one from before is kept beside it. */
export class Store {
  state: Saved;
  /** Set when the file could not be read, with where it was put */
  broken: string | null = null;
  /** Told once when saving doesn't work. It goes on trying */
  trouble: ((e: unknown) => void) | null = null;
  #told = false;
  readonly #file: string;
  #timer: NodeJS.Timeout | null = null;

  /** The folder of everything that is kept */
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
    this.#file = path.join(dir, 'dockyard.json');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.state = this.#read();
  }

  #read(): Saved {
    const spare = `${this.#file}.bak`;
    if (!fs.existsSync(this.#file)) return firstState();
    try {
      const s = readState(JSON.parse(fs.readFileSync(this.#file, 'utf8')));
      fs.copyFileSync(this.#file, spare);
      return s;
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e; // from a newer Dockyard, or the disk: touch nothing
      this.broken = `${this.#file}.broken-${Date.now()}`;
      fs.copyFileSync(this.#file, this.broken);
      try {
        return readState(JSON.parse(fs.readFileSync(spare, 'utf8')));
      } catch {
        return firstState();
      }
    }
  }

  /** The file as it is now stays, under another name */
  copy(why: string): void {
    this.flush();
    fs.copyFileSync(this.#file, `${this.#file}.${why}-${Date.now()}`);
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
    writeSafely(this.#file, `${JSON.stringify(this.state, null, 1)}\n`);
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
