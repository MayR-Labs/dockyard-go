// JSON and XML as a tree that can be opened, searched and shown as a table. The browser's own JSON.parse
// rounds long numbers and hides keys that are there twice. What is shown here is what was sent.

export type Kind = 'object' | 'array' | 'string' | 'number' | 'bool' | 'null' | 'element' | 'text' | 'comment' | 'cdata' | 'instruction';
export interface Node {
  kind: Kind;
  /** Its name in an object, or its place in a list */
  key: string | number | null;
  /** A string as it is meant, and everything else as it was written */
  text: string;
  kids: Node[] | null;
  up: Node | null;
  attrs?: [string, string][];
  open: boolean;
}

export class Bad extends Error {
  readonly at: number;
  readonly line: number;
  readonly column: number;
  constructor(message: string, text: string, at: number) {
    super(message);
    this.at = at;
    const before = text.slice(0, at);
    this.line = before.split('\n').length;
    this.column = at - before.lastIndexOf('\n');
  }
}

const node = (kind: Kind, key: Node['key'], up: Node | null, text = '', kids: Node[] | null = null): Node => ({ kind, key, text, kids, up, open: true });
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const PLAIN = /[^"\\\u0000-\u001f]*/y;
const SPACE = /[ \t\r\n]*/y;

/** One value, or several with a line for each, as logs have them */
export function readJson(whole: string): Node {
  // A byte order mark, and what some send so that a page can't run it as a script
  const start = /^\uFEFF?(?:\)\]\}'?,?\s*\n|while\s*\(1\);|for\s*\(;;\);)?/.exec(whole)![0].length;
  let i = start;
  const bad = (what: string) => new Bad(what, whole, i);
  const space = () => { SPACE.lastIndex = i; SPACE.exec(whole); i = SPACE.lastIndex; };
  const string = (): string => {
    let out = '';
    const from = i++;
    for (;;) {
      PLAIN.lastIndex = i;
      out += PLAIN.exec(whole)![0];
      i = PLAIN.lastIndex;
      const c = whole[i];
      if (c === '"') { i++; return out; }
      if (c !== '\\') { if (c === undefined) i = from; throw bad(c === undefined ? 'This text has no closing quote' : 'A line break or a tab inside a text has to be written as \\n or \\t'); }
      const e = whole[i + 1] ?? '';
      const hex = whole.slice(i + 2, i + 6);
      if (e === 'u' && /^[0-9a-f]{4}$/i.test(hex)) { out += String.fromCharCode(Number.parseInt(hex, 16)); i += 6; continue; }
      const is = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }[e];
      if (is === undefined) throw bad(`\\${e} means nothing in JSON`);
      out += is;
      i += 2;
    }
  };
  const value = (key: Node['key'], up: Node | null): Node => {
    space();
    const c = whole[i];
    if (c === '{' || c === '[') {
      const list = c === '[';
      const end = list ? ']' : '}';
      const me = node(list ? 'array' : 'object', key, up, '', []);
      const from = i++;
      space();
      if (whole[i] === end) { i++; return me; }
      for (;;) {
        space();
        let name: Node['key'] = me.kids!.length;
        if (!list) {
          if (whole[i] !== '"') throw bad(whole[i] === '}' ? 'There is a comma too many before this' : 'The name of a value has to be here, in double quotes');
          name = string();
          space();
          if (whole[i] !== ':') throw bad(`A colon has to come after “${name}”`);
          i++;
        } else if (whole[i] === ']') throw bad('There is a comma too many before this');
        me.kids!.push(value(name, me));
        space();
        if (whole[i] === ',') { i++; continue; }
        if (whole[i] === end) { i++; return me; }
        if (i >= whole.length) { i = from; throw bad(`This ${c} is never closed`); }
        throw bad(`A comma or ${end} has to be here`);
      }
    }
    if (c === '"') return node('string', key, up, string());
    for (const [word, kind] of [['true', 'bool'], ['false', 'bool'], ['null', 'null']] as const) if (whole.startsWith(word, i)) { i += word.length; return node(kind, key, up, word); }
    NUMBER.lastIndex = i;
    const n = NUMBER.exec(whole)?.[0];
    if (n) { i += n.length; return node('number', key, up, n); }
    throw bad(c === undefined ? 'It ends here, and a value is missing' : c === "'" ? 'Text has to be in double quotes' : `“${c}” can’t be here`);
  };
  const first = value(null, null);
  space();
  if (i >= whole.length) return first;
  const lines = node('array', null, null, '', []);
  const after = i;
  if (whole.slice(start, after).includes('\n')) {
    first.key = 0;
    first.up = lines;
    lines.kids!.push(first);
    while (i < whole.length) { lines.kids!.push(value(lines.kids!.length, lines)); space(); }
    return lines;
  }
  throw bad('There is something after the end');
}

