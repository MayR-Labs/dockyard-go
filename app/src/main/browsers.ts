import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app as electron, shell } from 'electron';
import { browserInEntry, browsersInRegistry, type Other } from '../shared/links.ts';
import { list, rec, str } from '../shared/read.ts';
import type { Dockyard } from './dockyard.ts';
import { COMMAND, NAME } from './which.ts';

/** The tests never touch the settings of the computer. They say what is there */
const TEST = process.env.DOCKYARD_HOME ? process.env.DOCKYARD_TEST_BROWSERS : undefined;
const ENTRY = `${COMMAND}.desktop`;
const MAC = ['Safari', 'Google Chrome', 'Firefox', 'Microsoft Edge', 'Brave Browser', 'Arc', 'Vivaldi', 'Opera', 'DuckDuckGo', 'Orion', 'Zen', 'Chromium', 'Dia', 'Comet', 'Firefox Developer Edition', 'Google Chrome Canary', 'LibreWolf', 'Waterfox', 'Tor Browser'];

const run = (program: string, args: string[]) => new Promise<string>((done, no) => { execFile(program, args, { timeout: 15_000, windowsHide: true, maxBuffer: 4_000_000 }, (e, out) => (e ? no(e) : done(out))); });

/** Whether Dockyard is the browser of this computer, and which others there are */
export class Browsers {
  readonly #to: Dockyard;
  /** Links of other apps come to Dockyard */
  is = false;
  others: Other[] = [];
  #at = 0;

  constructor(to: Dockyard) {
    this.#to = to;
    if (TEST) { const t = rec(JSON.parse(TEST)); this.is = t.is === true; this.others = list(t.others).map(rec).map((x) => ({ id: str(x.id, ''), name: str(x.name, '') })); }
    else setTimeout(() => void this.look(), 1500);
  }
  /** One that was started by hand, or has a folder of its own, isn't what the system knows as Dockyard */
  get able(): boolean { return Boolean(TEST) || (electron.isPackaged && !process.env.DOCKYARD_HOME); }

  /** Looks again. Somebody may have changed it in the settings of the system */
  async look(): Promise<void> {
    if (TEST || Date.now() - this.#at < 2000) return;
    this.#at = Date.now();
    const before = JSON.stringify([this.is, this.others]);
    [this.is, this.others] = await Promise.all([this.able ? mine().catch(() => false) : false, others().catch(() => [])]);
    if (before !== JSON.stringify([this.is, this.others])) this.#to.changed();
  }

  /** Every system asks the person itself: macOS and Linux at once, and Windows in its settings */
  async become(): Promise<void> {
    if (!this.able) return;
    if (TEST) { this.is = true; return this.#to.changed(); }
    if (process.platform === 'darwin') electron.setAsDefaultProtocolClient('http');
    else if (process.platform === 'win32') await shell.openExternal(`ms-settings:defaultapps?registeredAppUser=${encodeURIComponent(NAME)}`);
    else await run('xdg-settings', ['set', 'default-web-browser', ENTRY]);
    // Nobody tells when they have answered
    for (let i = 0; i < 40 && !this.is && !this.#to.quitting; i++) { await new Promise((r) => setTimeout(r, 2500)); this.#at = 0; await this.look(); }
  }

  /** Opens it anywhere but here. While Dockyard is the browser of the system, that has to be another one, or the link would come back */
  outside(url: string, id?: string): void {
    if (!/^https?:/i.test(url) || (!id && !this.is)) return void shell.openExternal(url);
    const to = this.others.find((x) => x.id === (id ?? this.#to.state.links.other)) ?? (id ? undefined : this.others[0]);
    if (!to) return this.#to.front()?.tell('toast', { text: 'There is no other browser', detail: 'Dockyard didn’t find one on this computer' });
    if (TEST) return void shell.openExternal(`${to.id}|${url}`);
    void open(to.id, url).catch((e) => { console.error(e); this.#to.front()?.tell('toast', { text: `${to.name} didn’t open`, detail: 'Is it still on this computer?' }); });
  }
  has(id: string): boolean { return this.others.some((x) => x.id === id); }
}

async function mine(): Promise<boolean> {
  if (process.platform === 'linux') return (await run('xdg-settings', ['get', 'default-web-browser'])).trim() === ENTRY;
  const same = (a: string, b: string) => path.normalize(a).toLowerCase() === path.normalize(b).toLowerCase();
  const all = await Promise.all(['http://example.com/', 'https://example.com/'].map((u) => electron.getApplicationInfoForProtocol(u)));
  const self = process.platform === 'darwin' ? path.resolve(process.execPath, '../../..') : process.execPath;
  return all.every((x) => same(x.path, self));
}

async function others(): Promise<Other[]> {
  if (process.platform === 'darwin') {
    const dirs = ['/Applications', path.join(os.homedir(), 'Applications')];
    return MAC.flatMap((name) => { const at = dirs.map((d) => path.join(d, `${name}.app`)).find((x) => fs.existsSync(x)); return at ? [{ id: at, name }] : []; });
  }
  if (process.platform === 'win32') {
    const said = await Promise.all(['HKLM', 'HKCU'].map((h) => run('reg.exe', ['query', `${h}\\SOFTWARE\\Clients\\StartMenuInternet`, '/s']).catch(() => '')));
    const all = said.flatMap(browsersInRegistry).filter((x) => x.id.toLowerCase() !== process.execPath.toLowerCase() && !/iexplore\.exe$/i.test(x.id) && path.isAbsolute(x.id) && fs.existsSync(x.id));
    return all.filter((x, i) => all.findIndex((y) => y.id.toLowerCase() === x.id.toLowerCase()) === i);
  }
  const all: Other[] = [];
  for (const dir of entries()) for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!f.endsWith('.desktop') || f === ENTRY || all.some((x) => x.id === f)) continue;
    const name = browserInEntry(await fs.promises.readFile(path.join(dir, f), 'utf8').catch(() => ''));
    if (name) all.push({ id: f, name });
  }
  return all;
}
const entries = () => [process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), ...(process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':')].filter(path.isAbsolute).map((d) => path.join(d, 'applications'));

/** An address begins with http here, so it can't be taken for an option */
async function open(id: string, url: string): Promise<void> {
  if (process.platform === 'darwin') return void (await run('/usr/bin/open', ['-a', id, url]));
  if (process.platform === 'win32') return new Promise((done, no) => { const c = spawn(id, [url], { detached: true, stdio: 'ignore' }); c.once('error', no); c.once('spawn', () => { c.unref(); done(); }); });
  await run('gtk-launch', [id, url]).catch(async (e) => {
    const at = entries().map((d) => path.join(d, id)).find((x) => fs.existsSync(x));
    if (!at) throw e;
    await run('gio', ['launch', at, url]);
  });
}
