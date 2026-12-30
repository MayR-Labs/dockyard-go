// Markdown to HTML, as in MD2PDF: GitHub's kind, with maths, chemistry, diagrams, callouts and page breaks

import 'katex/contrib/mhchem';
import type { Element, Root as HastRoot } from 'hast';
import type { Paragraph, Root } from 'mdast';
import { toString as textOf } from 'mdast-util-to-string';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';
import { drawDiagram } from './diagrams.ts';

const FRONT = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
/** The rich editor would take the lines around the front matter for dividers, so it only gets what comes after it */
export function splitFront(text: string): { front: string; body: string } {
  const front = FRONT.exec(text)?.[0] ?? '';
  return { front, body: text.slice(front.length) };
}
/** Takes back what the rich editor writes and nobody typed: the size in the description of a picture without one, and the backslash that ends a callout */
export const tidy = (text: string): string => text.replace(/!\[1(?:\.0+)?\]\(/g, '![](').replace(/^(\s*(?:>\s*)+)\\\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\\?\]/gim, '$1[!$2]');

const BREAK = /^(?:<!--\s*page-?break\s*-->|\\(?:pagebreak|newpage))$/i;
/** `<!-- pagebreak -->`, \pagebreak or \newpage on a line of its own begins a new page */
function remarkPageBreak() {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (!parent || index === undefined) return;
      const text = node.type === 'html' ? node.value.trim() : node.type === 'paragraph' ? node.children.map((c) => ('value' in c ? c.value : '\0')).join('') : '';
      if (!BREAK.test(text.trim())) return;
      const marker: Paragraph = { type: 'paragraph', children: [], data: { hName: 'div', hProperties: { className: ['page-break'] } } };
      (parent as { children: unknown[] }).children.splice(index, 1, marker);
      return [SKIP, index + 1];
    });
  };
}

const CALLOUTS: Record<string, string> = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };
/** GitHub's callouts: a quote whose first line is [!NOTE], [!TIP] and so on */
function rehypeCallouts() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'blockquote') return;
      const first = node.children.find((c): c is Element => c.type === 'element');
      const text = first?.children[0];
      if (first?.tagName !== 'p' || text?.type !== 'text') return;
      const found = /^\s*\[!(\w+)\][ \t]*\n?/.exec(text.value);
      const kind = found?.[1]!.toLowerCase() ?? '';
      if (!found || !Object.hasOwn(CALLOUTS, kind)) return;
      text.value = text.value.slice(found[0].length);
      const second = first.children[1];
      if (!text.value && second?.type === 'element' && second.tagName === 'br') first.children.splice(1, 1); // two spaces after [!NOTE]
      if (!textOf(first as never).trim() && first.children.length < 2) node.children.splice(node.children.indexOf(first), 1);
      node.tagName = 'div';
      node.properties = { className: ['callout', `callout-${kind}`] };
      node.children.unshift({ type: 'element', tagName: 'p', properties: { className: ['callout-title'] }, children: [{ type: 'text', value: CALLOUTS[kind]! }] });
    });
  };
}

/** GitHub's way to make the address of a heading: "Next steps!" becomes next-steps */
export const slug = (text: string): string => text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replaceAll(' ', '-');
const PREFIX = 'user-content-';
/** Gives headings addresses, and leads links to the ones that the cleaning renamed */
function rehypeAnchors() {
  return (tree: HastRoot) => {
    const ids = new Set<string>();
    visit(tree, 'element', (node) => {
      const id = node.properties.id;
      if (typeof id !== 'string') return;
      node.properties.id = id.replace(PREFIX + PREFIX, PREFIX); // footnotes have one already
      ids.add(node.properties.id as string);
    });
    visit(tree, 'element', (node) => {
      if (!/^h[1-6]$/.test(node.tagName) || node.properties.id) return;
      const base = slug(textOf(node as never)) || 'section';
      let id = base;
      for (let n = 1; ids.has(id); n++) id = `${base}-${n}`;
      ids.add(id);
      node.properties.id = id;
    });
    visit(tree, 'element', (node) => {
      const href = node.properties.href;
      if (typeof href !== 'string' || !href.startsWith('#')) return;
      let target = href.slice(1);
      try { target = decodeURIComponent(target); } catch { /* as it is written */ }
      const found = [target, PREFIX + target, target.toLowerCase()].find((t) => ids.has(t));
      if (found) node.properties.href = `#${found}`;
    });
  };
}

/** What GitHub lets through, and maths, page breaks and the pictures of the document */
const schema: typeof defaultSchema = {
  ...defaultSchema,
  attributes: { ...defaultSchema.attributes, code: [['className', /^language-./, 'math-inline', 'math-display']], div: [...(defaultSchema.attributes?.div ?? []), ['className', 'page-break']] },
  protocols: { ...defaultSchema.protocols, src: [...(defaultSchema.protocols?.src ?? []), 'data', 'image'] },
};
// What comes after the cleaning is our own, so it may have classes and styles
const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkPageBreak).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeRaw).use(rehypeSanitize, schema)
  .use(rehypeAnchors).use(rehypeCallouts).use(rehypeKatex, { errorColor: '#b92d1c' }).use(rehypeHighlight, { plainText: ['mermaid', 'text'] }).use(rehypeStringify).freeze();
/** Safe HTML. Diagrams and pictures are put in by `finished` */
export const toHtml = (text: string): string => String(processor.processSync(splitFront(text).body));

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

// ---------- what is in it ----------

export interface Heading { depth: number; text: string; line: number }
const parser = unified().use(remarkParse).use(remarkGfm);
/** The headings and the number of words. Lines begin at 1, and count the front matter */
export function inspect(text: string): { headings: Heading[]; words: number } {
  const { front, body } = splitFront(text);
  const offset = front ? front.split('\n').length - 1 : 0;
  const headings: Heading[] = [];
  let all = '';
  visit(parser.parse(body) as Root, (node) => {
    if (node.type === 'heading') headings.push({ depth: node.depth, text: textOf(node).trim() || 'Untitled', line: (node.position?.start.line ?? 1) + offset });
    if (node.type === 'text' || node.type === 'inlineCode') all += node.value;
    // Marks inside a word join it, everything else ends it
    else if (('children' in node || node.type === 'break') && !['strong', 'emphasis', 'delete', 'link'].includes(node.type)) all += ' ';
  });
  return { headings, words: all.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0 };
}
