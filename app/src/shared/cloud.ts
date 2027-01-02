// Your cloud: the files that are in a storage of the person, and where each of them is. What is in them is locked
// before it leaves the computer, and so are their names: this list travels through the database.

import { isId, list, newId, num, rec, str } from './read.ts';

/** A file. What is in it never changes: another one with the same name is another file */
export interface Filed {
  id: string; name: string; /** Empty is at the top */ folder: string; size: number; /** When it was last changed, where it came from */ at: number;
  /** Opens it. Made for this file alone */ key: string;
  /** What it is called in the storage, which says nothing */ obj: string;
  /** Which storage it is in, as `markOf` says it */ store: string;
  /** What it is attached to, such as `task:ab12` */ of: string;
  /** When it went in the bin. 0 if it isn’t there */ gone: number; /** It went there together with what it was attached to */ along: boolean;
}
export interface Folder { id: string; name: string; folder: string; gone: number }
/** A copy that isn't locked, which anybody with the link can open until then */
export interface Share { id: string; name: string; obj: string; store: string; size: number; at: number; until: number; link: string }
/** A document that is a page on the web. Its id is the one of the document */
export interface Page { id: string; name: string; obj: string; store: string; at: number; link: string }
export interface Cloud { files: Filed[]; folders: Folder[]; shares: Share[]; pages: Page[] }
export const CLOUD = ['files', 'folders', 'shares', 'pages'] as const satisfies readonly (keyof Cloud)[];
export const emptyCloud = (): Cloud => ({ files: [], folders: [], shares: [], pages: [] });

/** Locked one after the other, so that an upload can go on and a film can be played from the middle */
export const PART = 8 * 2 ** 20;
/** What the lock adds to each part: a version, a number used once, and a seal */
export const MORE = 29;
export const LARGEST = 50 * 1e9;
export const MOST_FILES = 50_000;
export const DAY = 86_400_000;
/** So long is it in the bin */
export const BIN = 30 * DAY;
/** What nobody knows may still be on its way from another computer */
export const YOUNG = 7 * DAY;
export const TIMES = [['hour', 'An hour', 3600], ['day', 'A day', 86_400], ['week', 'A week', 7 * 86_400]] as const;
/** What something can be attached to */
export const OWNERS = ['task', 'jot', 'bill', 'cost'] as const;

export const partsOf = (size: number): number => Math.max(1, Math.ceil(size / PART));
/** How long a part is, before it is locked */
export const longOf = (size: number, n: number): number => Math.min(PART, size - n * PART);
/** Where a locked part begins in the storage, and where it ends */
export const spanOf = (size: number, n: number): [number, number] => [n * (PART + MORE), n * (PART + MORE) + longOf(size, n) + MORE - 1];

