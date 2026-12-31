import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dialog, Notification, safeStorage } from 'electron';
import { num, rec, str, bool } from '../shared/read.ts';
import type { WeeklyView } from '../shared/view.ts';
import { EVERY, isDue, isLate, isOffered, outdated, weeklyName } from '../shared/weekly.ts';
import { keyOf, newSalt, sealWith, SHORTEST, unsealWith } from './backup.ts';
import type { Dockyard } from './dockyard.ts';
import { pack } from './inside.ts';
import { writeSafely } from './store.ts';
import type { ProfileWindow } from './window.ts';

/** `key` is what the password was made into. With it the file can be written without asking for the password each week */
interface Kept { dir: string; salt: string; key: string; logins: boolean; passwords: boolean; /** When it was set up */ from: number; last: number; file: string; bad: string }
/** The tests can't wait for days */
const HOUR = Number(process.env.DOCKYARD_TEST_WEEKLY) || 60 * 60_000;

/** A backup every week, in a folder that somebody chose. What it needs is in a file of its own that stays on this computer */
export class Weekly {
  readonly #to: Dockyard;
  readonly #file: string;
  #is: Kept | null = null;
  #since = Date.now();
  #asked = 0;
  #never = false;
  #told = false;
  #work: Promise<boolean> | null = null;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.#file = path.join(dir, 'weekly.json');
    this.#load(dir);
    setTimeout(() => this.#look(), Math.min(HOUR, 60_000)).unref?.();
    setInterval(() => this.#look(), HOUR).unref?.();
  }

  #load(dir: string): void {
    try {
      const all = rec(JSON.parse(fs.readFileSync(this.#file, 'utf8')));
      this.#since = num(all.since, Date.now());
      this.#asked = num(all.asked, 0);
      this.#never = bool(all.never, false);
      const k = rec(all.is);
      const key = typeof k.locked === 'string' ? safeStorage.decryptString(Buffer.from(k.locked, 'base64')) : str(k.key, '');
      if (/^[0-9a-f]{64}$/.test(key) && /^[0-9a-f]{32}$/.test(str(k.salt, '')) && path.isAbsolute(str(k.dir, ''))) this.#is = { dir: str(k.dir, ''), salt: str(k.salt, ''), key, logins: bool(k.logins, false), passwords: bool(k.passwords, false), from: num(k.from, 0), last: num(k.last, 0), file: str(k.file, ''), bad: str(k.bad, '') };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') return;
      // Dockyard may have been here long before it could do this. Its folder is as old as it is
      const born = (() => { try { return fs.statSync(dir).birthtimeMs; } catch { return 0; } })();
      if (born > 0 && born < this.#since) this.#since = born;
      this.#keep();
    }
  }
  #keep(): void {
    const { key, ...rest } = this.#is ?? { key: '' };
    // As with the sync: a Mac would ask for the keychain after each update, and on Linux there may be none
    const locked = key && process.platform === 'win32' && safeStorage.isEncryptionAvailable();
    writeSafely(this.#file, JSON.stringify({ version: 1, since: this.#since, asked: this.#asked, never: this.#never, is: this.#is && { ...rest, ...(locked ? { locked: safeStorage.encryptString(key).toString('base64') } : { key }) } }));
  }

  view(): WeeklyView {
    const i = this.#is;
    const now = Date.now();
    return { on: i !== null, dir: i?.dir ?? '', last: i?.last ?? 0, next: i ? Math.max(now, i.last + EVERY) : 0, bad: i?.bad ?? '', late: i !== null && isLate({ on: true, ...i }, now), logins: i?.logins ?? false, passwords: i?.passwords ?? false, busy: this.#work !== null, offer: this.#offers(now) };
  }
  #offers(now: number): boolean { return isOffered({ on: this.#is !== null, sync: this.#to.sync.on, welcomed: this.#to.state.welcomed, since: this.#since, asked: this.#asked, never: this.#never }, now); }

  #look(): void {
    if (this.#to.quitting || this.#to.restoring) return;
    if (this.#is && isDue(this.#is.last, Date.now())) void this.run();
    if (!this.#offers(Date.now()) || this.#told) return;
    this.#told = true;
    this.#to.changed();
    if (this.#to.state.dnd || this.#to.timer.focusing || !Notification.isSupported()) return;
    const n = new Notification({ title: 'Back up your Dockyard every week?', body: 'It is only on this computer so far. Choose a folder and a password once, and Dockyard does the rest.' });
    n.on('click', () => { const w = this.#to.front(); w?.show(); w?.tell('command', 'weekly'); });
    n.show();
  }

  /** What somebody said to the offer */
  answered(never: boolean): void { this.#asked = Date.now(); this.#never = never; this.#keep(); this.#to.changed(); }

  async folder(w: ProfileWindow): Promise<string | null> {
    const { canceled, filePaths: [dir] } = await dialog.showOpenDialog(w.win, { title: 'A folder for the backups', buttonLabel: 'Use this folder', properties: ['openDirectory', 'createDirectory'], ...(this.#is ? { defaultPath: this.#is.dir } : {}) });
    if (canceled || !dir) return null;
    w.folder = dir;
    return dir;
  }
  /** The first one is made at once, so that what doesn't work is known now and not in a week */
  async start(dir: string, password: string, logins: boolean, passwords: boolean): Promise<true> {
    if (password.length < SHORTEST) throw new Error('That password is too short.');
    await this.#work;
    const salt = newSalt();
    const was = this.#is;
    this.#is = { dir, salt: salt.toString('hex'), key: (await keyOf(password, salt)).toString('hex'), logins, passwords, from: Date.now(), last: 0, file: '', bad: '' };
    if (!(await this.run())) { const { bad } = this.#is; this.#is = was; this.#keep(); this.#to.changed(); throw new Error(bad); }
    return true;
  }
  stop(): void { this.#is = null; this.#asked = Date.now(); this.#keep(); this.#to.changed(); }
  change(x: { logins?: unknown; passwords?: unknown }): void {
    if (!this.#is) return;
    if (typeof x.logins === 'boolean') this.#is.logins = x.logins;
    if (typeof x.passwords === 'boolean') this.#is.passwords = x.passwords;
    this.#keep();
    this.#to.changed();
  }
  /** The last one that was made, to show it */
  get last(): string | null { const f = this.#is && path.join(this.#is.dir, this.#is.file); return this.#is?.file && f && fs.existsSync(f) ? f : null; }

  /** Makes one now. Says whether it worked */
  run(): Promise<boolean> {
    this.#work ??= this.#make().finally(() => { this.#work = null; this.#to.changed(); });
    this.#to.changed();
    return this.#work;
  }
  async #make(): Promise<boolean> {
    const i = this.#is;
    if (!i) return false;
    try {
      // It isn't made anew: a disk that isn't plugged in would leave a folder of its name behind
      if (!fs.existsSync(i.dir)) throw Object.assign(new Error(), { code: 'ENOENT' });
      const [key, salt] = [Buffer.from(i.key, 'hex'), Buffer.from(i.salt, 'hex')];
      const all = await sealWith(await pack(this.#to, i.logins, i.passwords), { key, salt });
      const name = weeklyName(os.hostname().replace(/\.(local|lan|home)$/i, ''), new Date());
      const file = path.join(i.dir, name);
      await fs.promises.writeFile(`${file}.part`, all, { mode: 0o600, flush: true });
      // A backup that can't be read is worse than none. So it is read once before it counts
      await unsealWith(await fs.promises.readFile(`${file}.part`), () => key);
      await fs.promises.rename(`${file}.part`, file);
      Object.assign(i, { last: Date.now(), file: name, bad: '' });
      for (const old of outdated(await fs.promises.readdir(i.dir), os.hostname().replace(/\.(local|lan|home)$/i, ''))) await fs.promises.rm(path.join(i.dir, old), { force: true });
    } catch (e) {
      const { code } = e as NodeJS.ErrnoException;
      i.bad = code === 'ENOENT' ? 'The folder isn’t there. Is it on a disk that isn’t connected?' : code === 'ENOSPC' ? 'The disk is full.' : ['EACCES', 'EPERM', 'EROFS'].includes(code ?? '') ? 'Dockyard may not write to that folder.' : 'The file couldn’t be written.';
    }
    if (this.#is === i) this.#keep();
    return i.bad === '';
  }
}
