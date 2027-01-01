// What can be changed: values in the tree of JSON, and cells, rows and columns in a table of text. All of it is a
// small change in the text, which is the one thing that counts. So there is one undo for all of them.
import { type Format, isNumber, type Node, openNear, readJson, type Sheet } from '../shared/data.ts';
import { add, asBefore, freeKey, literal, move, neat, nodeAt, type Patch, put, remove, rename, reread, stepOf, turn, type Type, TYPES, typed } from '../shared/edit.ts';
import { addRow, dropRow, eachRow, moveRow, orderRows, setCell, setCells, wide } from '../shared/sheet.ts';
import { closeMenu, type Item, menu } from './menu.ts';
import type { Wrong } from './read.ts';
import { glyph, h, type Screen, type Shown, type Spot, type Work } from './show.ts';
import { openText, type Text } from './text.ts';

export interface Wants {
  format: Format; text: string; mixed: boolean; mac: boolean;
  read(format: Format, text: string): Shown | Promise<Shown>;
  /** Somebody changed it */
  changed(): void;
  copy(text: string): void;
  /** A longer text is written in a box of its own */
  long(title: string, text: string): Promise<string | null>;
  save(): void; schema(): void; fresh(): Item[];
}
export interface Desk {
  work: Work; text: Text;
  first: Shown;
  on(screen: Screen): void;
  /** As it is now, with what was just typed */
  now(): Promise<Shown>;
  paste(text: string): boolean;
  find(): boolean;
  close(): void;
}
const LONG = 160;

