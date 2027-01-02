import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as c from '../../shared/cloud.ts';
import { isId, list, newId, num, rec, str } from '../../shared/read.ts';
import { lock, open } from '../sync/crypto.ts';
import { type Fetch, passes, Storage, StorageTrouble } from './s3.ts';

// The files of the person in their own storage. Each is locked here, in parts, with a key of its own, and only then it
// goes there. docs/cloud.md says how, so that somebody else could open them with that key too.

/** What it needs of Dockyard. The tests have another one */
export interface Around {
  dir: string;
  all(): c.Cloud;
  /** Writes it down at once: a file whose key was lost is lost */
  set(x: Partial<c.Cloud>): void;
  sync(): 'none' | 'shut' | 'ok';
  keys(): c.Keys | null;
  /** What the names in the bucket begin with. Another database may use the same bucket, and its files aren't ours to tidy up */
  mine(): string;
  /** Whether this computer knows the newest of all others */
  sure(): Promise<boolean>;
  go: Fetch;
  told(): void;
  /** A link is ready. `job` is what `share` said */
  shared(x: c.Share, job: string): void;
  write(file: string, text: string): void;
  now?(): number;
  /** How long it waits before it tries again, at first */
  again?: number;
}
/** What is on its way. It is written down, and goes on after a start */
interface Job {
  id: string; name: string; size: number; at: number; folder: string; of: string; obj: string; store: string;
  /** Empty for a copy that isn't locked */ key: string;
  /** Where it comes from: a file of this computer, or one of the storage by its id */ from: string; file: string; /** Made only for this, and deleted afterwards */ own: boolean;
  upload: string; tags: string[]; /** How long the link lasts, for a copy */ seconds: number;
  trouble: string; stuck: boolean;
}
interface Here { here: string[]; most: number; checked: number; left: { n: number; size: number; at: number } | null }
const MOST = 2e9;
const random = (): string => randomBytes(24).toString('base64url');
const about = (obj: string, size: number, n: number): string => `dockyard-file|${obj}|${size}|${n}|${n === c.partsOf(size) - 1 ? 'last' : 'more'}`;
export const lockPart = (key: string, obj: string, size: number, n: number, what: Buffer): Buffer => lock(Buffer.from(key, 'base64'), what, about(obj, size, n));
export const openPart = (key: string, obj: string, size: number, n: number, what: Buffer): Buffer => open(Buffer.from(key, 'base64'), what, about(obj, size, n));
const told = (e: unknown): string => { const code = (e as NodeJS.ErrnoException)?.code; return e instanceof StorageTrouble ? e.message : code === 'ENOSPC' ? 'The disk is full.' : code === 'ENOENT' ? 'The file isn’t where it was any more.' : code === 'EACCES' || code === 'EPERM' ? 'Dockyard isn’t allowed to read it.' : 'That didn’t work.'; };
const no = (code: string, text: string): StorageTrouble => new StorageTrouble(code, text);

export class CloudFiles {
  readonly #to: Around;
  readonly #file: { jobs: string; here: string };
  readonly #parts: string;
  readonly #out: string;
  #jobs: Job[];
  #here: Here;
  #working: Promise<void> | null = null;
  #filling: Promise<void> | null = null;
  #now: { id: string; stop: AbortController } | null = null;
  #timer: NodeJS.Timeout | null = null;
  #failed = 0;
  #trouble = '';
  #room = { kept: 0, spare: 0 };
  #scan: NodeJS.Timeout | null = null;
  #closed = false;
  readonly #coming = new Map<string, Promise<Buffer>>();

