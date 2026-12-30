// The Markdown of a document, with its pictures and diagrams

import { drawDiagram } from './diagrams.ts';
import { toHtml } from './html.ts';

export { type Heading, inspect, slug, splitFront, tidy, toHtml } from './html.ts';

// ---------- pictures ----------

const pictures = new Map<string, string>();
export const knowPictures = (all: { id: string; src: string }[]): void => { for (const p of all) pictures.set(p.id, p.src); };
export const pictureAt = (url: string): string => { const id = /^image:(.+)$/.exec(url)?.[1]; return id ? (pictures.get(id) ?? '') : url; };
/** The text with its pictures in it, for whatever leaves Dockyard */
export const withPictures = (text: string): string => text.replace(/image:([a-z0-9]{6,32})/g, (ref, id: string) => pictures.get(id) ?? ref);

/** The finished HTML, for the pages and for everything that is saved */
export async function finished(text: string): Promise<string> {
  const html = withPictures(toHtml(text));
  if (!html.includes('language-mermaid')) return html;
  const page = new DOMParser().parseFromString(html, 'text/html');
  for (const code of page.querySelectorAll('pre > code.language-mermaid')) {
    const figure = page.createElement('div');
    try {
      figure.className = 'diagram';
      figure.innerHTML = await drawDiagram(code.textContent ?? '');
    } catch {
      figure.className = 'diagram-error';
      figure.textContent = 'This diagram has a mistake in it, so it can’t be drawn.';
    }
    code.parentElement?.replaceWith(figure);
  }
  return page.body.innerHTML;
}
