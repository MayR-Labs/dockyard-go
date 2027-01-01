import path from 'node:path';
import { app as electron, clipboard, dialog, ipcMain, net, shell } from 'electron';
import * as c from '../shared/cloud.ts';
import { list, newId, rec, str } from '../shared/read.ts';
import type { Attached } from '../shared/view.ts';
import { CloudFiles } from './cloud/cloud.ts';
import type { Dockyard } from './dockyard.ts';
import { freeName } from './page.ts';
import { writeSafely } from './store.ts';

const MINUTE = Number(process.env.DOCKYARD_TEST_MINUTE) || 60_000;
/** More of a text isn't looked at here */
const TEXT = 400_000;

/** The person's files, between their storage and the windows */
export class Files {
  readonly #to: Dockyard;
  readonly cloud: CloudFiles;
  readonly #asked = new Map<string, number>();
  #owners: Set<string> | null = null;
  #telling: NodeJS.Timeout | null = null;
  #wanted: { file: string } | { place: string } | null = null;

  constructor(to: Dockyard, dir: string) {
    this.#to = to;
    this.cloud = new CloudFiles({
      dir: path.join(dir, 'cloud'),
      all: () => this.#all,
      set: (x) => { Object.assign(to.state, x); to.changed(true); to.store.flush(); this.#tell(); },
      sync: () => (!to.sync.on ? 'none' : to.sync.open ? 'ok' : 'shut'),
      keys: () => to.sync.storage(),
      mine: () => to.sync.mine,
      sure: () => to.sync.sure(),
      go: (url, how) => net.fetch(url, { ...how, credentials: 'omit', cache: 'no-store' } as RequestInit),
      told: () => this.#tell(),
      shared: (s, job) => this.#shared(s, job),
      write: writeSafely,
      again: MINUTE / 12,
    });
    setInterval(() => void this.cloud.tidy(), 60 * MINUTE).unref();
    setTimeout(() => void this.cloud.tidy(), 2 * MINUTE).unref();
    setTimeout(() => this.cloud.looked(), 3000).unref(); // not while everything else starts
    this.#listen();
  }

  get #all(): c.Cloud { const { files, folders, shares, pages } = this.#to.state; return { files, folders, shares, pages }; }
  #tell(): void { this.#telling ??= setTimeout(() => { this.#telling = null; if (this.#to.quitting) return; this.#to.changed(); this.#to.rooms.stored(); }, 150); }
  /** The clipboard is theirs: a link that took long doesn't push out what they copied since */
  #shared(s: c.Share, job: string): void {
    const quick = Date.now() - (this.#asked.get(job) ?? 0) < 15_000;
    this.#asked.delete(job);
    if (quick) clipboard.writeText(s.link);
    this.#to.front()?.tell('toast', { text: quick ? 'The link is copied' : `The link to ${s.name} is ready`, detail: `${quick ? 'Anybody who has it can open the file' : 'It is in Files, under Shared. It works'} until ${new Date(s.until).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` });
  }

  // ---------- what they belong to ----------

  /** What is attached goes in the bin together with its task, note, invoice or expense */
  follow(): void {
    const s = this.#to.state;
    if (!s.files.some((f) => f.of)) { this.#owners = null; return; }
    const now = new Set<string>();
    for (const p of s.profiles) for (const w of p.workspaces) { for (const t of w.home.tasks) now.add(`task:${t.id}`); for (const j of w.jots) now.add(`jot:${j.id}`); }
    for (const b of s.bills) now.add(`bill:${b.id}`);
    for (const x of s.costs) now.add(`cost:${x.id}`);
    const files = this.#owners ? c.followOwners(s.files, this.#owners, now, Date.now()) : s.files;
    this.#owners = now;
    if (files !== s.files) { s.files = files; this.#tell(); }
  }
  attached(kinds: readonly (typeof c.OWNERS)[number][]): Record<string, Attached[]> {
    const out: Record<string, Attached[]> = {};
    for (const f of this.#to.state.files) if (f.of && !c.binned(this.#all, f) && kinds.some((k) => f.of.startsWith(`${k}:`))) (out[f.of] ??= []).push({ id: f.id, name: f.name, size: f.size });
    return out;
  }

  // ---------- what the windows ask for ----------

  async #choose(folder: string, of: string, dirs = false): Promise<number> {
    const w = this.#to.front();
    const how: Electron.OpenDialogOptions = { title: dirs ? 'Choose a folder' : 'Choose files', buttonLabel: 'Add', properties: dirs ? ['openDirectory'] : ['openFile', 'multiSelections'] };
    const x = w ? await dialog.showOpenDialog(w.win, how) : await dialog.showOpenDialog(how);
    return x.canceled ? 0 : this.cloud.add(x.filePaths, folder, of);
  }
  #owner(of: unknown): string { if (typeof of !== 'string' || !new RegExp(`^(${c.OWNERS.join('|')}):[a-z0-9]{6,32}$`).test(of)) throw new Error('Not something with files'); return of; }
  attach(of: unknown, paths: unknown): Promise<number> { const o = this.#owner(of); const all = list(paths).filter((p): p is string => typeof p === 'string'); return all.length ? this.cloud.add(all, '', o) : this.#choose('', o); }
  bin(ids: readonly string[], on: boolean): void {
    const has = new Set(ids);
    const at = Date.now();
    const s = this.#to.state;
    const turn = <T extends { id: string; gone: number }>(all: T[]): T[] => all.map((x) => (has.has(x.id) ? { ...x, gone: on ? at : 0, ...('along' in x ? { along: false } : {}) } : x));
    [s.files, s.folders] = [turn(s.files), turn(s.folders)];
    this.#to.changed(true);
    this.#tell();
  }
  /** Files comes to the front, with this one open */
  show(what: { file: string } | { place: string }): void { this.#wanted = what; this.#to.rooms.go('files'); this.#to.rooms.stored('open'); }
  async share(what: { path: string } | { file: string } | { name: string; data: Uint8Array }, for_: unknown): Promise<void> {
    const seconds = (c.TIMES.find(([id]) => id === for_) ?? c.TIMES[1])[2];
    const id = 'data' in what ? await this.cloud.bytes(what.name, what.data, '', '', seconds) : await this.cloud.share(what, seconds);
    this.#asked.set(id, Date.now());
  }

  #listen(): void {
    const to = this.#to;
    /** What went wrong, in words, for the page that asked */
    const on = (what: string, f: (...all: unknown[]) => unknown) => ipcMain.handle(`files:${what}`, async (e, ...all) => { to.rooms.from(e, 'files'); try { return (await f(...all)) ?? 'ok'; } catch (x) { return { error: x instanceof Error ? x.message : 'That didn’t work.' }; } });
    const one = (id: unknown) => { const f = to.state.files.find((x) => x.id === id); if (!f) throw new Error('It isn’t there any more.'); return f; };
    const load = () => ({ ...this.#all, files: to.state.files.map(({ key: _, obj: __, ...f }) => f), pages: to.state.pages, view: this.cloud.view(), home: Object.fromEntries(this.#names()) });
    on('load', load);
    on('wanted', () => { const x = this.#wanted; this.#wanted = null; return x ?? {}; });
    on('add', (folder, dirs) => this.#choose(str(folder, ''), '', dirs === true));
    on('take', (folder, paths) => this.cloud.add(list(paths).filter((p): p is string => typeof p === 'string' && p !== ''), str(folder, '')));
    on('folder', (name, folder) => { const id = newId(); to.state.folders = [...to.state.folders, { id, name: c.freeIn(c.fileName(name, 'Folder'), c.inside(this.#all, str(folder, '')).folders.map((f) => f.name)), folder: str(folder, ''), gone: 0 }]; to.changed(true); this.#tell(); return { id }; });
    on('name', (id, name) => { const s = to.state; const turn = <T extends { id: string; name: string }>(all: T[]): T[] => all.map((x) => (x.id === id ? { ...x, name: c.fileName(name, x.name) } : x)); [s.files, s.folders] = [turn(s.files), turn(s.folders)]; to.changed(true); this.#tell(); });
    on('move', (ids, folder) => {
      const s = to.state;
      const into = s.folders.some((f) => f.id === folder && !f.gone) ? String(folder) : '';
      const has = new Set(list(ids));
      s.files = s.files.map((f) => (has.has(f.id) ? { ...f, folder: into } : f));
      for (const id of has) if (typeof id === 'string' && c.fits(s.folders, id, into)) s.folders = s.folders.map((f) => (f.id === id ? { ...f, folder: into } : f));
      to.changed(true);
      this.#tell();
    });
    on('bin', (ids, put) => this.bin(list(ids).map(String), put === true));
    on('purge', (ids) => this.cloud.purge(list(ids).map(String)));
    on('cancel', (id) => this.cloud.cancel(String(id)));
    on('again', () => this.cloud.again());
    on('here', (id, yes) => this.cloud.here(String(id), yes === true));
    on('save', async (id) => { const f = one(id); const at = freeName(electron.getPath('downloads'), f.name); await this.cloud.save(f.id, at); this.#saved.add(at); return { file: at, name: path.basename(at) }; });
    on('show', (file) => { if (typeof file === 'string' && this.#saved.has(file)) shell.showItemInFolder(file); });
    on('text', async (id) => { const f = one(id); return { text: new TextDecoder().decode(await new Response(this.cloud.read(f.id, 0, TEXT - 1).body).arrayBuffer()), more: f.size > TEXT }; });
    on('pdf', async (id) => { const f = one(id); if (f.size > 200e6) throw new Error('It is too large to open here. Save a copy of it.'); const data = new Uint8Array(await new Response(this.cloud.read(f.id, 0, f.size).body).arrayBuffer()); to.rooms.open('pdf', { data: { name: f.name, data } }); });
    on('share', (id, time) => this.share({ file: one(id).id }, time));
    on('unshare', (id) => this.cloud.unshare(String(id)));
    on('unpublish', (id, forget) => this.cloud.unpublish(String(id), forget === true));
    on('copy', (id) => { const x = [...to.state.shares, ...to.state.pages].find((y) => y.id === id); if (x?.link) clipboard.writeText(x.link); });
    on('visit', (id) => { const x = to.state.pages.find((y) => y.id === id); if (x?.link) to.browsers.outside(x.link); });
    on('settings', () => to.front()?.tell('command', 'storage'));
    on('leftovers', () => this.cloud.leftovers(true));
    // Invoices and expenses are in a room of their own, and have files too
    ipcMain.handle('attach:load', (e) => { to.rooms.from(e, 'bills'); return { on: to.sync.storage() !== null && !to.state.off.includes('files'), all: this.attached(['bill', 'cost']), jobs: this.cloud.view().jobs.filter((j) => j.of) }; });
    ipcMain.handle('attach:add', async (e, of: unknown, paths: unknown) => { to.rooms.from(e, 'bills'); try { return await this.attach(of, paths); } catch (x) { return { error: x instanceof Error ? x.message : 'That didn’t work.' }; } });
    ipcMain.handle('attach:open', (e, id: unknown) => { to.rooms.from(e, 'bills'); this.show({ file: String(id) }); });
    ipcMain.handle('attach:drop', (e, id: unknown) => { to.rooms.from(e, 'bills'); this.bin([String(id)], true); });
  }
  readonly #saved = new Set<string>();
  /** What the owner of a file is called, for the list of attachments */
  *#names(): Generator<[string, string]> {
    const s = this.#to.state;
    const need = new Set(s.files.map((f) => f.of).filter(Boolean));
    if (!need.size) return;
    for (const p of s.profiles) if (!this.#to.locks.is(p.id)) for (const w of p.workspaces) { for (const t of w.home.tasks) if (need.has(`task:${t.id}`)) yield [`task:${t.id}`, t.text]; for (const j of w.jots) if (need.has(`jot:${j.id}`)) yield [`jot:${j.id}`, j.title || j.text.slice(0, 60) || 'A note']; }
    for (const b of s.bills) if (need.has(`bill:${b.id}`)) yield [`bill:${b.id}`, `Invoice ${b.number}`.trim()];
    for (const x of s.costs) if (need.has(`cost:${x.id}`)) yield [`cost:${x.id}`, x.what || 'An expense'];
  }

  /** A file as a page sees it: a part of it at a time, so that a film starts at once */
  answer(id: string, range: string | null): Response {
    const f = this.#to.state.files.find((x) => x.id === id);
    if (!f || !['image', 'video', 'audio'].includes(c.looksOf(f.name))) return new Response(null, { status: 404 });
    const x = /^bytes=(\d+)-(\d*)$/.exec(range ?? '');
    const from = x ? Number(x[1]) : 0;
    const to = x?.[2] ? Math.min(Number(x[2]), f.size - 1) : f.size - 1;
    if (from > to && f.size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${f.size}` } });
    return new Response(f.size ? this.cloud.read(id, from, to).body : null, { status: x ? 206 : 200, headers: { 'content-type': c.typeOf(f.name), 'accept-ranges': 'bytes', 'content-length': String(f.size ? to - from + 1 : 0), 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'", ...(x ? { 'content-range': `bytes ${from}-${to}/${f.size}` } : {}) } });
  }

  // ---------- connecting ----------

  async connect(raw: unknown): Promise<void> {
    const r = rec(raw);
    const provider = (['r2', 's3', 'other'] as const).find((p) => p === r.provider) ?? 'other';
    const files = c.readBucket(provider, r.files);
    if (typeof files === 'string') throw new Error(files);
    const was = this.#to.sync.storage();
    const keys: c.Keys = { provider, files, site: was && was.files.at === files.at ? was.site : null };
    await this.cloud.check(keys);
    this.#to.sync.setStorage(keys);
  }
  /** A bucket for pages, at the same provider. An empty key is the one that is there already */
  async site(raw: unknown): Promise<void> {
    const was = this.#to.sync.storage();
    if (!was) throw new Error('Connect a storage for your files first.');
    const r = rec(raw);
    if (r.off === true) return this.#to.sync.setStorage({ ...was, site: null });
    const b = c.readBucket(was.provider, { ...was.files, bucket: r.bucket, ...(str(r.id, '').trim() ? { id: r.id, secret: r.secret } : {}) });
    if (typeof b === 'string') throw new Error(b);
    const open = c.readOpen(r.open);
    if (!open) throw new Error('The public address begins with https://, such as https://pages.example.com');
    const keys: c.Keys = { ...was, site: { ...b, open } };
    await this.cloud.check(keys);
    this.#to.sync.setStorage(keys);
  }
  /** What is in the storage stays there, and the list stays too */
  leave(): void { this.#to.sync.setStorage(null); }
}
