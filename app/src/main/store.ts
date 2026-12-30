import fs from 'node:fs';
import path from 'node:path';
import { firstState, readState, type Saved } from '../shared/model.ts';

/** Keeps the state in a file. There is never half a file, and one from before is kept beside it. */
export class Store {
  state: Saved;
  /** Set when the file could not be read, with where it was put */
  broken: string | null = null;
  readonly #file: string;
  #timer: NodeJS.Timeout | null = null;

  constructor(dir: string) {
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

  /** Takes another state. The file from before stays, under another name. */
  replace(state: Saved): void {
    this.flush();
    fs.copyFileSync(this.#file, `${this.#file}.before-restore-${Date.now()}`);
    this.state = state;
    this.flush();
  }

  save(): void {
    this.#timer ??= setTimeout(() => this.flush(), 400);
  }

  flush(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    const next = `${this.#file}.next`;
    fs.writeFileSync(next, `${JSON.stringify(this.state, null, 1)}\n`, { mode: 0o600 });
    fs.renameSync(next, this.#file);
  }
}
