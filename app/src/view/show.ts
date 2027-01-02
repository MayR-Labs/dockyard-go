// Shows data and Markdown so that one can read them. It draws in a shadow, out of the reach of a page, asks the
// internet for nothing, and doesn't know whether it is in a page or in a window of its own.
import { type Bare, columnsOf, each, FORMATS, type Format, found, fromBare, fromCsv, isNumber, moment, namesFirst, type Node, node, onlyText, openNear, pathOf, readCsv, type Row, rows, type Sheet, short, table, write } from '../shared/data.ts';
import type { Read, Wrong } from './read.ts';

export interface Told { colors: Record<string, string>; dark: boolean; mac: boolean }
/** Where it is shown, and what can be done there */
export interface Host {
  told: Told; name: string; where: string;
  copy(text: string): void;
  onFind(run: () => void): void;
  put(el: HTMLElement): void;
  keep?(format: Format, text: string): void;
  edit?(): void;
  open?(): void;
  link?(url: string): void;
  work?: Work;
}
export type How = 'tree' | 'table' | 'text' | 'page' | 'both';
/** What is chosen: a value in the tree, or a cell. A row counts all of those in the file, also the one with the names */
export interface Spot { how: How; n: Node | null; row: number; col: number; columns: string[]; /** The rows as they are shown */ order: number[]; /** They are all there, in their own order */ whole: boolean; names: boolean }
/** What the window adds where data can also be changed. A page that only shows it has none of this */
export interface Work {
  looks: string;
  /** The text, in an editor */
  text: HTMLElement;
  menus(): HTMLElement[];
  tools(at: Spot): HTMLElement[];
  /** The field that is in the place of a name or a value while somebody types */
  field(part: 'name' | 'value', n: Node | null, row: number, col: number): HTMLElement | null;
  /** The lines were drawn again */
  drawn(): void;
  key(e: KeyboardEvent, at: Spot): boolean;
  start(at: Spot): void;
  went(how: How): void;
  mend(): void;
}
/** What is on the screen, for whoever changes it */
export interface Screen {
  /** There is something new to show */
  renew(raw: string, is: Shown): void;
  choose(n: Node | null, near?: boolean): void;
  cell(row: number, col: number): void;
  draw(): void; go(how: How): void; spot(): Spot; say(text: string): void; focus(): void;
}
export interface Shown { roots?: Node[]; html?: string; wrong?: Wrong; sheet?: Sheet }
export const shownOf = (r: Read): Shown => ('tree' in r ? { roots: [fromBare(r.tree as Bare)] } : 'html' in r ? { html: r.html } : { wrong: r.wrong });

const LINE = 24;
const wideOf = (all: string[][]) => all.reduce((m, r) => Math.max(m, r.length), 0);
const plural = (n: number, what: string) => `${n.toLocaleString()} ${what}${n === 1 ? '' : 's'}`;
const HTML = 'http://www.w3.org/1999/xhtml';
type Props = Record<string, unknown>;
export function h(tag: string, props: Props = {}, ...kids: (HTMLElement | SVGElement | string | null)[]): HTMLElement {
  const el = document.createElementNS(HTML, tag) as HTMLElement;
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k.startsWith('aria-') && v !== undefined) el.setAttribute(k, String(v));
    else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...kids.filter((x) => x !== null));
  return el;
}
/** A button with a small drawing in place of words */
export function glyph(d: string, name: string, run: () => void, more = ''): HTMLElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 18 18', width: '18', height: '18', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.800', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return h('button', { type: 'button', class: `glyph ${more}`, title: name, 'aria-label': name.split(',')[0], onclick: run }, svg);
}
const sizeOf = (n: number) => (n < 1024 ? `${n} bytes` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);