/** The name of a file, without what would lead somewhere else or confuse a computer. Its ending stays */
export function fileName(raw: unknown, usual = 'File'): string {
  const s = str(raw, '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[/\\:*?"<>|]/g, '-').trim().replace(/[. ]+$/, '');
  if (!s || /^\.+$/.test(s)) return usual;
  if (s.length <= 180) return s;
  const dot = s.lastIndexOf('.');
  const end = dot > 0 && s.length - dot <= 12 ? s.slice(dot) : '';
  return s.slice(0, 180 - end.length) + end;
}
export const endOf = (name: string): string => (/\.([a-z0-9]{1,10})$/i.exec(name)?.[1] ?? '').toLowerCase();
/** “Plan (2).pdf” if there is a “Plan.pdf” already */
export function freeIn(name: string, taken: Iterable<string>): string {
  const has = new Set([...taken].map((x) => x.toLowerCase()));
  if (!has.has(name.toLowerCase())) return name;
  const end = endOf(name);
  const [stem, tail] = end ? [name.slice(0, -end.length - 1), `.${end}`] : [name, ''];
  for (let n = 2; ; n++) { const x = `${stem} (${n})${tail}`; if (!has.has(x.toLowerCase())) return x; }
}

/** What a browser can show without running anything in it */
const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac', weba: 'audio/webm', aac: 'audio/aac', pdf: 'application/pdf',
};
const TEXTS = new Set(['txt', 'md', 'markdown', 'log', 'csv', 'tsv', 'json', 'yaml', 'yml', 'toml', 'xml', 'ini', 'conf', 'env', 'css', 'js', 'mjs', 'ts', 'tsx', 'jsx', 'html', 'htm', 'svg', 'py', 'go', 'rs', 'java', 'c', 'h', 'cpp', 'cs', 'php', 'rb', 'sh', 'sql', 'srt', 'vtt', 'ics', 'vcf', 'tex']);
export type Looks = 'image' | 'video' | 'audio' | 'pdf' | 'text' | '';
/** How it can be looked at here. Text only as text: a page or a drawing from somebody else isn't opened as one */
export function looksOf(name: string): Looks { const end = endOf(name); if (TEXTS.has(end)) return 'text'; const t = TYPES[end] ?? ''; return end === 'pdf' ? 'pdf' : (['image', 'video', 'audio'] as const).find((x) => t.startsWith(x)) ?? ''; }
/** For the one that opens a link. What could run there is only saved */
export const typeOf = (name: string): string => TYPES[endOf(name)] ?? (looksOf(name) === 'text' && !['html', 'htm', 'svg', 'xml'].includes(endOf(name)) ? 'text/plain; charset=utf-8' : 'application/octet-stream');
export function sizeOf(n: number): string {
  if (n < 1000) return `${n} ${n === 1 ? 'byte' : 'bytes'}`;
  const i = Math.min(3, Math.floor(Math.log10(Math.max(n, 1)) / 3) - 1);
  const x = n / 1000 ** (i + 1);
  return x >= 999.5 && i < 3 ? `1 ${['MB', 'GB', 'TB'][i]}` : `${x < 9.95 ? Number(x.toFixed(1)) : Math.round(x)} ${['KB', 'MB', 'GB', 'TB'][i]}`;
}

// ---------- reading ----------

