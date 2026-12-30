// Reads what needs more than a few lines to be read: YAML, TOML and Markdown
import { parse, TomlDate, TomlError } from 'smol-toml';
import { type Alias, type Document, isAlias, isMap, isScalar, isSeq, LineCounter, type Node as Yaml, type Pair, parseAllDocuments } from 'yaml';
import { toLightHtml } from '../docs/html.ts';
import type { Bare, Format } from '../shared/data.ts';

export interface Wrong { message: string; line: number; column: number }
export type Read = { html: string } | { tree: Bare } | { wrong: Wrong };
const MOST = 500_000;

class TooMuch extends Error {}
function counted(): () => void { let n = 0; return () => { if (++n > MOST) throw new TooMuch('There is too much in it to be shown as a tree'); }; }

function yaml(text: string): Bare {
  const lines = new LineCounter();
  const all = parseAllDocuments(text, { lineCounter: lines, uniqueKeys: false, intAsBigInt: true, logLevel: 'silent' });
  if (!Array.isArray(all) || !all.length) return { kind: 'null', key: null, text: 'null' };
  const one = counted();
  const from = (doc: Document.Parsed, n: Yaml | null | undefined, key: Bare['key'], inside: Yaml[]): Bare => {
    one();
    if (isAlias(n)) {
      const real = (n as Alias).resolve(doc) as Yaml | undefined;
      // Something that has itself in it has no end
      return !real || inside.includes(real) ? { kind: 'string', key, text: `*${(n as Alias).source}` } : from(doc, real, key, inside);
    }
    if (n && inside.length > 400) throw new TooMuch('It is nested too deeply to be shown as a tree');
    if (isMap(n)) return { kind: 'object', key, text: '', kids: (n.items as Pair<Yaml, Yaml>[]).map((p) => from(doc, p.value, isScalar(p.key) ? String(p.key.source ?? p.key.value) : String(p.key), [...inside, n])) };
    if (isSeq(n)) return { kind: 'array', key, text: '', kids: (n.items as Yaml[]).map((x, i) => from(doc, x, i, [...inside, n])) };
    const v = isScalar(n) ? n.value : null;
    if (v === null || v === undefined) return { kind: 'null', key, text: 'null' };
    if (typeof v === 'boolean') return { kind: 'bool', key, text: String(v) };
    if (typeof v === 'number' || typeof v === 'bigint') return { kind: 'number', key, text: (isScalar(n) && n.source) || String(v) };
    return { kind: 'string', key, text: String(v) };
  };
  const bad = all.flatMap((d) => d.errors)[0];
  if (bad) { const at = lines.linePos(bad.pos[0]); throw Object.assign(new Error(bad.message.split('\n')[0]!.replace(/ at line \d+, column \d+:?$/, '')), { line: at.line, column: at.col }); }
  return all.length === 1 ? from(all[0]!, all[0]!.contents, null, []) : { kind: 'array', key: null, text: '', kids: all.map((d, i) => from(d, d.contents, i, [])) };
}
function toml(text: string): Bare {
  const one = counted();
  const from = (v: unknown, key: Bare['key']): Bare => {
    one();
    if (Array.isArray(v)) return { kind: 'array', key, text: '', kids: v.map((x, i) => from(x, i)) };
    if (v instanceof TomlDate) return { kind: 'string', key, text: v.toISOString() };
    if (v && typeof v === 'object') return { kind: 'object', key, text: '', kids: Object.entries(v).map(([k, x]) => from(x, k)) };
    return { kind: typeof v === 'boolean' ? 'bool' : typeof v === 'number' || typeof v === 'bigint' ? 'number' : 'string', key, text: String(v) };
  };
  return from(parse(text, { integersAsBigInt: true }), null);
}

export function read(format: Format, text: string): Read {
  try {
    if (format === 'md') return { html: toLightHtml(text) };
    return { tree: format === 'toml' ? toml(text) : yaml(text) };
  } catch (e) {
    const x = e as Error & { line?: number; column?: number };
    const message = e instanceof TomlError ? x.message.split('\n')[0]!.replace(/^Invalid TOML document:\s*/, '') : e instanceof RangeError ? 'It is nested too deeply to be shown as a tree' : x.message;
    return { wrong: { message: message[0]?.toUpperCase() + message.slice(1), line: x.line ?? 0, column: x.column ?? 0 } };
  }
}