/** What is needed of the browser's tree, so that this can be tested without one */
interface Xml { nodeType: number; nodeName: string; nodeValue: string | null; childNodes: ArrayLike<Xml>; attributes?: ArrayLike<{ name: string; value: string }> }
export function readXml(from: Xml, up: Node | null = null): Node[] {
  return Array.from(from.childNodes).flatMap((x): Node[] => {
    const text = x.nodeValue ?? '';
    if (x.nodeType === 1) {
      const me = node('element', x.nodeName, up, '', []);
      me.attrs = Array.from(x.attributes ?? []).map((a) => [a.name, a.value]);
      me.kids = readXml(x, me);
      return [me];
    }
    if (x.nodeType === 3) return text.trim() ? [node('text', null, up, text.trim())] : [];
    if (x.nodeType === 4) return [node('cdata', null, up, text)];
    if (x.nodeType === 8) return [node('comment', null, up, text.trim())];
    if (x.nodeType === 7) return [node('instruction', x.nodeName, up, text)];
    return [];
  });
}

/** An element with only words in it stands on one line */
export const onlyText = (n: Node): string | null => (n.kind === 'element' && n.kids!.length === 1 && ['text', 'cdata'].includes(n.kids![0]!.kind) && !n.kids![0]!.text.includes('\n') ? n.kids![0]!.text : null);

export interface Row { n: Node; depth: number; /** The line that closes it */ end: boolean }
export function rows(roots: Node[]): Row[] {
  const out: Row[] = [];
  const go = (n: Node, depth: number) => {
    out.push({ n, depth, end: false });
    if (!n.kids?.length || !n.open || onlyText(n) !== null) return;
    for (const k of n.kids) go(k, depth + 1);
    out.push({ n, depth, end: true });
  };
  for (const r of roots) go(r, 0);
  return out;
}

export function each(roots: Node[], f: (n: Node, depth: number) => void): void {
  const go = (n: Node, depth: number) => { f(n, depth); for (const k of n.kids ?? []) go(k, depth + 1); };
  for (const r of roots) go(r, 0);
}
/** Opens what is near the top, as far as somebody can still take it in */
export function openNear(roots: Node[], most = 400): void {
  const at: number[] = [];
  each(roots, (n, d) => { if (n.kids?.length) at[d] = (at[d] ?? 0) + n.kids.length; });
  let sum = 0;
  let deep = 0;
  while (deep < at.length && (deep < 1 || sum + at[deep]! <= most)) sum += at[deep++]!;
  each(roots, (n, d) => { n.open = d < deep; });
}

const WORD = /^[A-Za-z_$][\w$]*$/;
/** Where it is, the way one would write it in a program: `items[2].name`, or `/rss/channel/item[3]` in XML */
export function pathOf(n: Node): string {
  if (['element', 'text', 'cdata', 'comment', 'instruction'].includes(n.kind)) {
    if (n.kind !== 'element') return n.up ? `${pathOf(n.up)}/${n.kind === 'comment' ? 'comment()' : 'text()'}` : '/';
    const same = n.up?.kids!.filter((x) => x.kind === 'element' && x.key === n.key) ?? [n];
    return `${n.up ? pathOf(n.up) : ''}/${n.key}${same.length > 1 ? `[${same.indexOf(n) + 1}]` : ''}`;
  }
  if (!n.up) return '';
  const before = pathOf(n.up);
  return typeof n.key === 'number' ? `${before}[${n.key}]` : WORD.test(n.key!) ? `${before}${before && '.'}${n.key}` : `${before}[${JSON.stringify(n.key)}]`;
}

