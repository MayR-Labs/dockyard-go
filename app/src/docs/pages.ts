// A document on its real pages. What is seen, printed and saved comes from here, so it can't differ

import { type DocStyle, CODE_FONTS, FONTS, PAGES } from '../shared/docs.ts';
import { finished, pictureAt } from './md.ts';
import { splitBlock } from './split.ts';

const MM = 96 / 25.4;
export const variables = (s: DocStyle): Record<string, string> => ({
  '--doc-text': s.text, '--doc-heading': s.heading, '--doc-accent': s.accent, '--doc-font': FONTS[s.font].css, '--doc-heading-font': FONTS[s.headingFont].css, '--doc-mono': CODE_FONTS[s.codeFont].css,
  '--doc-size': `${s.size}pt`, '--doc-leading': String(s.leading), '--doc-align': s.justify ? 'justify' : 'start', '--doc-hyphens': s.justify ? 'auto' : 'manual',
});
export function pageSize({ page, landscape, margin }: DocStyle) {
  const { width, height } = PAGES[page];
  const [w, h] = landscape ? [height, width] : [width, height];
  return { widthMm: w, heightMm: h, width: w * MM, height: h * MM, margin: margin * MM };
}
/** Somebody's own CSS, for their document alone. It is read and written again rule by rule, so it can't reach Dockyard, and loads nothing */
export function scoped(css: string): string {
  if (!css.trim()) return '';
  const sheet = new CSSStyleSheet();
  try { sheet.replaceSync(css); } catch { return ''; }
  return [...sheet.cssRules].filter((r) => r instanceof CSSStyleRule).map((r) => {
    const { cssText } = r.style;
    // As it is written, because the parts of a short form with a variable in it are empty
    const all = !/url\(|image-set\(|<|\\/i.test(cssText) ? cssText : [...r.style].map((name) => { const value = r.style.getPropertyValue(name); return !value || /url\(|image-set\(|</i.test(value) || (name.startsWith('--') && value.includes('\\')) ? '' : `${name}:${value}${r.style.getPropertyPriority(name) ? '!important' : ''};`; }).join('');
    return `.md-doc{${r.selectorText}{${all}}}`;
  }).join('\n');
}

const today = () => new Intl.DateTimeFormat(navigator.language, { dateStyle: 'long' }).format(new Date());
const el = (tag: string, cls: string, text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const depthOf = (h: Element) => Number(h.tagName[1]);

/** Writes 1, 1.1, 1.2 before the headings. A single first one is the title, and isn't counted */
function numbered(headings: HTMLElement[]) {
  const tops = headings.filter((h) => depthOf(h) === 1);
  const counted = tops.length === 1 && headings[0] === tops[0] ? headings.slice(1) : headings;
  const top = Math.min(...counted.map(depthOf));
  const counts: number[] = [];
  for (const h of counted) {
    const level = depthOf(h) - top;
    counts.length = level + 1;
    for (let i = 0; i < level; i++) counts[i] ??= 1;
    counts[level] = (counts[level] ?? 0) + 1;
    h.prepend(el('span', 'heading-number', `${counts.join('.')} `));
  }
}
function coverOf(style: DocStyle, title: string) {
  const cover = el('div', 'md-cover');
  if (style.logo && pictureAt(style.logo)) { const logo = document.createElement('img'); logo.src = pictureAt(style.logo); logo.alt = ''; logo.className = 'md-cover-logo'; cover.append(logo); }
  const text = el('div', 'md-cover-text');
  text.append(el('p', 'md-cover-title', title));
  if (style.subtitle) text.append(el('p', 'md-cover-subtitle', style.subtitle));
  const more = el('div', 'md-cover-details');
  if (style.author) more.append(el('p', '', style.author));
  more.append(el('p', '', style.date || today()));
  cover.append(text, more);
  return cover;
}
function contentsOf(headings: HTMLElement[], title: string) {
  const listed = headings.filter((h) => depthOf(h) <= 3 && h.textContent?.trim() !== title);
  if (!listed.length) return null;
  const top = Math.min(...listed.map(depthOf));
  const toc = el('nav', 'md-toc');
  toc.append(el('p', 'md-toc-title', 'Contents'));
  for (const h of listed) {
    const row = document.createElement('a');
    row.className = `md-toc-row md-toc-${depthOf(h) - top + 1}`;
    row.href = `#${h.id}`;
    row.append(el('span', 'md-toc-text', h.textContent ?? ''), el('span', 'md-toc-dots'), el('span', 'md-toc-page'));
    toc.append(row);
  }
  return toc;
}
export interface Composed { title: string; cover: HTMLElement | null; toc: HTMLElement | null; blocks: HTMLElement[] }
/** The text with what its look adds around it: a cover, contents, numbers */
export function compose(html: string, style: DocStyle, name: string): Composed {
  const source = document.createElement('div');
  source.innerHTML = html;
  const headings = [...source.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')].filter((h) => !h.closest('.footnotes'));
  headings.forEach((h, i) => { h.id ||= `section-${i + 1}`; });
  // One that opens with a title is called that, whatever its file is called
  const opening = source.firstElementChild?.tagName === 'H1' ? headings[0] : undefined;
  const title = opening?.textContent?.trim() || name;
  if (style.numbered && headings.length) numbered(headings);
  if (style.cover && opening) { opening.remove(); headings.shift(); } // the cover says it already
  return { title, cover: style.cover ? coverOf(style, title) : null, toc: style.toc ? contentsOf(headings, title) : null, blocks: [...source.children] as HTMLElement[] };
}

interface Page { root: HTMLElement; body: HTMLElement }
function newPage(style: DocStyle): Page {
  const { width, height, margin } = pageSize(style);
  const root = el('section', 'md-page');
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;
  root.style.setProperty('--page-margin', `${margin}px`);
  const body = el('div', 'md-doc md-page-body');
  root.append(body);
  return { root, body };
}
function around(page: HTMLElement, style: DocStyle, values: Record<string, string>) {
  const fill = (t: string) => t.replace(/\{(title|page|pages|date)\}/g, (_, k: string) => values[k]!);
  const band = (cls: string, text: string, align = 'left') => { if (!text) return; const b = el('div', `md-page-band ${cls}`, text); b.style.textAlign = align; page.append(b); };
  band('md-page-header', fill(style.header));
  if (style.footer) band('md-page-footer', fill(style.footer), style.pageNumbers === 'left' ? 'right' : 'left');
  if (style.pageNumbers !== 'none') band('md-page-footer md-page-number', values.page!, style.pageNumbers);
}
/** Fonts and pictures change where lines end, so they come first */
async function settled(host: HTMLElement) {
  host.getBoundingClientRect(); // this makes the browser ask for the fonts
  await Promise.all([document.fonts.ready, ...[...host.querySelectorAll('img')].map((i) => Promise.race([i.decode().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]))]);
}
const isHeading = (e: Element | null) => Boolean(e && /^H[1-6]$/.test(e.tagName));

async function paginate(host: HTMLElement, { title, cover, toc, blocks }: Composed, style: DocStyle): Promise<HTMLElement[]> {
  for (const [k, v] of Object.entries(variables(style))) host.style.setProperty(k, v);
  const custom = document.createElement('style');
  custom.textContent = scoped(style.css);
  const first = newPage(style);
  host.replaceChildren(custom, first.root);
  if (cover) first.body.append(cover);
  if (toc) first.body.append(toc);
  first.body.append(...blocks);
  await settled(host);
  first.body.replaceChildren();

  const pages = [first];
  let page = first;
  let limit = page.body.getBoundingClientRect().bottom;
  const next = () => { page = newPage(style); host.append(page.root); pages.push(page); limit = page.body.getBoundingClientRect().bottom; };
  const flow = (items: HTMLElement[]) => {
    const queue = [...items];
    while (queue.length) {
      const e = queue.shift()!;
      const { body } = page;
      if (e.classList.contains('page-break')) { if (body.childElementCount) next(); continue; }
      body.append(e);
      if (e.getBoundingClientRect().bottom <= limit + 0.5) continue;
      const rest = splitBlock(e, limit);
      if (rest) { queue.unshift(rest); next(); continue; }
      if (body.childElementCount === 1) {
        // Larger than a page by itself, and it can't be cut: it is made smaller
        const { top, height } = e.getBoundingClientRect();
        e.style.setProperty('zoom', String((limit - top) / height));
        if (queue.length) next();
        continue;
      }
      e.remove();
      const moving = [e];
      // A heading never stays behind without the text that it is for
      while (body.childElementCount > 1 && isHeading(body.lastElementChild)) { const h = body.lastElementChild as HTMLElement; h.remove(); moving.unshift(h); }
      queue.unshift(...moving);
      next();
    }
  };
  if (cover) { page.root.classList.add('md-page-cover'); page.body.append(cover); if (toc || blocks.length) next(); }
  if (toc) { flow([...toc.children] as HTMLElement[]); next(); }
  flow(blocks);
  if (pages.length > 1 && !page.body.childElementCount) pages.pop()?.root.remove();

  const counted = pages.filter((p) => !(cover && p === first));
  counted.forEach((p, i) => {
    around(p.root, style, { title, page: String(i + 1), pages: String(counted.length), date: style.date || today() });
    for (const h of p.body.querySelectorAll('[id]')) { const row = host.querySelector(`.md-toc-row[href="#${CSS.escape(h.id)}"] .md-toc-page`); if (row) row.textContent = String(i + 1); }
  });
  if (style.watermark) for (const p of pages) { const w = el('div', 'md-page-watermark', style.watermark); w.style.fontSize = `${Math.min(150, 1000 / Math.max(style.watermark.length, 4))}px`; p.root.append(w); }
  host.replaceChildren();
  return pages.map((p) => p.root);
}

export interface Source { text: string; title: string; style: DocStyle }
/** One at a time: two would measure each other's text */
let last: Promise<unknown> = Promise.resolve();
export function makePages(s: Source): Promise<HTMLElement[]> {
  const run = last.then(async () => {
    const composed = compose(await finished(s.text), s.style, s.title);
    const host = el('div', '');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
    document.body.append(host);
    try { return await paginate(host, composed, s.style); } finally { host.remove(); }
  });
  last = run.catch(() => {});
  return run;
}

// ---------- one file of HTML ----------

function* rulesOf(all: CSSRuleList, base: string): Generator<[CSSRule, string]> {
  for (const r of all) {
    if (r instanceof CSSStyleRule || r instanceof CSSFontFaceRule) yield [r, base];
    else if (r instanceof CSSImportRule) { if (r.styleSheet) yield* rulesOf(r.styleSheet.cssRules, r.styleSheet.href ?? base); }
    else if ('cssRules' in r && !(r instanceof CSSMediaRule)) yield* rulesOf(r.cssRules as CSSRuleList, base);
  }
}
const rules = () => [...document.styleSheets].flatMap((s) => [...rulesOf(s.cssRules, s.href ?? location.href)]);
const dataUrl = (b: Blob) => new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** Only the fonts that the document has been drawn with */
async function fontsIn(): Promise<string> {
  const plain = (f: string) => f.replace(/["']/g, '').trim();
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded');
  const all = await Promise.all(rules().map(async ([r, base]) => {
    if (!(r instanceof CSSFontFaceRule)) return '';
    const get = (n: string) => r.style.getPropertyValue(n);
    const range = get('unicode-range');
    const same = (a: string, b: string) => a.replace(/\s|U\+0*/gi, '').toLowerCase() === b.replace(/\s|U\+0*/gi, '').toLowerCase();
    if (!loaded.some((f) => plain(f.family) === plain(get('font-family')) && f.style === (get('font-style') || 'normal') && (!range || same(f.unicodeRange, range)))) return '';
    const from = /url\(["']?([^"')]+)["']?\)/.exec(get('src'))?.[1];
    if (!from) return '';
    const src = await dataUrl(await (await fetch(new URL(from, base).href)).blob());
    return `@font-face{font-family:${get('font-family')};font-weight:${get('font-weight') || '400'};font-style:${get('font-style') || 'normal'};${range ? `unicode-range:${range};` : ''}src:url("${src}")}`;
  }));
  return all.filter(Boolean).join('\n');
}
const safe = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** With its fonts, pictures and styles in it, so that it looks the same anywhere */
export async function makeFile(s: Source): Promise<string> {
  const { title, toc, blocks } = compose(await finished(s.text), { ...s.style, cover: false }, s.title);
  const article = el('article', 'md-doc');
  article.append(...(toc ? [toc] : []), ...blocks);
  for (const x of article.querySelectorAll('.md-toc-dots,.md-toc-page')) x.remove();
  const css = rules().flatMap(([r]) => (r instanceof CSSStyleRule && /\.md-|\.katex|\.hljs/.test(r.selectorText) && !/milkdown|ProseMirror/.test(r.selectorText) ? [r.cssText] : [])).join('\n');
  // Drawn once, so that the fonts which it needs are there
  const stage = el('div', '');
  stage.style.cssText = 'position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1';
  for (const [k, v] of Object.entries(variables(s.style))) stage.style.setProperty(k, v);
  stage.append(article);
  document.body.append(stage);
  let fonts = '';
  try { await settled(stage); fonts = await fontsIn(); } finally { stage.remove(); }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(title)}</title>
<style>
${fonts}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(variables(s.style)).map(([k, v]) => `${k}: ${v};`).join(' ')} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${css}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${scoped(s.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${article.outerHTML}
</body>
</html>
`;
}
