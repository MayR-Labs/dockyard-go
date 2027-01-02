// A document as a word processor sees it: a list of paragraphs, tables and blocks of code, one below the other.
// It is made from the finished HTML, and written by word.ts and rtf.ts. It needs no window

import { type DocStyle, type Font } from '../shared/docs.ts';

/** An element of HTML, without a browser */
export interface N { tag: string; at: Record<string, string>; kids: (N | string)[] }
export interface Look { b?: boolean; i?: boolean; s?: boolean; u?: boolean; code?: boolean; sup?: boolean; sub?: boolean; mark?: boolean; color?: string }
export type Bit =
  | { t: 'text'; text: string; look: Look }
  | { t: 'break' }
  | { t: 'link'; to: string; bits: Bit[] }
  | { t: 'picture'; src: string; alt: string; wide?: number | undefined; high?: number | undefined }
  | { t: 'maths'; math: N; source: string; big: boolean }
  | { t: 'note'; id: string };
/** A line at the left, as quotes and callouts have */
export interface Box { color: string; fill?: string; ink?: string }
export interface Item { list: number; depth: number }
interface Placed { /** How far to the right, in the size of the text */ left: number; box?: Box | undefined; /** The page begins anew before it */ fresh?: boolean }
export interface Para extends Placed { t: 'p'; bits: Bit[]; ids: string[]; level?: number; /** How deep its number is, if it has one */ numbered?: number; align?: string | undefined; item?: Item; tight?: boolean; rtl?: boolean }
export interface Code extends Placed { t: 'code'; bits: Bit[] }
export interface Cell { parts: Part[]; align?: string | undefined; head: boolean; span: number; down: number }
export interface Table extends Placed { t: 'table'; rows: Cell[][]; /** What each column gets of the width */ share: number[] }
export interface Rule extends Placed { t: 'rule' }
export type Part = Para | Code | Table | Rule;
export interface List { ordered: boolean; start: number; depth: number }
export interface Picture { bytes: Uint8Array; kind: 'png' | 'jpeg'; width: number; height: number }
export interface Cover { title: string; subtitle: string; author: string; date: string; logo?: string }
export interface Row { depth: number; text: string; id: string; page: string }
export interface Body { parts: Part[]; notes: Map<string, Part[]>; lists: List[] }
export interface Paper extends Body { title: string; cover: Cover | null; toc: Row[] | null; style: DocStyle; pictures: Map<string, Picture>; date: string; /** Where links in the document go to */ marks: Map<string, string> }

/** What nearly every computer has. The typefaces of Dockyard are only in Dockyard */
export const COMMON: Record<Font, string> = { 'source-serif': 'Georgia', garamond: 'Garamond', inter: 'Arial', hanken: 'Arial', atkinson: 'Verdana', nunito: 'Verdana', arial: 'Arial', times: 'Times New Roman', georgia: 'Georgia' };
export const MONO = 'Courier New';
export const MUTED = '#56616e', LINE = '#d3dae1', FILL = '#f3f5f7';
const CALLOUT: Record<string, string> = { tip: '#1f7a4d', important: '#6b3fa0', warning: '#95600a', caution: '#b92d1c' };
const HLJS: [RegExp, string][] = [
  [/hljs-(comment|quote)\b/, '#56616e'], [/hljs-(keyword|selector-tag|literal|type)\b/, '#0c6485'], [/hljs-(string|regexp|addition)\b/, '#1f7a4d'],
  [/hljs-(number|attr|built_in)\b/, '#95600a'], [/hljs-(title|name|section)\b/, '#6b3fa0'], [/hljs-deletion\b/, '#b92d1c'],
];
/** A little of a colour on white paper */
export const pale = (color: string, part = 0.07): string => `#${[1, 3, 5].map((i) => Math.round(255 - (255 - Number.parseInt(color.slice(i, i + 2), 16)) * part).toString(16).padStart(2, '0')).join('')}`;

const BLOCKS = new Set('address article aside blockquote center dd details div dl dt figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table ul'.split(' '));
const LOOKS: Record<string, Look> = { strong: { b: true }, b: { b: true }, em: { i: true }, i: { i: true }, cite: { i: true }, var: { i: true }, dfn: { i: true }, del: { s: true }, s: { s: true }, strike: { s: true }, ins: { u: true }, u: { u: true }, code: { code: true }, kbd: { code: true }, samp: { code: true }, tt: { code: true }, sup: { sup: true }, sub: { sub: true }, mark: { mark: true } };
const has = (n: N, cls: string) => ` ${n.at.class ?? ''} `.includes(` ${cls} `);
const isN = (x: N | string): x is N => typeof x !== 'string';
export const wordsOf = (n: N | string): string => (isN(n) ? n.kids.map(wordsOf).join('') : n);
export function find(n: N, test: (n: N) => boolean): N | undefined {
  if (test(n)) return n;
  for (const k of n.kids) if (isN(k)) { const f = find(k, test); if (f) return f; }
  return undefined;
}
export const plain = (bits: Bit[]): string => bits.map((b) => (b.t === 'text' ? b.text : b.t === 'link' ? plain(b.bits) : b.t === 'maths' ? b.source : b.t === 'break' ? ' ' : b.t === 'picture' ? '     ' : '')).join('');
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const LETTER = /\p{L}/u;