export function show(host_: Host, format: Format, raw: string, is: Shown): Screen {
  const { told, work } = host_;
  let bad = is.wrong ?? null;
  const name = FORMATS[format];
  let sheet_ = format === 'csv' || format === 'tsv' ? (is.sheet ?? readCsv(raw, format === 'tsv')) : null;
  let names = sheet_ ? namesFirst(sheet_.rows) : false;
  let given = is.roots ?? [];
  /** Of a table, the tree is only made when somebody wants it. A cell of a large one would be a lot of work */
  let tree: Node[] | null = null;
  const roots = (): Node[] => (sheet_ ? (tree ??= [fromCsv(sheet_.rows, names)]) : given);
  let how: How = bad ? 'text' : is.html !== undefined ? 'page' : sheet_ ? 'table' : 'tree';
  if (!sheet_) openNear(given);
  let lines: Row[] = [];
  let at: Node | null = given[0] ?? null;
  /** The cell that is chosen: its row in what the table has, and its column */
  let cell_: [number, number] = [0, 0];
  let word = '';
  let hits: Node[] = [];
  /** The cells where they are, in a table of text */
  let places: [number, number][] = [];
  let hit = 0;
  let sort: [string, 1 | -1] | null = null;
  let values = 0;
  const count_ = () => { values = 0; each(given, () => { values++; }); };
  count_();
  const size = () => (sheet_ ? `${plural(Math.max(0, sheet_.rows.length - Number(names)), 'row')}, ${plural(wideOf(sheet_.rows), 'column')}` : is.html !== undefined ? plural(raw.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0, 'word') : `${values.toLocaleString()} ${format === 'xml' ? 'parts' : 'values'}`);
  /** What the table is of: the nearest thing above that can be one */
  const alike = (n: Node) => Boolean(table(n));
  const tableOf = (): Node | null => {
    for (let n = at; n; n = n.up) if (alike(n)) return n;
    let first: Node | null = null;
    each(given, (n) => { first ??= n.kids && alike(n) ? n : null; });
    return first;
  };

  const host = h('div');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(LOOKS + (work?.looks ?? ''));
  root.adoptedStyleSheets = [sheet];
  const say = h('span', { class: 'said', role: 'status' });
  const told_ = (text: string) => { say.textContent = text; setTimeout(() => { if (say.textContent === text) say.textContent = ''; }, 2500); };
  const copy = (text: string, what: string) => { host_.copy(text); told_(`${what} copied`); };
  const button = (text: string, title: string, run: () => void, more: Props = {}) => h('button', { type: 'button', title, onclick: run, ...more }, text);

  /** It has a way of writing of its own, which isn't thrown away */
  const own = format === 'yaml' || format === 'toml';
  const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search', spellcheck: 'false', autocomplete: 'off' }) as HTMLInputElement;
  const count = h('span', { class: 'count', 'aria-live': 'polite' });
  const views = h('div', { class: 'views', role: 'group', 'aria-label': 'How it is shown' });
  const body = h('div', { class: 'body', tabindex: '0', role: how === 'page' ? 'document' : 'tree', 'aria-label': format === 'md' ? 'The page' : 'The data' });
  const foot = h('footer');
  const about = h('span', {});
  const tell = () => { about.textContent = bad && work ? sizeOf(new Blob([raw]).size) : `${size()}, ${sizeOf(new Blob([raw]).size)}`; };
  tell();
  const header = h('header', {},
    h('b', { class: 'kind' }, name), h('span', { class: 'from', title: host_.where }, ...(host_.open ? [h('b', {}, host_.name), ', '] : []), about), say, h('span', { class: 'grow' }),
    h('div', { class: 'find' }, search, count, button('↑', 'The one before, ⇧↵', () => jump(-1), { 'aria-label': 'The one before' }), button('↓', 'The next one, ↵', () => jump(1), { 'aria-label': 'The next one' })),
    views, ...(!work && (bad || !is.roots) ? [] : [...(work ? [glyph('M4 6.500l5 5 5-5M4 2.500h10', 'Open all', () => all(true), 'treeonly'), glyph('M4 11l5-5 5 5M4 15h10', 'Close all', () => all(false), 'treeonly')] : [button('Open all', 'Open everything', () => all(true)), button('Close all', 'Close everything', () => all(false))])]),
    ...(work ? work.menus() : [button('Copy', is.roots && !own ? 'Copy all of it, in neat lines' : 'Copy all of it as it came', () => copy(neat(), format === 'md' ? 'The Markdown' : `The ${name}`)),
    ...(bad || !(sheet_ || own) ? [] : [button('Copy as JSON', 'For a program', () => copy(roots().map((n) => write(n)).join('\n'), 'The JSON'))]),
    ...(host_.edit ? [format === 'md' ? button('Edit', 'In the Markdown editor, as a copy', host_.edit) : button('Data editor', 'Open it in the Data editor, as a copy', host_.edit)] : []),
    ...(host_.keep ? [button('Save', 'Save it in your Downloads', () => host_.keep!(format, raw))] : [])]), ...(host_.open ? [button('Open…', 'Another file', host_.open)] : []));
  const box = h('div', { class: `viewer ${told.dark ? 'dark' : ''}` }, header, body, ...(work ? [h('div', { class: 'write' }, h('slot', { name: 'text' }))] : []), foot);
  for (const [k, v] of Object.entries(told.colors)) box.style.setProperty(`--${k}`, v);
  root.append(box);

  const neat = () => (bad || !is.roots || own || work ? raw : given.map((n) => write(n)).join('\n'));
  const all = (open: boolean) => { each(roots(), (n, d) => { n.open = open || d === 0; }); draw(); };

  // ---------- the tree ----------
  const mark = (text: string): (HTMLElement | string)[] => {
    if (!word) return [text];
    const out: (HTMLElement | string)[] = [];
    const low = text.toLowerCase();
    let from = 0;
    for (let i = low.indexOf(word); i >= 0 && out.length < 40; i = low.indexOf(word, from)) { out.push(text.slice(from, i), h('mark', {}, text.slice(i, i + word.length))); from = i + word.length; }
    return [...out, text.slice(from)];
  };
  const LONG = 400;
  const value = (n: Node): HTMLElement => {
    const cut = n.text.length > LONG ? `${n.text.slice(0, LONG)}…` : n.text;
    const words = n.kind === 'string' ? JSON.stringify(cut).slice(1, -1) : cut.replace(/\s+/g, ' ');
    const link = n.kind !== 'comment' && /^https?:\/\/\S+$/.test(n.text) ? n.text : null;
    const inside = link ? h('a', { href: link, target: '_blank', rel: 'noreferrer' }, ...mark(words)) : h('span', {}, ...mark(words));
    const q = n.kind === 'string' ? '"' : '';
    const el = h('span', { class: n.kind }, q, inside, q);
    if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(n.text)) { const dot = h('i', { class: 'swatch' }); dot.style.background = n.text; el.prepend(dot); }
    return el;
  };
  const xmlHead = (n: Node, closed: string) => h('span', {}, h('span', { class: 'mark' }, '<'), h('span', { class: 'name' }, ...mark(String(n.key))), ...n.attrs!.flatMap(([k, v]) => [' ', h('span', { class: 'attr' }, ...mark(k)), h('span', { class: 'mark' }, '='), h('span', { class: 'string' }, '"', ...mark(v.length > LONG ? `${v.slice(0, LONG)}…` : v), '"')]), h('span', { class: 'mark' }, closed));
  const named = (el: HTMLElement, n: Node, sign: (t: string) => HTMLElement) => { if (n.key !== null) el.append(work?.field('name', n, -1, -1) ?? h('span', { class: typeof n.key === 'number' ? 'place' : 'key' }, ...mark(String(n.key))), sign(': ')); };
  const lineOf = (r: Row, i: number): HTMLElement => {
    const { n, depth, end } = r;
    const many = n.kids?.length ?? 0;
    const opens = many > 0 && onlyText(n) === null && !end;
    const el = h('div', { class: `line ${n === at && !end ? 'at' : ''} ${hits[hit] === n && !end ? 'hit' : ''}`, 'data-i': i, role: end ? 'presentation' : 'treeitem', 'aria-level': depth + 1, 'aria-expanded': opens ? n.open : undefined, 'aria-selected': end ? undefined : n === at });
    el.style.top = `${i * LINE}px`;
    el.style.paddingLeft = `${12 + depth * 18}px`;
    for (let d = 0; d < Math.min(depth, 40); d++) { const g = h('i', { class: 'guide' }); g.style.left = `${20 + d * 18}px`; el.append(g); }
    el.append(opens ? h('span', { class: `arrow ${n.open ? 'open' : ''}` }) : h('span', { class: 'noarrow' }));
    const sign = (t: string) => h('span', { class: 'mark' }, t);
    if (n.kind === 'object' || n.kind === 'array') {
      const [a, b] = n.kind === 'array' ? '[]' : '{}';
      if (end) return el.append(sign(b!)), el;
      named(el, n, sign);
      if (!many) el.append(sign(`${a}${b}`));
      else if (n.open) el.append(sign(a!), h('span', { class: 'many' }, `${many.toLocaleString()} ${n.kind === 'array' ? (many === 1 ? 'item' : 'items') : many === 1 ? 'key' : 'keys'}`));
      else el.append(sign(`${a} `), h('span', { class: 'peek' }, n.kids!.slice(0, 6).map((k) => (n.kind === 'object' ? (k.kids ? String(k.key) : `${k.key}: ${k.text.slice(0, 30)}`) : k.kids ? short(k) : k.text.slice(0, 30))).join(', ') + (many > 6 ? ', …' : '')), sign(` ${b}`), h('span', { class: 'many' }, many.toLocaleString()));
    } else if (n.kind === 'element') {
      const only = onlyText(n);
      if (end) el.append(sign('</'), h('span', { class: 'name' }, String(n.key)), sign('>'));
      else if (only !== null) el.append(xmlHead(n, '>'), value(n.kids![0]!), sign('</'), h('span', { class: 'name' }, String(n.key)), sign('>'));
      else { el.append(xmlHead(n, many ? '>' : '/>')); if (many && !n.open) el.append(h('span', { class: 'peek' }, ' … '), h('span', { class: 'many' }, many.toLocaleString())); }
    } else if (n.kind === 'instruction') el.append(sign(`<?${n.key} ${n.text}?>`));
    else {
      named(el, n, sign);
      const typing = work?.field('value', n, -1, -1);
      if (typing) return el.append(typing), el;
      el.append(n.kind === 'comment' ? h('span', { class: 'comment' }, `<!-- ${n.text.replace(/\s+/g, ' ').slice(0, LONG)} -->`) : value(n));
      const when = moment(n);
      if (when) el.append(h('span', { class: 'many' }, when.toLocaleString()));
    }
    return el;
  };

  // Only the lines that can be seen are there, so a file of a million lines is as quick as a small one
  const space = h('div', { class: 'space' });
  let first = -1;
  let last = -1;
  const paint = (again = false) => {
    if (how === 'table') return paintGrid?.(again);
    if (how !== 'tree') return;
    const a = Math.max(0, Math.floor(body.scrollTop / LINE) - 8);
    const b = Math.min(lines.length, Math.ceil((body.scrollTop + body.clientHeight) / LINE) + 8);
    if (!again && a === first && b === last) return;
    [first, last] = [a, b];
    space.replaceChildren(...lines.slice(a, b).map((r, i) => lineOf(r, a + i)));
    work?.drawn();
  };
  const see = (n: Node) => {
    for (let u = n.up; u; u = u.up) u.open = true;
    lines = rows(roots());
    space.style.height = `${lines.length * LINE}px`;
    const y = lines.findIndex((r) => r.n === n && !r.end) * LINE;
    if (y < 0) return;
    if (y < body.scrollTop + LINE || y > body.scrollTop + body.clientHeight - LINE * 2) body.scrollTop = y - body.clientHeight / 2;
  };

  // ---------- the other two ----------
  const HIGH = 30;
  const order_ = new Intl.Collator(undefined, { numeric: true });
  let paintGrid: ((again: boolean) => void) | null = null;
  const text = (x: Node | undefined) => short(x);
  /** What can be said of all of a column */
  const sums = (all: (Node | undefined)[]): string => {
    const there = all.filter((x): x is Node => x !== undefined && text(x) !== '');
    const numbers = there.filter((x) => x.kind === 'number').map((x) => Number(x.text));
    const say = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const out = [`${new Set(there.map(text)).size.toLocaleString()} different`];
    if (all.length > there.length) out.push(`${(all.length - there.length).toLocaleString()} empty`);
    if (numbers.length && numbers.length === there.length) { const sum = numbers.reduce((a, b) => a + b, 0); out.unshift(`sum ${say(sum)}`, `average ${say(sum / numbers.length)}`, `${say(numbers.reduce((a, b) => Math.min(a, b)))} to ${say(numbers.reduce((a, b) => Math.max(a, b)))}`); }
    return out.join(', ');
  };
  /** What a table is made of. A file may have a million rows, so a cell is only made when somebody looks at it */
  interface Cells { of: Node | null; columns: string[]; many: number; at(r: number, c: number): Node | undefined }
  const cells = (): Cells | null => {
    if (sheet_) {
      const { rows: all } = sheet_;
      const first = Number(names);
      if (all.length <= first && !(work && all.length)) return null;
      const columns = columnsOf(all, names);
      const top = node('array', null, null, '', []);
      const row = (r: number) => node('object', r, top);
      return { of: null, columns, many: all.length - first, at: (r, c) => { const t = all[r + first]?.[c]; return t === undefined ? undefined : node(isNumber(t) ? 'number' : 'string', columns[c]!, row(r), t); } };
    }
    const n = tableOf();
    const t = n && table(n);
    return n && t ? { of: n, columns: t.columns, many: t.rows.length, at: (r, c) => t.rows[r]?.[c] } : null;
  };
  let now: { t: Cells; seen: number[]; wide: number[]; numbered: number } | null = null;
  const grid = (): HTMLElement => {
    paintGrid = null;
    now = null;
    const t = cells();
    if (!t) return h('p', { class: 'none' }, sheet_ ? 'There is nothing in it.' : 'A list of things that are alike can be a table. There is none in here.');
    const by = sort ? t.columns.indexOf(sort[0]) : -1;
    const every = Array.from({ length: t.many }, (_, i) => i);
    if (by >= 0) {
      const keys = every.map((r) => { const x = t.at(r, by); return [text(x), x?.kind === 'number' ? Number(x.text) : null] as const; });
      every.sort((a, b) => { const [x, y] = [keys[a]!, keys[b]!]; return sort![1] * (x[1] !== null && y[1] !== null ? x[1] - y[1] : order_.compare(x[0], y[0])); });
    }
    const seen = word ? every.filter((r) => t.columns.some((_, c) => text(t.at(r, c)).toLowerCase().includes(word))) : every;
    // As wide as what is in it, of what one sees first
    const wide = t.columns.map((c, i) => Math.round(Math.min(46, Math.max(5, c.length + 3, ...seen.slice(0, 200).map((r) => text(t.at(r, i)).length))) * 7.9 + 24));
    const numbered = String(t.many).length * 9 + 26;
    now = { t, seen, wide, numbered };
    const first = sheet_ ? Number(names) : 0;
    const cell = (c: Node | undefined, r: number, i: number): HTMLElement => {
      const typing = work?.field('value', c ?? null, sheet_ ? r + first : -1, i);
      if (typing) return h('td', { class: 'typing' }, typing);
      const link = c && /^https?:\/\/\S+$/.test(text(c));
      const el = h('td', { class: `${c?.kind ?? 'gone'} ${r === cell_[0] && i === cell_[1] ? 'at' : ''}`, title: c && text(c).length > 44 ? text(c).slice(0, 1000) : undefined, onclick: () => pick(r, i), ondblclick: () => { pick(r, i); if (work) work.start(spot()); else if (c && !sheet_) { at = c; how = 'tree'; see(at); draw(); } } },
        ...(!c ? [] : link ? [h('a', { href: text(c), target: '_blank', rel: 'noreferrer' }, ...mark(text(c).slice(0, 300)))] : mark(text(c).slice(0, 300))));
      return el;
    };
    const rowsHere = h('tbody');
    const gap = (many: number) => { const x = h('tr', { 'aria-hidden': 'true', class: 'gap' }, h('td', { colspan: t.columns.length + 1 })); x.style.height = `${many * HIGH}px`; return x; };
    const grid_ = h('table', { 'aria-rowcount': seen.length + 1 }, h('colgroup', {}, ...[numbered, ...wide].map((w) => h('col', { style: `width:${w}px` }))),
      h('thead', {}, h('tr', {}, h('th', { class: 'no' }), ...t.columns.map((c, i) => { const typing = sheet_ && names ? work?.field('value', null, 0, i) : null; return typing ? h('th', { class: 'typing' }, typing) : h('th', { 'aria-sort': sort?.[0] === c ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined }, button(`${c}${sort?.[0] === c ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}`, `Sort by ${c}`, () => { sort = sort?.[0] !== c ? [c, 1] : sort[1] === 1 ? [c, -1] : null; draw(); })); }))), rowsHere);
    grid_.style.width = `${numbered + wide.reduce((a, b) => a + b, 0)}px`;
    let [from, to] = [-1, -1];
    paintGrid = (again) => {
      const top = body.scrollTop - grid_.offsetTop;
      const a = Math.max(0, Math.min(seen.length, Math.floor(top / HIGH) - 12));
      const b = Math.min(seen.length, Math.ceil((top + body.clientHeight) / HIGH) + 12);
      if (!again && a === from && b === to) return;
      [from, to] = [a, b];
      rowsHere.replaceChildren(gap(a), ...seen.slice(a, b).map((r, i) => h('tr', { 'aria-rowindex': a + i + 2 }, h('td', { class: 'no' }, String(r + 1)), ...t.columns.map((_, c) => cell(t.at(r, c), r, c)))), gap(seen.length - b));
      work?.drawn();
    };
    const quoted = (c: string) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
    return h('div', {}, h('p', { class: 'of' }, t.of ? h('b', {}, pathOf(t.of) || (format === 'xml' ? String(t.of.key) : 'The list')) : null, `${seen.length.toLocaleString()} of ${plural(t.many, 'row')}`, sort && by >= 0 ? h('span', {}, `${sort[0]}: ${sums(seen.map((r) => t.at(r, by)))}`) : null,
      sheet_ ? h('label', {}, h('input', { type: 'checkbox', checked: names, onchange: () => { names = !names; tree = null; cell_ = [0, 0]; sort = null; tell(); draw(); } }), 'The first row has the names') : null,
      button('Copy as CSV', 'For a spreadsheet, in this order', () => copy([t.columns, ...seen.map((r) => t.columns.map((_, c) => text(t.at(r, c))))].map((r) => r.map(quoted).join(',')).join('\n'), 'The table'))), grid_);
  };
  /** A cell is chosen, and it is in sight */
  const pick = (r: number, c: number, near = false) => {
    cell_ = [r, c];
    at = now?.t.at(r, c) ?? null;
    if (near && now) {
      const y = now.seen.indexOf(r);
      const head = (body.querySelector('thead')?.parentElement?.offsetTop ?? 0) + HIGH + 4;
      const top = head + y * HIGH;
      if (y >= 0 && top - head < body.scrollTop) body.scrollTop = Math.max(0, top - head); else if (y >= 0 && top + HIGH * 2 > body.scrollTop + body.clientHeight) body.scrollTop = top + HIGH * 2 - body.clientHeight;
      const x = now.numbered + now.wide.slice(0, c).reduce((a, b) => a + b, 0);
      if (x - now.numbered < body.scrollLeft) body.scrollLeft = x - now.numbered; else if (x + now.wide[c]! > body.scrollLeft + body.clientWidth) body.scrollLeft = x + now.wide[c]! - body.clientWidth;
    }
    paint(true);
    footer();
  };
  const spot = (): Spot => ({ how, n: at, row: sheet_ ? cell_[0] + Number(names) : cell_[0], col: cell_[1], columns: now?.t.columns ?? [], order: now?.seen ?? [], whole: !word && !sort, names });
  /** Markdown, as it is meant to look. It was cleaned of everything that could do something */
  const pageOf = (): HTMLElement => {
    const el = h('article', { class: 'md' });
    const made = new DOMParser().parseFromString(is.html!, 'text/html');
    el.append(...[...made.body.childNodes].map((x) => document.importNode(x, true)) as HTMLElement[]);
    let left = 2000;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const found_: Text[] = [];
    if (word) while (walk.nextNode()) if (walk.currentNode.nodeValue!.toLowerCase().includes(word) && !walk.currentNode.parentElement!.closest('math')) found_.push(walk.currentNode as Text);
    for (const x of found_) if (left-- > 0) x.replaceWith(...mark(x.nodeValue!));
    el.addEventListener('click', (e) => {
      const to = (e.target as Element).closest('a')?.getAttribute('href');
      if (!to?.startsWith('#')) return;
      e.preventDefault();
      el.querySelector(`[id="${CSS.escape(to.slice(1))}"]`)?.scrollIntoView({ block: 'start' });
    });
    return el;
  };
  const plain = (): HTMLElement => {
    const wrong = bad;
    if (!wrong) return h('pre', {}, raw);
    if (!wrong.line) return h('div', {}, h('div', { class: 'wrong', role: 'alert' }, h('b', {}, `This ${name} can only be shown as it came`), h('span', {}, wrong.message)), h('pre', {}, raw));
    const all_ = raw.split('\n');
    const near = all_.slice(Math.max(0, wrong.line - 6), wrong.line + 5);
    return h('div', {}, h('div', { class: 'wrong', role: 'alert' }, h('b', {}, `This isn’t valid ${name}. Line ${wrong.line}, column ${wrong.column}`), h('span', {}, wrong.message)),
      work ? button(`Go to line ${wrong.line}`, 'Mend it in the text', () => { go('text'); work.mend(); }, { class: 'go' }) : null, h('div', { class: 'near' }, ...near.map((l, i) => { const no = Math.max(0, wrong.line - 6) + i + 1; const from = no === wrong.line ? Math.max(0, wrong.column - 90) : 0; return h('div', { class: no === wrong.line ? 'here' : '' }, h('i', {}, String(no)), l.slice(from, from + 300), no === wrong.line ? h('em', { style: `left:${wrong.column - from - 1}ch` }) : null); })), work ? null : h('pre', {}, raw));
  };

  /** Markdown beside how it looks. Each scrolls, and takes the other along */
  const both = (): HTMLElement => {
    const sides = [h('div', { class: 'side', tabindex: '0', role: 'region', 'aria-label': 'The source' }, plain()), h('div', { class: 'side', tabindex: '0', role: 'region', 'aria-label': 'The preview' }, pageOf())];
    let led: HTMLElement | null = null;
    sides.forEach((me, i) => me.addEventListener('scroll', () => {
      if (led === me) { led = null; return; } // it was moved by the other one
      const it = sides[1 - i]!;
      const far = (x: HTMLElement) => x.scrollHeight - x.clientHeight;
      const to = Math.round(far(me) > 0 ? (me.scrollTop / far(me)) * far(it) : 0);
      if (Math.abs(it.scrollTop - to) < 1) return;
      led = it;
      it.scrollTop = to;
    }));
    return h('div', { class: 'both' }, ...sides);
  };

  const go = (to: How) => {
    if (how === to) return;
    how = to;
    draw();
    if (how === 'tree' && at && !sheet_ && !bad) { see(at); paint(true); }
    if (how !== 'text' || !work) body.focus({ preventScroll: true });
    work?.went(how);
  };
  const ways: readonly How[] = is.html !== undefined ? ['page', 'text', 'both'] : sheet_ ? ['table', 'tree', 'text'] : ['tree', 'table', 'text'];
  const draw = () => {
    const held = views.contains(root.activeElement) ? how : null;
    views.replaceChildren(...(bad && !work ? [] : ways.map((x) => button({ page: 'Preview', tree: 'Tree', table: 'Table', text: is.html !== undefined ? 'Source' : work ? 'Text' : 'As it came', both: 'Both' }[x], '', () => go(x), { 'aria-pressed': how === x }))));
    if (held) views.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    box.dataset.how = bad && how !== 'text' ? 'bad' : how;
    if (bad && how !== 'text') body.replaceChildren(plain());
    else if (how === 'tree') { lines = rows(roots()); space.style.height = `${lines.length * LINE}px`; if (body.firstChild !== space) body.replaceChildren(space); paint(true); } else if (how === 'table') {
      const [x, y] = [body.scrollLeft, body.scrollTop];
      body.replaceChildren(grid());
      if (now) cell_ = [Math.min(cell_[0], Math.max(0, now.t.many - 1)), Math.min(cell_[1], Math.max(0, now.t.columns.length - 1))];
      if (now && !at) at = now.t.at(...cell_) ?? null;
      [body.scrollLeft, body.scrollTop] = [x, y];
      paint(true);
    } else if (work && how === 'text') body.replaceChildren(); else { body.replaceChildren(how === 'page' ? pageOf() : how === 'both' ? both() : plain()); if (word && (how === 'page' || how === 'both')) toMark(0); }
    footer();
  };
  const footer = () => {
    if (bad || !['tree', 'table'].includes(how)) { foot.replaceChildren(); return; }
    const n = how === 'table' && (!at || at.kids) && !sheet_ ? null : at;
    const long = n && !n.kids && n.text.length > 80;
    const path = n ? pathOf(n) : '';
    // A large value is only written out when somebody wants it
    const value_ = () => (!n ? '' : n.kids && onlyText(n) === null ? write(n) : n.kids ? onlyText(n)! : n.text);
    const tools = work?.tools(spot()) ?? [];
    // Whoever goes by keyboard stays on the button, or goes back to what it was about
    const held = foot.contains(root.activeElement) ? (root.activeElement!.getAttribute('aria-label') ?? root.activeElement!.textContent) : null;
    foot.replaceChildren(...(n ? [h('code', { title: path }, path || (format === 'xml' ? '/' : 'Everything')), ...(long ? [h('div', { class: 'whole' }, n.text)] : [])] : []), ...(n || tools.length ? [h('span', { class: 'grow' })] : []), ...tools, ...(n && path ? [button('Copy path', 'Where it is', () => copy(path, 'The path'))] : []), ...(n ? [button('Copy value', 'What it is', () => copy(value_(), 'The value'))] : []));
    if (held !== null) ([...foot.querySelectorAll<HTMLElement>('button:not([disabled]), select')].find((x) => (x.getAttribute('aria-label') ?? x.textContent) === held) ?? body).focus({ preventScroll: true });
  };
  /** The marks on a page of Markdown */
  const toMark = (i: number) => { const all = [...body.querySelectorAll('mark')]; hit = all.length ? (i + all.length) % all.length : 0; all[hit]?.classList.add('now'); all[hit]?.scrollIntoView({ block: 'center' }); count.textContent = `${all.length ? hit + 1 : 0} of ${all.length.toLocaleString()}`; };
  const look = () => {
    word = search.value.trim().toLowerCase();
    if (is.html !== undefined) { if (!word) count.textContent = ''; else if (how !== 'both') how = 'page'; draw(); return; }
    hits = [];
    places = [];
    if (word && sheet_ && how === 'table') {
      const first = Number(names);
      for (let r = first; r < sheet_.rows.length && hits.length < 5000; r++) sheet_.rows[r]!.forEach((t, c) => { if (t.toLowerCase().includes(word)) { places.push([r - first, c]); hits.push(node('string', null, null, t)); } });
    } else if (word && !bad && how !== 'text') each(roots(), (n) => { if (hits.length < 5000 && found(n, word)) hits.push(n); });
    hit = 0;
    count.textContent = word ? `${hits.length ? 1 : 0} of ${hits.length.toLocaleString()}` : '';
    if (hits[0] && !places.length) at = hits[0];
    if (places[0]) { cell_ = places[0]; at = null; }
    draw();
    if (hits[0] && how === 'tree') { see(hits[0]); paint(true); }
  };
  const jump = (by: number) => {
    if (how === 'page' || how === 'both') { body.querySelector('mark.now')?.classList.remove('now'); toMark(hit + by); return; }
    if (!hits.length) return;
    hit = (hit + by + hits.length) % hits.length;
    count.textContent = `${hit + 1} of ${hits.length.toLocaleString()}`;
    if (places.length && how === 'table') { pick(...places[hit]!, true); return; }
    at = hits[hit]!;
    how = 'tree';
    see(at);
    draw();
  };
  let soon: ReturnType<typeof setTimeout> | undefined;
  search.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(look, 120); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(soon); if (search.value.trim().toLowerCase() !== word) look(); else jump(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { search.value = ''; look(); body.focus(); } });
  body.addEventListener('scroll', () => paint());
  new ResizeObserver(() => paint(true)).observe(body);
  body.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.line');
    if (!el || (e.target as Element).closest('a')) return;
    const r = lines[Number(el.dataset.i)];
    if (!r) return;
    if ((e.target as Element).closest('input, textarea')) return;
    const again = at === r.n;
    at = r.n;
    const click = e as MouseEvent;
    if (work && click.detail === 2 && !r.n.kids) { work.start(spot()); return; }
    // The arrow opens it, and so does a second click on the line. With Alt, everything in it goes along
    if (r.n.kids?.length && onlyText(r.n) === null && !r.end && ((e.target as Element).closest('.arrow') || again) && !getSelection()?.toString()) { const open = !r.n.open; if (click.altKey) each([r.n], (n) => { n.open = open; }); r.n.open = open; }
    draw();
  });
  // Undo and the like also work from a button below
  if (work) foot.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && !bad && work.key(e, spot())) e.preventDefault(); });
  body.addEventListener('keydown', (e) => {
    if ((e.target as Element).closest('input, textarea, select')) return;
    if (work && ['tree', 'table'].includes(how) && !bad && work.key(e, spot())) { e.preventDefault(); return; }
    if (how === 'table' && now && e.target === body && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const y = now.seen.indexOf(cell_[0]);
      const far = Math.max(1, Math.floor(body.clientHeight / HIGH) - 3);
      const to: Record<string, [number, number]> = { ArrowDown: [y + 1, cell_[1]], ArrowUp: [y - 1, cell_[1]], ArrowLeft: [y, cell_[1] - 1], ArrowRight: [y, cell_[1] + 1], PageDown: [y + far, cell_[1]], PageUp: [y - far, cell_[1]], Home: [y, 0], End: [y, now.t.columns.length - 1] };
      const next = to[e.key];
      if (!next || !now.seen.length) return;
      e.preventDefault();
      pick(now.seen[Math.max(0, Math.min(now.seen.length - 1, next[0]))]!, Math.max(0, Math.min(now.t.columns.length - 1, next[1])), true);
      return;
    }
    if (how !== 'tree' || !at || e.metaKey || e.ctrlKey) return;
    const i = lines.findIndex((r) => r.n === at && !r.end);
    const go = (n: Node | null | undefined) => { if (n) { at = n; see(n); } draw(); };
    const next = (by: number) => { for (let j = i + by; lines[j]; j += by) if (!lines[j]!.end) return lines[j]!.n; return null; };
    const does: Record<string, () => void> = {
      ArrowDown: () => go(next(1)), ArrowUp: () => go(next(-1)), Home: () => go(lines[0]?.n), End: () => go(lines.findLast((r) => !r.end)?.n),
      ArrowRight: () => { if (at!.kids?.length && !at!.open) { at!.open = true; draw(); } else go(next(1)); }, ArrowLeft: () => { if (at!.kids?.length && at!.open && onlyText(at!) === null) { at!.open = false; draw(); } else go(at!.up); },
    };
    if (does[e.key]) { e.preventDefault(); does[e.key]!(); }
  });
  host_.onFind(() => { search.focus(); search.select(); });

  // On paper all of it is there, not only the lines that can be seen
  const paper = h(is.html === undefined ? 'pre' : 'div', { class: 'paper' });
  window.addEventListener('beforeprint', () => { if (!host.isConnected) return; if (is.html !== undefined) paper.replaceChildren(pageOf()); else paper.textContent = neat(); box.append(paper); });
  window.addEventListener('afterprint', () => paper.remove());

  if (host_.link) root.addEventListener('click', (e) => { const a = (e.target as Element).closest('a'); const to = a?.getAttribute('href'); if (!to || to.startsWith('#')) return; e.preventDefault(); host_.link!(to); });
  // Its place is there from the beginning, and only hidden. Chromium 150 crashes if a slot is put in later
  if (work) { work.text.slot = 'text'; host.append(work.text); }
  host_.put(host);
  draw();
  if (at && how === 'tree') see(at);
  if (how !== 'text' || !work) body.focus({ preventScroll: true });
  work?.went(how);
  return {
    renew(raw_, is_) {
      [raw, is, bad] = [raw_, is_, is_.wrong ?? null];
      if (!bad) { if (sheet_) sheet_ = is.sheet ?? sheet_; else given = is.roots ?? []; tree = null; count_(); at = sheet_ ? null : (given[0] ?? null); if (word) { hits = []; places = []; count.textContent = ''; } }
      tell();
      draw();
    },
    choose(n, near = true) { at = n; if (n && near && how === 'tree') see(n); draw(); },
    cell(row, col) { cell_ = [row - (sheet_ ? Number(names) : 0), col]; at = null; draw(); pick(...cell_, true); },
    draw, go, spot, say: told_, focus: () => body.focus({ preventScroll: true }),
  };
}

