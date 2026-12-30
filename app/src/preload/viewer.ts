// A page that is only JSON or XML is shown as a tree instead of one long text. It runs in the page's place,
// out of the page's reach, and asks the internet for nothing.
import { ipcRenderer } from 'electron';
import { decoded } from '../shared/web.ts';
import { Bad, each, found, isJson, moment, type Node, onlyText, openNear, pathOf, readJson, readXml, type Row, rows, short, table, write } from '../shared/data.ts';

const LINE = 24;
const type = document.contentType;
const json = isJson(type, location.pathname.toLowerCase());
const xml = /^(application|text)\/([\w.-]+\+)?xml$/.test(type) && !/xhtml|svg/.test(type);
if (window.top === window && (json || xml) && /^https?:$/.test(location.protocol)) window.addEventListener('DOMContentLoaded', () => void view(), { once: true });

interface Told { colors: Record<string, string>; dark: boolean; mac: boolean }

const HTML = 'http://www.w3.org/1999/xhtml';
type Props = Record<string, unknown>;
function h(tag: string, props: Props = {}, ...kids: (HTMLElement | SVGElement | string | null)[]): HTMLElement {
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

async function view(): Promise<void> {
  const told = (await ipcRenderer.invoke('page:viewer').catch(() => null)) as Told | null;
  if (!told) return;
  let raw = '';
  let roots: Node[] = [];
  let bad: Bad | null = null;
  if (json) {
    raw = document.body?.querySelector('pre')?.textContent ?? document.body?.textContent ?? '';
    try { roots = [readJson(raw)]; } catch (e) {
      if (type === 'text/plain' || !(e instanceof Bad)) return;
      bad = e;
    }
  } else {
    // Whoever sends a style with it wants it to look like that
    if ([...document.childNodes].some((x) => x.nodeName === 'xml-stylesheet')) return;
    const from = document.getElementById('webkit-xml-viewer-source-xml') ?? document;
    if (from.querySelector('parsererror')) return;
    // A page or a picture that is only sent as XML. The browser shows it as what it is
    if (from === document && /\/(xhtml|svg)$/.test(document.documentElement?.namespaceURI ?? '')) return;
    roots = readXml(from as never);
    raw = [...from.childNodes].map((x) => new XMLSerializer().serializeToString(x)).join('\n');
  }
  openNear(roots);
  show(told, raw, roots, bad);
  ipcRenderer.send('page:viewing');
}

function show(told: Told, raw: string, roots: Node[], bad: Bad | null): void {
  let how: 'tree' | 'table' | 'text' = bad ? 'text' : 'tree';
  let lines: Row[] = [];
  let at: Node | null = roots[0] ?? null;
  let word = '';
  let hits: Node[] = [];
  let hit = 0;
  let sort: [string, 1 | -1] | null = null;
  let values = 0;
  each(roots, () => { values++; });
  /** What the table is of: the nearest thing above that can be one */
  const tableOf = (): Node | null => {
    for (let n = at; n; n = n.up) if (table(n)) return n;
    let first: Node | null = null;
    each(roots, (n) => { first ??= table(n) ? n : null; });
    return first;
  };

  const host = h('div');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  root.adoptedStyleSheets = [sheet];
  const say = h('span', { class: 'said', role: 'status' });
  const told_ = (text: string) => { say.textContent = text; setTimeout(() => { if (say.textContent === text) say.textContent = ''; }, 2500); };
  const copy = (text: string, what: string) => { ipcRenderer.send('page:copy', text); told_(`${what} copied`); };
  const button = (text: string, title: string, run: () => void, more: Props = {}) => h('button', { type: 'button', title, onclick: run, ...more }, text);

  const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search', spellcheck: 'false', autocomplete: 'off' }) as HTMLInputElement;
  const count = h('span', { class: 'count', 'aria-live': 'polite' });
  const views = h('div', { class: 'views', role: 'group', 'aria-label': 'How it is shown' });
  const body = h('div', { class: 'body', tabindex: '0', role: 'tree', 'aria-label': 'The data' });
  const foot = h('footer');
  const header = h('header', {},
    h('b', { class: 'kind' }, json ? 'JSON' : 'XML'), h('span', { class: 'from', title: location.href }, `${values.toLocaleString()} ${json ? 'values' : 'parts'}, ${sizeOf(new Blob([raw]).size)}`), say, h('span', { class: 'grow' }),
    h('div', { class: 'find' }, search, count, button('↑', 'The one before, ⇧↵', () => jump(-1), { 'aria-label': 'The one before' }), button('↓', 'The next one, ↵', () => jump(1), { 'aria-label': 'The next one' })),
    views, ...(bad ? [] : [button('Open all', 'Open everything', () => all(true)), button('Close all', 'Close everything', () => all(false))]),
    button('Copy', 'Copy all of it, in neat lines', () => copy(neat(), json ? 'The JSON' : 'The XML')), button('Save', 'Save it in your Downloads', () => ipcRenderer.send('page:keep', (decoded(location.pathname.split('/').at(-1) || location.hostname)).replace(/\.\w+$/, ''), json ? 'json' : 'xml', raw)));
  const box = h('div', { class: `viewer ${told.dark ? 'dark' : ''}` }, header, body, foot);
  for (const [k, v] of Object.entries(told.colors)) box.style.setProperty(`--${k}`, v);
  root.append(box);

  const neat = () => (bad ? raw : roots.map((n) => write(n)).join('\n'));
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
  const grid = (): HTMLElement => {
    const n = tableOf();
    if (!n) return h('p', { class: 'none' }, 'A list of things that are alike can be a table. There is none in here.');
    const t = table(n)!;
    const by = sort && t.columns.indexOf(sort[0]);
    const text = (x: Node | undefined) => short(x);
    const order = by === null || by < 0 ? t.rows : [...t.rows].sort((a, b) => sort![1] * (a[by]?.kind === 'number' && b[by]?.kind === 'number' ? Number(a[by]!.text) - Number(b[by]!.text) : text(a[by]).localeCompare(text(b[by]), undefined, { numeric: true })));
    const seen = order.filter((r) => !word || r.some((c) => c && (text(c).toLowerCase().includes(word)))).slice(0, 2000);
    return h('div', {}, h('p', { class: 'of' }, h('b', {}, pathOf(n) || (json ? 'The list' : String(n.key))), ` ${seen.length.toLocaleString()} of ${t.rows.length.toLocaleString()} rows`, button('Copy as CSV', 'For a spreadsheet', () => copy([t.columns, ...order.map((r) => r.map(text))].map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n'), 'The table'))),
      h('table', {}, h('thead', {}, h('tr', {}, ...t.columns.map((c) => h('th', { 'aria-sort': sort?.[0] === c ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined }, button(`${c}${sort?.[0] === c ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}`, 'Sort by this', () => { sort = sort?.[0] === c && sort[1] === 1 ? [c, -1] : [c, 1]; draw(); }))))),
        h('tbody', {}, ...seen.map((r) => h('tr', {}, ...r.map((c) => h('td', { class: c?.kind ?? 'gone', ondblclick: () => { if (c) { at = c; how = 'tree'; draw(); see(c); paint(true); } } }, ...(c ? (c.kids && onlyText(c) === null ? [short(c)] : /^https?:\/\/\S+$/.test(short(c)) ? [h('a', { href: short(c), target: '_blank', rel: 'noreferrer' }, ...mark(short(c)))] : mark(short(c).slice(0, 300))) : []))))))));
  };
  const plain = (): HTMLElement => {
    if (!bad) return h('pre', {}, raw);
    const all_ = raw.split('\n');
    const near = all_.slice(Math.max(0, bad.line - 6), bad.line + 5);
    return h('div', {}, h('div', { class: 'wrong', role: 'alert' }, h('b', {}, `This isn’t valid JSON. Line ${bad.line}, column ${bad.column}`), h('span', {}, bad.message)),
      h('div', { class: 'near' }, ...near.map((l, i) => { const no = Math.max(0, bad.line - 6) + i + 1; const from = no === bad.line ? Math.max(0, bad.column - 90) : 0; return h('div', { class: no === bad.line ? 'here' : '' }, h('i', {}, String(no)), l.slice(from, from + 300), no === bad.line ? h('em', { style: `left:${bad.column - from - 1}ch` }) : null); })), h('pre', {}, raw));
  };

  const draw = () => {
    views.replaceChildren(...(bad ? [] : (['tree', 'table', 'text'] as const).map((x) => button({ tree: 'Tree', table: 'Table', text: 'As it came' }[x], '', () => { how = x; draw(); body.focus(); }, { 'aria-pressed': how === x }))));
    box.dataset.how = how;
    if (how === 'tree') { lines = rows(roots); space.style.height = `${lines.length * LINE}px`; if (body.firstChild !== space) body.replaceChildren(space); paint(true); } else { body.replaceChildren(how === 'table' ? grid() : plain()); }
    const long = at && !at.kids && at.text.length > 80;
    const path = at ? pathOf(at) : '';
    const text = at ? (at.kids && onlyText(at) === null ? write(at) : at.kids ? onlyText(at)! : at.text) : '';
    foot.replaceChildren(...(how === 'tree' && at ? [h('code', { title: path }, path || (json ? 'Everything' : '/')), ...(long ? [h('div', { class: 'whole' }, at.text)] : []), h('span', { class: 'grow' }), ...(path ? [button('Copy path', 'Where it is', () => copy(path, 'The path'))] : []), button('Copy value', 'What it is', () => copy(text, 'The value'))] : []));
  };
  const look = () => {
    word = search.value.trim().toLowerCase();
    hits = [];
    if (word) each(roots, (n) => { if (hits.length < 5000 && found(n, word)) hits.push(n); });
    hit = 0;
    count.textContent = word ? `${hits.length ? 1 : 0} of ${hits.length.toLocaleString()}` : '';
    if (hits[0]) at = hits[0];
    draw();
    if (hits[0] && how === 'tree') { see(hits[0]); paint(true); }
  };
  const jump = (by: number) => {
    if (!hits.length) return;
    hit = (hit + by + hits.length) % hits.length;
    count.textContent = `${hit + 1} of ${hits.length.toLocaleString()}`;
    at = hits[hit]!;
    if (how !== 'tree') how = 'tree';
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
  ipcRenderer.on('page:find', () => { search.focus(); search.select(); });

  // On paper all of it is there, not only the lines that can be seen
  const paper = h('pre', { class: 'paper' });
  window.addEventListener('beforeprint', () => { paper.textContent = neat(); box.append(paper); });
  window.addEventListener('afterprint', () => paper.remove());

  const page = h('html', { lang: 'en' }, h('head', {}, h('title', {}, `${decoded(location.pathname.split('/').at(-1) || '')} ${location.hostname}`.trim())), h('body', { style: 'margin:0' }, host));
  document.replaceChild(page, document.documentElement);
  for (const x of [...document.childNodes]) if (x !== page && x.nodeType !== 10) x.remove();
  draw();
  if (at) see(at);
  body.focus({ preventScroll: true });
}

const CSS = `
:host { all: initial; }
.viewer { --string: #1b7a45; --number: #1254c4; --bool: #a34d00; --null: #69757c; --name: #8b2a7c; --attr: #1254c4; position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--surface); color: var(--ink); font: 14px/1.45 system-ui, sans-serif; }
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
.none { padding: 40px; text-align: center; color: var(--ink2); }
.of { position: sticky; left: 0; display: flex; align-items: center; gap: 10px; margin: 0; padding: 6px 16px; color: var(--ink2); width: max-content; }
.of b { color: var(--ink); }
table { border-collapse: separate; border-spacing: 0; font: 13px/1.45 ui-monospace, Menlo, Consolas, monospace; min-width: 100%; }
th { position: sticky; top: 0; padding: 0; background: var(--soft); border-bottom: 1px solid var(--line2); text-align: left; }
th button { width: 100%; border-radius: 0; text-align: left; }
td { max-width: 420px; padding: 6px 11px; border-bottom: 1px solid var(--line); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; user-select: text; }
tbody tr:hover { background: var(--soft); }
.wrong { display: grid; gap: 4px; margin: 18px; padding: 16px 20px; border-radius: 14px; background: color-mix(in srgb, var(--danger) 13%, var(--surface)); }
.near { margin: 0 18px 10px; padding: 10px 0; border-radius: 14px; background: var(--soft); overflow: hidden; font: 13px/1.7 ui-monospace, Menlo, Consolas, monospace; }
.near div { position: relative; padding-left: 64px; white-space: pre; }
.near .here { background: color-mix(in srgb, var(--danger) 18%, transparent); }
.near i { position: absolute; left: 0; width: 48px; text-align: right; font-style: normal; color: var(--ink2); }
.near em { position: absolute; top: 0; bottom: 0; margin-left: 64px; width: 1ch; background: color-mix(in srgb, var(--danger) 55%, transparent); }
.paper { display: none; }
@media print { .viewer { position: static; display: block; background: #fff; color: #000; } header, .body, footer { display: none; } .paper { display: block; padding: 0; font-size: 10px; } }
`;
