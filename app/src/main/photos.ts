import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app as electron, nativeImage, net } from 'electron';
import { LINKS } from '../shared/about.ts';
import { dayOf, LIMIT, ofDay } from '../shared/home.ts';
import { type Photo, PHOTOS } from '../shared/photos.ts';
import { isId, newId, rec, str } from '../shared/read.ts';

const API = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
  action: 'query', format: 'json', generator: 'categorymembers', gcmtitle: 'Category:Featured pictures of landscapes', gcmtype: 'file',
  prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1920', iiextmetadatafilter: 'LicenseShortName|Artist',
});
const NAME = /^[a-z0-9]{6,32}\.jpg$/;
const WEEK = 7 * 86_400_000;

/** The photos behind Home: the ones that come with Dockyard, one of Wikimedia Commons a day, or the person's own */
export class Photos {
  readonly dir: string;
  readonly #list: string;
  #asking: Promise<Photo[]> | null = null;

  constructor(dir: string) {
    this.dir = path.join(dir, 'photos');
    this.#list = path.join(this.dir, 'commons.json');
  }

  // ---------- of the person ----------

  mine(): string[] {
    try {
      return fs.readdirSync(this.dir).filter((f) => NAME.test(f)).sort();
    } catch {
      return [];
    }
  }

  /** It was made smaller by the window already. Here it only has to be a picture. */
  add(data: string): boolean {
    const bytes = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data))?.[1];
    return Boolean(bytes) && this.#put(`${Date.now().toString(36)}${newId().slice(0, 6)}.jpg`, bytes!);
  }

  #put(name: string, bytes: string): boolean {
    const all = this.mine();
    if (!NAME.test(name) || all.includes(name) || bytes.length > 6_000_000 || all.length >= LIMIT.photos) return false;
    const file = Buffer.from(bytes, 'base64');
    if (nativeImage.createFromBuffer(file).isEmpty()) return false;
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(path.join(this.dir, name), file);
    return true;
  }

  // For a backup
  all(): Record<string, string> { return Object.fromEntries(this.mine().map((f) => [f, fs.readFileSync(path.join(this.dir, f)).toString('base64')])); }
  bring(all: Record<string, string>): void { for (const [name, bytes] of Object.entries(all)) this.#put(name, bytes); }

  remove(name: string): void {
    if (isId(name.replace(/\.jpg$/, '')) && this.mine().includes(name)) fs.rmSync(path.join(this.dir, name));
  }

  small(): { name: string; src: string }[] {
    return this.mine().map((name) => ({ name, src: nativeImage.createFromPath(path.join(this.dir, name)).resize({ width: 220 }).toDataURL() }));
  }

  // ---------- one for a day ----------

  async of(from: 'dockyard' | 'online' | 'mine', seed: string, skip: number): Promise<Photo> {
    const day = dayOf(new Date());
    const ours = PHOTOS[ofDay(seed, day, PHOTOS.length, skip)]!;
    if (from === 'mine') {
      const all = this.mine();
      if (!all.length) return ours;
      return { src: this.#data(path.join(this.dir, all[ofDay(seed, day, all.length, skip)]!)), by: '', licence: '', page: '' };
    }
    if (from === 'dockyard') return ours;
    try {
      const all = await this.#commons();
      const one = all[ofDay(seed, day, all.length, skip * 7)]!;
      return { ...one, src: await this.#fetched(one.src) };
    } catch {
      return { ...ours, note: 'No new photo came. This one is Dockyard’s.' };
    }
  }

  #data(file: string): string { return `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`; }

  async #get(url: string): Promise<Response> {
    // Wikimedia asks every program to say what it is, and where its makers can be found
    const r = await net.fetch(url, { credentials: 'omit', headers: { 'User-Agent': `Dockyard/${electron.getVersion()} (${LINKS.site})` }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`${r.status}`);
    return r;
  }

  /** The list, once a week */
  #commons(): Promise<Photo[]> {
    this.#asking ??= this.#read().finally(() => { this.#asking = null; });
    return this.#asking;
  }

  async #read(): Promise<Photo[]> {
    let kept: { at: number; all: Photo[] } | null = null;
    try { kept = JSON.parse(fs.readFileSync(this.#list, 'utf8')); } catch { /* none yet */ }
    if (kept?.all.length && Date.now() - kept.at < WEEK) return kept.all;
    try {
      const all: Photo[] = [];
      let next: Record<string, string> = {};
      for (let i = 0; i < 6; i++) {
        const answer = rec(await (await this.#get(`${API}&gcmlimit=50&${new URLSearchParams(next)}`)).json());
        all.push(...fromCommons(answer));
        if (!answer.continue) break;
        next = answer.continue as Record<string, string>;
      }
      if (!all.length) throw new Error('none');
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(this.#list, JSON.stringify({ at: Date.now(), all }));
      return all;
    } catch (e) {
      if (kept?.all.length) return kept.all;
      throw e;
    }
  }

  /** Keeps the last few on the disk, so that opening Home again asks for nothing */
  async #fetched(url: string): Promise<string> {
    const dir = path.join(this.dir, 'commons');
    const file = path.join(dir, `${createHash('sha256').update(url).digest('hex').slice(0, 24)}.jpg`);
    if (fs.existsSync(file)) return this.#data(file);
    const image = nativeImage.createFromBuffer(Buffer.from(await (await this.#get(url)).arrayBuffer()));
    if (image.isEmpty()) throw new Error('Not a picture');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, image.toJPEG(84));
    const old = fs.readdirSync(dir).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(12);
    for (const f of old) fs.rmSync(f);
    return this.#data(file);
  }
}

/** Wide photos with a licence that lets them be shown with a name under them */
export function fromCommons(answer: unknown): Photo[] {
  return Object.values(rec(rec(rec(answer).query).pages)).flatMap((p): Photo[] => {
    const info = rec((rec(p).imageinfo as unknown[] | undefined)?.[0]);
    const meta = rec(info.extmetadata);
    const licence = str(rec(meta.LicenseShortName).value, '');
    const by = str(rec(meta.Artist).value, '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#\d]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    const [src, page] = [str(info.thumburl, '').split('?')[0]!, str(info.descriptionurl, '')];
    const wide = Number(info.width) / Number(info.height);
    if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(src) || !page.startsWith('https://commons.wikimedia.org/') || !by || !(wide >= 1.3 && wide <= 2.4) || !(Number(info.width) >= 1920)) return [];
    return /^(CC0|Public domain|CC BY(-SA)? \d)/.test(licence) ? [{ src, by, licence, page }] : [];
  });
}
