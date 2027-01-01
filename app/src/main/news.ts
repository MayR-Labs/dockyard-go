import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { app as electron, net } from 'electron';
import { newer, programOf, sumOf } from '../shared/newer.ts';
import { rec, str } from '../shared/read.ts';
import type { NewsView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';
import { DEV } from './which.ts';

const LATEST = 'https://api.github.com/repos/MayR-Labs/dockyard-go/releases/latest';
const FILES = 'https://github.com/MayR-Labs/dockyard-go/releases/download';
/** The tests have an internet of their own, and can't wait. It is on this computer, with a Dockyard of its own */
const asked = process.env.DOCKYARD_TEST_NEWS;
const TEST = asked && process.env.DOCKYARD_HOME && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(asked) ? asked : null;
const DAY = 24 * 60 * 60_000;
const MOST = 200 * 2 ** 20;

/**
 * Whether there is a newer Dockyard, and getting it. Nothing is installed before somebody says so.
 *
 * What makes the app is the `dockyard` command, so an update is that command in its new version, from the release on
 * GitHub. It makes the new app beside this one, while this one goes on. When Dockyard is closed for it, the command puts
 * the new one in its place and opens it. No matter how Dockyard was installed, that needs no terminal.
 */
export class News {
  readonly #to: Dockyard;
  readonly #dir = path.join(electron.getPath('userData'), 'Update');
  #version: string | null = null;
  #asked = 0;
  #byHand = false;
  #step: NewsView['step'] = 'none';
  #part: number | null = null;
  #trouble: string | null = null;
  #leaving = false;

  constructor(to: Dockyard) {
    this.#to = to;
    this.#before();
    // Once a day, also for a computer that sleeps in between. Not while everything else starts
    setTimeout(() => void this.ask(), TEST ? 200 : 60_000).unref?.();
    setInterval(() => void this.ask(), 60 * 60_000).unref?.();
    electron.on('quit', () => { if (this.#leaving) this.#run('finish'); });
  }

  /** Made by the command and with a number, so that the command can make the next one */
  get #able(): boolean { return !DEV && electron.isPackaged && !electron.getVersion().startsWith('0.0.0') && programOf(process.platform, process.arch) !== null; }
  get #busy(): boolean { return this.#step === 'getting' || this.#step === 'making'; }
  view(): NewsView {
    const on = this.#to.state.news;
    return { on, version: on || this.#byHand ? this.#version : null, able: this.#able, step: this.#step, part: this.#part, trouble: this.#trouble, asked: this.#asked || null };
  }
  #set(step: NewsView['step'], part: number | null = null, trouble: string | null = null): void { [this.#step, this.#part, this.#trouble] = [step, part, trouble]; this.#to.changed(); }

  /** Once a day by itself, or now if somebody asks */
  async ask(byHand = false): Promise<void> {
    if (DEV) { if (byHand) this.#set('none', null, 'This is Dockyard Dev. It is made again with `make dockyard-dev`'); return; }
    if (byHand) this.#byHand = true;
    else if (!this.#to.state.news || Date.now() - this.#asked < DAY) return;
    if (this.#busy || this.#step === 'asking') return;
    const [before, was] = [this.#asked, [this.#step, this.#trouble] as const];
    this.#asked = Date.now();
    if (byHand) this.#set('asking');
    try {
      const r = await net.fetch(TEST ?? LATEST, { credentials: 'omit', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Dockyard' }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(String(r.status));
      const tag: unknown = ((await r.json()) as { tag_name?: unknown }).tag_name;
      const version = typeof tag === 'string' && newer(tag, TEST ? '0.4.0' : electron.getVersion()) ? tag.replace(/^v/, '') : null;
      const same = version === this.#version;
      if (same && !byHand) return;
      this.#version = version;
      this.#set(same ? was[0] : 'none', null, same ? was[1] : null);
    } catch {
      this.#asked = byHand ? before : this.#asked - DAY + 60 * 60_000; // no internet at the moment. In an hour it is asked again
      if (byHand) this.#set(was[0] === 'ready' ? 'ready' : 'none', null, 'GitHub didn’t answer. Are you online?');
    }
  }

  /** Gets the new version and makes it ready, beside this one */
  async get(): Promise<void> {
    const version = this.#version;
    if (!version || !this.#able || this.#busy || this.#step === 'ready') return;
    this.#set('getting', 0);
    try {
      await this.#program(version);
      this.#set('making');
      await this.#stage(version);
      fs.writeFileSync(path.join(this.#dir, 'ready.json'), JSON.stringify({ version }));
      this.#set('ready');
    } catch (e) {
      console.error(e);
      this.#set('failed', null, e instanceof Error ? e.message : String(e));
    }
  }
  /** Closes Dockyard. It opens again as the new one. If something keeps it open, such as a PDF that isn't saved, nothing happens */
  restart(): void {
    if (this.#step !== 'ready') return;
    this.#leaving = true;
    electron.quit();
  }
  stay(): void { this.#leaving = false; }

  #file(version: string): string { return path.join(this.#dir, `dockyard-${version}${process.platform === 'win32' ? '.exe' : ''}`); }

  async #program(version: string): Promise<void> {
    const name = programOf(process.platform, process.arch)!;
    const from = TEST ?? `${FILES}/v${version}/`;
    const stop = new AbortController();
    let quiet = setTimeout(() => stop.abort(), 60_000);
    const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), 60_000); };
    const load = async (what: string) => {
      const r = await net.fetch(from + what, { credentials: 'omit', headers: { 'User-Agent': 'Dockyard' }, signal: stop.signal });
      if (!r.ok || !r.body) throw new Error(r.status === 404 ? 'The new version isn’t complete on GitHub yet. Try again in a while.' : `GitHub answered ${r.status}.`);
      return r;
    };
    const part = `${this.#file(version)}.part`;
    try {
      const want = sumOf((await (await load('checksums.txt')).text()).slice(0, 100_000), name);
      if (!want) throw new Error('The new version isn’t complete on GitHub yet. Try again in a while.');
      const r = await load(name);
      const all = Number(r.headers.get('content-length')) || 0;
      fs.rmSync(this.#dir, { recursive: true, force: true });
      fs.mkdirSync(this.#dir, { recursive: true });
      const hash = createHash('sha256');
      const file = await fs.promises.open(part, 'w', 0o700);
      let [done, told] = [0, 0];
      try {
        for await (const some of r.body as unknown as AsyncIterable<Uint8Array>) {
          alive();
          done += some.length;
          if (done > MOST) throw new Error('What GitHub sent is far too large.');
          hash.update(some);
          await file.write(some);
          const now = all ? Math.min(100, Math.floor((done / all) * 100)) : 0;
          if (now >= told + 4) { told = now; this.#set('getting', now); }
        }
      } finally { await file.close(); }
      if (hash.digest('hex') !== want) throw new Error('What arrived isn’t the file that was released, so it was thrown away. Try again.');
      fs.renameSync(part, this.#file(version));
    } catch (e) {
      fs.rmSync(part, { force: true });
      throw stop.signal.aborted || (e instanceof Error && /net::|fetch failed/.test(e.message)) ? new Error('The internet went away. Try again when it is back.') : e;
    } finally { clearTimeout(quiet); }
  }

  #run(what: 'stage' | 'finish') {
    // Not in the folder of the app: Windows would hold on to it
    const child = spawn(this.#file(this.#version!), [what, process.execPath], { cwd: electron.getPath('userData'), detached: true, windowsHide: true, stdio: ['ignore', what === 'stage' ? 'pipe' : 'ignore', 'ignore'] });
    child.on('error', (e) => console.error(e));
    child.unref();
    return child;
  }
  #stage(version: string): Promise<void> {
    return new Promise((done, no) => {
      const child = this.#run('stage');
      let [made, trouble] = ['', ''];
      readline.createInterface({ input: child.stdout! }).on('line', (l) => {
        try {
          const x = rec(JSON.parse(l));
          made ||= str(x.made, '');
          trouble ||= str(x.error, '');
          if (typeof x.part === 'number') this.#set('making', x.part < 100 ? x.part : null);
        } catch { /* it speaks of something else */ }
      });
      child.once('error', () => no(new Error('This computer didn’t let the new version start.')));
      child.once('close', (code) => (code === 0 && made.replace(/^v/, '') === version ? done() : no(new Error(trouble || 'The new version couldn’t be made ready.'))));
    });
  }

  /** What the last time left here: how an update went, or one that is ready and waits */
  #before(): void {
    const read = (name: string) => { try { return rec(JSON.parse(fs.readFileSync(path.join(this.#dir, name), 'utf8'))); } catch { return null; } };
    const [result, ready] = [read('result.json'), read('ready.json')];
    if (result) {
      fs.rmSync(path.join(this.#dir, 'result.json'), { force: true });
      const made = str(result.made, '').replace(/^v/, '');
      const error = str(result.error, '');
      if (error && made !== electron.getVersion()) {
        // It is got anew, whatever was wrong with it
        fs.rmSync(path.join(this.#dir, 'ready.json'), { force: true });
        [this.#version, this.#step, this.#trouble, this.#byHand] = [made, 'failed', error, true];
        setTimeout(() => this.#to.front()?.tell('toast', { text: 'The update didn’t work', detail: 'This is the version from before. More is under About Dockyard' }), 2500);
        return;
      }
      setTimeout(() => this.#to.front()?.tell('toast', { text: `Dockyard is now ${electron.getVersion()}`, detail: 'Your apps and logins are as they were' }), 2500);
    }
    const version = str(ready?.version, '');
    if (version && this.#able && newer(version, electron.getVersion()) && fs.existsSync(this.#file(version))) [this.#version, this.#step, this.#byHand] = [version, 'ready', true];
    // The command may still be at its last step
    else if (fs.existsSync(this.#dir)) setTimeout(() => { if (this.#step === 'none') fs.rm(this.#dir, { recursive: true, force: true }, () => {}); }, 30_000).unref?.();
  }
}
