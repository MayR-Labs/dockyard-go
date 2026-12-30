// Brought over from MD2PDF: cuts a block that runs over the end of a page. The block is in the page meanwhile.
// Each gives back what is left for the next page, or null when the block has to go there as a whole.

const WHOLE =
  "h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title";
const BLOCKS =
  "p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";
/** Lines that have to stay together on either side of a cut. */
const MIN_LINES = 2;
const SLACK = 0.5;

type Line = { top: number; bottom: number };

function shell(el: HTMLElement): HTMLElement {
  const copy = el.cloneNode(false) as HTMLElement;
  copy.removeAttribute("id");
  copy.classList.add("md-continued");
  return copy;
}

function rectOf(node: Node): DOMRect {
  if (node instanceof Element) return node.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
}

/** The lines of text in an element, from the boxes the browser drew. */
function linesOf(el: HTMLElement): Line[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const boxes = [...range.getClientRects()]
    .filter((r) => r.height > 0 && r.width > 0)
    .sort((a, b) => a.top - b.top);
  const lines: Line[] = [];
  for (const box of boxes) {
    const last = lines.at(-1);
    // Superscripts and maths sit higher or lower than their line but overlap it.
    if (last && box.top < last.bottom - Math.min(box.height, 8) / 2) {
      last.bottom = Math.max(last.bottom, box.bottom);
    } else {
      lines.push({ top: box.top, bottom: box.bottom });
    }
  }
  return lines;
}

function splitText(el: HTMLElement, limit: number): HTMLElement | null {
  const lines = linesOf(el);
  let keep = lines.filter((l) => l.bottom <= limit + SLACK).length;
  keep = Math.min(keep, lines.length - MIN_LINES);
  if (keep < MIN_LINES) return null;
  const cut = lines[keep - 1].bottom + SLACK;

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    range.selectNodeContents(text);
    const rects = [...range.getClientRects()];
    if (!rects.some((r) => r.bottom > cut && r.top > lines[keep - 1].top)) {
      continue;
    }
    // The first character below the cut. Lines only go down, so it can be halved into.
    let low = 0;
    let high = text.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      range.setStart(text, middle);
      range.setEnd(text, middle + 1);
      const rect = range.getBoundingClientRect();
      if (rect.height === 0 || rect.bottom <= cut) low = middle + 1;
      else high = middle;
    }
    if (low >= text.length) continue;

    const rest = document.createRange();
    const maths = text.parentElement?.closest(".katex");
    if (maths && el.contains(maths)) rest.setStartBefore(maths);
    else rest.setStart(text, low);
    rest.setEnd(el, el.childNodes.length);
    const copy = shell(el);
    copy.append(rest.extractContents());
    el.classList.add("md-cut");
    return copy;
  }
  return null;
}

function splitTable(el: HTMLElement, limit: number): HTMLElement | null {
  const body = (el as HTMLTableElement).tBodies[0];
  const rows = body ? [...body.rows] : [];
  const at = rows.findIndex(
    (r) => r.getBoundingClientRect().bottom > limit + SLACK,
  );
  if (at < 1) return null;
  const copy = shell(el);
  const head = (el as HTMLTableElement).tHead;
  if (head) copy.append(head.cloneNode(true));
  const rest = body.cloneNode(false) as HTMLElement;
  rest.append(...rows.slice(at));
  copy.append(rest);
  // Columns are sized by what's in them, so a cut table would change width between pages.
  return copy;
}

function splitChildren(el: HTMLElement, limit: number): HTMLElement | null {
  const children = [...el.childNodes].filter(
    (n) => n instanceof Element || n.textContent?.trim(),
  );
  const at = children.findIndex((n) => rectOf(n).bottom > limit + SLACK);
  if (at === -1) return null;
  const child = children[at];
  const part = child instanceof HTMLElement ? splitBlock(child, limit) : null;
  const onlyTitle =
    at === 1 && (children[0] as Element).classList?.contains("callout-title");
  if (!part && (at === 0 || onlyTitle)) return null;

  const copy = shell(el);
  if (el instanceof HTMLOListElement) {
    const before = children
      .slice(0, at)
      .filter((n) => n instanceof HTMLLIElement);
    (copy as HTMLOListElement).start =
      el.start + before.length + (part ? 1 : 0);
    if (part && part instanceof HTMLLIElement) {
      (copy as HTMLOListElement).start -= 1;
    }
  }
  const following: Node[] = [];
  for (let n: Node | null = child.nextSibling; n; n = n.nextSibling) {
    following.push(n);
  }
  copy.append(part ?? child, ...following);
  return copy;
}

export function splitBlock(el: HTMLElement, limit: number): HTMLElement | null {
  if (el.matches(WHOLE)) return null;
  if (el.tagName === "TABLE") return splitTable(el, limit);
  if (el.tagName === "PRE") return splitText(el, limit);
  const holdsBlocks = [...el.children].some((c) => c.matches(BLOCKS));
  return holdsBlocks ? splitChildren(el, limit) : splitText(el, limit);
}