export async function desk(w: Wants): Promise<Desk> {
  const json = w.format === 'json';
  const sheets = w.format === 'csv' || w.format === 'tsv';
  let is: Shown = await w.read(w.format, w.text);
  if (is.roots) openNear(is.roots);
  let screen!: Screen;
  let wait: ReturnType<typeof setTimeout> | undefined;
  let stale = false;
  let cost = 0;
  const mod = (k: string) => (w.mac ? `⌘${k}` : `Ctrl ${k}`);
  const inText = () => screen.spot().how === 'text';

  const says = h('div', { class: 'wrong-e', role: 'status' });
  const wrong = (x: Wrong | null) => {
    text.mark(x);
    says.replaceChildren(...(x ? [h('span', {}, x.line ? h('b', {}, `Line ${x.line}, column ${x.column}: `) : null, `${x.message}.`), ...(x.line ? [h('button', { type: 'button', class: 'calm', onclick: () => text.line(x.line, x.column) }, 'Go to it')] : [])] : []));
  };
  const text = openText(w.format, w.text, w.mixed, () => {
    w.changed();
    stale = true;
    clearTimeout(wait);
    if (inText()) { wait = setTimeout(() => void fresh(), Math.max(250, cost * 4)); tools(); } else void fresh().then(() => near(text.last));
  });
  const el = h('div', { class: 'text-e' }, text.el, says);

  /** Reads the text again, after it was written in */
  async function fresh(): Promise<void> {
    clearTimeout(wait);
    if (!stale) return;
    const raw = text.get();
    const from = performance.now();
    const got = w.read(w.format, raw);
    const next = got instanceof Promise ? await got : got;
    if (raw !== text.get()) return;
    stale = false;
    cost = performance.now() - from;
    if (next.roots) next.roots.forEach((r, i) => { const was = is.roots?.[i]; if (was && !is.wrong) asBefore(r, was); else openNear([r]); });
    is = next;
    wrong(is.wrong ?? null);
    screen.renew(raw, is);
  }
  /** Chooses what is at a place in the text */
  function near(at: number): void {
    if (is.wrong) return;
    if (is.sheet) { const r = is.sheet.from.findLastIndex((x) => x <= at); screen.cell(Math.max(0, r), screen.spot().col); } else if (json && is.roots) screen.choose(nodeAt(is.roots[0]!, at));
  }

  // ---------- the tree of JSON ----------
  const root = () => is.roots![0]!;
  /** `inside` is the smallest that is the same but for what is in it */
  function change(p: Patch, inside: Node): Node {
    text.put(p);
    const now = reread(inside, text.get(), p.insert.length - (p.to - p.from));
    if (!inside.up) is.roots = [now];
    done();
    return now;
  }
  function done(): void { w.changed(); wrong(null); screen.renew(text.get(), is); }
  const value = (n: Node, as: string): Node => {
    const { up } = n;
    const i = up?.kids!.indexOf(n) ?? 0;
    const now = up ? change(put(n, as), up).kids![i]! : change(put(n, as), n);
    screen.choose(now);
    return now;
  };
  function insert(c: Node, place: number, as: string, name: string | null = null): Node {
    c.open = true;
    const now = change(add(c, text.get(), place, as, name), c).kids!;
    const made = now[Math.max(0, Math.min(place, now.length - 1))]!;
    screen.choose(made);
    return made;
  }
  function one(n: Node): void {
    const inside = n.kids !== null;
    const c = inside ? n : n.up;
    if (!c) { screen.say('Make it an object or a list first'); return; }
    const made = insert(c, inside ? c.kids!.length : c.kids!.indexOf(n) + 1, '""');
    type(c.kind === 'object' ? 'name' : 'value', made, true);
  }
  function take(n: Node): void {
    if (!n.up) { screen.say('Everything hangs on this one, so it stays'); return; }
    if (n.up.lines && n.up.kids!.length === 1) { screen.say('It is the only line'); return; }
    const { up } = n;
    const i = up.kids!.indexOf(n);
    const now = change(remove(n), up);
    screen.choose(now.kids![Math.min(i, now.kids!.length - 1)] ?? now);
  }
  function step(n: Node, by: 1 | -1): void {
    const p = move(n, text.get(), by);
    if (!p) return;
    const { up } = n;
    const i = up!.kids!.indexOf(n);
    screen.choose(change(p, up!).kids![i + by]!);
  }
  const own = (n: Node) => text.get().slice(n.from, n.to);
  const twice = (n: Node) => { if (n.up) insert(n.up, n.up.kids!.indexOf(n) + 1, own(n), n.up.kind === 'object' ? freeKey(n.up, String(n.key)) : null); };
  const makes = (n: Node, to: Type) => { const x = turn(n, text.get(), to); if (typeof x !== 'string') { screen.say(x.why); screen.draw(); } else value(n, x); };
  const copies = (n: Node) => { w.copy(own(n)); screen.say('Copied'); };
  const orders = (how: Parameters<typeof neat>[2]) => { const t = text.get(); const r = root(); const next = neat(r, t, { step: stepOf(t), ...how }); if (next === t.trim()) { screen.say('It is like that already'); return; } change({ from: 0, to: t.length, insert: next + (t.endsWith('\n') ? '\n' : '') }, r); screen.choose(root()); };

  // ---------- a table of text ----------
  const sheet = () => is.sheet as Sheet;
  function cells(p: Patch, row: number, col: number): void { text.put(p); done(); screen.cell(row, col); }
  const rowItems = (at: Spot): Item[] => {
    const s = sheet();
    const first = Number(at.names);
    const empty = () => Array<string>(Math.max(1, wide(s))).fill('');
    return [
      { name: 'Add one below', key: '⇧↵', run: () => cells(addRow(s, Math.min(at.row + 1, s.rows.length), empty()), Math.min(at.row + 1, s.rows.length - 1), at.col) },
      { name: 'Add one above', run: () => cells(addRow(s, Math.max(first, at.row), empty()), Math.max(first, at.row), at.col) },
      { name: 'The same once more', off: at.row >= s.rows.length, run: () => cells(addRow(s, at.row + 1, s.rows[at.row]!), at.row + 1, at.col) },
      { name: 'Up', key: w.mac ? '⌥↑' : 'Alt ↑', off: !at.whole || at.row <= first, run: () => cells(moveRow(s, text.get(), at.row, -1), at.row - 1, at.col) },
      { name: 'Down', key: w.mac ? '⌥↓' : 'Alt ↓', off: !at.whole || at.row >= s.rows.length - 1, run: () => cells(moveRow(s, text.get(), at.row, 1), at.row + 1, at.col) },
      { name: 'Delete', bad: true, off: at.row >= s.rows.length, run: () => cells(dropRow(s, at.row), Math.max(first, Math.min(at.row, s.rows.length - 1)), at.col) },
    ];
  };
  const columnItems = (at: Spot): Item[] => {
    const s = sheet();
    const many = wide(s);
    const { col, row } = at;
    const moved = (to: number) => cells(eachRow(s, text.get(), (c) => { const [x] = c.splice(col, 1); c.splice(to, 0, x!); return c; }), row, to);
    const more = (to: number) => { const name = freeName(at.columns); cells(eachRow(s, text.get(), (c, r) => { c.splice(to, 0, at.names && r === 0 ? name : ''); return c; }), row, to); if (at.names) type('value', null, false, 0, to); };
    return [
      { name: 'Rename', off: !at.names, run: () => type('value', null, false, 0, col) },
      { name: 'Add one to the right', run: () => more(col + 1) },
      { name: 'Add one to the left', run: () => more(col) },
      { name: 'To the left', off: col < 1, run: () => moved(col - 1) },
      { name: 'To the right', off: col >= many - 1, run: () => moved(col + 1) },
      { name: 'Delete', bad: true, off: many < 2, run: () => cells(eachRow(s, text.get(), (c) => { c.splice(col, 1); return c; }), row, Math.max(0, col - 1)) },
    ];
  };
  const freeName = (all: string[]) => { for (let i = all.length + 1; ; i++) if (!all.includes(`Column ${i}`)) return `Column ${i}`; };

  // ---------- typing ----------
  interface Typing { part: 'name' | 'value'; n: Node | null; row: number; col: number; el: HTMLInputElement; /** It was only just added */ made: boolean }
  let typing: Typing | null = null;
  function type(part: 'name' | 'value', n: Node | null, made = false, row = -1, col = -1, begin: string | null = null): void {
    if (typing) finish(true);
    const was = n ? (part === 'name' ? String(n.key) : n.text) : (sheet().rows[row]?.[col] ?? '');
    if (begin === null && part === 'value' && (was.length > LONG || was.includes('\n'))) {
      void w.long(n ? 'The text' : 'The cell', was).then((x) => { if (x !== null && x !== was) { if (n) { const t = typed(n.kind, x); if (typeof t === 'string') value(n, t); else screen.say(t.why); } else cells(setCell(sheet(), text.get(), row, col, x), row, col); } screen.focus(); });
      return;
    }
    const input = h('input', { class: 'type', 'aria-label': part === 'name' ? 'Name' : n ? 'Value' : row === 0 && screen.spot().names ? 'Name of the column' : 'Cell', spellcheck: 'false', autocomplete: 'off' }) as HTMLInputElement;
    input.value = begin ?? was;
    if (n) input.size = Math.max(12, Math.min(70, input.value.length + 3));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); finish(true, e.shiftKey ? 'up' : 'down'); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } else if (e.key === 'Tab') { e.preventDefault(); finish(true, e.shiftKey ? 'left' : 'right'); }
      e.stopPropagation();
    });
    // Drawing again takes it out for a moment, and that isn't leaving it
    input.addEventListener('blur', () => setTimeout(() => { if (typing?.el === input && (input.getRootNode() as ShadowRoot).activeElement !== input) finish(true); }));
    typing = { part, n, row, col, el: input, made };
    screen.draw();
    input.focus();
    if (begin === null) input.select();
  }
  /** Says whether it could be taken over */
  function finish(keep: boolean, then?: 'down' | 'up' | 'left' | 'right'): boolean {
    const t = typing;
    if (!t) return true;
    const v = t.el.value;
    const refuse = (why: string) => { screen.say(why); t.el.setAttribute('aria-invalid', 'true'); if (!then) { typing = null; screen.draw(); } return false; };
    if (t.n) {
      const { n } = t;
      if (!keep) { typing = null; screen.draw(); screen.focus(); return true; }
      if (t.part === 'name') {
        if (v !== n.key && n.up!.kids!.some((k) => k !== n && k.key === v)) return refuse(`There is a “${v.slice(0, 30)}” here already`);
        typing = null;
        let now = n;
        if (v !== n.key) { const i = n.up!.kids!.indexOf(n); now = change(rename(n, v), n.up!).kids![i]!; }
        screen.choose(now);
        if (then && t.made) { type('value', now, true); return true; }
      } else {
        // What is new is what it looks like. What was there stays the kind that it was
        const as = t.made && (isNumber(v) || /^(true|false|null)$/.test(v)) ? v : typed(n.kind, v);
        if (typeof as !== 'string') return refuse(as.why);
        typing = null;
        if (as !== own(n) && !(n.kind === 'string' && v === n.text && !t.made)) value(n, as); else screen.choose(n);
      }
      screen.focus();
      return true;
    }
    typing = null;
    const { row, col } = t;
    if (keep && v !== (sheet().rows[row]?.[col] ?? '')) cells(setCell(sheet(), text.get(), row, col, v), row, col); else screen.draw();
    screen.focus();
    const at = screen.spot();
    const first = Number(at.names);
    if (keep && then && !(at.names && row === 0)) {
      if (then === 'left' || then === 'right') { const c = col + (then === 'right' ? 1 : -1); if (c >= 0 && c < at.columns.length) { screen.cell(row, c); type('value', null, false, row, c); } } else {
        const i = at.order.indexOf(row - first) + (then === 'down' ? 1 : -1);
        if (at.order[i] !== undefined) screen.cell(at.order[i]! + first, col);
      }
    }
    return true;
  }
  const start = (at: Spot): void => {
    if (sheets && at.how === 'table') { if (at.row < sheet().rows.length) type('value', null, false, at.row, at.col); return; }
    if (!json) { screen.say('Change it in the text'); return; }
    if (!at.n) return;
    if (at.n.kids) { if (at.how === 'tree') one(at.n); } else if (at.n.kind === 'null') makes(at.n, 'string'); else type('value', at.n);
  };

  // ---------- what the window gets ----------
  const back = glyph('M4 7h6.500a3.750 3.750 0 0 1 0 7.500H7M6.500 4L3.500 7l3 3', `Undo, ${mod('Z')}`, () => text.undo());
  const again = glyph('M14 7H7.500a3.750 3.750 0 0 0 0 7.500H11M11.500 4l3 3-3 3', `Redo, ${w.mac ? '⇧⌘Z' : 'Ctrl Y'}`, () => text.redo());
  const tools = () => { const [a, b] = text.can(); back.toggleAttribute('disabled', !a); again.toggleAttribute('disabled', !b); };
  tools();
  const well = (run: () => void) => () => { void fresh().then(() => { if (is.wrong) screen.say('Mend the mistake first'); else run(); }); };
  const work: Work = {
    looks: LOOKS, text: el,
    menus: () => [back, again,
      ...(json ? [menu('Tidy', 'Write it in another way', () => [{ name: 'In neat lines', run: well(() => orders({})) }, { name: 'As short as it can be', run: well(() => orders({ small: true })) }, { name: 'Sort the names', run: well(() => orders({ sort: true, small: !text.get().trim().includes('\n') })) }])] : []),
      ...(sheets || w.format === 'xml' ? [] : [h('button', { type: 'button', title: 'Is it as a JSON Schema says?', onclick: well(w.schema) }, 'Check')]),
      h('button', { type: 'button', title: 'Copy all of it', onclick: () => { w.copy(text.get()); screen.say('Copied'); } }, 'Copy'),
      h('button', { type: 'button', class: 'save', title: `Save it, also as another kind, ${mod('S')}`, onclick: w.save }, 'Save as…'),
      menu('New', 'Begin something else', w.fresh)],
    tools(at) {
      tools();
      const press = (name: string, title: string, run: () => void, off = false) => h('button', { type: 'button', title, disabled: off, onclick: run }, name);
      if (sheets && at.how === 'table') {
        return [press('Edit', 'Edit the cell, ↵', () => start(at), at.row >= sheet().rows.length), menu('Row', 'What to do with the row', () => rowItems(screen.spot()), { up: true }), menu('Column', 'What to do with the column', () => columnItems(screen.spot()), { up: true }),
          ...(at.whole || at.order.length !== sheet().rows.length - Number(at.names) ? [] : [press('Keep this order', 'Write the rows in the order that you see', () => cells(orderRows(sheet(), text.get(), Number(at.names), at.order.map((r) => r + Number(at.names))), at.row, at.col))])];
      }
      if (!json || !at.n) return [];
      const { n } = at;
      if (at.how === 'table') return n.kids ? [] : [press('Edit', 'Edit the value, ↵', () => start(at))];
      const kind = h('select', { 'aria-label': 'What kind it is', title: 'What kind it is', onchange: (e: Event) => makes(n, (e.currentTarget as HTMLSelectElement).value as Type) }, ...Object.entries(TYPES).map(([k, x]) => h('option', { value: k, selected: k === n.kind }, x)));
      const i = n.up?.kids!.indexOf(n) ?? 0;
      return [...(n.up?.lines || n.lines ? [] : [kind]), ...(n.kids ? [] : [press('Edit', 'Edit the value, ↵', () => start(at))]), press('Add', `Add one ${n.kids ? 'inside' : 'after it'}, ⇧↵`, () => one(n)), ...(n.up?.kind === 'object' ? [press('Rename', 'Change its name, F2', () => type('name', n))] : []),
        menu('More', 'More to do with it', () => [
          { name: 'Up', key: w.mac ? '⌥↑' : 'Alt ↑', off: !n.up || i === 0, run: () => step(n, -1) }, { name: 'Down', key: w.mac ? '⌥↓' : 'Alt ↓', off: !n.up || i === n.up.kids!.length - 1, run: () => step(n, 1) },
          { name: 'The same once more', key: mod('D'), off: !n.up, run: () => twice(n) }, { name: 'Cut', key: mod('X'), off: !n.up, run: () => { copies(n); take(n); } }, { name: 'Copy', key: mod('C'), run: () => copies(n) },
          { name: 'Show in the text', run: () => { screen.go('text'); text.goTo(n.name ?? n.from!, n.to); } }, { name: 'Delete', key: w.mac ? '⌫' : 'Del', bad: true, off: !n.up, run: () => take(n) },
        ], { up: true })];
    },
    field: (part, n, row, col) => (typing && typing.part === part && (typing.n ? typing.n === n : typing.row === row && typing.col === col) ? typing.el : null),
    drawn() { if (typing?.el.isConnected) typing.el.focus({ preventScroll: true }); },
    key(e, at) {
      const main = w.mac ? e.metaKey : e.ctrlKey;
      const k = e.key.toLowerCase();
      if (main && !e.altKey && k === 'z') { if (e.shiftKey) text.redo(); else text.undo(); return true; }
      if (main && k === 'y' && !w.mac) { text.redo(); return true; }
      const gone = e.key === 'Delete' || e.key === 'Backspace';
      if (sheets && at.how === 'table') {
        const s = sheet();
        if (main || at.row >= s.rows.length) return false;
        const item = (list: Item[], i: number) => { if (!list[i]!.off) list[i]!.run(); return true; };
        if (e.altKey && e.key === 'ArrowUp') return item(rowItems(at), 3);
        if (e.altKey && e.key === 'ArrowDown') return item(rowItems(at), 4);
        if (e.altKey || e.ctrlKey || e.metaKey) return false;
        if (e.key === 'Enter' && e.shiftKey) return item(rowItems(at), 0);
        if (e.key === 'Enter' || e.key === 'F2') { start(at); return true; }
        if (gone) { if (s.rows[at.row]![at.col]) cells(setCell(s, text.get(), at.row, at.col, ''), at.row, at.col); return true; }
        if (e.key.length === 1 && e.key !== ' ') { type('value', null, false, at.row, at.col, e.key); return true; }
        return false;
      }
      if (!json || !at.n) { if (e.key === 'Enter' && !main) { start(at); return true; } return false; }
      const { n } = at;
      if (main && !e.altKey && !e.shiftKey && !getSelection()?.toString()) {
        if (k === 'c') { copies(n); return true; }
        if (k === 'x' && n.up) { copies(n); take(n); return true; }
        if (k === 'd') { twice(n); return true; }
      }
      if (main) return false;
      if (at.how === 'table') { if (e.key !== 'Enter' && e.key !== 'F2') return false; start(at); return true; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { step(n, e.key === 'ArrowUp' ? -1 : 1); return true; }
      if (e.altKey) return false;
      if (e.key === 'Enter' && e.shiftKey) { one(n); return true; }
      if (e.key === 'Enter') { start(at); return true; }
      if (e.key === 'F2' && n.up?.kind === 'object') { type('name', n); return true; }
      if (gone) { take(n); return true; }
      return false;
    },
    start,
    went(how) {
      closeMenu();
      if (typing) finish(true);
      if (how === 'text') { text.focus(); return; }
      void fresh();
    },
    mend: () => { if (is.wrong?.line) text.line(is.wrong.line, is.wrong.column); },
  };
  return {
    work, text, first: is,
    on(s) { screen = s; if (is.wrong) wrong(is.wrong); },
    async now() { if (typing) finish(true); await fresh(); return is; },
    /** JSON goes in as what it is, and anything else as a text */
    paste(t) {
      const at = screen.spot();
      if (typing || is.wrong || at.how === 'text' || !t) return false;
      if (sheets && at.how === 'table') {
        // A part of another table goes in from the chosen cell on
        const rows = t.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
        const s = sheet();
        if (at.row >= s.rows.length) return false;
        cells(rows.length === 1 && rows[0]!.length === 1 ? setCell(s, text.get(), at.row, at.col, t.trimEnd()) : setCells(s, text.get(), at.row, at.col, rows), at.row, at.col);
        return true;
      }
      if (!json || !at.n) return false;
      let as: string;
      try { const x = readJson(t); as = x.lines ? JSON.stringify(t) : neat(x, t, { step: stepOf(text.get()), small: !text.get().includes('\n') }); } catch { as = literal('string', t); }
      const c = at.n.kids ? at.n : at.n.up;
      if (!c) { value(at.n, as); return true; }
      insert(c, at.n.kids ? c.kids!.length : c.kids!.indexOf(at.n) + 1, as, c.kind === 'object' ? freeKey(c, 'pasted') : null);
      return true;
    },
    find() { if (!inText()) return false; text.find(); return true; },
    close() { clearTimeout(wait); closeMenu(); text.close(); },
  };
}