const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Written out again, in lines or as short as it can be */
export function write(n: Node, tidy = true, depth = 0): string {
  const [line, pad, last] = tidy ? ['\n', '  '.repeat(depth + 1), '  '.repeat(depth)] : ['', '', ''];
  if (n.kind === 'object' || n.kind === 'array') {
    const [a, b] = n.kind === 'array' ? '[]' : '{}';
    if (!n.kids!.length) return `${a}${b}`;
    return `${a}${line}${n.kids!.map((k) => pad + (n.kind === 'object' ? `${JSON.stringify(k.key)}:${tidy ? ' ' : ''}` : '') + write(k, tidy, depth + 1)).join(`,${line}`)}${line}${last}${b}`;
  }
  if (n.kind === 'string') return JSON.stringify(n.text);
  if (n.kind === 'element') {
    const head = `<${n.key}${n.attrs!.map(([k, v]) => ` ${k}="${escape(v).replace(/"/g, '&quot;')}"`).join('')}`;
    if (!n.kids!.length) return `${head}/>`;
    const only = onlyText(n);
    if (only !== null) return `${head}>${write(n.kids![0]!, tidy)}</${n.key}>`;
    return `${head}>${line}${n.kids!.map((k) => pad + write(k, tidy, depth + 1)).join(line)}${line}${last}</${n.key}>`;
  }
  if (n.kind === 'text') return escape(n.text);
  if (n.kind === 'cdata') return `<![CDATA[${n.text}]]>`;
  if (n.kind === 'comment') return `<!-- ${n.text} -->`;
  if (n.kind === 'instruction') return `<?${n.key} ${n.text}?>`;
  return n.text;
}

/** Things of the same kind can stand in a table, with what they have as its columns */
export function table(n: Node): { columns: string[]; rows: (Node | undefined)[][] } | null {
  const all = n.kids ?? [];
  const alike = n.kind === 'array' ? all.every((k) => k.kind === 'object') : n.kind === 'element' && all.every((k) => k.kind === 'element' && k.key === all[0]!.key && (k.kids!.length > 0 || k.attrs!.length > 0) && onlyText(k) === null);
  if (all.length < 2 || !alike) return null;
  const columns: string[] = [];
  const seen = new Set<string>();
  const cells = all.map((k) => {
    const m = new Map<string, Node>();
    for (const [name, v] of k.attrs ?? []) m.set(`@${name}`, node('string', name, k, v));
    for (const x of k.kids!) if (x.key !== null && !m.has(String(x.key))) m.set(String(x.key), x);
    for (const c of m.keys()) if (!seen.has(c)) { seen.add(c); columns.push(c); }
    return m;
  });
  columns.length = Math.min(columns.length, 60);
  return { columns, rows: cells.map((m) => columns.map((c) => m.get(c))) };
}
/** What a cell or a line says of something that has more in it */
export const short = (n: Node | undefined): string => (!n ? '' : n.kids ? (onlyText(n) ?? (n.kind === 'array' ? `[ ${n.kids.length} ]` : n.kind === 'object' ? `{ ${n.kids.length} }` : `${n.kids.length} inside`)) : n.text);

export const found = (n: Node, word: string): boolean => (typeof n.key === 'string' && n.key.toLowerCase().includes(word)) || n.text.toLowerCase().includes(word) || Boolean(n.attrs?.some(([k, v]) => k.toLowerCase().includes(word) || v.toLowerCase().includes(word)));

/** What a number or a text means to a person, if it is a moment */
export function moment(n: Node): Date | null {
  if (n.kind === 'number' && /^\d{10}(\d{3})?$/.test(n.text)) {
    const d = new Date(Number(n.text) * (n.text.length === 10 ? 1000 : 1));
    return d.getFullYear() > 2000 && d.getFullYear() < 2100 ? d : null;
  }
  if (n.kind !== 'string' && n.kind !== 'text') return null;
  if (!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/.test(n.text)) return null;
  const d = new Date(n.text);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Whether an answer is JSON. Some sites say that it is plain text, and then its name tells */
export const isJson = (type: string, path: string): boolean => /^(application|text)\/([\w.-]+\+)?(json|x-ndjson|jsonl)$/.test(type) || (type === 'text/plain' && /\.(json|geojson|webmanifest|ndjson|jsonl|map|har)$/.test(path));

/**
 * In a page with the rule `sandbox` nothing answers a click, the tree of its JSON neither. That one rule is taken off,
 * and only from JSON and plain text, which have no scripts that it could hold back. XML may have some, so there it stays.
 */
export function unboxed(url: string, headers: Record<string, string[]>): Record<string, string[]> {
  const of = (name: string) => Object.keys(headers).filter((k) => k.toLowerCase() === name);
  const type = headers[of('content-type')[0] ?? '']?.[0] ?? '';
  const nosniff = /nosniff/i.test(headers[of('x-content-type-options')[0] ?? '']?.[0] ?? '');
  if (!isJson(type.split(';')[0]!.trim().toLowerCase(), url.split(/[?#]/)[0]!.toLowerCase()) || (/^text\/plain/i.test(type) && !nosniff)) return headers;
  return { ...headers, ...Object.fromEntries(of('content-security-policy').map((k) => [k, headers[k]!.map((v) => v.split(',').map((one) => one.split(';').filter((r) => !/^\s*sandbox(\s|$)/i.test(r)).join(';')).join(','))])) };
}
