// Changes in a table of text, CSV or TSV. As with JSON, each is a small one in the text, and the rest stays as it was.
import type { Sheet } from './data.ts';
import type { Patch } from './edit.ts';

export const quoted = (t: string, by: string): string => (/["\n\r]/.test(t) || t.includes(by) || /^\s|\s$/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
/** The cells of a row as they are written, with their quotes */
export function rawCells(line: string, by: string): string[] {
  const out: string[] = [];
  let i = 0;
  for (;;) {
    const from = i;
    if (line[i] === '"') for (i++; i < line.length; i++) { if (line[i] !== '"') continue; if (line[i + 1] === '"') i++; else break; }
    while (i < line.length && line[i] !== by) i++;
    out.push(line.slice(from, i));
    if (i >= line.length) return out;
    i++;
  }
}
/** Of a table with one column, an empty cell would be an empty line, and that is no row */
const lineOf = (cells: string[], by: string): string => (cells.length === 1 && !cells[0] ? '""' : cells.join(by));
export const wide = (s: Sheet): number => s.rows.reduce((m, r) => Math.max(m, r.length), 0);
function moved(s: Sheet, from: number, by: number): void { for (let i = from; i < s.from.length; i++) { s.from[i]! += by; s.to[i]! += by; } }

export function setCell(s: Sheet, text: string, r: number, c: number, value: string): Patch {
  const [from, to] = [s.from[r]!, s.to[r]!];
  const raw = rawCells(text.slice(from, to), s.by);
  const row = s.rows[r]!;
  while (raw.length <= c) { raw.push(''); row.push(''); }
  raw[c] = quoted(value, s.by);
  row[c] = value;
  const insert = lineOf(raw, s.by);
  s.to[r] = from + insert.length;
  moved(s, r + 1, insert.length - (to - from));
  return { from, to, insert };
}
/** A part of another table, from this cell on. Rows that aren’t there yet are added */
export function setCells(s: Sheet, text: string, r: number, c: number, block: string[][]): Patch {
  const last = Math.min(r + block.length, s.rows.length);
  const many = wide(s);
  const [from, to] = [s.from[r]!, s.to[last - 1]!];
  const raw = block.map((cells, i) => {
    const there = r + i < last;
    const line = there ? rawCells(text.slice(s.from[r + i], s.to[r + i]), s.by) : Array<string>(many).fill('');
    const row = (s.rows[r + i] ??= [...line]);
    cells.forEach((v, k) => { while (line.length <= c + k) { line.push(''); row.push(''); } line[c + k] = quoted(v, s.by); row[c + k] = v; });
    return lineOf(line, s.by);
  });
  const insert = raw.join('\n');
  let at = from;
  const places = raw.map((l) => { const begin = at; at += l.length + 1; return [begin, begin + l.length] as const; });
  s.from.splice(r, last - r, ...places.map((x) => x[0]));
  s.to.splice(r, last - r, ...places.map((x) => x[1]));
  moved(s, r + block.length, insert.length - (to - from));
  return { from, to, insert };
}
export function addRow(s: Sheet, place: number, cells: string[]): Patch {
  const line = lineOf(cells.map((x) => quoted(x, s.by)), s.by);
  const last = s.rows.length;
  const from = place < last ? s.from[place]! : last ? s.to[last - 1]! : 0;
  const insert = place < last ? `${line}\n` : last ? `\n${line}` : line;
  const at = place < last || !last ? from : from + 1;
  moved(s, place, insert.length);
  s.rows.splice(place, 0, [...cells]);
  s.from.splice(place, 0, at);
  s.to.splice(place, 0, at + line.length);
  return { from, to: from, insert };
}
export function dropRow(s: Sheet, r: number): Patch {
  const last = s.rows.length - 1;
  const [from, to] = r < last ? [s.from[r]!, s.from[r + 1]!] : r ? [s.to[r - 1]!, s.to[r]!] : [s.from[0]!, s.to[0]!];
  for (const x of [s.rows, s.from, s.to]) x.splice(r, 1);
  moved(s, r, from - to);
  return { from, to, insert: '' };
}
/** The rows from `first` on in another order. Each goes as it is written */
export function orderRows(s: Sheet, text: string, first: number, order: number[]): Patch {
  const [from, to] = [s.from[first]!, s.to.at(-1)!];
  const lines = order.map((r) => text.slice(s.from[r], s.to[r]));
  s.rows.splice(first, order.length, ...order.map((r) => s.rows[r]!));
  let at = from;
  lines.forEach((l, i) => { s.from[first + i] = at; at += l.length; s.to[first + i] = at++; });
  return { from, to, insert: lines.join('\n') };
}
export function moveRow(s: Sheet, text: string, r: number, by: 1 | -1): Patch {
  const a = Math.min(r, r + by);
  const [x, gap, y] = [text.slice(s.from[a], s.to[a]), text.slice(s.to[a], s.from[a + 1]), text.slice(s.from[a + 1], s.to[a + 1])];
  const from = s.from[a]!;
  const to = s.to[a + 1]!;
  [s.rows[a], s.rows[a + 1]] = [s.rows[a + 1]!, s.rows[a]!];
  s.to[a] = from + y.length;
  s.from[a + 1] = s.to[a]! + gap.length;
  return { from, to, insert: y + gap + x };
}
/** The same change in every row: a column more, one less, or another order of them */
export function eachRow(s: Sheet, text: string, f: (cells: string[], row: number) => string[]): Patch {
  const many = wide(s);
  const [from, to] = [s.from[0]!, s.to.at(-1)!];
  const full = (x: string[]) => (x.length < many ? [...x, ...Array<string>(many - x.length).fill('')] : [...x]);
  let insert = '';
  const ends = s.rows.map((row, r) => {
    const raw = f(full(rawCells(text.slice(s.from[r], s.to[r]), s.by)), r);
    const gap = r ? text.slice(s.to[r - 1], s.from[r]) : '';
    s.rows[r] = f(full(row), r);
    insert += gap;
    const begin = from + insert.length;
    insert += lineOf(raw, s.by);
    return [begin, from + insert.length] as const;
  });
  ends.forEach(([a, b], r) => { s.from[r] = a; s.to[r] = b; });
  return { from, to, insert };
}
