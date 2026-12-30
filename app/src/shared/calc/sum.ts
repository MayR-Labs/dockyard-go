// Works out what somebody typed, such as 2(3+4)², sin 30 or 200 + 10%. Nothing in it is run as code

export class Wrong extends Error {}
export interface Ask { degrees: boolean; ans: number; memory: number }

const G = [676.520_368_121_885_1, -1259.139_216_722_402_8, 771.323_428_777_653_13, -176.615_029_162_140_59, 12.507_343_278_686_905, -0.138_571_095_265_720_12, 9.984_369_578_019_572e-6, 1.505_632_735_149_311_6e-7];
function gamma(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  x -= 1;
  const t = x + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * G.reduce((a, g, i) => a + g / (x + i + 1), 0.999_999_999_999_809_9);
}
export function factorial(n: number): number {
  if (n < 0 || n > 170) throw new Wrong(n < 0 ? 'There is no factorial of less than zero' : 'That is too large');
  if (!Number.isInteger(n)) return gamma(n + 1);
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}
const choose = (n: number, k: number, order: boolean) => {
  if (![n, k].every((x) => Number.isInteger(x) && x >= 0) || k > n) throw new Wrong('Use whole numbers, the larger one first');
  if (!order) k = Math.min(k, n - k);
  let r = 1;
  for (let i = 0; i < k && r < Infinity; i++) r = order ? r * (n - i) : (r * (n - i)) / (i + 1);
  return Math.round(r);
};
/** The point goes some places to the right, without the mistakes of a product */
const moved = (x: number, by: number) => { const [n, e = '0'] = String(x).split('e'); return Number(`${n}e${Number(e) + by}`); };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** What a function does, how many numbers it takes, and whether it takes or gives an angle */
const DOES: Record<string, [(...n: number[]) => number, number, ('in' | 'out')?]> = {
  sin: [Math.sin, 1, 'in'], cos: [Math.cos, 1, 'in'], tan: [Math.tan, 1, 'in'], asin: [Math.asin, 1, 'out'], acos: [Math.acos, 1, 'out'], atan: [Math.atan, 1, 'out'],
  sinh: [Math.sinh, 1], cosh: [Math.cosh, 1], tanh: [Math.tanh, 1], asinh: [Math.asinh, 1], acosh: [Math.acosh, 1], atanh: [Math.atanh, 1],
  ln: [Math.log, 1], log: [(x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)), -1], log2: [Math.log2, 1], exp: [Math.exp, 1], sqrt: [Math.sqrt, 1], cbrt: [Math.cbrt, 1], root: [(x, n) => (x < 0 && Math.abs(n!) % 2 === 1 ? -((-x) ** (1 / n!)) : x ** (1 / n!)), 2],
  abs: [Math.abs, 1], floor: [Math.floor, 1], ceil: [Math.ceil, 1], round: [(x, d = 0) => moved(Math.round(moved(x, d)), -d), -1], sign: [Math.sign, 1], fact: [factorial, 1], gamma: [(x) => gamma(x), 1],
  ncr: [(n, k) => choose(n!, k!, false), 2], npr: [(n, k) => choose(n!, k!, true), 2], mod: [(a, b) => a! - b! * Math.floor(a! / b!), 2], gcd: [gcd, 2], lcm: [(a, b) => Math.abs(a! * b!) / (gcd(a!, b!) || 1), 2],
  min: [Math.min, 0], max: [Math.max, 0], sum: [(...n) => n.reduce((a, b) => a + b, 0), 0], avg: [(...n) => n.reduce((a, b) => a + b, 0) / n.length, 0], hypot: [Math.hypot, 0],
};
const NAMES: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E, tau: 2 * Math.PI, 'τ': 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2, 'φ': (1 + Math.sqrt(5)) / 2 };
const ALIAS: Record<string, string> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', lg: 'log', '√': 'sqrt', '∛': 'cbrt', mean: 'avg', average: 'avg' };
const UP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