/** As a browser does it: every row of spaces is one, and there is none at the ends of a line */
function neat(bits: Bit[]): Bit[] {
  let space = true; // whether there is one just before
  let last: { text: string } | null = null;
  const walk = (list: Bit[]): Bit[] => list.flatMap((b): Bit[] => {
    if (b.t === 'link') { const inside = walk(b.bits); return inside.length ? [{ ...b, bits: inside }] : []; }
    if (b.t === 'break') { if (last) last.text = last.text.trimEnd(); space = true; last = null; return [b]; }
    if (b.t !== 'text') { space = false; last = null; return [b]; }
    let text = b.text.replace(/[ \t\r\n\f]+/g, ' ');
    if (space && text.startsWith(' ')) text = text.slice(1);
    if (!text) return [];
    space = text.endsWith(' ');
    const made = { ...b, text };
    last = made;
    return [made];
  });
  const out = walk(bits);
  if (space && last) (last as { text: string }).text = (last as { text: string }).text.trimEnd();
  while (out.at(-1)?.t === 'break') out.pop();
  return out.filter((b) => b.t !== 'text' || b.text);
}

interface Where { left: number; box?: Box | undefined; item?: Item | undefined; depth: number; align?: string | undefined; bold?: boolean | undefined; loose?: boolean | undefined }
/** `accent` is the colour of quotes and notes */
export function read(all: (N | string)[], accent: string): Body {
  const lists: List[] = [];
  const notes = new Map<string, Part[]>();
  let fresh = false;
  const push = (to: Part[], p: Part) => { if (fresh) { p.fresh = true; fresh = false; } to.push(p); };
  const placed = (w: Where) => ({ left: w.left, box: w.box });

  const inline = (kids: (N | string)[], look: Look, to: Bit[], ids: string[], raw = false) => {
    for (const k of kids) {
      if (!isN(k)) { to.push({ t: 'text', text: k, look }); continue; }
      const { tag, at } = k;
      if (at['data-footnote-backref'] !== undefined || tag === 'script' || tag === 'style') continue;
      if (at['data-footnote-ref'] !== undefined) { to.push({ t: 'note', id: (at.href ?? '').slice(1) }); continue; }
      if (at.id && !at.id.includes('fnref-')) ids.push(at.id);
      if (tag === 'br') to.push({ t: 'break' });
      else if (tag === 'img') { const px = (v?: string) => (v && /^\d+(\.\d+)?(px)?$/.test(v) ? Number.parseFloat(v) : undefined); if (at.src) to.push({ t: 'picture', src: at.src, alt: at.alt ?? '', wide: px(at.width), high: px(at.height) }); }
      else if (tag === 'input') to.push({ t: 'text', text: at.checked === undefined ? '☐\u00a0' : '☑\u00a0', look: {} });
      else if (has(k, 'katex-display') || has(k, 'katex')) {
        const math = find(k, (n) => n.tag === 'math');
        const source = find(k, (n) => n.tag === 'annotation');
        if (math) to.push({ t: 'maths', math, source: source ? wordsOf(source).trim() : wordsOf(math), big: has(k, 'katex-display') });
      } else if (has(k, 'katex-error')) inline(k.kids, { ...look, code: true, color: '#b92d1c' }, to, ids, raw);
      else if (tag === 'a' && at.href) { const bits: Bit[] = []; inline(k.kids, look, bits, ids, raw); to.push({ t: 'link', to: at.href, bits }); }
      else if (tag === 'q') { to.push({ t: 'text', text: '“', look }); inline(k.kids, look, to, ids, raw); to.push({ t: 'text', text: '”', look }); }
      else {
        const color = raw ? HLJS.find(([is]) => is.test(at.class ?? ''))?.[1] : undefined;
        inline(k.kids, { ...look, ...LOOKS[tag], ...(color ? { color } : {}), ...(raw && has(k, 'hljs-comment') ? { i: true } : {}) }, to, ids, raw);
      }
    }
  };
  const para = (kids: (N | string)[], w: Where, to: Part[], ids: string[] = [], more: Partial<Para> = {}) => {
    const bits: Bit[] = [];
    inline(kids, w.bold ? { b: true } : {}, bits, ids);
    const clean = neat(bits);
    if (!clean.length) return;
    const p: Para = { t: 'p', bits: clean, ids, align: w.align, ...placed(w), ...more };
    const first = LETTER.exec(plain(clean))?.[0];
    if (first && RTL.test(first)) p.rtl = true;
    if (w.item && !more.level) { p.item = w.item; w.item = undefined; }
    if (w.depth) p.tight = !w.loose;
    push(to, p);
  };
  const block = (n: N, w: Where, to: Part[]) => {
    const { tag, at } = n;
    const ids = at.id ? [at.id] : [];
    const align = at.align && /^(left|right|center|justify)$/.test(at.align) ? at.align : tag === 'center' ? 'center' : w.align;
    const inner: Where = { ...w, align };
    // Its number belongs to the first thing in an item, whatever that is
    const took = () => { if (inner.item !== w.item) w.item = inner.item; };
    if (has(n, 'page-break')) { fresh = true; return; }
    if (at['data-footnotes'] !== undefined) {
      const keep = fresh;
      fresh = false;
      const ol = n.kids.find((k): k is N => isN(k) && k.tag === 'ol');
      for (const li of ol?.kids ?? []) if (isN(li) && li.at.id) { const parts: Part[] = []; walk(li.kids, { left: 0, depth: 0 }, parts); notes.set(li.at.id, parts); }
      fresh = keep;
      return;
    }
    if (/^h[1-6]$/.test(tag)) {
      const number = n.kids.find((k): k is N => isN(k) && has(k, 'heading-number'));
      para(n.kids.filter((k) => k !== number), { ...inner, item: undefined }, to, ids, { level: Number(tag[1]), ...(number ? { numbered: wordsOf(number).split('.').length } : {}) });
    } else if (tag === 'hr') push(to, { t: 'rule', ...placed(w) });
    else if (tag === 'pre') {
      const bits: Bit[] = [];
      inline(n.kids, {}, bits, ids, true);
      const last = bits.at(-1);
      if (last?.t === 'text') last.text = last.text.replace(/\n$/, '');
      push(to, { t: 'code', bits, ...placed(w) });
    } else if (tag === 'blockquote') { walk(n.kids, { ...inner, left: w.left + 1, box: { color: accent, ink: MUTED } }, to); }
    else if (has(n, 'callout')) {
      const kind = Object.keys(CALLOUT).find((k) => has(n, `callout-${k}`));
      const color = kind ? CALLOUT[kind]! : accent;
      for (const k of n.kids) {
        if (isN(k) && has(k, 'callout-title')) { const p: Part[] = []; walk([k], { ...inner, item: undefined, bold: true, left: w.left + 1, box: { color, fill: pale(color) } }, p); for (const x of p) if (x.t === 'p') for (const b of x.bits) if (b.t === 'text') b.look.color = color; to.push(...p); }
        else walk([k], { ...inner, item: undefined, left: w.left + 1, box: { color, fill: pale(color) } }, to);
      }
    } else if (tag === 'ul' || tag === 'ol') {
      const list = lists.push({ ordered: tag === 'ol', start: Number(at.start ?? 1) || (at.start === '0' ? 0 : 1), depth: w.depth }) - 1;
      const from = to.length;
      for (const li of n.kids) {
        if (!isN(li)) continue;
        const task = has(li, 'task-list-item');
        walk(li.kids, { ...inner, left: w.left + 1.6, depth: w.depth + 1, loose: li.kids.some((k) => isN(k) && k.tag === 'p'), item: task ? undefined : { list, depth: Math.min(w.depth, 8) } }, to);
      }
      const end = to.at(-1);
      if (!w.depth && to.length > from && end?.t === 'p') end.tight = false;
    } else if (tag === 'table') table(n, w, to);
    else if (tag === 'dt' || tag === 'summary') para(n.kids, { ...inner, bold: true }, to, ids);
    else if (tag === 'dd') walk(n.kids, { ...inner, left: w.left + 1.6 }, to);
    else if (n.kids.some((k) => isN(k) && BLOCKS.has(k.tag))) walk(n.kids, inner, to);
    else para(n.kids, inner, to, ids);
    took();
  };
  const walk = (kids: (N | string)[], w: Where, to: Part[]) => {
    let run: (N | string)[] = [];
    const flush = () => { if (run.length) para(run, w, to); run = []; };
    for (const k of kids) { if (isN(k) && BLOCKS.has(k.tag)) { flush(); block(k, w, to); } else run.push(k); }
    flush();
  };
  const table = (n: N, w: Where, to: Part[]) => {
    const rows: Cell[][] = [];
    const share: number[] = [];
    const gather = (x: N) => {
      for (const k of x.kids) {
        if (!isN(k)) continue;
        if (/^(thead|tbody|tfoot)$/.test(k.tag)) gather(k);
        else if (k.tag === 'caption') para(k.kids, { ...w, item: undefined, align: 'center' }, to);
        else if (k.tag === 'tr') {
          const cells = k.kids.filter((c): c is N => isN(c) && (c.tag === 'td' || c.tag === 'th')).map((c): Cell => {
            const parts: Part[] = [];
            const align = c.at.align;
            walk(c.kids, { left: 0, depth: 0, align, bold: c.tag === 'th' }, parts);
            return { parts, align, head: c.tag === 'th', span: Math.min(60, Math.max(1, Number(c.at.colspan) || 1)), down: Math.min(1000, Math.max(1, Number(c.at.rowspan) || 1)) };
          });
          if (cells.length) rows.push(cells);
        }
      }
    };
    gather(n);
    if (!rows.length) return;
    // Where each cell stands, with those that go over more than one
    const taken: number[] = [];
    for (const r of rows) {
      let x = 0;
      for (const c of r) {
        while ((taken[x] ?? 0) > 0) x++;
        const long = c.parts.reduce((m, p) => Math.max(m, p.t === 'p' || p.t === 'code' ? plain(p.bits).length : 20), 0);
        for (let i = 0; i < c.span; i++) { share[x + i] = Math.max(share[x + i] ?? 4, Math.min(48, long / c.span + 2)); taken[x + i] = c.down; }
        x += c.span;
      }
      for (let i = 0; i < Math.max(taken.length, share.length); i++) taken[i] = Math.max(0, (taken[i] ?? 0) - 1);
    }
    const sum = share.reduce((a, b) => a + b, 0);
    push(to, { t: 'table', rows, share: share.map((s) => s / sum), ...placed(w) });
  };

  const parts: Part[] = [];
  walk(all, { left: 0, depth: 0 }, parts);
  return { parts, notes, lists };
}
/** Every picture that is used */
export function picturesOf(body: Body): string[] {
  const all = new Set<string>();
  const bits = (list: Bit[]) => { for (const b of list) if (b.t === 'picture') all.add(b.src); else if (b.t === 'link') bits(b.bits); };
  const go = (parts: Part[]) => { for (const p of parts) if (p.t === 'table') for (const r of p.rows) for (const c of r) go(c.parts); else if (p.t !== 'rule') bits(p.bits); };
  go(body.parts);
  for (const n of body.notes.values()) go(n);
  return [...all];
}
/** Places that links go to, with a name that a word processor takes */
export function marksOf(body: Body): Map<string, string> {
  const all = new Map<string, string>();
  const go = (parts: Part[]) => { for (const p of parts) if (p.t === 'p') for (const id of p.ids) { if (!all.has(id)) all.set(id, `place_${all.size + 1}`); } else if (p.t === 'table') for (const r of p.rows) for (const c of r) go(c.parts); };
  go(body.parts);
  return all;
}
/** In points, and never wider or higher than there is room for */
export function sized(p: Picture, b: { wide?: number | undefined; high?: number | undefined }, width: number, height: number): [number, number] {
  let w = (b.wide ?? (b.high ? (p.width * b.high) / p.height : p.width)) * 0.75;
  let h = b.wide && b.high ? b.high * 0.75 : (w * p.height) / p.width;
  const by = Math.min(1, width / w, height / h);
  w *= by; h *= by;
  return [Math.max(1, w), Math.max(1, h)];
}
/** A page in points */
export function room(s: DocStyle, sizes: Record<string, { width: number; height: number }>) {
  const { width, height } = sizes[s.page]!;
  const pt = (mm: number) => (mm * 72) / 25.4;
  const [w, h] = s.landscape ? [height, width] : [width, height];
  return { width: pt(w!), height: pt(h!), margin: pt(s.margin), inner: pt(w! - 2 * s.margin), tall: pt(h! - 2 * s.margin) };
}
/** Addresses that may leave the document. Others are only words */
export const away = (to: string): boolean => /^(https?|mailto|tel):/i.test(to);
/** The words around a page, with {page} and the like */
export const around = (text: string, values: Record<string, string>): (string | { field: 'page' | 'pages' })[] => text.split(/(\{(?:title|page|pages|date)\})/).filter(Boolean).map((x) => { const k = /^\{(\w+)\}$/.exec(x)?.[1]; return k === 'page' || k === 'pages' ? { field: k } : k && k in values ? values[k]! : x; });
