// What is hidden in a picture besides the picture, and how large it becomes. Nothing here draws

import { bool, isColor, num, oneOf, rec, within } from './read.ts';

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'gif' | 'other';
/** What a photo tells about whoever took it */
export interface Hidden { place: { lat: number; lon: number } | null; camera: string; taken: string; /** How it has to be turned to stand upright: 1 is not at all */ turn: number; /** Anything at all that isn't the picture */ any: boolean }

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
export function kindOf(b: Uint8Array): ImageKind {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
  return ascii(b, 0, 4) === 'GIF8' ? 'gif' : 'other';
}

/** The parts of a file, one after another. `data` is without its head, `whole` with it */
interface Part { name: string; data: Uint8Array; whole: Uint8Array }
function jpegParts(b: Uint8Array): Part[] {
  const out: Part[] = [];
  let at = 2;
  while (at + 1 < b.length) {
    if (b[at] !== 0xff) break;
    while (b[at + 1] === 0xff) at++;
    const m = b[at + 1]!;
    if (m === 0xd9) { out.push({ name: 'end', data: b.subarray(at, at), whole: b.subarray(at, at + 2) }); break; }
    const size = 2 + ((b[at + 2] ?? 0) << 8) + (b[at + 3] ?? 0);
    let end = at + size;
    // After the head of the picture comes the picture itself, up to the next part
    if (m === 0xda) while (end + 1 < b.length && !(b[end] === 0xff && b[end + 1] !== 0 && !(b[end + 1]! >= 0xd0 && b[end + 1]! <= 0xd7) && b[end + 1] !== 0xff)) end++;
    if (size < 4 || end > b.length) break;
    out.push({ name: m.toString(16), data: b.subarray(at + 4, at + size), whole: b.subarray(at, end) });
    at = end;
  }
  return out;
}
function pngParts(b: Uint8Array): Part[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: Part[] = [];
  for (let at = 8; at + 12 <= b.length;) {
    const n = v.getUint32(at);
    if (at + 12 + n > b.length) break;
    out.push({ name: ascii(b, at + 4, 4), data: b.subarray(at + 8, at + 8 + n), whole: b.subarray(at, at + 12 + n) });
    at += 12 + n;
  }
  return out;
}
function webpParts(b: Uint8Array): Part[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: Part[] = [];
  for (let at = 12; at + 8 <= b.length;) {
    const n = v.getUint32(at + 4, true);
    if (at + 8 + n > b.length) break;
    out.push({ name: ascii(b, at, 4), data: b.subarray(at + 8, at + 8 + n), whole: b.subarray(at, Math.min(b.length, at + 8 + n + (n % 2))) });
    at += 8 + n + (n % 2);
  }
  return out;
}

