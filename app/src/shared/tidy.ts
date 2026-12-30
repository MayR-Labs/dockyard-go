// Lays the source of a page out so that a person can follow it: each part on a line of its own, and what is in it further in.
// Only the space between things is changed. What is in a script, a style or a field stays as it was.

/** These have nothing in them, and no end */
const EMPTY = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
/** What is in these isn't HTML, or its spaces count */
const WHOLE = new Set(['script', 'style', 'pre', 'textarea']);
/** One of these ends the one before it, whether or not that was said */
const NEXT: Record<string, string[]> = { li: ['li'], p: ['p'], tr: ['td', 'th', 'tr'], td: ['td', 'th'], th: ['td', 'th'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], option: ['option'] };
const PART = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[\s\S]*?\?>|<\/([a-zA-Z][^\s/>]*)[^>]*>|<([a-zA-Z][^\s/>]*)(?:[^>"']|"[^"]*"|'[^']*')*>/g;
/** Longer than this, and a thing gets more than one line */
const SHORT = 110;
/** So deep that nothing would be left of the line */
const DEEP = 40;

export function tidyHtml(text: string): string {
  const out: string[] = [];
  const open: { name: string; at: number }[] = [];
  const put = (s: string) => { out.push('  '.repeat(Math.min(open.length, DEEP)) + s); };
  const words = (from: number, to: number) => { const s = text.slice(from, to).replace(/\s+/g, ' ').trim(); if (s) put(s); };
  const end = (i: number) => { while (open.length > i) open.pop(); };
  let last = 0;
  PART.lastIndex = 0;
  for (let m = PART.exec(text); m; m = PART.exec(text)) {
    words(last, m.index);
    last = PART.lastIndex;
    const [all] = m;
    if (m[1]) {
      const name = m[1].toLowerCase();
      const i = open.findLastIndex((x) => x.name === name);
      if (i < 0) { put(all); continue; }
      const { at } = open[i]!;
      end(i);
      // What is short stays on one line: <b>word</b>
      const inside = out.slice(at + 1);
      const one = out[at]! + inside.map((x) => x.trim()).join('') + all;
      if (inside.length < 2 && one.trim().length <= SHORT && !one.includes('\n')) out.splice(at, out.length - at, one);
      else put(all);
    } else if (m[2]) {
      const name = m[2].toLowerCase();
      while (NEXT[name]?.includes(open.at(-1)?.name ?? '')) open.pop();
      put(all.includes('\n') && !WHOLE.has(name) ? all.replace(/\s*\n\s*/g, ' ') : all);
      if (WHOLE.has(name) && !all.endsWith('/>')) {
        const close = new RegExp(`</${name}\\s*>`, 'gi');
        close.lastIndex = last;
        const x = close.exec(text);
        out[out.length - 1] += text.slice(last, x ? close.lastIndex : text.length);
        last = x ? close.lastIndex : text.length;
        PART.lastIndex = last;
      } else if (!EMPTY.has(name) && !all.endsWith('/>')) open.push({ name, at: out.length - 1 });
    } else put(all);
  }
  words(last, text.length);
  return out.join('\n');
}

export function tidy(text: string, kind: 'html' | 'code' | 'text'): string {
  if (kind === 'html') return tidyHtml(text);
  // JSON can be laid out for sure. Code would need somebody who understands it
  try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
}
/** Whether somebody made it small for the machine, with everything on a few long lines */
export const isPacked = (text: string): boolean => text.length > 600 && text.length / (text.split('\n').length || 1) > 160;
