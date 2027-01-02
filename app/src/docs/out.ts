// A document for a word processor: read from the finished page, with its pictures as PNG or JPEG, which every one of them knows

import { finished, pictureAt } from './md.ts';
import { compose, makePages, type Source } from './pages.ts';
import { COMMON, marksOf, type N, type Paper, type Picture, picturesOf, read } from './parts.ts';
import { FONTS } from '../shared/docs.ts';

/** The widest that a picture is saved, in pixels. It is twice what fits on a page */
const WIDEST = 2000;

function treeOf(e: Element, drawn: Map<string, SVGElement>): N {
  const svg = e.classList.contains('diagram') ? e.querySelector('svg') : null;
  if (svg) { const src = `diagram:${drawn.size + 1}`; drawn.set(src, svg); return { tag: 'p', at: {}, kids: [{ tag: 'img', at: { src, alt: 'Diagram' }, kids: [] }] }; }
  const at = Object.fromEntries([...e.attributes].map((a) => [a.name, a.value]));
  // The same maths is there twice: as it looks, and as it is meant. Only the second counts
  const kids = [...e.childNodes].filter((k) => !(k instanceof Element && k.classList.contains('katex-html')));
  return { tag: e.localName, at, kids: kids.flatMap((k): (N | string)[] => (k.nodeType === Node.TEXT_NODE ? [k.nodeValue ?? ''] : k instanceof Element ? [treeOf(k, drawn)] : [])) };
}
const bytesOf = async (c: HTMLCanvasElement, type: string): Promise<Uint8Array> => new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('The picture is too large'))), type, 0.9))).arrayBuffer());

async function pictureOf(src: string, svg: SVGElement | undefined): Promise<Picture | null> {
  const image = new Image();
  let width = 0, height = 0, by = 1;
  if (svg) {
    const box = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number);
    width = Math.ceil(box?.[2] || 600); height = Math.ceil(box?.[3] || 400);
    const own = svg.cloneNode(true) as SVGElement;
    own.setAttribute('width', String(width));
    own.setAttribute('height', String(height));
    own.style.maxWidth = '';
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(own))}`;
    by = Math.min(3, 4000 / Math.max(width, height)); // sharp on paper
  } else if (/^data:image\//i.test(src)) image.src = src;
  else return null; // it is on the internet, and nothing is fetched from here
  try { await image.decode(); } catch { return null; }
  if (!svg) { width = image.naturalWidth || 600; height = image.naturalHeight || 400; by = Math.min(1, WIDEST / width); }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * by));
  canvas.height = Math.max(1, Math.round(height * by));
  const draw = canvas.getContext('2d', { willReadFrequently: true })!;
  draw.drawImage(image, 0, 0, canvas.width, canvas.height);
  let bytes = await bytesOf(canvas, 'image/png');
  let kind: Picture['kind'] = 'png';
  if (!svg && bytes.length > 300_000) {
    // Photos are ten times smaller as JPEG, which can't be seen through
    const all = draw.getImageData(0, 0, canvas.width, canvas.height).data;
    let solid = true;
    for (let i = 3; i < all.length && solid; i += 4) solid = all[i] === 255;
    if (solid) { const other = await bytesOf(canvas, 'image/jpeg'); if (other.length < bytes.length) { bytes = other; kind = 'jpeg'; } }
  }
  return { bytes, kind, width, height };
}

export interface Ready { paper: Paper; /** What can't be kept in either */ lost: string[]; /** And only in RTF */ plain: string[] }
/** All that a word processor gets, and what it won't get */
export async function forWord(s: Source): Promise<Ready> {
  const html = await finished(s.text);
  const made = compose(html, s.style, s.title);
  const pages = s.style.toc ? await makePages(s) : [];
  const rows = pages.flatMap((p) => [...p.querySelectorAll<HTMLElement>('.md-toc-row')]);
  const drawn = new Map<string, SVGElement>();
  const body = read(made.blocks.map((b) => treeOf(b, drawn)), s.style.accent);
  const pictures = new Map<string, Picture>();
  const logo = s.style.cover && s.style.logo ? pictureAt(s.style.logo) : '';
  let missing = 0;
  for (const src of [...picturesOf(body), ...(logo ? [logo] : [])]) { const p = await pictureOf(src, drawn.get(src)); if (p) pictures.set(src, p); else missing++; }
  const line = (c: string) => made.cover?.querySelector(c)?.textContent ?? '';
  const details = [...(made.cover?.querySelectorAll('.md-cover-details p') ?? [])].map((p) => p.textContent ?? '');
  const date = s.style.date || new Intl.DateTimeFormat(navigator.language, { dateStyle: 'long' }).format(new Date());
  const paper: Paper = {
    ...body, title: made.title, style: s.style, pictures, date, marks: marksOf(body),
    cover: made.cover ? { title: line('.md-cover-title') || made.title, subtitle: line('.md-cover-subtitle'), author: s.style.author, date: details.at(-1) ?? date, ...(logo ? { logo } : {}) } : null,
    toc: made.toc ? rows.map((r) => ({ depth: Number(/md-toc-(\d)/.exec(r.className)?.[1] ?? 1), text: r.querySelector('.md-toc-text')?.textContent ?? '', id: r.getAttribute('href')!.slice(1), page: r.querySelector('.md-toc-page')?.textContent ?? '' })) : null,
  };
  const lost: string[] = [];
  const swapped = [...new Set([s.style.font, s.style.headingFont])].filter((f) => COMMON[f] !== FONTS[f].label);
  if (swapped.length) lost.push(`The typeface. It is ${swapped.map((f) => `${COMMON[f]} in place of ${FONTS[f].label}`).join(', and ')}, because few computers have that`);
  if (missing) lost.push(missing === 1 ? 'A picture that is on the internet. Its description stays' : `${missing} pictures that are on the internet. Their descriptions stay`);
  if (html.includes('class="diagram-error"')) lost.push('A diagram with a mistake in it');
  if (html.includes('class="katex-error"')) lost.push('Maths with a mistake in it. What you wrote stays');
  if (s.style.css.trim()) lost.push('Your own CSS');
  const plain: string[] = [];
  if (html.includes('class="katex"')) plain.push('Equations. They stay as you wrote them, such as x^2');
  if (drawn.size) plain.push('Diagrams that can be changed. They are pictures');
  if (/<t[dh][^>]*rowspan=/.test(html)) plain.push('Cells over more than one row');
  if (s.style.watermark) plain.push('The watermark');
  return { paper, lost, plain };
}
