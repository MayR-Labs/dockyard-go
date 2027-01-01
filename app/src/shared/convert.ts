// The same data written in another way, and what would be lost by it. Nothing is lost in silence: whoever saves is told first.
import { each, type Format, isNumber, type Kind, type Node, onlyText } from './data.ts';
import { quoted } from './sheet.ts';

export type Out = Exclude<Format, 'md'>;
export interface Made { text: string; lost: string[] }
export type Done = Made | { no: string };

/** What every format can say: values, lists, and names with values */
interface Plain { kind: 'object' | 'array' | 'string' | 'number' | 'bool' | 'null'; text: string; kids: [string, Plain][] }
const one = (kind: Plain['kind'], text = '', kids: [string, Plain][] = []): Plain => ({ kind, text, kids });
const many = (n: number, what: string) => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;
class Lost {
  readonly #all = new Map<string, number>();
  /** `say` gets how often it happened */
  add(say: string): void { this.#all.set(say, (this.#all.get(say) ?? 0) + 1); }
  get list(): string[] { return [...this.#all].map(([say, n]) => say.replace('{n}', n.toLocaleString('en')).replace(/\{(\w+)\|(\w+)\}/g, (_, a: string, b: string) => (n === 1 ? a : b))); }
}

/** A number as JSON writes it. YAML also knows 0x1f, .5 and .inf */
export function numberOf(text: string): string | null {
  if (isNumber(text)) return text;
  const t = text.replace(/^\+/, '');
  if (/^-?0[xo][\da-f]+$/i.test(t)) { const n = BigInt(t.replace('-', '')); return String(t.startsWith('-') ? -n : n); }
  const tidy = t.replace(/^(-?)0+(?=\d)/, '$1').replace(/^(-?)\./, '$10.').replace(/\.(?=$|e)/i, '');
  return isNumber(tidy) ? tidy : null;
}

function fromXml(n: Node, lost: Lost): Plain {
  const words = onlyText(n);
  const kids = n.kids!.filter((k) => { if (k.kind === 'comment') lost.add('{n} {comment|comments}'); if (k.kind === 'instruction') lost.add('{n} {instruction|instructions} for programs (<?…?>)'); return !['comment', 'instruction'].includes(k.kind); });
  if (!n.attrs!.length && !kids.length) return one('string');
  if (!n.attrs!.length && (words !== null || kids.every((k) => k.kind !== 'element'))) return one('string', kids.map((k) => k.text).join(''));
  const out: [string, Plain][] = n.attrs!.map(([k, v]) => [`@${k}`, one('string', v)]);
  const text = kids.filter((k) => k.kind !== 'element').map((k) => k.text);
  const elements = kids.filter((k) => k.kind === 'element');
  const by = new Map<string, Node[]>();
  for (const k of elements) by.set(String(k.key), [...(by.get(String(k.key)) ?? []), k]);
  const order = elements.map((k) => String(k.key)).filter((k, i, all) => k !== all[i - 1]);
  if (new Set(order).size < order.length) lost.add('The order of elements, where some of the same name stand apart');
  if (text.length && elements.length) lost.add('Where words stand between elements. They come together as “#text”');
  for (const [k, all] of by) out.push([k, all.length === 1 ? fromXml(all[0]!, lost) : one('array', '', all.map((x, i) => [String(i), fromXml(x, lost)]))]);
  if (text.length) out.push(['#text', one('string', text.join(' '))]);
  return one('object', '', out);
}
/** From the tree of any of them */
function plain(roots: Node[], from: Format, raw: string, lost: Lost): Plain {
  if (from === 'xml') {
    const root = roots.find((n) => n.kind === 'element');
    for (const n of roots) if (n.kind === 'comment') lost.add('{n} {comment|comments}');
    if (/<!DOCTYPE/i.test(raw)) lost.add('The DOCTYPE');
    return root ? one('object', '', [[String(root.key), fromXml(root, lost)]]) : one('null');
  }
  if ((from === 'yaml' || from === 'toml') && /^\s*#|\s#\s/m.test(raw)) lost.add('The comments');
  if (from === 'yaml' && /(^|[\s[{,])\*[\w-]+/m.test(raw) && /(^|\s)&[\w-]+/m.test(raw)) lost.add('That something is used in several places (& and *). It is written out in each of them');
  const go = (n: Node): Plain => {
    if (n.kids) return one(n.kind as 'object' | 'array', '', n.kids.map((k) => [String(k.key), go(k)]));
    if (n.kind === 'number') {
      const t = numberOf(n.text);
      if (t === null) { lost.add('{n} {value|values} such as infinity, which {becomes|become} text'); return one('string', n.text); }
      return one('number', t);
    }
    if (from === 'toml' && n.kind === 'string' && /^(\d{4}-\d\d-\d\d|\d\d:\d\d)/.test(n.text)) lost.add('That {n} {value is a date or a time. It becomes|values are dates or times. They become} text');
    return one(n.kind as Plain['kind'], n.text);
  };
  return roots[0] ? go(roots[0]) : one('null');
}

/** Names that are there twice. Most programs take the last one */
function once(kids: [string, Plain][], lost: Lost): [string, Plain][] {
  const last = new Map(kids.map(([k], i) => [k, i]));
  if (last.size === kids.length) return kids;
  for (const [k] of kids.filter(([x], i) => last.get(x) !== i)) lost.add(`The first of two values with the name “${k.slice(0, 40)}”`);
  return kids.filter(([k], i) => last.get(k) === i);
}

function json(n: Plain, pad = ''): string {
  if (n.kind === 'string') return JSON.stringify(n.text);
  if (n.kind !== 'object' && n.kind !== 'array') return n.text || 'null';
  const [a, b] = n.kind === 'array' ? '[]' : '{}';
  if (!n.kids.length) return `${a}${b}`;
  return `${a}\n${n.kids.map(([k, v]) => `${pad}  ${n.kind === 'object' ? `${JSON.stringify(k)}: ` : ''}${json(v, `${pad}  `)}`).join(',\n')}\n${pad}${b}`;
}

/** Whether YAML would take it for something else if it had no quotes */
const unsafe = (t: string) => t === '' || /^[\s\-?:,[\]{}#&*!|>'"%@`]|^(~|null|true|false|yes|no|on|off|y|n|\.nan|[-+]?\.inf)$|^[-+.]?\d|: |:$| #|[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff\ud800-\udfff]|\s$|^(---|\.\.\.)|^(=|<<)$/i.test(t);
const yamlText = (t: string) => (unsafe(t) ? JSON.stringify(t).replace(/[\u007f-\u009f\u2028\u2029\ufeff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) : t);
function yaml(n: Plain, pad: string, lost: Lost): string {
  if (n.kind === 'string') {
    // Several lines as they are, if nothing in them could be taken for something else
    if (/[^\n]\n/.test(n.text) && !/^[\s]|[^\S\n]\n|[^\S\n]$|[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029\ufeff\ud800-\udfff]/.test(n.text)) return `${/\n\n$/.test(n.text) ? '|+' : n.text.endsWith('\n') ? '|' : '|-'}\n${n.text.replace(/\n$/, '').split('\n').map((l) => (l ? `${pad}${l}` : '')).join('\n')}`;
    return yamlText(n.text);
  }
  if (n.kind !== 'object' && n.kind !== 'array') return n.text || 'null';
  if (!n.kids.length) return n.kind === 'array' ? '[]' : '{}';
  const kids = n.kind === 'object' ? once(n.kids, lost) : n.kids;
  return kids.map(([k, v]) => {
    const full = (v.kind === 'object' || v.kind === 'array') && v.kids.length > 0;
    if (n.kind === 'array') return `${pad}- ${full ? yaml(v, `${pad}  `, lost).slice(pad.length + 2) : yaml(v, `${pad}  `, lost)}`;
    return `${pad}${yamlText(k)}:${full ? '\n' : ' '}${yaml(v, `${pad}  `, lost)}`;
  }).join('\n');
}

const tomlKey = (k: string) => (/^[\w-]+$/.test(k) ? k : JSON.stringify(k).replace(/\u007f/g, '\\u007F'));
function toml(root: Plain, lost: Lost): string {
  const value = (v: Plain): string => {
    if (v.kind === 'string') return JSON.stringify(v.text).replace(/\u007f/g, '\\u007F').replace(/\\u(d[89ab][0-9a-f]{2})/gi, () => { lost.add('{n} broken {sign|signs} in text'); return '\ufffd'; });
    if (v.kind === 'number') {
      if (/^-?\d+$/.test(v.text)) { const n = BigInt(v.text); if (n > 9223372036854775807n || n < -9223372036854775808n) { lost.add('{n} whole {number that is too long for TOML. It becomes|numbers that are too long for TOML. They become} text'); return JSON.stringify(v.text); } }
      else if (v.text.replace(/e.*$/i, '').replace(/\D|^-?0?\.?0*/g, '').length > 17) lost.add('Programs that read TOML keep only about 17 digits of {n} long {number|numbers}');
      return v.text;
    }
    if (v.kind === 'bool') return v.text;
    if (v.kind === 'array') return `[${v.kids.filter(([, x]) => !none(x)).map(([, x]) => value(x)).join(', ')}]`;
    return v.kids.length ? `{ ${once(v.kids, lost).filter(([, x]) => !none(x)).map(([k, x]) => `${tomlKey(k)} = ${value(x)}`).join(', ')} }` : '{}';
  };
  const none = (v: Plain) => { if (v.kind !== 'null') return false; lost.add('{n} empty {value|values} (null). TOML has nothing for that, so {it is|they are} left out'); return true; };
  const group = (v: Plain) => v.kind === 'object' || (v.kind === 'array' && v.kids.length > 0 && v.kids.every(([, x]) => x.kind === 'object'));
  const out: string[] = [];
  const table = (v: Plain, path: string[]): void => {
    const kids = once(v.kids, lost).filter(([, x]) => !none(x));
    const first = kids.findIndex(([, x]) => group(x));
    if (first >= 0 && kids.slice(first).some(([, x]) => !group(x))) lost.add('The order of some names: in TOML, single values come before groups');
    for (const [k, x] of kids) if (!group(x)) out.push(`${tomlKey(k)} = ${value(x)}`);
    for (const [k, x] of kids) {
      if (!group(x)) continue;
      const at = [...path, tomlKey(k)];
      for (const [head, y] of x.kind === 'object' ? [[`[${at.join('.')}]`, x] as const] : x.kids.map(([, z]) => [`[[${at.join('.')}]]`, z] as const)) { if (out.length) out.push(''); out.push(head); table(y, at); }
    }
  };
  table(root, []);
  return out.join('\n');
}

// What XML allows in a text, and in a name
const BAD = /[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;
const NAME = /^[A-Za-z_\u00c0-\uffef][\w.\-\u00b7\u00c0-\uffef]*$/;
function xml(root: Plain, lost: Lost): string {
  const safe = (t: string) => t.replace(BAD, () => { lost.add('{n} {sign|signs} that XML doesn’t allow'); return ''; }).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const name = (k: string) => {
    if (NAME.test(k)) return k;
    const fit = k.replace(/[^\w.\-\u00b7\u00c0-\uffef]/g, '_').replace(/^(?![A-Za-z_\u00c0-\uffef])/, '_');
    lost.add(`The name “${k.slice(0, 40)}”, which XML doesn’t allow. It becomes “${fit.slice(0, 40)}”`);
    return fit;
  };
  const go = (k: string, v: Plain, pad: string): string => {
    const tag = name(k);
    if (v.kind === 'array') {
      if (!v.kids.length) { lost.add('{n} empty {list|lists}'); return ''; }
      return v.kids.map(([, x]) => (x.kind === 'array' ? `${pad}<${tag}>\n${go('item', x, `${pad}  `)}${pad}</${tag}>\n` : go(k, x, pad))).join('');
    }
    if (v.kind !== 'object') return v.kind === 'null' || v.text === '' ? `${pad}<${tag}/>\n` : `${pad}<${tag}>${safe(v.text)}</${tag}>\n`;
    const attrs = v.kids.filter(([x, y]) => x.startsWith('@') && NAME.test(x.slice(1)) && !y.kids.length && y.kind !== 'object' && y.kind !== 'array');
    const rest = v.kids.filter((x) => !attrs.includes(x));
    const head = `${pad}<${tag}${attrs.map(([x, y]) => ` ${x.slice(1)}="${safe(y.text).replace(/"/g, '&quot;').replace(/[\n\t\r]/g, (c) => `&#${c.charCodeAt(0)};`)}"`).join('')}`;
    if (!rest.length) return `${head}/>\n`;
    if (rest.length === 1 && rest[0]![0] === '#text' && !rest[0]![1].kids.length) return `${head}>${safe(rest[0]![1].text)}</${tag}>\n`;
    return `${head}>\n${rest.map(([x, y]) => (x === '#text' && !y.kids.length ? `${pad}  ${safe(y.text)}\n` : go(x, y, `${pad}  `))).join('')}${pad}</${tag}>\n`;
  };
  const only = root.kind === 'object' && root.kids.length === 1 && root.kids[0]![1].kind !== 'array' ? root.kids[0]! : null;
  const typed = new Set<Kind>();
  const see = (v: Plain) => { typed.add(v.kind); for (const [, x] of v.kids) see(x); };
  see(root);
  if (typed.has('number') || typed.has('bool') || typed.has('null')) lost.add('What is a number, yes or no, or nothing. In XML all of it is text');
  const body = only ? go(only[0], only[1], '') : root.kind === 'array' ? `<root>\n${go('item', root, '  ')}</root>\n` : go('root', root, '');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}`.trimEnd();
}

function csv(root: Plain, by: string, lost: Lost): Done {
  // A list that has a name, and is all there is
  const list = root.kind === 'object' && root.kids.length === 1 && root.kids[0]![1].kind === 'array' ? root.kids[0]![1] : root;
  if (list.kind !== 'array') return { no: 'Only a list can be a table, and this isn’t one. To save a list that is in it, choose it in Table and copy it as CSV.' };
  if (!list.kids.length) return { no: 'The list is empty.' };
  if (list !== root) lost.add(`The name of the list, “${root.kids[0]![0].slice(0, 40)}”`);
  const all = list.kids.map(([, v]) => v);
  const rows = all.every((v) => v.kind === 'array');
  const named = !rows && all.some((v) => v.kind === 'object');
  if (named && all.some((v) => v.kind !== 'object')) return { no: 'Some things in the list have names in them and others don’t, so they have no columns in common.' };
  const columns: string[] = [];
  const seen = new Map<string, number>();
  if (named) for (const v of all) for (const [k] of v.kids) if (!seen.has(k)) { seen.set(k, columns.length); columns.push(k); }
  if (columns.length > 2000) return { no: `It would have ${many(columns.length, 'column')}. The things in the list aren’t alike.` };
  const inside = new Set<string>();
  const flat = (v: Plain | undefined, c: string): string => {
    if (!v || v.kind === 'null') return '';
    if (v.kind !== 'object' && v.kind !== 'array') return v.text;
    inside.add(c);
    return json(v).replace(/\n\s*/g, ' ');
  };
  const kinds = new Set<string>();
  const see = (v: Plain) => { kinds.add(v.kind); if (v.kind === 'string' && (isNumber(v.text) || /^(true|false|null)$/.test(v.text))) kinds.add('like'); };
  const lines = all.map((v) => {
    const cells = named ? (() => { const r = Array<string>(columns.length).fill(''); for (const [k, x] of once(v.kids, lost)) { see(x); r[seen.get(k)!] = flat(x, k); } if (v.kids.length < columns.length) kinds.add('gone'); return r; })() : rows ? v.kids.map(([, x], i) => { see(x); return flat(x, String(i + 1)); }) : [(see(v), flat(v, '1'))];
    return cells.length === 1 && !cells[0] ? '""' : cells.map((c) => quoted(c, by)).join(by);
  });
  if (inside.size) lost.add(`The shape of what has more in it: ${[...inside].slice(0, 4).map((x) => `“${x.slice(0, 30)}”`).join(', ')}${inside.size > 4 ? ' and others' : ''}. It is written as JSON in one cell`);
  if (kinds.has('null') || kinds.has('gone')) lost.add('The difference between nothing, a name that is missing, and an empty text');
  if (kinds.has('like') || kinds.has('bool')) lost.add('What is text and what is a number, or yes and no. In a table all of it is text');
  return { text: [...(named ? [columns.map((c) => quoted(c, by)).join(by)] : []), ...lines].join('\n'), lost: [] };
}

/** `raw` is the text that it was read from, and has the comments */
export function convert(roots: Node[], from: Format, raw: string, to: Out): Done {
  if (from === to) return { text: raw, lost: [] };
  const lost = new Lost();
  const root = plain(roots, from, raw, lost);
  let text: string;
  if (to === 'json') { const twice = (v: Plain): void => { if (v.kind === 'object') once(v.kids, lost); for (const [, x] of v.kids) twice(x); }; if (from === 'yaml') twice(root); text = json(root); }
  else if (to === 'yaml') text = yaml(root, '', lost);
  else if (to === 'toml') {
    if (root.kind !== 'object') return { no: 'TOML begins with names, and this is a list or a single value.' };
    text = toml(root, lost);
  } else if (to === 'xml') text = xml(root, lost);
  else { const made = csv(root, to === 'tsv' ? '\t' : ',', lost); if ('no' in made) return made; text = made.text; }
  return { text: text && `${text}\n`, lost: lost.list };
}
/** What a program would get that reads it. Long numbers are rounded, as they are there */
export function valueOf(n: Node): unknown {
  if (n.kind === 'array') return n.kids!.map(valueOf);
  if (n.kind === 'object') { const o: Record<string, unknown> = {}; for (const k of n.kids!) Object.defineProperty(o, String(k.key), { value: valueOf(k), enumerable: true, configurable: true, writable: true }); return o; }
  return n.kind === 'number' ? Number(numberOf(n.text) ?? n.text) : n.kind === 'bool' ? n.text === 'true' : n.kind === 'null' ? null : n.text;
}
/** Numbers that most programs would round, because they have more digits than those can hold */
export function longNumbers(roots: Node[]): number { let n = 0; each(roots, (x) => { if (x.kind === 'number' && /^-?\d{16,}$/.test(x.text) && BigInt(x.text) !== BigInt(Number(x.text))) n++; }); return n; }