const LOOKS = `
:host { all: initial; }
.viewer { --head: color-mix(in srgb, var(--ink) 7%, var(--surface)); --string: #1b7a45; --number: #1254c4; --bool: #a34d00; --null: #69757c; --name: #8b2a7c; --attr: #1254c4; position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--surface); color: var(--ink); font: 14px/1.45 system-ui, sans-serif; }
.viewer.dark { --string: #7fd8a4; --number: #8ab8ff; --bool: #ffb870; --null: #9aa7af; --name: #f0a3e2; --attr: #8ab8ff; color-scheme: dark; }
header { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; padding: 8px 14px; border-bottom: 1px solid var(--line); }
.kind { padding: 2px 9px; border-radius: 8px; background: var(--fill); color: #fff; font-size: 12px; letter-spacing: .03em; }
.from, .said, .count, .many { color: var(--ink2); font-size: 13px; }
.said { color: var(--accentInk); font-weight: 600; }
.grow { flex: 1; }
button { min-height: 32px; padding: 0 11px; border: 0; border-radius: 9px; background: none; color: inherit; font: 600 13px system-ui, sans-serif; cursor: pointer; white-space: nowrap; }
button:hover { background: var(--soft); }
:focus-visible { outline: 3px solid #ffd91c; outline-offset: 1px; }
.body:focus-visible { outline: none; }
.find { display: flex; align-items: center; gap: 2px; }
.find button { padding: 0 8px; }
.count { min-width: 56px; padding: 0 6px; font-variant-numeric: tabular-nums; }
input { width: 190px; height: 32px; padding: 0 10px; border: 1.5px solid var(--line2); border-radius: 9px; background: none; color: inherit; font: 13px system-ui, sans-serif; box-sizing: border-box; }
.views { display: flex; padding: 2px; border-radius: 11px; background: var(--soft); }
.views button { min-height: 28px; }
.views button[aria-pressed=true] { background: var(--surface); box-shadow: 0 1px 3px rgba(4, 10, 16, .22); }
.body { position: relative; flex: 1; min-height: 0; overflow: auto; }
.space { position: relative; min-width: 100%; font: 13px/${LINE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.line { position: absolute; left: 0; min-width: 100%; box-sizing: border-box; height: ${LINE}px; padding-right: 20px; white-space: pre; cursor: default; }
.line:hover { background: var(--soft); }
.line.at { background: color-mix(in srgb, var(--fill) 16%, transparent); }
.line.hit { box-shadow: inset 3px 0 0 #ffd91c; }
.guide { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--line); }
.arrow, .noarrow { display: inline-block; width: 18px; }
.arrow { cursor: pointer; }
.arrow::before { content: ''; display: inline-block; margin-left: 4px; border: 4.5px solid transparent; border-left: 6.5px solid var(--ink2); border-right: 0; transition: transform .12s; }
.arrow.open::before { transform: rotate(90deg); }
.key, .name { color: var(--name); font-weight: 600; }
.place, .mark, .peek, .comment { color: var(--ink2); }
.many { margin-left: 10px; font-family: system-ui, sans-serif; font-size: 12px; }
.string { color: var(--string); } .number { color: var(--number); } .bool { color: var(--bool); } .null, td.gone { color: var(--null); } .attr { color: var(--attr); }
.swatch { display: inline-block; width: 12px; height: 12px; margin: 0 6px 0 0; border-radius: 4px; box-shadow: 0 0 0 1px var(--line2); vertical-align: -1px; }
a { color: inherit; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); text-underline-offset: 2px; }
mark { background: #ffd91c; color: #17242c; border-radius: 2px; }
footer { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 2px 8px; min-height: 40px; padding: 2px 10px 2px 16px; border-top: 1px solid var(--line); }
footer:empty { display: none; }
footer code { flex: 0 1 auto; min-width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 600 12.5px ui-monospace, Menlo, Consolas, monospace; }
.whole { flex: 1 1 40%; max-height: 120px; margin: 8px 0; padding: 0 10px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: 12.5px/1.5 ui-monospace, Menlo, Consolas, monospace; user-select: text; }
pre { margin: 0; padding: 14px 18px; white-space: pre-wrap; overflow-wrap: anywhere; font: 13px/1.6 ui-monospace, Menlo, Consolas, monospace; tab-size: 2; }
.both { display: grid; grid-template-columns: 1fr 1fr; height: 100%; } .side { min-width: 0; min-height: 0; overflow: auto; } .side + .side { border-left: 1px solid var(--line); } .side:focus-visible { outline-offset: -3px; }
@media (max-width: 760px) { .both { grid-template: 1fr 1fr / 1fr; } .side + .side { border-left: 0; border-top: 1px solid var(--line); } }
.none { padding: 40px; text-align: center; color: var(--ink2); }
.of { position: sticky; left: 0; display: flex; align-items: center; gap: 10px; margin: 0; padding: 6px 16px; color: var(--ink2); width: max-content; }
.of b { color: var(--ink); }
[data-how=table] table { table-layout: fixed; border-collapse: separate; border-spacing: 0; font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; }
th { position: sticky; top: 0; z-index: 1; padding: 0; overflow: hidden; background: var(--head); border-bottom: 1px solid var(--line2); text-align: left; }
th button { width: 100%; border-radius: 0; text-align: left; }
td { box-sizing: border-box; height: 30px; padding: 0 11px; border-bottom: 1px solid var(--line); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; user-select: text; }
tbody tr:hover { background: var(--soft); }
.gap td { height: auto; padding: 0; border: 0; } .gap:hover { background: none; }
td.number { text-align: right; } td.at { background: color-mix(in srgb, var(--fill) 26%, transparent); }
th.no, td.no { position: sticky; left: 0; text-align: right; color: var(--ink2); background: var(--head); border-right: 1px solid var(--line); user-select: none; } th.no { z-index: 2; }
.of label { display: flex; align-items: center; gap: 6px; } .of input { width: 15px; height: 15px; accent-color: var(--fill); }
mark.now { background: #ff9f1c; }
.md { max-width: 820px; margin: 0 auto; padding: 28px 34px 80px; font: 16px/1.65 system-ui, sans-serif; overflow-wrap: break-word; user-select: text; }
.md > :first-child { margin-top: 0; } .md h1, .md h2, .md h3, .md h4, .md h5, .md h6 { margin: 1.5em 0 .5em; line-height: 1.25; text-wrap: balance; } .md h1 { font-size: 2em; } .md h2 { font-size: 1.5em; } .md h3 { font-size: 1.22em; } .md h4, .md h5, .md h6 { font-size: 1em; }
.md h1, .md h2 { padding-bottom: .25em; border-bottom: 1px solid var(--line); } .md p, .md ul, .md ol, .md table, .md blockquote, .md .callout { margin: 0 0 1em; } .md li > p { margin: .4em 0; } .md ul, .md ol { padding-left: 1.7em; }
.md a { color: var(--accentInk); } .md img { max-width: 100%; height: auto; } .md hr { margin: 2em 0; border: 0; border-top: 1px solid var(--line2); }
.md code { padding: .15em .4em; border-radius: 6px; background: var(--soft); font: .87em ui-monospace, Menlo, Consolas, monospace; } .md pre { margin: 0 0 1em; padding: 14px 16px; overflow-x: auto; white-space: pre; border-radius: 12px; background: var(--soft); } .md pre code { padding: 0; background: none; font-size: 13px; line-height: 1.6; }
.md table { display: block; max-width: 100%; width: max-content; overflow-x: auto; border-collapse: collapse; } .md th { position: static; } .md th, .md td { height: auto; padding: 7px 13px; border: 1px solid var(--line2); white-space: normal; text-align: start; } .md [align=right] { text-align: right; } .md [align=center] { text-align: center; }
.md blockquote { padding: 0 1em; border-left: 4px solid var(--line2); color: var(--ink2); } .md .callout { padding: 12px 16px; border-left: 4px solid var(--c); border-radius: 0 12px 12px 0; background: color-mix(in srgb, var(--c) 10%, transparent); } .md .callout > :last-child { margin-bottom: 0; } .md .callout-title { margin-bottom: .3em; font-weight: 700; }
.callout-note { --c: #2f6fdc; } .callout-tip { --c: #1b8a50; } .callout-important { --c: #8250df; } .callout-warning { --c: #bf7a00; } .callout-caution { --c: #cf3030; }
.md input[type=checkbox] { width: auto; height: auto; margin: 0 .5em 0 -1.4em; } .md li:has(> input[type=checkbox]) { list-style: none; } .md .page-break { border-top: 1px dashed var(--line2); }
.hljs-comment, .hljs-quote { color: var(--ink2); } .hljs-keyword, .hljs-selector-tag, .hljs-literal, .hljs-type { color: var(--name); } .hljs-string, .hljs-regexp, .hljs-addition { color: var(--string); } .hljs-number, .hljs-title, .hljs-attr, .hljs-attribute, .hljs-built_in { color: var(--number); } .hljs-deletion { color: var(--danger); }
.wrong { display: grid; gap: 4px; margin: 18px; padding: 16px 20px; border-radius: 14px; background: color-mix(in srgb, var(--danger) 13%, var(--surface)); }
.near { margin: 0 18px 10px; padding: 10px 0; border-radius: 14px; background: var(--soft); overflow: hidden; font: 13px/1.7 ui-monospace, Menlo, Consolas, monospace; }
.near div { position: relative; padding-left: 64px; white-space: pre; }
.near .here { background: color-mix(in srgb, var(--danger) 18%, transparent); }
.near i { position: absolute; left: 0; width: 48px; text-align: right; font-style: normal; color: var(--ink2); }
.near em { position: absolute; top: 0; bottom: 0; margin-left: 64px; width: 1ch; background: color-mix(in srgb, var(--danger) 55%, transparent); }
.paper { display: none; }
@media print { @page { margin: 16mm; } div.paper { display: block; } .paper .md { max-width: none; padding: 0; font-size: 11pt; } .viewer { position: static; display: block; background: #fff; color: #000; } header, .body, footer { display: none; } pre.paper { display: block; padding: 0; font-size: 10px; } }
`;
