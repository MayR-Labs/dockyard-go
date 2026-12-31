// Shows data and Markdown so that one can read them. It draws in a shadow, out of the reach of a page, asks the
// internet for nothing, and doesn't know whether it is in a page or in a window of its own.
import { type Bare, each, FORMATS, type Format, found, fromBare, fromCsv, moment, namesFirst, type Node, onlyText, openNear, pathOf, readCsv, type Row, rows, short, table, write } from '../shared/data.ts';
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
}
export interface Shown { roots?: Node[]; html?: string; wrong?: Wrong }
export const shownOf = (r: Read): Shown => ('tree' in r ? { roots: [fromBare(r.tree as Bare)] } : 'html' in r ? { html: r.html } : { wrong: r.wrong });

const LINE = 24;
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
const sizeOf = (n: number) => (n < 1024 ? `${n} bytes` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);

export function show(host_: Host, format: Format, raw: string, is: Shown): void {
  const { told } = host_;
  const bad = is.wrong ?? null;
  const name = FORMATS[format];
  const sheet_ = format === 'csv' || format === 'tsv' ? readCsv(raw, format === 'tsv') : null;
  let names = sheet_ ? namesFirst(sheet_.rows) : false;
  let roots = sheet_ ? [fromCsv(sheet_.rows, names)] : (is.roots ?? []);
  let how: 'tree' | 'table' | 'text' | 'page' | 'both' = bad ? 'text' : is.html !== undefined ? 'page' : sheet_ ? 'table' : 'tree';
  if (!sheet_) openNear(roots);
  let lines: Row[] = [];
  let at: Node | null = roots[0] ?? null;
  let word = '';
  let hits: Node[] = [];
  let hit = 0;
  let sort: [string, 1 | -1] | null = null;
  let values = 0;
  each(roots, () => { values++; });
  const size = () => (sheet_ ? `${plural(roots[0]!.kids!.length, 'row')}, ${plural(Math.max(0, ...sheet_.rows.map((x) => x.length)), 'column')}` : is.html !== undefined ? plural(raw.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0, 'word') : `${values.toLocaleString()} ${format === 'xml' ? 'parts' : 'values'}`);
  /** What the table is of: the nearest thing above that can be one */
  const alike = (n: Node) => (sheet_ ? n === roots[0] && n.kids!.length > 0 : Boolean(table(n)));
  const tableOf = (): Node | null => {
    for (let n = at; n; n = n.up) if (alike(n)) return n;
    let first: Node | null = null;
    each(roots, (n) => { first ??= n.kids && alike(n) ? n : null; });
    return first;
  };

  const host = h('div');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(LOOKS);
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
  const header = h('header', {},
    h('b', { class: 'kind' }, name), h('span', { class: 'from', title: host_.where }, ...(host_.open ? [h('b', {}, host_.name), ', '] : []), `${size()}, ${sizeOf(new Blob([raw]).size)}`), say, h('span', { class: 'grow' }),
    h('div', { class: 'find' }, search, count, button('↑', 'The one before, ⇧↵', () => jump(-1), { 'aria-label': 'The one before' }), button('↓', 'The next one, ↵', () => jump(1), { 'aria-label': 'The next one' })),
    views, ...(bad || !is.roots ? [] : [button('Open all', 'Open everything', () => all(true)), button('Close all', 'Close everything', () => all(false))]),
    button('Copy', is.roots && !own ? 'Copy all of it, in neat lines' : 'Copy all of it as it came', () => copy(neat(), format === 'md' ? 'The Markdown' : `The ${name}`)),
    ...(bad || !(sheet_ || own) ? [] : [button('Copy as JSON', 'For a program', () => copy(roots.map((n) => write(n)).join('\n'), 'The JSON'))]),
    ...(host_.edit && format === 'md' ? [button('Edit', 'In the Markdown editor, as a copy', host_.edit)] : []),
    ...(host_.keep ? [button('Save', 'Save it in your Downloads', () => host_.keep!(format, raw))] : []), ...(host_.open ? [button('Open…', 'Another file', host_.open)] : []));
  const box = h('div', { class: `viewer ${told.dark ? 'dark' : ''}` }, header, body, foot);
  for (const [k, v] of Object.entries(told.colors)) box.style.setProperty(`--${k}`, v);
  root.append(box);

  const neat = () => (bad || !is.roots || own ? raw : roots.map((n) => write(n)).join('\n'));
  const all = (open: boolean) => { each(roots, (n, d) => { n.open = open || d === 0; }); draw(); };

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
      if (n.key !== null) el.append(h('span', { class: typeof n.key === 'number' ? 'place' : 'key' }, ...mark(String(n.key))), sign(': '));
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
      if (n.key !== null) el.append(h('span', { class: typeof n.key === 'number' ? 'place' : 'key' }, ...mark(String(n.key))), sign(': '));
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
  };
  const see = (n: Node) => {
    for (let u = n.up; u; u = u.up) u.open = true;
    lines = rows(roots);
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
  const grid = (): HTMLElement => {
    paintGrid = null;
    const n = tableOf();
    if (!n) return h('p', { class: 'none' }, sheet_ ? 'There is nothing in it.' : 'A list of things that are alike can be a table. There is none in here.');
    const t = table(n) ?? sheetOf(n);
    const by = sort ? t.columns.indexOf(sort[0]) : -1;
    const ordered = by < 0 ? t.rows : [...t.rows].sort((a, b) => sort![1] * (a[by]?.kind === 'number' && b[by]?.kind === 'number' ? Number(a[by]!.text) - Number(b[by]!.text) : order_.compare(text(a[by]), text(b[by]))));
    const seen = word ? ordered.filter((r) => r.some((c) => c && text(c).toLowerCase().includes(word))) : ordered;
    // As wide as what is in it, of what one sees first
    const wide = t.columns.map((c, i) => Math.round(Math.min(46, Math.max(5, c.length + 3, ...seen.slice(0, 200).map((r) => text(r[i]).length))) * 7.9 + 24));
    const numbered = String(t.rows.length).length * 9 + 26;
    const cell = (c: Node | undefined): HTMLElement => {
      const link = c && /^https?:\/\/\S+$/.test(text(c));
      const el = h('td', { class: `${c?.kind ?? 'gone'} ${c && c === at ? 'at' : ''}`, title: c && text(c).length > 44 ? text(c).slice(0, 1000) : undefined, onclick: () => { if (c) { at = c; paint(true); footer(); } }, ondblclick: () => { if (c && !sheet_) { at = c; how = 'tree'; draw(); see(c); paint(true); } } },
        ...(!c ? [] : link ? [h('a', { href: text(c), target: '_blank', rel: 'noreferrer' }, ...mark(text(c).slice(0, 300)))] : mark(text(c).slice(0, 300))));
      return el;
    };
    const place = new Map(t.rows.map((r, i) => [r, i + 1]));
    const rowsHere = h('tbody');
    const gap = (many: number) => { const x = h('tr', { 'aria-hidden': 'true', class: 'gap' }, h('td', { colspan: t.columns.length + 1 })); x.style.height = `${many * HIGH}px`; return x; };
    const grid_ = h('table', { 'aria-rowcount': seen.length + 1 }, h('colgroup', {}, ...[numbered, ...wide].map((w) => h('col', { style: `width:${w}px` }))),
      h('thead', {}, h('tr', {}, h('th', { class: 'no' }), ...t.columns.map((c) => h('th', { 'aria-sort': sort?.[0] === c ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined }, button(`${c}${sort?.[0] === c ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}`, `Sort by ${c}`, () => { sort = sort?.[0] === c ? (sort[1] === 1 ? [c, -1] : null) : [c, 1]; draw(); }))))), rowsHere);
    grid_.style.width = `${numbered + wide.reduce((a, b) => a + b, 0)}px`;
    let [from, to] = [-1, -1];
    paintGrid = (again) => {
      const top = body.scrollTop - grid_.offsetTop;
      const a = Math.max(0, Math.min(seen.length, Math.floor(top / HIGH) - 12));
      const b = Math.min(seen.length, Math.ceil((top + body.clientHeight) / HIGH) + 12);
      if (!again && a === from && b === to) return;
      [from, to] = [a, b];
      rowsHere.replaceChildren(gap(a), ...seen.slice(a, b).map((r, i) => h('tr', { 'aria-rowindex': a + i + 2 }, h('td', { class: 'no' }, String(place.get(r))), ...r.map(cell))), gap(seen.length - b));
    };
    const quoted = (c: string) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
    return h('div', {}, h('p', { class: 'of' }, sheet_ ? null : h('b', {}, pathOf(n) || (format === 'xml' ? String(n.key) : 'The list')), `${seen.length.toLocaleString()} of ${plural(t.rows.length, 'row')}`, sort && by >= 0 ? h('span', {}, `${sort[0]}: ${sums(seen.map((r) => r[by]))}`) : null,
      sheet_ ? h('label', {}, h('input', { type: 'checkbox', checked: names, onchange: () => { names = !names; roots = [fromCsv(sheet_.rows, names)]; at = roots[0]!; sort = null; draw(); } }), 'The first row has the names') : null,
      button('Copy as CSV', 'For a spreadsheet, in this order', () => copy([t.columns, ...seen.map((r) => r.map(text))].map((r) => r.map(quoted).join(',')).join('\n'), 'The table'))), grid_);
  };
  /** Of a file with only one line, which isn't alike to anything */
  const sheetOf = (n: Node) => { const columns = n.kids![0]!.kids!.map((k) => String(k.key)); return { columns, rows: n.kids!.map((r) => columns.map((_, i) => r.kids![i])) }; };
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
    if (!bad) return h('pre', {}, raw);
    if (!bad.line) return h('div', {}, h('div', { class: 'wrong', role: 'alert' }, h('b', {}, `This ${name} can only be shown as it came`), h('span', {}, bad.message)), h('pre', {}, raw));
    const all_ = raw.split('\n');
    const near = all_.slice(Math.max(0, bad.line - 6), bad.line + 5);
    return h('div', {}, h('div', { class: 'wrong', role: 'alert' }, h('b', {}, `This isn’t valid ${name}. Line ${bad.line}, column ${bad.column}`), h('span', {}, bad.message)),
      h('div', { class: 'near' }, ...near.map((l, i) => { const no = Math.max(0, bad.line - 6) + i + 1; const from = no === bad.line ? Math.max(0, bad.column - 90) : 0; return h('div', { class: no === bad.line ? 'here' : '' }, h('i', {}, String(no)), l.slice(from, from + 300), no === bad.line ? h('em', { style: `left:${bad.column - from - 1}ch` }) : null); })), h('pre', {}, raw));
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

  const draw = () => {
    views.replaceChildren(...(bad ? [] : (is.html !== undefined ? (['page', 'text', 'both'] as const) : sheet_ ? (['table', 'tree', 'text'] as const) : (['tree', 'table', 'text'] as const)).map((x) => button({ page: 'Preview', tree: 'Tree', table: 'Table', text: is.html !== undefined ? 'Source' : 'As it came', both: 'Both' }[x], '', () => { how = x; draw(); body.focus(); }, { 'aria-pressed': how === x }))));
    box.dataset.how = how;
    if (how === 'tree') { lines = rows(roots); space.style.height = `${lines.length * LINE}px`; if (body.firstChild !== space) body.replaceChildren(space); paint(true); } else { body.replaceChildren(how === 'table' ? grid() : how === 'page' ? pageOf() : how === 'both' ? both() : plain()); if (how === 'table') paint(true); if (word && (how === 'page' || how === 'both')) toMark(0); }
    footer();
  };
  const footer = () => {
    const long = at && !at.kids && at.text.length > 80;
    const path = at ? pathOf(at) : '';
    const text = at ? (at.kids && onlyText(at) === null ? write(at) : at.kids ? onlyText(at)! : at.text) : '';
    foot.replaceChildren(...((how === 'tree' || (how === 'table' && at && !at.kids)) && at ? [h('code', { title: path }, path || (format === 'xml' ? '/' : 'Everything')), ...(long ? [h('div', { class: 'whole' }, at.text)] : []), h('span', { class: 'grow' }), ...(path ? [button('Copy path', 'Where it is', () => copy(path, 'The path'))] : []), button('Copy value', 'What it is', () => copy(text, 'The value'))] : []));
  };
  /** The marks on a page of Markdown */
  const toMark = (i: number) => { const all = [...body.querySelectorAll('mark')]; hit = all.length ? (i + all.length) % all.length : 0; all[hit]?.classList.add('now'); all[hit]?.scrollIntoView({ block: 'center' }); count.textContent = `${all.length ? hit + 1 : 0} of ${all.length.toLocaleString()}`; };
  const look = () => {
    word = search.value.trim().toLowerCase();
    if (is.html !== undefined) { if (!word) count.textContent = ''; else if (how !== 'both') how = 'page'; draw(); return; }
    hits = [];
    if (word) each(roots, (n) => { if (hits.length < 5000 && found(n, word)) hits.push(n); });
    hit = 0;
    count.textContent = word ? `${hits.length ? 1 : 0} of ${hits.length.toLocaleString()}` : '';
    if (hits[0]) at = hits[0];
    draw();
    if (hits[0] && how === 'tree') { see(hits[0]); paint(true); }
  };
  const jump = (by: number) => {
    if (how === 'page' || how === 'both') { body.querySelector('mark.now')?.classList.remove('now'); toMark(hit + by); return; }
    if (!hits.length) return;
    hit = (hit + by + hits.length) % hits.length;
    count.textContent = `${hit + 1} of ${hits.length.toLocaleString()}`;
    at = hits[hit]!;
    if (sheet_ && how === 'table') { paint(true); return; }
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
    const again = at === r.n;
    at = r.n;
    const click = e as MouseEvent;
    // The arrow opens it, and so does a second click on the line. With Alt, everything in it goes along
    if (r.n.kids?.length && onlyText(r.n) === null && !r.end && ((e.target as Element).closest('.arrow') || again) && !getSelection()?.toString()) { const open = !r.n.open; if (click.altKey) each([r.n], (n) => { n.open = open; }); r.n.open = open; }
    draw();
  });
  body.addEventListener('keydown', (e) => {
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
  host_.put(host);
  draw();
  if (at && how === 'tree') see(at);
  body.focus({ preventScroll: true });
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
footer { flex: none; display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 2px 10px 2px 16px; border-top: 1px solid var(--line); }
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
