// Documents in Markdown: how they are kept, and how each of them looks. The looks are those of MD2PDF

import { bool, id, isColor, isId, list, newId, num, oneOf, rec, str, within } from './read.ts';

const HANKEN = "'Hanken Grotesk'";
/** Those in quotes come with Dockyard. The others are on every computer, or something close to them is */
export const FONTS = {
  'source-serif': { label: 'Source Serif', css: "'Source Serif 4 Variable', Georgia, serif" },
  garamond: { label: 'EB Garamond', css: "'EB Garamond Variable', Garamond, serif" },
  inter: { label: 'Inter', css: "'Inter Variable', Helvetica, sans-serif" },
  hanken: { label: 'Hanken Grotesk', css: `${HANKEN}, Helvetica, sans-serif` },
  atkinson: { label: 'Atkinson Hyperlegible', css: "'Atkinson Hyperlegible Next Variable', Verdana, sans-serif" },
  nunito: { label: 'Nunito', css: "'Nunito', Verdana, sans-serif" },
  arial: { label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  times: { label: 'Times New Roman', css: "'Times New Roman', Times, serif" },
  georgia: { label: 'Georgia', css: "Georgia, 'Times New Roman', serif" },
} as const;
export const CODE_FONTS = {
  'jetbrains-mono': { label: 'JetBrains Mono', css: "'JetBrains Mono Variable', Menlo, Consolas, monospace" },
  courier: { label: 'Courier New', css: "'Courier New', Courier, monospace" },
} as const;
export type Font = keyof typeof FONTS;
export type CodeFont = keyof typeof CODE_FONTS;

/** In millimetres, upright */
export const PAGES = { a4: { label: 'A4', width: 210, height: 297 }, letter: { label: 'Letter', width: 215.9, height: 279.4 }, legal: { label: 'Legal', width: 215.9, height: 355.6 }, a5: { label: 'A5', width: 148, height: 210 }, a3: { label: 'A3', width: 297, height: 420 } } as const;
export type Paper = keyof typeof PAGES;

export interface DocStyle {
  font: Font; headingFont: Font; codeFont: CodeFont;
  /** Points */
  size: number; leading: number; justify: boolean; numbered: boolean;
  text: string; heading: string; accent: string;
  page: Paper; landscape: boolean;
  /** Millimetres, on every side */
  margin: number;
  header: string; footer: string; pageNumbers: 'none' | 'left' | 'center' | 'right';
  cover: boolean; subtitle: string; author: string; date: string; toc: boolean;
  /** image:<id>, or nothing */
  logo: string;
  watermark: string; css: string;
}
const keys = <T extends object>(x: T) => Object.keys(x) as (keyof T)[];
const line = (v: unknown, most = 200) => str(v, '').slice(0, most);
const tint = (v: unknown, or: string) => (isColor(v) ? v : or);
/** Every part has a usual one, so that a look from an older or a newer Dockyard still works */
export function readStyle(raw: unknown): DocStyle {
  const s = rec(raw);
  return {
    font: oneOf(s.font, keys(FONTS), 'source-serif'), headingFont: oneOf(s.headingFont, keys(FONTS), 'source-serif'), codeFont: oneOf(s.codeFont, keys(CODE_FONTS), 'jetbrains-mono'),
    size: within(s.size, 7, 20, 11), leading: within(s.leading, 1, 2.5, 1.55), justify: bool(s.justify, false), numbered: bool(s.numbered, false),
    text: tint(s.text, '#14181f'), heading: tint(s.heading, '#14181f'), accent: tint(s.accent, '#0c6485'),
    page: oneOf(s.page, keys(PAGES), 'a4'), landscape: bool(s.landscape, false), margin: within(s.margin, 5, 50, 22),
    header: line(s.header), footer: line(s.footer), pageNumbers: oneOf(s.pageNumbers, ['none', 'left', 'center', 'right'], 'center'),
    cover: bool(s.cover, false), subtitle: line(s.subtitle), author: line(s.author), date: line(s.date), toc: bool(s.toc, false),
    logo: /^image:[a-z0-9]{6,32}$/.test(str(s.logo, '')) ? (s.logo as string) : '', watermark: line(s.watermark, 40), css: line(s.css, 10_000),
  };
}
export const USUAL_STYLE = readStyle({});
/** Only what is not as usual is kept */
export const slim = (s: DocStyle): Partial<DocStyle> => Object.fromEntries(Object.entries(s).filter(([k, v]) => v !== USUAL_STYLE[k as keyof DocStyle]));

/** They change how the text looks, and leave the page alone */
export const THEMES: { name: string; style: Partial<DocStyle> }[] = [
  { name: 'Classic', style: { font: 'source-serif', headingFont: 'source-serif', size: 11, leading: 1.55, justify: false, numbered: false, text: '#14181f', heading: '#14181f', accent: '#0c6485' } },
  { name: 'Modern', style: { font: 'inter', headingFont: 'inter', size: 10, leading: 1.6, justify: false, numbered: false, text: '#262c36', heading: '#101418', accent: '#2556c4' } },
  { name: 'Report', style: { font: 'source-serif', headingFont: 'hanken', size: 10.5, leading: 1.55, justify: false, numbered: true, text: '#1c2127', heading: '#0b3b54', accent: '#0b6a8f' } },
  { name: 'Academic', style: { font: 'garamond', headingFont: 'garamond', size: 12, leading: 1.45, justify: true, numbered: true, text: '#111111', heading: '#111111', accent: '#7a1f2b' } },
  { name: 'Friendly', style: { font: 'nunito', headingFont: 'nunito', size: 11.5, leading: 1.6, justify: false, numbered: false, text: '#1f2421', heading: '#14532d', accent: '#1f7a4d' } },
  { name: 'Plain', style: { font: 'arial', headingFont: 'arial', size: 11, leading: 1.5, justify: false, numbered: false, text: '#000000', heading: '#000000', accent: '#000000' } },
];

export interface Doc { id: string; /** Empty: its first heading is its name */ title: string; text: string; at: number; style: Partial<DocStyle> }
/** A picture in a document. The text says image:<id> */
export interface Pic { id: string; src: string; at: number }
export const MOST = { docs: 500, text: 400_000, title: 120, pic: 600_000, pics: 12_000_000 };
export const isPicture = (v: unknown): v is string => typeof v === 'string' && v.length <= MOST.pic && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v);