  constructor(to: Around) {
    this.#to = to;
    this.#parts = path.join(to.dir, 'parts');
    this.#out = path.join(to.dir, 'out');
    this.#file = { jobs: path.join(to.dir, 'jobs.json'), here: path.join(to.dir, 'here.json') };
    const read = (f: string) => { try { return rec(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return {}; } };
    this.#jobs = list(read(this.#file.jobs).jobs).map(rec).filter((j) => isId(j.id) && c.isObj(j.obj)).map((j) => ({
      id: j.id as string, name: c.fileName(j.name), size: num(j.size, 0), at: num(j.at, 0), folder: str(j.folder, ''), of: str(j.of, ''), obj: j.obj as string, store: str(j.store, ''), key: str(j.key, ''), from: str(j.from, ''), file: str(j.file, ''), own: j.own === true,
      upload: str(j.upload, ''), tags: list(j.tags).filter((t): t is string => typeof t === 'string'), seconds: num(j.seconds, 0), trouble: j.stuck === true ? str(j.trouble, '') : '', stuck: j.stuck === true,
    }));
    const h = read(this.#file.here);
    const left = rec(h.left);
    this.#here = { here: list(h.here).filter(isId), most: Math.min(500e9, Math.max(0, num(h.most, MOST))), checked: num(h.checked, 0), left: num(left.n, 0) > 0 ? { n: num(left.n, 0), size: num(left.size, 0), at: num(left.at, 0) } : null };
    this.#measure(0);
  }

  get #time(): number { return this.#to.now?.() ?? Date.now(); }
  #keepJobs(): void { fs.mkdirSync(this.#to.dir, { recursive: true, mode: 0o700 }); this.#to.write(this.#file.jobs, JSON.stringify({ version: 1, jobs: this.#jobs })); }
  #keepHere(): void { fs.mkdirSync(this.#to.dir, { recursive: true, mode: 0o700 }); this.#to.write(this.#file.here, JSON.stringify({ version: 1, ...this.#here })); }
  #storage(): { s: Storage; mark: string } {
    const k = this.#to.keys();
    if (!k) throw no('none', this.#to.sync() === 'shut' ? 'Type the password of your sync first, in Settings under Your cloud.' : 'There is no storage yet. Connect one in Settings, under Your cloud.');
    return { s: new Storage(k.files, this.#to.go, this.#to.now), mark: c.markOf(k.files) };
  }
  close(): void { this.#closed = true; if (this.#timer) clearTimeout(this.#timer); if (this.#scan) clearTimeout(this.#scan); this.#now?.stop.abort(); }

  view(): c.CloudView {
    const sync = this.#to.sync();
    const k = sync === 'ok' ? this.#to.keys() : null;
    return {
      state: sync === 'none' ? 'none' : sync === 'shut' ? 'shut' : k ? 'on' : 'bare', provider: k?.provider ?? '', place: k ? c.markOf(k.files) : '', site: k?.site?.open ?? '', trouble: this.#trouble, here: this.#here.here,
      room: { ...this.#room, most: this.#here.most }, left: this.#here.left,
      jobs: this.#jobs.map((j) => ({ id: j.id, name: j.name, folder: j.folder, of: j.of, size: j.size, done: Math.min(j.size, j.tags.length * c.PART), trouble: j.trouble || (j.stuck ? 'That didn’t work.' : ''), stuck: j.stuck, share: !j.key })),
    };
  }

  // ---------- what goes there ----------

  /** Files and folders of this computer. A folder comes with everything in it. It says how many files there are */
  async add(paths: readonly string[], folder: string, of = ''): Promise<number> {
    this.#storage();
    let n = 0;
    const folders: c.Folder[] = [];
    const walk = async (p: string, into: string, depth: number): Promise<void> => {
      const s = await fs.promises.lstat(p);
      if (s.isDirectory() && !of) {
        if (depth > 30 || n > 5000) throw no('many', 'That folder has too much in it. Take a part of it.');
        const f = { id: newId(), name: c.fileName(path.basename(p), 'Folder'), folder: into, gone: 0 };
        folders.push(f);
        for (const x of await fs.promises.readdir(p)) if (!/^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(x)) await walk(path.join(p, x), f.id, depth + 1);
      } else if (s.isFile()) { this.#job({ name: path.basename(p), size: s.size, at: s.mtimeMs, folder: into, of, from: p }); n++; }
    };
    const before = this.#jobs;
    this.#jobs = [...before];
    try { for (const p of paths) await walk(path.resolve(p), folder, 0); } catch (e) { this.#jobs = before; throw e; }
    if (folders.length) this.#to.set({ folders: [...this.#to.all().folders, ...folders] });
    this.#keepJobs();
    this.#go();
    return n;
  }
  /** Something that is no file yet, such as a picture that was pasted */
  async bytes(name: string, data: Uint8Array, folder: string, of = '', seconds = 0): Promise<string> {
    this.#storage();
    await fs.promises.mkdir(this.#out, { recursive: true, mode: 0o700 });
    const from = path.join(this.#out, newId());
    await fs.promises.writeFile(from, data, { mode: 0o600 });
    const id = this.#job({ name, size: data.length, at: (await fs.promises.stat(from)).mtimeMs, folder, of, from, own: true, seconds });
    this.#keepJobs();
    this.#go();
    return id;
  }
  /** A copy that isn't locked, and a link to it. Of a file here, or of one in the storage */
  async share(what: { path: string } | { file: string }, seconds: number): Promise<string> {
    this.#storage();
    const f = 'file' in what ? this.#find(what.file) : null;
    const s = 'path' in what ? await fs.promises.stat(what.path) : null;
    const id = this.#job({ name: f?.name ?? path.basename((what as { path: string }).path), size: f?.size ?? s!.size, at: f?.at ?? s!.mtimeMs, folder: '', of: '', from: 'path' in what ? what.path : '', file: f?.id ?? '', seconds });
    this.#keepJobs();
    this.#go();
    return id;
  }
  #job(x: Pick<Job, 'name' | 'size' | 'at' | 'folder' | 'of' | 'from'> & { file?: string; own?: boolean; seconds?: number }): string {
    if (x.size > c.LARGEST) throw no('large', `${x.name} is larger than ${c.sizeOf(c.LARGEST)}, which is the most.`);
    if (this.#to.all().files.length + this.#jobs.length >= c.MOST_FILES) throw no('many', `Dockyard keeps ${c.MOST_FILES.toLocaleString('en-GB')} files. That would be more.`);
    const [name, seconds] = [c.fileName(x.name), x.seconds ?? 0];
    const j: Job = { file: '', own: false, upload: '', tags: [], trouble: '', stuck: false, ...x, id: newId(), name, seconds, store: this.#storage().mark, key: seconds ? '' : randomBytes(32).toString('base64'), obj: seconds ? `shared/${this.#to.mine()}_${random()}/${name.replaceAll('/', '-')}` : `files/${this.#to.mine()}_${random()}` };
    this.#jobs.push(j);
    return j.id;
  }
  async cancel(id: string): Promise<void> {
    const j = this.#jobs.find((x) => x.id === id);
    if (!j) return;
    this.#jobs = this.#jobs.filter((x) => x !== j);
    this.#keepJobs();
    if (this.#now?.id === id) this.#now.stop.abort();
    this.#to.told();
    if (j.own) await fs.promises.rm(j.from, { force: true });
    try { const { s, mark } = this.#storage(); if (mark === j.store) { if (j.upload) await s.stop(j.obj, j.upload); await s.drop(j.obj); } } catch { /* what is left there is found later */ }
  }
  again(id?: string): void { for (const j of this.#jobs) if (!id || j.id === id) [j.stuck, j.trouble] = [false, '']; this.#failed = 0; this.#go(); }
  /** The sync has news, or the keys are others. So what waited may go on */
  looked(): void { if (this.#closed) return; if (!this.#timer) this.#go(); this.#fill(); }
  /** For the tests, and before something that needs it */
  async rest(): Promise<void> { while (this.#working || this.#filling) await (this.#working ?? this.#filling); }

  #go(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#closed) return;
    this.#to.told();
    this.#working ??= this.#work().finally(() => { this.#working = null; this.#to.told(); });
  }
  async #work(): Promise<void> {
    for (;;) {
      const j = this.#jobs.find((x) => !x.stuck);
      if (!j || this.#closed || !this.#to.keys()) { if (!j) this.#trouble = ''; return; }
      const stop = new AbortController();
      this.#now = { id: j.id, stop };
      try {
        const { s, mark } = this.#storage();
        if (mark !== j.store) throw no('other', 'It was on its way to another storage.');
        await this.#send(j, s, stop.signal);
        [this.#failed, this.#trouble] = [0, ''];
      } catch (e) {
        if (stop.signal.aborted) { if (this.#closed) return; continue; }
        if (e instanceof StorageTrouble && passes(e)) {
          // Without the internet nothing else would go either. It waits longer and longer
          this.#trouble = j.trouble = told(e);
          this.#timer = setTimeout(() => { this.#timer = null; this.#go(); }, (this.#to.again ?? 5000) * Math.min(60, 3 ** this.#failed++));
          this.#timer.unref?.();
          return;
        }
        if (!(e instanceof StorageTrouble)) console.error(e);
        [j.stuck, j.trouble] = [true, told(e)];
        this.#keepJobs();
      } finally { this.#now = null; }
    }
  }
  /** A part of what goes there, as it is on this computer */
  async #source(j: Job, n: number): Promise<Buffer> {
    if (j.file) return this.part(this.#find(j.file), n);
    const h = await fs.promises.open(j.from, 'r');
    try {
      const s = await h.stat();
      if (s.size !== j.size || Math.abs(s.mtimeMs - j.at) > 2) throw no('changed', 'The file was changed while it was on its way. Add it again.');
      const b = Buffer.alloc(c.longOf(j.size, n));
      let at = 0;
      while (at < b.length) { const { bytesRead } = await h.read(b, at, b.length - at, n * c.PART + at); if (!bytesRead) throw no('changed', 'The file was changed while it was on its way. Add it again.'); at += bytesRead; }
      return b;
    } finally { await h.close(); }
  }
  async #send(j: Job, s: Storage, signal: AbortSignal): Promise<void> {
    const many = c.partsOf(j.size);
    const type = j.key ? 'application/octet-stream' : c.typeOf(j.name);
    const more: Record<string, string> = j.key ? {} : { 'content-disposition': `${type === 'application/octet-stream' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(j.name).replace(/['()*]/g, (x) => `%${x.charCodeAt(0).toString(16)}`)}` };
    const body = async (n: number) => { const b = await this.#source(j, n); return j.key ? lockPart(j.key, j.obj, j.size, n, b) : b; };
    const stopped = () => { if (signal.aborted) throw new Error('stopped'); };
    if (many === 1) await s.put(j.obj, await body(0), type, signal, more);
    else for (let twice = false; ;) {
      try {
        if (!j.upload) { j.upload = await s.begin(j.obj, type, more); j.tags = []; this.#keepJobs(); }
        for (let n = j.tags.length; n < many; n++) {
          const b = await body(n);
          stopped();
          j.tags.push(await s.part(j.obj, j.upload, n + 1, b, signal));
          j.trouble = this.#trouble = '';
          this.#failed = 0;
          this.#keepJobs();
          this.#to.told();
        }
        await s.finish(j.obj, j.upload, j.tags);
        break;
      } catch (e) {
        // Unfinished ones are thrown away there after some days. Then it begins anew
        if (twice || signal.aborted || !(e instanceof StorageTrouble) || e.code !== 'gone' || !j.upload) throw e;
        [twice, j.upload, j.tags] = [true, '', []];
      }
    }
    stopped();
    const all = this.#to.all();
    if (j.key) {
      const folder = all.folders.some((f) => f.id === j.folder) ? j.folder : '';
      const beside = all.files.filter((f) => !f.gone && f.of === j.of && f.folder === folder).map((f) => f.name);
      this.#to.set({ files: [...all.files, { id: j.id, name: c.freeIn(j.name, beside), folder, size: j.size, at: Math.round(j.at), key: j.key, obj: j.obj, store: j.store, of: j.of, gone: 0, along: false }] });
      this.#fill();
    } else {
      const at = this.#time;
      const x = { id: j.id, name: j.name, obj: j.obj, store: j.store, size: j.size, at, until: at + j.seconds * 1000, link: s.link(j.obj, j.seconds) };
      this.#to.set({ shares: [...all.shares, x] });
      this.#to.shared(x, j.id);
    }
    this.#jobs = this.#jobs.filter((x) => x !== j);
    this.#keepJobs();
    if (j.own) await fs.promises.rm(j.from, { force: true }).catch(() => {});
  }

  // ---------- what comes back ----------

  #find(id: string): c.Filed { const f = this.#to.all().files.find((x) => x.id === id); if (!f) throw no('gone', 'It isn’t there any more.'); return f; }
  #folder(obj: string): string { return path.join(this.#parts, obj.slice(obj.indexOf('/') + 1)); }
  /** A part of a file, opened. It is kept on this computer as it came: locked */
  part(f: c.Filed, n: number): Promise<Buffer> {
    const key = `${f.obj} ${n}`;
    const on = this.#coming.get(key) ?? this.#fetch(f, n).finally(() => this.#coming.delete(key));
    this.#coming.set(key, on);
    return on;
  }
  async #fetch(f: c.Filed, n: number): Promise<Buffer> {
    const [dir, a, b] = [this.#folder(f.obj), ...c.spanOf(f.size, n)];
    const at = path.join(dir, String(n));
    const had = await fs.promises.readFile(at).catch(() => null);
    if (had) { try { const is = openPart(f.key, f.obj, f.size, n, had); const now = new Date(); void fs.promises.utimes(dir, now, now).catch(() => {}); return is; } catch { /* damaged here, so it is fetched again */ } }
    const { s, mark } = this.#storage();
    if (mark !== f.store) throw no('other', `This file is in another storage: ${f.store}`);
    const raw = await s.get(f.obj, a, b);
    let is: Buffer;
    try { is = openPart(f.key, f.obj, f.size, n, raw); } catch { throw no('damaged', 'The file was changed or damaged in the storage, so Dockyard doesn’t open it.'); }
    // Without room for it on the disk it is still shown
    try { await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 }); await fs.promises.writeFile(`${at}.part`, raw, { mode: 0o600 }); await fs.promises.rename(`${at}.part`, at); this.#measure(); } catch { await fs.promises.rm(`${at}.part`, { force: true }).catch(() => {}); }
    return is;
  }
  /** The bytes from one place to another, as they come */
  read(id: string, from: number, to: number): { size: number; name: string; body: ReadableStream<Uint8Array> } {
    const f = this.#find(id);
    let at = from;
    const end = Math.min(to, f.size - 1);
    return { size: f.size, name: f.name, body: new ReadableStream({ pull: async (way) => {
      if (at > end) return way.close();
      try { const n = Math.floor(at / c.PART); const b = (await this.part(f, n)).subarray(at - n * c.PART, end - n * c.PART + 1); at += b.length; way.enqueue(new Uint8Array(b)); } catch (e) { way.error(e); }
    } }, { highWaterMark: 0 }) };
  }
  /** A copy on this computer, opened */
  async save(id: string, to: string): Promise<void> {
    const f = this.#find(id);
    const half = `${to}.part`;
    const h = await fs.promises.open(half, 'w', 0o644);
    try { for (let n = 0; n < c.partsOf(f.size); n++) { const b = await this.part(f, n); await h.write(b, 0, b.length, n * c.PART); } } catch (e) { await h.close(); await fs.promises.rm(half, { force: true }); throw e; }
    await h.close();
    await fs.promises.rename(half, to);
  }

  // ---------- what stays on this computer ----------

  #stays(f: c.Filed): boolean { const { here } = this.#here; return here.length > 0 && !c.binned(this.#to.all(), f) && (here.includes(f.id) || c.pathTo(this.#to.all().folders, f.folder).some((x) => here.includes(x.id))); }
  here(id: string, on: boolean): void {
    this.#here.here = on ? [...new Set([...this.#here.here, id])] : this.#here.here.filter((x) => x !== id);
    this.#keepHere();
    this.#measure(0);
    this.#fill();
    this.#to.told();
  }
  most(bytes: number): void { this.#here.most = Math.min(500e9, Math.max(0, bytes)); this.#keepHere(); this.#measure(0); this.#to.told(); }
  #fill(): void {
    if (this.#closed || !this.#here.here.length) return;
    this.#filling ??= (async () => {
      for (const f of this.#to.all().files) {
        if (this.#closed || !this.#to.keys()) return;
        if (!this.#stays(f)) continue;
        for (let n = 0; n < c.partsOf(f.size); n++) if (!fs.existsSync(path.join(this.#folder(f.obj), String(n)))) try { await this.part(f, n); } catch (e) { if (passes(e)) return; break; }
      }
    })().finally(() => { this.#filling = null; });
  }
  /** How much room it takes, and what was used last a long time ago makes way */
  #measure(ms = 1500): void {
    if (this.#scan || this.#closed) return;
    this.#scan = setTimeout(() => void (async () => {
      const by = new Map(this.#to.all().files.map((f) => [f.obj.slice(f.obj.indexOf('/') + 1), f]));
      const all = await Promise.all((await fs.promises.readdir(this.#parts).catch(() => [])).map(async (name) => {
        const dir = path.join(this.#parts, name);
        const sizes = await Promise.all((await fs.promises.readdir(dir).catch(() => [])).map((x) => fs.promises.stat(path.join(dir, x)).then((s) => s.size, () => 0)));
        const f = by.get(name);
        return { dir, size: sizes.reduce((a, b) => a + b, 0), at: (await fs.promises.stat(dir).catch(() => null))?.mtimeMs ?? 0, stays: Boolean(f && this.#stays(f)) };
      }));
      let spare = all.filter((x) => !x.stays).reduce((n, x) => n + x.size, 0);
      for (const x of all.filter((y) => !y.stays).sort((a, b) => a.at - b.at)) { if (spare <= this.#here.most) break; await fs.promises.rm(x.dir, { recursive: true, force: true }); spare -= x.size; }
      const room = { kept: all.filter((x) => x.stays).reduce((n, x) => n + x.size, 0), spare };
      this.#scan = null;
      if (room.kept !== this.#room.kept || room.spare !== this.#room.spare) { this.#room = room; this.#to.told(); }
    })().catch(() => { this.#scan = null; }), ms);
    this.#scan.unref?.();
  }

  // ---------- the bin, and what nobody needs any more ----------

  /** Gone for good: some of the bin, or what was in it for 30 days. Only if this computer knows what the others did */
  async purge(which: readonly string[] | 'old'): Promise<number> {
    const due = (x: { id: string; gone: number }) => x.gone > 0 && (which === 'old' ? x.gone < this.#time - c.BIN : which.includes(x.id));
    const some = () => { const all = this.#to.all(); return { all, folders: all.folders.filter(due), files: all.files.filter(due) }; };
    if (!some().folders.length && !some().files.length) return 0;
    if (!(await this.#to.sure())) throw no('offline', 'Your other computers have to know of it first, and the database can’t be reached. Try it again later.');
    const { s, mark } = this.#storage();
    const { all, folders, files } = some(); // again: another computer may have taken something out of the bin
    const inside = folders.map((f) => c.under(all, f.id));
    const dirs = new Set(inside.flatMap((x) => x.folders));
    const gone = new Map([...files, ...inside.flatMap((x) => x.files)].map((f) => [f.id, f]));
    const done = new Set<string>();
    let bad: unknown = null;
    for (const f of gone.values()) {
      try { if (f.store === mark) await s.drop(f.obj); done.add(f.id); await fs.promises.rm(this.#folder(f.obj), { recursive: true, force: true }); } catch (e) { bad = e; break; }
    }
    const now = this.#to.all();
    this.#to.set({ files: now.files.filter((f) => !done.has(f.id)), ...(bad ? {} : { folders: now.folders.filter((f) => !dirs.has(f.id)) }) });
    this.#measure(0);
    if (bad) throw bad;
    return done.size;
  }
  async unshare(id: string): Promise<void> {
    const x = this.#to.all().shares.find((y) => y.id === id);
    if (!x) return;
    const { s, mark } = this.#storage();
    if (x.store === mark) await s.drop(x.obj);
    this.#to.set({ shares: this.#to.all().shares.filter((y) => y.id !== id) });
  }
  /** Now and then: links that are over, what was in the bin for long enough, and once a month what nobody knows */
  async tidy(): Promise<void> {
    if (this.#closed || !this.#to.keys()) return;
    for (const x of this.#to.all().shares.filter((y) => y.until < this.#time)) await this.unshare(x.id).catch(() => {});
    await this.purge('old').catch(() => {});
    if (this.#here.checked < this.#time - 30 * c.DAY && this.#to.all().files.length) await this.leftovers().catch(() => {});
  }
  /** What is in the storage and on no list: an upload that broke off for good. With `clear` it is deleted */
  async leftovers(clear = false): Promise<{ n: number; size: number }> {
    if (!(await this.#to.sure())) throw no('offline', 'Your other computers have to be asked first, and the database can’t be reached. Try it again later.');
    const { s } = this.#storage();
    const all = this.#to.all();
    const known = new Set([...all.files, ...all.shares, ...this.#jobs].map((x) => x.obj));
    const old = this.#time - c.YOUNG;
    const odd = (x: { key: string; at: number }) => c.isObj(x.key) && !known.has(x.key) && x.at > 0 && x.at < old;
    const files = [...(await s.list(`files/${this.#to.mine()}_`)), ...(await s.list(`shared/${this.#to.mine()}_`))].filter(odd);
    const half = (await s.unfinished(`files/${this.#to.mine()}_`).catch(() => [])).filter(odd);
    if (clear) { for (const x of files) await s.drop(x.key); for (const x of half) await s.stop(x.key, x.upload); }
    const found = { n: files.length + half.length, size: files.reduce((n, x) => n + x.size, 0) };
    [this.#here.checked, this.#here.left] = [this.#time, clear || !found.n ? null : { ...found, at: this.#time }];
    this.#keepHere();
    this.#to.told();
    return found;
  }

  // ---------- connecting, and pages for everybody ----------

  /** Whether those keys do all that is needed. It writes, reads, lists and deletes one small file */
  async check(k: c.Keys): Promise<void> {
    const s = new Storage(k.files, this.#to.go, this.#to.now);
    const [obj, text] = [`files/${random()}`, Buffer.from(`Dockyard was here. ${random()}`)];
    await s.put(obj, text);
    try {
      if (!(await s.get(obj)).equals(text)) throw no('other', 'The storage gave back something else than what was written there.');
      if (!(await s.list(obj)).some((x) => x.key === obj)) throw no('denied', 'The key can’t list what is in the bucket.');
      if (k.site) {
        if (c.markOf(k.site) === c.markOf(k.files)) throw no('site', 'Pages need a bucket of their own. Everything in it can be read by everybody, and this one has your files.');
        // And nobody may see the files through that address, whatever it is called
        if ((await this.#public(`${k.site.open}/${obj}`)) === text.toString()) throw no('site', 'That address shows the bucket with your files to everybody. Turn that off at your provider, and give the address of the other bucket.');
      }
    } finally { await s.drop(obj); }
    if (!k.site) return;
    const site = new Storage(k.site, this.#to.go, this.#to.now);
    const [page, said] = [`dockyard-${random()}.html`, `<!doctype html><title>${random()}</title>`];
    await site.put(page, Buffer.from(said), 'text/html; charset=utf-8');
    try {
      for (let left = 3; (await this.#public(`${k.site.open}/${page}`)) !== said; left--) {
        if (!left) throw no('site', 'Dockyard can write in that bucket, but nobody can see it at that address. Is the public address turned on, and is it the one of this bucket?');
        await new Promise((r) => setTimeout(r, this.#to.again ?? 2000));
      }
    } finally { await site.drop(page); }
  }
  async #public(url: string): Promise<string | null> { try { const r = await this.#to.go(url, { method: 'GET', headers: {} }); return r.ok ? await r.text() : null; } catch { return null; } }
  /** A document as a page. The same one again is at the same address */
  async publish(id: string, title: string, html: string): Promise<string> {
    const site = this.#to.keys()?.site;
    if (!site) throw no('none', 'There is no bucket for pages yet. Add one in Settings, under Your cloud.');
    const all = this.#to.all();
    const was = all.pages.find((p) => p.id === id);
    if (was && was.store !== c.markOf(site)) throw no('other', `It is a page in another bucket already: ${was.store}. Take it down first, in Files under Shared.`);
    const obj = was?.obj ?? c.pageName(title);
    await new Storage(site, this.#to.go, this.#to.now).put(obj, Buffer.from(html), 'text/html; charset=utf-8', undefined, { 'cache-control': 'no-cache' });
    const link = `${site.open}/${obj}`;
    this.#to.set({ pages: [...this.#to.all().pages.filter((p) => p.id !== id), { id, name: c.fileName(title, 'Page'), obj, store: c.markOf(site), at: this.#time, link }] });
    return link;
  }
  /** `forget`: it is in a bucket that Dockyard has no key for any more, so it only leaves the list */
  async unpublish(id: string, forget = false): Promise<void> {
    const was = this.#to.all().pages.find((p) => p.id === id);
    const site = this.#to.keys()?.site;
    if (!was) return;
    if (!site || c.markOf(site) !== was.store) { if (forget) return this.#to.set({ pages: this.#to.all().pages.filter((p) => p.id !== id) }); throw no('other', `That page is in another bucket: ${was.store}. Delete it there.`); }
    await new Storage(site, this.#to.go, this.#to.now).drop(was.obj);
    this.#to.set({ pages: this.#to.all().pages.filter((p) => p.id !== id) });
  }
}