/** The notes of a camera, in the form of a TIFF */
function readExif(b: Uint8Array): Omit<Hidden, 'any'> {
  const out: Omit<Hidden, 'any'> = { place: null, camera: '', taken: '', turn: 1 };
  if (b.length < 14) return out;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const little = ascii(b, 0, 2) === 'II';
  if (!little && ascii(b, 0, 2) !== 'MM') return out;
  const [u16, u32] = [(at: number) => (at + 2 <= b.length ? v.getUint16(at, little) : 0), (at: number) => (at + 4 <= b.length ? v.getUint32(at, little) : 0)];
  const table = (at: number) => {
    const all = new Map<number, { count: number; at: number }>();
    if (!at) return all;
    for (let i = 0; i < Math.min(200, u16(at)); i++) { const e = at + 2 + i * 12; const count = u32(e + 4); const size = count * ([0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][u16(e + 2)] ?? 1); all.set(u16(e), { count, at: size <= 4 ? e + 8 : u32(e + 8) }); }
    return all;
  };
  const text = (x?: { count: number; at: number }) => (x && x.at + x.count <= b.length ? ascii(b, x.at, Math.min(80, x.count)).replace(/\0.*$/s, '').trim() : '');
  const main = table(u32(4));
  const [make, model] = [text(main.get(0x10f)), text(main.get(0x110))];
  out.camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`.trim();
  const turn = main.get(0x112);
  if (turn) out.turn = within(u16(turn.at), 1, 8, 1);
  const more = main.get(0x8769);
  const taken = text((more ? table(u32(more.at)) : main).get(0x9003)) || text(main.get(0x132));
  if (/^\d{4}:\d\d:\d\d/.test(taken) && !taken.startsWith('0000')) out.taken = taken.replace(':', '-').replace(':', '-').slice(0, 16);
  const where = main.get(0x8825);
  if (where) {
    const g = table(u32(where.at));
    const angle = (x?: { count: number; at: number }) => { if (!x) return Number.NaN; const [d, m, s] = [0, 1, 2].map((i) => u32(x.at + i * 8) / (u32(x.at + i * 8 + 4) || 1)); return d! + m! / 60 + s! / 3600; };
    const [lat, lon] = [angle(g.get(2)) * (text(g.get(1)) === 'S' ? -1 : 1), angle(g.get(4)) * (text(g.get(3)) === 'W' ? -1 : 1)];
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) out.place = { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
  }
  return out;
}

// The colours need their profile, and those of Adobe say how to read the picture. The rest is about somebody
const keepsJpeg = (p: Part) => !/^(e[1-9a-f]|fe)$/.test(p.name) || (p.name === 'e2' && ascii(p.data, 0, 11) === 'ICC_PROFILE') || (p.name === 'ee' && ascii(p.data, 0, 5) === 'Adobe');
const PNG = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP', 'sBIT', 'pHYs', 'bKGD', 'hIST', 'sPLT', 'acTL', 'fcTL', 'fdAT']);

export function lookInto(b: Uint8Array): Hidden {
  const kind = kindOf(b);
  const none: Hidden = { place: null, camera: '', taken: '', turn: 1, any: false };
  if (kind === 'jpeg') {
    const all = jpegParts(b);
    const exif = all.find((p) => p.name === 'e1' && ascii(p.data, 0, 6) === 'Exif\0\0');
    return { ...(exif ? readExif(exif.data.subarray(6)) : none), any: all.some((p) => !keepsJpeg(p)) };
  }
  if (kind === 'png') { const all = pngParts(b); const exif = all.find((p) => p.name === 'eXIf'); return { ...(exif ? readExif(exif.data) : none), any: all.some((p) => !PNG.has(p.name)) }; }
  if (kind === 'webp') { const all = webpParts(b); const exif = all.find((p) => p.name === 'EXIF'); return { ...(exif ? readExif(ascii(exif.data, 0, 6) === 'Exif\0\0' ? exif.data.subarray(6) : exif.data) : none), any: all.some((p) => p.name === 'EXIF' || p.name === 'XMP ') }; }
  return none;
}

const joined = (parts: Uint8Array[]): Uint8Array<ArrayBuffer> => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
/** The very same picture without what is hidden in it. Null if that can't be done without drawing it again */
export function strip(b: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const kind = kindOf(b);
  if (kind === 'jpeg') { const all = jpegParts(b); return lookInto(b).turn !== 1 || all.at(-1)?.name !== 'end' ? null : joined([b.subarray(0, 2), ...all.filter(keepsJpeg).map((p) => p.whole)]); }
  if (kind === 'png') { const all = pngParts(b); return lookInto(b).turn !== 1 || all.at(-1)?.name !== 'IEND' ? null : joined([b.subarray(0, 8), ...all.filter((p) => PNG.has(p.name)).map((p) => p.whole)]); }
  if (kind !== 'webp') return null;
  if (lookInto(b).turn !== 1) return null;
  const parts = webpParts(b).filter((p) => p.name !== 'EXIF' && p.name !== 'XMP ').map((p) => { if (p.name !== 'VP8X') return p.whole; const x = p.whole.slice(); x[8]! &= ~0x0c; return x; });
  const out = joined([b.subarray(0, 12), ...parts]);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

// ---------- what it becomes ----------

export const SHAPES = { free: 'As it is', '1:1': 'Square', '4:5': '4 : 5', '3:4': '3 : 4', '4:3': '4 : 3', '3:2': '3 : 2', '16:9': '16 : 9', '9:16': '9 : 16' } as const;
export type Crop = keyof typeof SHAPES;
/** Sizes that somebody else asks for */
export const READY = {
  square: ['Instagram, square', 1080, 1080], post: ['Instagram, upright', 1080, 1350], story: ['Story, Reel or TikTok', 1080, 1920], x: ['Post on X', 1600, 900], linkedin: ['Post on LinkedIn', 1200, 627], card: ['Picture for a link', 1200, 630], youtube: ['YouTube thumbnail', 1280, 720], face: ['Profile picture', 800, 800], cover: ['Cover on LinkedIn', 1584, 396], hd: ['Full HD', 1920, 1080],
} as const;
export type Ready = keyof typeof READY;
export interface ImageLook {
  size: 'same' | 'side' | 'percent' | 'exact';
  side: number; percent: number; width: number; height: number;
  crop: Crop;
  format: 'same' | 'jpeg' | 'png' | 'webp';
  /** Untouched is only possible if nothing else about it changes */
  how: 'good' | 'most' | 'untouched';
  quality: number; /** Kilobytes */ most: number;
  /** Behind what is see-through, in a kind that can't be */
  paper: string;
  /** With an exact size: what doesn't fit is cut off, or there is a margin */
  fill: boolean;
}
export function readImageLook(raw: unknown): ImageLook {
  const r = rec(raw);
  const px = (v: unknown, or: number) => Math.round(within(v, 1, 12_000, or));
  return {
    size: oneOf(r.size, ['same', 'side', 'percent', 'exact'] as const, 'same'), side: px(r.side, 1600), percent: within(r.percent, 1, 400, 50), width: px(r.width, 1080), height: px(r.height, 1080),
    crop: oneOf(r.crop, Object.keys(SHAPES) as Crop[], 'free'), format: oneOf(r.format, ['same', 'jpeg', 'png', 'webp'] as const, 'same'), how: oneOf(r.how, ['good', 'most', 'untouched'] as const, 'good'),
    quality: within(r.quality, 0.1, 1, 0.82), most: Math.round(within(r.most, 5, 100_000, 500)), paper: isColor(r.paper) ? r.paper : '#ffffff', fill: bool(r.fill, true),
  };
}
/** What was done to one picture only: a quarter turn to the right, so many times, mirrored, and which part stays when it is cut */
export interface Own { turn: 0 | 1 | 2 | 3; flip: boolean; x: number; y: number }
export const NEW_OWN: Own = { turn: 0, flip: false, x: 0.5, y: 0.5 };
export interface Plan { /** Which part of the picture, after it was turned */ from: { x: number; y: number; w: number; h: number }; /** The new picture, and where the old one lies on it */ w: number; h: number; to: { x: number; y: number; w: number; h: number } }

/** `w` and `h` are of the picture as it stands after it was turned */
export function planOf(w: number, h: number, l: ImageLook, own: Own): Plan {
  const exact = l.size === 'exact';
  const [a, b] = l.crop === 'free' ? [w, h] : (l.crop.split(':').map(Number) as [number, number]);
  const want = exact && l.fill ? l.width / l.height : a / b;
  const [cw, ch] = w / h > want ? [h * want, h] : [w, w / want];
  const from = { x: (w - cw) * own.x, y: (h - ch) * own.y, w: cw, h: ch };
  const whole = (n: number) => Math.max(1, Math.round(n));
  if (exact) {
    if (l.fill) return { from, w: l.width, h: l.height, to: { x: 0, y: 0, w: l.width, h: l.height } };
    const k = Math.min(l.width / cw, l.height / ch);
    const [tw, th] = [cw * k, ch * k];
    return { from, w: l.width, h: l.height, to: { x: (l.width - tw) / 2, y: (l.height - th) / 2, w: tw, h: th } };
  }
  // It never gets larger by itself: that adds nothing but bytes
  const k = l.size === 'side' ? Math.min(1, l.side / Math.max(cw, ch)) : l.size === 'percent' ? l.percent / 100 : 1;
  const [tw, th] = [whole(cw * k), whole(ch * k)];
  return { from, w: tw, h: th, to: { x: 0, y: 0, w: tw, h: th } };
}
/** Whether the picture itself stays as it is */
export const isSame = (l: ImageLook, own: Own, kind: ImageKind): boolean => l.size === 'same' && l.crop === 'free' && !own.turn && !own.flip && (l.format === 'same' || l.format === kind);
/** What it is saved as. A moving picture or a drawing becomes one that every program opens */
export const formatOf = (l: ImageLook, kind: ImageKind): 'jpeg' | 'png' | 'webp' => (l.format !== 'same' ? l.format : kind === 'jpeg' || kind === 'webp' ? kind : 'png');
export const bytesText = (n: number): string => (n < 1000 ? `${n} bytes` : n < 999_500 ? `${Math.round(n / 1000)} KB` : `${(n / 1e6).toFixed(n < 9.95e6 ? 1 : 0)} MB`);
export const newName = (name: string, format: string, taken: Set<string>): string => {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 100) || 'Picture';
  const end = format === 'jpeg' ? 'jpg' : format;
  let out = `${base}.${end}`;
  for (let i = 2; taken.has(out.toLowerCase()); i++) out = `${base} ${i}.${end}`;
  taken.add(out.toLowerCase());
  return out;
};
export const numberIn = (text: string, or: number) => num(Number.parseFloat(text), or);