export const readDoc = (raw: unknown): Doc => { const d = rec(raw); return { id: id(d.id), title: str(d.title, '').replace(/\s+/g, ' ').trim().slice(0, MOST.title), text: str(d.text, '').slice(0, MOST.text), at: num(d.at, 0), style: slim(readStyle(d.style)) }; };
const once = <T extends { id: string }>(all: T[]): T[] => [...new Map(all.map((x) => [x.id, x])).values()];
// There can be more than one may add: two computers that become one bring all of theirs. Nothing is left out because of that
export const readDocs = (raw: unknown): Doc[] => once(list(raw).map(readDoc));
export const readPics = (raw: unknown): Pic[] => once(list(raw).map(rec).flatMap((p): Pic[] => (isId(p.id) && isPicture(p.src) ? [{ id: p.id, src: p.src, at: num(p.at, 0) }] : [])));

const REF = /image:([a-z0-9]{6,32})/g;
export const picturesIn = (d: Pick<Doc, 'text' | 'style'>): string[] => [...`${d.text}\n${d.style.logo ?? ''}`.matchAll(REF)].map((m) => m[1]!);
/**
 * Without the pictures that no document has had for a month. `loose` says since when each has been without one: it may
 * have been cut to be put somewhere else, or its document comes back
 */
export function used(docs: Doc[], pics: Pic[], loose: Record<string, number>, now: number, month = 30 * 86_400_000): { pics: Pic[]; loose: Record<string, number> } {
  const all = new Set(docs.flatMap(picturesIn));
  const since = Object.fromEntries(pics.filter((p) => !all.has(p.id)).map((p) => [p.id, Math.min(loose[p.id] ?? now, now)]));
  const left = pics.filter((p) => all.has(p.id) || now - since[p.id]! < month);
  return { pics: left.length === pics.length ? pics : left, loose: Object.fromEntries(Object.entries(since).filter(([, at]) => now - at < month)) };
}

/** What was changed here since `was` goes over what is there. The text is only taken from there if it wasn't changed here */
export function merged(mine: Doc, was: Doc, there: Doc): Doc {
  const pick = <T>(a: T, b: T, c: T): T => (a === b ? c : a);
  const names = new Set([mine, was, there].flatMap((d) => Object.keys(d.style))) as Set<keyof DocStyle>;
  const style = Object.fromEntries([...names].map((k) => [k, pick<unknown>(mine.style[k], was.style[k], there.style[k])]).filter(([, v]) => v !== undefined)) as Partial<DocStyle>;
  return { ...mine, title: pick(mine.title, was.title, there.title), text: pick(mine.text, was.text, there.text), style };
}

/**
 * Puts a document among the others. `was` is what its window had before: if another computer has written on it
 * in the meantime, both texts stay
 */
export function written(all: Doc[], next: Doc, was: Doc | null): Doc[] {
  const now = all.find((d) => d.id === next.id);
  if (!now) return [...all, next];
  if (!was) return all.map((d) => (d === now ? next : d));
  const one = merged(next, was, now);
  if (now.text === was.text || now.text === next.text || next.text === was.text) return all.map((d) => (d === now ? one : d));
  return [...all.map((d) => (d === now ? one : d)), { ...now, id: newId(), title: `${docName(now).slice(0, 80)} (other version)` }];
}

/** What it is called: its own name, or its first heading or line */
export function docName(d: Pick<Doc, 'title' | 'text'>): string {
  if (d.title) return d.title;
  const body = d.text.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '');
  const plain = (t: string) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~#>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, MOST.title);
  const lines = body.split('\n');
  return plain(/^#{1,6}\s+(.+?)\s*#*$/m.exec(body)?.[1] ?? '') || lines.map(plain).find(Boolean) || 'Untitled';
}
/** "Q3 report: draft/final.md" becomes "Q3 report draft final" */
export const fileBase = (title: string): string => title.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '').replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Untitled';