const LOOKS = `
.write { flex: 1; min-height: 0; } .viewer:not([data-how=text]) .write, .viewer[data-how=text] .body { display: none; } slot { display: block; height: 100%; }
.viewer:not([data-how=tree]) .treeonly { display: none; } [data-how=text] .find, [data-how=bad] .find { display: none; }
button:disabled { opacity: .45; cursor: default; background: none; } .glyph { display: grid; place-items: center; padding: 0 7px; } .from { min-width: 0; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .find input { width: 150px; } .find:not(:has(.count:not(:empty))) :is(button, .count) { display: none; }
.save, .go { background: var(--fill) !important; color: #fff; } .go { justify-self: start; margin: 0 18px 12px; }
.menu { position: relative; } .menu > button::after { content: ''; display: inline-block; margin-left: 6px; border: 4px solid transparent; border-top: 5px solid currentColor; border-bottom: 0; vertical-align: 2px; }
.list { position: absolute; z-index: 20; top: calc(100% + 4px); left: 0; display: grid; min-width: 210px; padding: 6px; border-radius: 14px; background: var(--surface); box-shadow: 0 0 0 1px var(--line2), 0 12px 32px rgba(4, 10, 16, .28); } .list.up { top: auto; bottom: calc(100% + 4px); }
.list button { display: flex; align-items: center; justify-content: space-between; gap: 22px; min-height: 34px; text-align: left; } .list .bad { color: var(--danger); } kbd { font: 600 12px system-ui, sans-serif; color: var(--ink2); }
select { height: 32px; padding: 0 6px; border: 1.5px solid var(--line2); border-radius: 9px; background: var(--surface); color: inherit; font: 600 13px system-ui, sans-serif; }
.type { width: auto; height: 22px; padding: 0 6px; border-radius: 6px; background: var(--surface); font: 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; } .type[aria-invalid] { border-color: var(--danger); }
.typing { padding: 0 !important; } .typing .type { width: 100%; height: 29px; border-radius: 0; }
.body:focus-visible .line.at, .body:focus-visible td.at { box-shadow: inset 0 0 0 2px #ffd91c; } footer { padding-right: 16px; } footer code { max-width: 40%; }
`;