const ID = /^[A-Za-z0-9_-]{20,60}$/;
/** What Dockyard calls things in the storage. Nothing else is ever deleted there */
export const isObj = (x: unknown): x is string => typeof x === 'string' && /^(files\/[A-Za-z0-9_-]{20,60}|shared\/[A-Za-z0-9_-]{20,60}\/[^/]{1,400})$/.test(x);
const once = <T extends { id: string }>(all: T[], most: number): T[] => { const seen = new Set<string>(); return all.filter((x) => !seen.has(x.id) && seen.add(x.id)).slice(0, most); };
const when = (x: unknown) => Math.max(0, num(x, 0));
const https = (x: unknown): string => { const s = str(x, ''); return /^https?:\/\//.test(s) && s.length < 4000 && URL.canParse(s) ? s : ''; };
export function readCloud(raw: unknown): Cloud {
  const r = rec(raw);
  return {
    files: once(list(r.files).map(rec).filter((x) => isId(x.id) && isObj(x.obj) && /^[A-Za-z0-9+/]{43}=$/.test(str(x.key, ''))).map((x) => ({
      id: x.id as string, name: fileName(x.name), folder: isId(x.folder) ? x.folder : '', size: when(x.size), at: when(x.at), key: x.key as string, obj: x.obj as string, store: str(x.store, ''), of: /^[a-z]+:[\w-]+$/.test(str(x.of, '')) ? (x.of as string) : '', gone: when(x.gone), along: x.along === true,
    })), MOST_FILES),
    folders: once(list(r.folders).map(rec).filter((x) => isId(x.id)).map((x) => ({ id: x.id as string, name: fileName(x.name, 'Folder'), folder: isId(x.folder) ? x.folder : '', gone: when(x.gone) })), 5000),
    shares: once(list(r.shares).map(rec).filter((x) => isId(x.id) && isObj(x.obj)).map((x) => ({ id: x.id as string, name: fileName(x.name), obj: x.obj as string, store: str(x.store, ''), size: when(x.size), at: when(x.at), until: when(x.until), link: https(x.link) })), 2000),
    pages: once(list(r.pages).map(rec).filter((x) => isId(x.id) && /^[A-Za-z0-9_-]{4,90}\.html$/.test(str(x.obj, ''))).map((x) => ({ id: x.id as string, name: fileName(x.name, 'Page'), obj: x.obj as string, store: str(x.store, ''), at: when(x.at), link: https(x.link) })), 2000),
  };
}

// ---------- folders and the bin ----------

/** The folders that something is in, from the top. One that is in itself, as two computers can make together, ends there */
export function pathTo(folders: readonly Folder[], id: string): Folder[] {
  const by = new Map(folders.map((f) => [f.id, f]));
  const out: Folder[] = [];
  for (let f = by.get(id); f && !out.includes(f); f = by.get(f.folder)) out.unshift(f);
  return out;
}
/** Where it is shown. What was in a folder that is no more, or in a circle, is at the top, so that nobody loses it */
export function homeOf(folders: readonly Folder[], x: { id: string; folder: string }): string {
  const way = pathTo(folders, x.folder);
  return !way.length || way.some((f) => f.id === x.id) || (way[0]!.folder !== '' && way.some((f) => f.id === way[0]!.folder)) ? '' : x.folder;
}
export const binned = (c: Pick<Cloud, 'folders'>, x: { folder: string; gone: number }): boolean => x.gone > 0 || pathTo(c.folders, x.folder).some((f) => f.gone > 0);
/** Whether something may go into a folder: not into itself, nor into what is in it */
export const fits = (folders: readonly Folder[], id: string, into: string): boolean => into !== id && !pathTo(folders, into).some((f) => f.id === id);

/** What is in a folder now. Attachments have a place of their own, unless somebody puts them elsewhere */
export const ATTACHED = '@attached';
export function inside(c: Cloud, folder: string): { folders: Folder[]; files: Filed[] } {
  const by = <T extends { name: string }>(all: T[]) => all.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (folder === ATTACHED) return { folders: [], files: by(c.files.filter((f) => f.of && !f.folder && !binned(c, f))) };
  return { folders: by(c.folders.filter((f) => !f.gone && homeOf(c.folders, f) === folder && !binned(c, f))), files: by(c.files.filter((f) => !f.gone && !(f.of && !f.folder) && homeOf(c.folders, f) === folder && !binned(c, f))) };
}
/** What somebody put in the bin, without what only went along inside a folder */
export const inBin = (c: Cloud): { folders: Folder[]; files: Filed[] } => ({ folders: c.folders.filter((f) => f.gone).sort((a, b) => b.gone - a.gone), files: c.files.filter((f) => f.gone).sort((a, b) => b.gone - a.gone) });
/** Everything that goes when this folder goes for good */
export function under(c: Cloud, id: string): { folders: string[]; files: Filed[] } {
  const folders = c.folders.filter((f) => f.id === id || pathTo(c.folders, f.folder).some((x) => x.id === id)).map((f) => f.id);
  return { folders, files: c.files.filter((f) => folders.includes(f.folder)) };
}
export const all = (c: Cloud, text: string): { folders: Folder[]; files: Filed[] } => {
  const q = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const has = (x: { name: string }) => { const n = x.name.toLowerCase(); return q.every((w) => n.includes(w)); };
  return { folders: c.folders.filter((f) => has(f) && !binned(c, f)), files: c.files.filter((f) => has(f) && !binned(c, f)) };
};

/** What is attached to something that was deleted goes in the bin with it, and comes back with it. `seen` is what was there before */
export function followOwners(files: Filed[], seen: ReadonlySet<string>, now: ReadonlySet<string>, at: number): Filed[] {
  let news = false;
  const next = files.map((f) => {
    if (!f.of) return f;
    if (!f.gone && seen.has(f.of) && !now.has(f.of)) { news = true; return { ...f, gone: at, along: true }; }
    if (f.gone && f.along && now.has(f.of)) { news = true; return { ...f, gone: 0, along: false }; }
    return f;
  });
  return news ? next : files;
}

// ---------- the storage ----------

export interface Bucketed { at: string; region: string; bucket: string; id: string; secret: string }
export type Provider = 'r2' | 's3' | 'other';
export interface Keys { provider: Provider; files: Bucketed; /** A bucket that everybody can read, for pages */ site: (Bucketed & { /** Where people see it: https://pages.example.com */ open: string }) | null }
/** What the person typed, put right where that is safe. Or what is wrong with it */
export function readBucket(provider: Provider, raw: unknown): Bucketed | string {
  const r = rec(raw);
  const t = (k: string) => str(r[k], '').trim();
  const [bucket, id, secret] = [t('bucket'), t('id'), t('secret')];
  let [at, region] = [t('at').replace(/\/+$/, ''), t('region').toLowerCase()];
  if (provider === 'r2') {
    const account = /^(?:https:\/\/)?([0-9a-f]{32})((?:\.(?:eu|fedramp|us))?)(?:\.r2\.cloudflarestorage\.com(?:\/.*)?)?$/i.exec(at);
    if (!account) return 'The address at Cloudflare looks like https://, then 32 letters and numbers, then .r2.cloudflarestorage.com. It is shown with your new key.';
    [at, region] = [`https://${account[1]!.toLowerCase()}${account[2]!.toLowerCase()}.r2.cloudflarestorage.com`, 'auto'];
  } else if (provider === 's3') {
    if (!/^[a-z]{2}(-[a-z]+)+-\d$/.test(region)) return 'The region looks like eu-west-1. It is beside the name of your bucket at Amazon.';
    at = `https://s3.${region}.amazonaws.com${region.startsWith('cn-') ? '.cn' : ''}`;
  } else {
    if (at && !/^https?:\/\//i.test(at)) at = `https://${at}`;
    const u = URL.canParse(at) ? new URL(at) : null;
    if (!u) return 'The address isn’t right. It begins with https://';
    if (u.protocol !== 'https:' && !/^(127\.0\.0\.1|localhost|\[::1\]|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+|[\w-]+\.local)$/.test(u.hostname)) return 'The address has to begin with https://, unless the storage is in your own network.';
    if (u.username || u.password) return 'The address can’t have a password in it. The keys have fields of their own.';
    at = u.origin;
    region ||= 'us-east-1';
    if (!/^[a-z0-9-]{1,40}$/.test(region)) return 'The region has only letters, numbers and hyphens.';
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) return 'The name of a bucket has small letters, numbers and hyphens, and at least 3 of them.';
  if (!/^[\x21-\x7e]{3,300}$/.test(id)) return 'The access key ID is missing, or has a space in it.';
  if (!/^[\x21-\x7e]{3,500}$/.test(secret)) return 'The secret access key is missing, or has a space in it.';
  return { at, region, bucket, id, secret };
}
export function readOpen(raw: unknown): string | null {
  let s = str(raw, '').trim();
  if (s && !/^https?:\/\//i.test(s)) s = `https://${s}`;
  const u = URL.canParse(s) ? new URL(s) : null;
  return u && (u.protocol === 'https:' || u.hostname === '127.0.0.1') && !u.username && !u.search && !u.hash ? `${u.origin}${u.pathname.replace(/\/+$/, '')}` : null;
}
export function readKeys(raw: unknown): Keys | null {
  const r = rec(raw);
  const provider = (['r2', 's3', 'other'] as const).find((p) => p === r.provider) ?? 'other';
  const files = readBucket(provider, r.files);
  if (typeof files === 'string') return null;
  const [site, open] = [readBucket(provider, r.site), readOpen(rec(r.site).open)];
  return { provider, files, site: typeof site === 'string' || !open ? null : { ...site, open } };
}
/** Which storage that is. Another key for the same one doesn't change it */
export const markOf = (b: Pick<Bucketed, 'at' | 'bucket'>): string => `${new URL(b.at).host}/${b.bucket}`;

// ---------- pages ----------

/** What a page is called in its address. It has something at the end that nobody guesses, until they have the link */
export function pageName(title: string): string {
  const s = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return `${s || 'page'}-${newId().slice(0, 8)}.html`;
}

// ---------- what the windows see ----------

export interface JobView { id: string; name: string; folder: string; of: string; size: number; /** How much of it is there */ done: number; /** What is in the way. It is tried again by itself unless `stuck` */ trouble: string; stuck: boolean; share: boolean }
export interface CloudView {
  /** `none`: no database. `shut`: its password isn't typed yet. `bare`: no storage yet */
  state: 'none' | 'shut' | 'bare' | 'on';
  provider: Provider | ''; place: string; /** Where pages are seen, if there is a place for them */ site: string;
  jobs: JobView[]; /** Files and folders that stay on this computer */ here: string[]; room: { kept: number; spare: number; most: number };
  left: { n: number; size: number; at: number } | null; /** What doesn't work at the moment */ trouble: string;
}
export const canUse = (v: CloudView): boolean => v.state === 'on';
export { ID as RANDOM };