type Token = { is: 'number'; n: number } | { is: 'name'; name: string } | { is: 'op'; op: string } | { is: 'up'; n: number };
function tokens(text: string): Token[] {
  const out: Token[] = [];
  let t = text;
  while (t) {
    let m: RegExpExecArray | null;
    if ((m = /^\s+/.exec(t))) { t = t.slice(m[0].length); continue; }
    if ((m = /^(\d{1,3}(,\d{3})+(?![\d,])(\.\d+)?|\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(t)) && !inList(out, m[1]!)) out.push({ is: 'number', n: Number(m[0].replace(/,/g, '')) });
    else if ((m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(t))) out.push({ is: 'number', n: Number(m[0]) });
    else if ((m = /^[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/.exec(t))) out.push({ is: 'up', n: Number([...m[0]].map((c) => UP[c]).join('')) });
    else if ((m = /^(log2|[a-zA-Zπτφ]+|√|∛)/.exec(t))) out.push({ is: 'name', name: ALIAS[m[0].toLowerCase()] ?? m[0].toLowerCase() });
    else if ((m = /^(\*\*|[-+*/^()%!,;×÷−·|])/.exec(t))) out.push({ is: 'op', op: ({ '×': '*', '·': '*', '÷': '/', '−': '-', '**': '^', ';': ',' } as Record<string, string>)[m[0]] ?? m[0] });
    else throw new Wrong(`“${[...t][0]}” can’t be used here`);
    t = t.slice(m[0].length);
  }
  return out;
}
/** In max(1,200) the comma is between two numbers. In 1,200 it belongs to one */
const inList = (before: Token[], n: string): boolean => {
  if (!n.includes(',')) return false;
  let deep = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    const t = before[i]!;
    if (t.is !== 'op') continue;
    if (t.op === ')') deep++;
    if (t.op === '(' && deep-- === 0) { const f = before[i - 1]; return f?.is === 'name' && f.name in DOES && DOES[f.name]![1] !== 1; }
  }
  return false;
};

/** 10% on its own is 0.1. After a plus or minus it is a tenth of what stands before it */
interface Value { n: number; percent?: boolean }

export function work(text: string, ask: Ask): number {
  const all = tokens(text);
  let i = 0;
  let deep = 0;
  const op = (...ops: string[]) => { const t = all[i]; return t?.is === 'op' && ops.includes(t.op) ? t.op : null; };
  const need = (what: string) => { if (!op(what)) throw new Wrong(all[i] ? `Something is missing before “${show(all[i]!)}”` : 'It isn’t finished yet'); i++; };
  const show = (t: Token) => (t.is === 'op' ? t.op : t.is === 'name' ? t.name : String(t.n));
  const angle = ask.degrees ? Math.PI / 180 : 1;

  function sum(): Value {
    let a = product();
    for (let o; (o = op('+', '-')); ) {
      i++;
      const b = product();
      const n = b.percent ? a.n * b.n : b.n;
      a = { n: o === '+' ? plus(a.n, n) : plus(a.n, -n) };
    }
    return a;
  }
  function product(): Value {
    let a = unary();
    for (;;) {
      const o = op('*', '/') ?? (all[i]?.is === 'name' && (all[i] as { name: string }).name === 'mod' && !isOp(all[i + 1], '(') ? 'mod' : null);
      // 2π, 3(4) and (1)(2) are products as well
      const next = all[i];
      if (!o && !(next && (next.is === 'number' || next.is === 'name' || (next.is === 'op' && next.op === '(')))) return a;
      if (o) i++;
      const b = unary();
      if ((o === '/' || o === 'mod') && b.n === 0) throw new Wrong('Nothing can be divided by zero');
      a = { n: o === '/' ? a.n / b.n : o === 'mod' ? DOES.mod![0](a.n, b.n) : times(a.n, b.n) };
    }
  }
  function unary(): Value {
    const o = op('-', '+');
    if (!o) return power();
    i++;
    const v = unary();
    return { ...v, n: o === '-' ? -v.n : v.n };
  }
  function power(): Value {
    const a = after();
    if (!op('^')) return a;
    i++;
    const b = unary();
    return { n: a.n ** b.n };
  }
  function after(): Value {
    let v: Value = { n: one() };
    for (;;) {
      const t = all[i];
      if (t?.is === 'up') { i++; v = { n: v.n ** t.n }; }
      else if (op('!')) { i++; v = { n: factorial(v.n) }; }
      else if (op('%')) { i++; v = { n: v.n / 100, percent: true }; }
      else return v;
    }
  }
  function one(): number {
    if (++deep > 200) throw new Wrong('That is too long');
    try {
      const t = all[i++];
      if (!t) throw new Wrong('It isn’t finished yet');
      if (t.is === 'number') return t.n;
      if (t.is === 'op' && t.op === '(') { const v = sum().n; if (i < all.length) need(')'); return v; }
      if (t.is === 'op' && t.op === '|') { const v = sum().n; need('|'); return Math.abs(v); }
      if (t.is === 'name') {
        if (t.name === 'ans') return ask.ans;
        if (t.name === 'm') return ask.memory;
        const f = DOES[t.name];
        if (!f) { if (t.name in NAMES) return NAMES[t.name]!; throw new Wrong(`What is “${t.name}”?`); }
        const [run, takes, turn] = f;
        // sin²(30) is what people write for (sin 30)²
        const up = all[i]?.is === 'up' ? (all[i++] as { n: number }).n : null;
        const n: number[] = [];
        if (op('(')) { i++; n.push(sum().n); while (op(',')) { i++; n.push(sum().n); } if (i < all.length) need(')'); } else n.push(power().n);
        if (turn === 'in' && ask.degrees) n[0]! %= 360; // whole turns change nothing, and small numbers are truer
        if (takes > 0 && n.length !== takes) throw new Wrong(`${t.name} needs ${takes === 1 ? 'one number' : `${takes} numbers, with a comma between them`}`);
        let v = run(...(turn === 'in' ? n.map((x) => x * angle) : n));
        if (turn === 'in') { if (t.name === 'tan' && Math.abs(Math.cos(n[0]! * angle)) < 1e-15) throw new Wrong('There is no tangent of that'); if (Math.abs(v) < 1e-15) v = 0; }
        if (turn === 'out') v /= angle;
        return up === null ? v : v ** up;
      }
      throw new Wrong(t.is === 'op' && t.op === ')' ? 'There is a “)” too many' : `Something is missing before “${show(t)}”`);
    } finally { deep--; }
  }
  if (!all.length) throw new Wrong('');
  const v = sum().n;
  if (i < all.length) throw new Wrong(op(')') ? 'There is a “)” too many' : `“${show(all[i]!)}” can’t be there`);
  if (Number.isNaN(v)) throw new Wrong('That has no answer');
  if (!Number.isFinite(v)) throw new Wrong('That is too large');
  return v;
}
const isOp = (t: Token | undefined, op: string) => t?.is === 'op' && t.op === op;

// 0.1 + 0.2 is 0.3 for everybody but a computer. What is behind the last place that was typed is taken off again
const places = (n: number) => { const [, d = '', e = '0'] = /^-?\d*\.?(\d*)(?:e([+-]\d+))?$/.exec(String(n)) ?? []; return Math.max(0, d.length - Number(e)); };
const plus = (a: number, b: number) => { const r = a + b; const p = Math.max(places(a), places(b)); return p <= 12 && Math.abs(r) < 1e9 ? Number(r.toFixed(p)) : r; };
const times = (a: number, b: number) => { const r = a * b; const p = places(a) + places(b); return p <= 12 && Math.abs(r) < 1e9 ? Number(r.toFixed(p)) : r; };

/** 1234567.5 as 1,234,567.5. Not more digits than are true */
export function neat(n: number, most = 12): string {
  if (!Number.isFinite(n)) return '';
  if (n === 0) return '0';
  const size = Math.abs(n);
  if (size >= 1e15 || size < 1e-9) { const [a, e] = n.toExponential(most - 3).split('e') as [string, string]; return `${a.replace(/\.?0+$/, '')}e${e.replace('+', '')}`; }
  // A whole number is shown whole
  const [whole, rest = ''] = (Number.isInteger(n) ? String(n) : n.toFixed(Math.min(20, Math.max(0, most - Math.floor(Math.log10(size)) - 1)))).split('.') as [string, string?];
  const end = rest.replace(/0+$/, '');
  return whole.replace(/\B(?=(\d{3})+$)/g, ',') + (end ? `.${end}` : '');
}
