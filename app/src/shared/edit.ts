// Changes in JSON that are made in its tree. The text is what counts: each change is a small one in it, so the order
// of names, long numbers and the way that the rest is written stay as they were, and both have the same undo.
import { each, type Kind, type Node, readJson, write } from './data.ts';

/** What goes in the place of a part of the text */
export interface Patch { from: number; to: number; insert: string }
export const patch = (text: string, p: Patch): string => text.slice(0, p.from) + p.insert + text.slice(p.to);

export const literal = (kind: Kind, text: string): string => (kind === 'string' ? JSON.stringify(text) : kind === 'object' ? '{}' : kind === 'array' ? '[]' : kind === 'null' ? 'null' : text);
const begin = (n: Node): number => n.name ?? n.from!;
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/** How far one step goes in, as it is in the rest of the text */
export const stepOf = (text: string): string => /^[ \t]*[^ \t\n].*[[{][ \t]*\n([ \t]+)/m.exec(text.slice(0, 20_000))?.[1]?.replace(/^(\t).*/, '$1').slice(0, 8) ?? /^[[{]\s*?\n([ \t]+)/.exec(text)?.[1] ?? '  ';
const margin = (text: string, at: number): string => { const from = text.lastIndexOf('\n', at - 1) + 1; return /^[ \t]*/.exec(text.slice(from, from + 400))![0]; };

/** What was written, on lines of its own or as short as it can be. Values and names stay letter for letter */
export function neat(n: Node, text: string, how: { small?: boolean; sort?: boolean; step?: string } = {}, pad = ''): string {
  if (!n.kids) return text.slice(n.from, n.to);
  const order = new Intl.Collator('en', { numeric: true });
  const go = (x: Node, pad_: string): string => {
    if (!x.kids) return text.slice(x.from, x.to);
    const [a, b] = x.kind === 'array' ? '[]' : '{}';
    if (!x.kids.length) return `${a}${b}`;
    const deeper = pad_ + (how.step ?? '  ');
    const kids = how.sort && x.kind === 'object' ? [...x.kids].sort((p, q) => order.compare(String(p.key), String(q.key)) || 0) : x.kids;
    const all = kids.map((k) => (x.kind === 'object' ? `${text.slice(k.name, k.nameTo)}:${how.small ? '' : ' '}` : '') + go(k, deeper));
    return how.small ? `${a}${all.join(',')}${b}` : `${a}\n${deeper}${all.join(`,\n${deeper}`)}\n${pad_}${b}`;
  };
  // Lines of a log each stay one line
  return n.lines ? n.kids.map((k) => neat(k, text, { ...how, small: true })).join('\n') : go(n, pad);
}

/** Another value in its place */
export const put = (n: Node, value: string): Patch => ({ from: n.from!, to: n.to!, insert: value });
export const rename = (n: Node, name: string): Patch => ({ from: n.name!, to: n.nameTo!, insert: JSON.stringify(name) });
/** A name that isn’t there yet */
export function freeKey(c: Node, name = 'name'): string {
  const has = new Set(c.kids!.map((k) => k.key));
  for (let i = 1, x = name; ; x = `${name.replace(/\d+$/, '')}${++i}`) if (!has.has(x)) return x;
}
/** One more in an object or a list, before the one that has this place now */
export function add(c: Node, text: string, place: number, value: string, name: string | null = null): Patch {
  const kids = c.kids!;
  const first = kids[0];
  const named = c.kind === 'object' ? JSON.stringify(name ?? freeKey(c)) + (first ? text.slice(first.nameTo, first.from) : /":\S/.test(text) && !/": /.test(text) ? ':' : ': ') : '';
  if (!first) {
    const whole = text.trim();
    const lined = whole.includes('\n') || whole.length <= 2;
    const outer = margin(text, c.from!);
    return { from: c.from! + 1, to: c.to! - 1, insert: lined ? `\n${outer}${stepOf(text)}${named}${value}\n${outer}` : named + value };
  }
  const gap = c.lines ? '' : text.slice(c.from! + 1, begin(first));
  const between = c.lines ? '\n' : kids[1] ? text.slice(first.to, begin(kids[1])) : gap.includes('\n') ? `,\n${gap.slice(gap.lastIndexOf('\n') + 1)}` : /[:,] /.test(text) ? ', ' : ',';
  if (place <= 0) return { from: begin(first), to: begin(first), insert: named + value + between };
  const before = kids[Math.min(place, kids.length) - 1]!;
  return { from: before.to!, to: before.to!, insert: between + named + value };
}
export function remove(n: Node): Patch {
  const kids = n.up!.kids!;
  const i = kids.indexOf(n);
  if (kids[i + 1]) return { from: begin(n), to: begin(kids[i + 1]!), insert: '' };
  return i > 0 ? { from: kids[i - 1]!.to!, to: n.to!, insert: '' } : n.up!.lines ? { from: n.from!, to: n.to!, insert: '' } : { from: n.up!.from! + 1, to: n.up!.to! - 1, insert: '' };
}
/** It and the one beside it change places */
export function move(n: Node, text: string, by: 1 | -1): Patch | null {
  const kids = n.up?.kids ?? [];
  const i = kids.indexOf(n);
  const [a, b] = by === 1 ? [n, kids[i + 1]] : [kids[i - 1], n];
  if (!a || !b) return null;
  return { from: begin(a), to: b.to!, insert: text.slice(begin(b), b.to) + text.slice(a.to, begin(b)) + text.slice(begin(a), a.to) };
}

export const TYPES = { string: 'Text', number: 'Number', bool: 'Yes or no', null: 'Nothing', object: 'Object', array: 'List' } as const;
export type Type = keyof typeof TYPES;
/** The same, as something else. It says why if that can’t be */
export function turn(n: Node, text: string, to: Type): string | { why: string } {
  const own = text.slice(n.from, n.to);
  const pad = margin(text, n.from!);
  const step = stepOf(text);
  const small = !text.includes('\n');
  const inside = (kids: string[], [a, b]: string): string => (!kids.length ? `${a}${b}` : small ? `${a}${kids.join(',')}${b}` : `${a}\n${pad}${step}${kids.join(`,\n${pad}${step}`)}\n${pad}${b}`);
  if (to === n.kind) return own;
  if (to === 'null') return 'null';
  if (to === 'string') return JSON.stringify(n.kids ? write(n, false) : n.kind === 'null' ? '' : n.text);
  if (to === 'number') {
    const t = n.kind === 'bool' ? String(Number(n.text === 'true')) : n.kind === 'null' ? '0' : n.text.trim();
    return !n.kids && NUMBER.test(t) ? t : { why: n.kids ? 'What has more in it can’t be a number' : `“${t.slice(0, 40)}” isn’t a number` };
  }
  if (to === 'bool') {
    const t = n.kind === 'null' ? 'false' : n.text.trim().toLowerCase();
    return !n.kids && /^(true|yes|1)$/.test(t) ? 'true' : !n.kids && /^(false|no|0|)$/.test(t) ? 'false' : { why: n.kids ? 'What has more in it can’t be yes or no' : `“${n.text.slice(0, 40)}” is neither yes nor no` };
  }
  const kids = n.kids?.map((k) => neat(k, text, { step, small }, pad + step));
  const colon = small ? ':' : ': ';
  if (to === 'array') return inside(kids ?? (n.kind === 'null' ? [] : [own]), '[]');
  return inside(kids ? kids.map((k, i) => `"${i}"${colon}${k}`) : n.kind === 'null' ? [] : [`"value"${colon}${own}`], '{}');
}
/** What was typed, as a value of its kind */
export function typed(kind: Kind, text: string): string | { why: string } {
  if (kind === 'string') return JSON.stringify(text);
  const t = text.trim();
  if (kind === 'number') return NUMBER.test(t) ? t : { why: `“${t.slice(0, 40)}” isn’t a number in JSON. Make it a text first, or write it like 1234.5` };
  return /^(true|yes)$/i.test(t) ? 'true' : /^(false|no)$/i.test(t) ? 'false' : { why: 'It is either true or false' };
}

const shift = (n: Node, by: number): void => each([n], (x) => { x.from! += by; x.to! += by; if (x.name !== undefined) { x.name += by; x.nameTo! += by; } });
/** What was open stays open */
export function asBefore(now: Node, was: Node | undefined): void {
  if (!was?.kids || !now.kids) return;
  now.open = was.open;
  const by = now.kind === 'object' && was.kind === 'object' ? new Map(was.kids.map((k) => [k.key, k])) : null;
  now.kids.forEach((k, i) => asBefore(k, by ? by.get(k.key) : was.kids![i]));
}
/** After a change inside of `c`, only that is read again, so a large file stays quick. `text` is the new one */
export function reread(c: Node, text: string, by: number): Node {
  if (!c.up) { const all = readJson(text); asBefore(all, c); return all; }
  const now = readJson(text.slice(c.from, c.to! + by), c.from);
  asBefore(now, c);
  Object.assign(now, { key: c.key, up: c.up, name: c.name, nameTo: c.nameTo });
  c.up.kids![c.up.kids!.indexOf(c)] = now;
  for (let n = now; n.up; n = n.up) {
    const kids = n.up.kids!;
    if (by) for (let i = kids.indexOf(n) + 1; i < kids.length; i++) shift(kids[i]!, by);
    n.up.to! += by;
  }
  return now;
}
/** The smallest that has this place in it */
export function nodeAt(root: Node, at: number): Node {
  let n = root;
  for (;;) {
    const kid: Node | undefined = n.kids?.find((k) => begin(k) <= at && at <= k.to!);
    if (!kid) return n;
    n = kid;
  }
}
