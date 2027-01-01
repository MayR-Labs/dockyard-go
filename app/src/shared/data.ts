// Data as a tree that can be opened, searched and shown as a table. The browser's own JSON.parse
// rounds long numbers and hides keys that are there twice. What is shown here is what was sent.

import { decoded } from './web.ts';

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
  /** Where its value is in the text of JSON, and its name */
  from?: number; to?: number; name?: number; nameTo?: number;
  /** A value on each line, without a list around them */
  lines?: boolean;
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

export const node = (kind: Kind, key: Node['key'], up: Node | null, text = '', kids: Node[] | null = null): Node => ({ kind, key, text, kids, up, open: true });
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const PLAIN = /[^"\\\u0000-\u001f]*/y;
const SPACE = /[ \t\r\n]*/y;

/** One value, or several with a line for each, as logs have them. If it is a part of a text, `base` is where it begins there */
export function readJson(whole: string, base = 0): Node {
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
    const from_ = i;
    const me = plain(key, up);
    me.from = from_ + base;
    me.to = i + base;
    return me;
  };
  const plain = (key: Node['key'], up: Node | null): Node => {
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
        const at = i;
        let to = i;
        if (!list) {
          if (whole[i] !== '"') throw bad(whole[i] === '}' ? 'There is a comma too many before this' : 'The name of a value has to be here, in double quotes');
          name = string();
          to = i;
          space();
          if (whole[i] !== ':') throw bad(`A colon has to come after “${name}”`);
          i++;
        } else if (whole[i] === ']') throw bad('There is a comma too many before this');
        const kid = value(name, me);
        if (!list) { kid.name = at + base; kid.nameTo = to + base; }
        me.kids!.push(kid);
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
    throw bad(c === undefined ? 'It ends here, and a value is missing' : c === "'" ? 'Text has to be in double quotes' : c === '/' ? 'JSON can’t have comments' : `“${c}” can’t be here`);
  };
  const first = value(null, null);
  space();
  if (i >= whole.length) return first;
  const lines = node('array', null, null, '', []);
  lines.lines = true;
  const after = i;
  if (whole.slice(start, after).includes('\n')) {
    first.key = 0;
    first.up = lines;
    lines.kids!.push(first);
    while (i < whole.length) { lines.kids!.push(value(lines.kids!.length, lines)); space(); }
    lines.from = first.from!;
    lines.to = lines.kids!.at(-1)!.to!;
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
  columns.length = Math.min(columns.length, 300);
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

export const FORMATS = { json: 'JSON', xml: 'XML', csv: 'CSV', tsv: 'TSV', yaml: 'YAML', toml: 'TOML', md: 'Markdown' } as const;
export type Format = keyof typeof FORMATS;
const ENDS: [Format, RegExp][] = [['json', /\.(json|geojson|webmanifest|ndjson|jsonl|ipynb|har)$/], ['xml', /\.(xml|rss|atom|xsd|kml|gpx|plist)$/], ['csv', /\.csv$/], ['tsv', /\.(tsv|tab)$/], ['yaml', /\.ya?ml$/], ['toml', /\.toml$/], ['md', /\.(md|markdown|mdown|mkd)$/]];
/** By the end of its name */
export const formatOf = (name: string): Format | null => ENDS.find(([, end]) => end.test(name.toLowerCase()))?.[0] ?? null;
/** What somebody pasted, as far as it can be told */
export function guess(text: string): Format | null {
  const t = text.trim();
  if (/^[[{]/.test(t) && !/^\[[\w."' -]+\]\s*(#.*)?(\n|$)/.test(t)) return 'json';
  if (/^<[?!\w]/.test(t)) return 'xml';
  const lines = t.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  const each = (by: string) => { const n = lines.map((l) => l.replace(/"(?:[^"]|"")*"/g, '').split(by).length); return n.length > 1 && n[0]! > 1 && n.every((x) => x === n[0]); };
  if (each('\t')) return 'tsv';
  if (lines.some((l) => /^\[\[?[\w."' -]+\]\]?/.test(l)) || (lines.length > 0 && lines.every((l) => /^(#|[\w."'-]+\s*=)/.test(l.trim())))) return 'toml';
  if (lines.some((l) => /^(---|- |[\w"'.-]+:(\s|$))/.test(l)) && !each(',')) return 'yaml';
  if (each(',') || each(';')) return 'csv';
  if (/^("|-?\d|true\b|false\b|null\b)/.test(t) && lines.length === 1) return 'json';
  return /^(#{1,6} |```)/m.test(t) ? 'md' : null;
}
/** What a site sent. Many say of everything that it is plain text, and then its name tells */
export function formatOfPage(type: string, path: string): Format | null {
  if (isJson(type, path)) return 'json';
  if (/^(application|text)\/([\w.-]+\+)?xml$/.test(type) && !/xhtml|svg/.test(type)) return 'xml';
  const said = /^(?:application|text)\/(?:[\w.-]+\+|x-|vnd\.)?(csv|tab-separated-values|yaml|toml|markdown)$/.exec(type)?.[1];
  if (said) return ({ csv: 'csv', 'tab-separated-values': 'tsv', yaml: 'yaml', toml: 'toml', markdown: 'md' } as const)[said as 'csv'];
  const named = type === 'text/plain' ? formatOf(path) : null;
  return named === 'xml' ? null : named;
}

/** A file that a tool of Dockyard can work on, when it is all that a page shows */
export type Shows = 'pdf' | 'image';
export const showsOf = (type: string): Shows | null => (type === 'application/pdf' ? 'pdf' : /^image\/[\w.+-]+$/.test(type) ? 'image' : null);
/** What to call such a file: as the site says, or as its address ends, or else by its title */
export function fileNameOf(url: string, title: string, type: string, told = ''): string {
  const said = /filename\*\s*=\s*UTF-8''([^;\s]+)/i.exec(told)?.[1] ?? /filename\s*=\s*(?:"([^"]+)"|([^;\s]+))/i.exec(told)?.slice(1).find(Boolean);
  const last = url.split(/[?#]/)[0]!.split('/').slice(3).at(-1) ?? '';
  const end = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico' }[type] ?? type.split('/')[1] ?? '';
  const named = [said, last].filter((x): x is string => Boolean(x)).map((x) => decoded(x).split(/[/\\]/).at(-1)!).find((x) => /[^.]\.\w{2,5}$/.test(x) && !/\.(php|aspx?|jsp|cgi|html?)$/i.test(x));
  const name = named?.replace(/\.\w+$/, '') || title.replace(/[/\\:]/g, '-').replace(/\.\w{2,5}( \(.*\))?$/, '').trim() || (type === 'application/pdf' ? 'Document' : 'Picture');
  return `${name.slice(0, 120)}.${end}`;
}

/** The lines of a table in text. Commas are usual, and where a comma stands in numbers it is a semicolon */
export interface Sheet { rows: string[][]; /** What stands between two cells */ by: string; /** Where each row begins and ends in the text */ from: number[]; to: number[] }
export function readCsv(whole: string, tabs = false): Sheet {
  const text = whole.replace(/^\uFEFF/, '');
  const told = /^sep=(.)\r?\n/i.exec(text);
  let by = told?.[1] ?? '\t';
  if (!told && !tabs) {
    // The sign that is there most in the first line, outside of quotes
    const first = /^(?:"(?:[^"]|"")*"|[^"\n])*/.exec(text.replace(/^\s+/, ''))![0].replace(/"(?:[^"]|"")*"/g, '');
    by = [',', ';', '\t', '|'].map((c) => [c, first.split(c).length] as const).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
  const rows: string[][] = [];
  const [from, to]: number[][] = [[], []];
  let row: string[] = [];
  let i = told?.[0].length ?? 0;
  const n = text.length;
  let begin = i;
  while (i < n) {
    let cell = '';
    if (text[i] === '"') {
      for (i++; ; ) {
        const q = text.indexOf('"', i);
        if (q < 0) { cell += text.slice(i); i = n; break; }
        cell += text.slice(i, q);
        i = q + 1;
        if (text[i] !== '"') break;
        cell += '"';
        i++;
      }
    }
    // Up to the next sign. After a quote there is nothing more, or somebody forgot to double one
    let j = i;
    while (j < n && text[j] !== by && text[j] !== '\n' && text[j] !== '\r') j++;
    cell += text.slice(i, j);
    row.push(cell);
    i = j;
    if (text[i] === by) { i++; if (i >= n) row.push(''); else if (text[i] === '\n' || text[i] === '\r') row.push(''); else continue; if (i >= n) break; }
    if (row.length > 1 || row[0]!.trim() || text[begin] === '"') { rows.push(row); from!.push(begin); to!.push(i); }
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    row = [];
    begin = i;
  }
  if (row.length) { rows.push(row); from!.push(begin); to!.push(n); }
  return { rows, by, from: from!, to: to! };
}
/** Whether the first line has the names of the columns, and not something of its own already */
export const namesFirst = (all: string[][]): boolean => all.length > 1 && all[0]!.every((c) => c.trim() && !isNumber(c)) && new Set(all[0]).size === all[0]!.length;
export const isNumber = (t: string) => { NUMBER.lastIndex = 0; return NUMBER.exec(t)?.[0].length === t.length && t !== ''; };
/** The names of the columns. Two of the same name get a number, and none gets lost because a line is longer */
export function columnsOf(all: string[][], names: boolean): string[] {
  const wide = all.reduce((m, r) => Math.max(m, r.length), 0);
  const columns: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < wide; i++) {
    const own = (names && all[0]![i]?.trim()) || `Column ${i + 1}`;
    let name = own;
    for (let k = 2; seen.has(name); k++) name = `${own} (${k})`;
    seen.add(name);
    columns.push(name);
  }
  return columns;
}
/** Each line with its columns by name */
export function fromCsv(all: string[][], names: boolean): Node {
  const columns = columnsOf(all, names);
  const root = node('array', null, null, '', []);
  for (const r of names ? all.slice(1) : all) {
    const me = node('object', root.kids!.length, root, '', []);
    me.kids = r.map((t, i) => node(isNumber(t) ? 'number' : 'string', columns[i]!, me, t));
    root.kids!.push(me);
  }
  return root;
}

/** Something that was read elsewhere, and comes without its ways up */
export interface Bare { kind: Kind; key: Node['key']; text: string; kids?: Bare[] }
export function fromBare(b: Bare, up: Node | null = null): Node {
  const me = node(b.kind, b.key, up, b.text, b.kids ? [] : null);
  if (b.kids) me.kids = b.kids.map((k) => fromBare(k, me));
  return me;
}

/**
 * In a page with the rule `sandbox` nothing answers a click, the tree of its JSON neither. That one rule is taken off,
 * and only from JSON and other text, which have no scripts that it could hold back. XML may have some, so there it stays.
 */
export function unboxed(url: string, headers: Record<string, string[]>): Record<string, string[]> {
  const of = (name: string) => Object.keys(headers).filter((k) => k.toLowerCase() === name);
  const type = headers[of('content-type')[0] ?? '']?.[0] ?? '';
  const nosniff = /nosniff/i.test(headers[of('x-content-type-options')[0] ?? '']?.[0] ?? '');
  const format = formatOfPage(type.split(';')[0]!.trim().toLowerCase(), url.split(/[?#]/)[0]!.toLowerCase());
  if (!format || format === 'xml' || (/^text\/plain/i.test(type) && !nosniff)) return headers;
  return { ...headers, ...Object.fromEntries(of('content-security-policy').map((k) => [k, headers[k]!.map((v) => v.split(',').map((one) => one.split(';').filter((r) => !/^\s*sandbox(\s|$)/i.test(r)).join(';')).join(','))])) };
}
