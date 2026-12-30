// Whole numbers the way a program has them: so many bits, with or without a sign

import { Wrong } from './sum.ts';

export const SIZES = [8, 16, 32, 64] as const;
export const BASES = { hex: 16, dec: 10, oct: 8, bin: 2 } as const;
export type Base = keyof typeof BASES;
export interface Word { size: (typeof SIZES)[number]; signed: boolean }

export const fit = (n: bigint, w: Word): bigint => (w.signed ? BigInt.asIntN(w.size, n) : BigInt.asUintN(w.size, n));
export function inBase(n: bigint, base: Base, w: Word, groups = true): string {
  const text = (base === 'dec' ? n : BigInt.asUintN(w.size, n)).toString(BASES[base]).toUpperCase();
  if (!groups) return text;
  const [by, sign] = { hex: [4, ' '], dec: [3, ','], oct: [3, ' '], bin: [4, ' '] }[base] as [number, string];
  return text.replace(new RegExp(`\\B(?=(\\w{${by}})+$)`, 'g'), sign);
}

const RANK: Record<string, number> = { '|': 1, '^': 2, '&': 3, '<<': 4, '>>': 4, '>>>': 4, rol: 4, ror: 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const WORDS: Record<string, string> = { AND: '&', OR: '|', XOR: '^', NOT: '~', MOD: '%', SHL: '<<', SHR: '>>', ROL: 'rol', ROR: 'ror' };

/** What is typed is in the base that is chosen, unless it begins with 0x, 0b or 0o */
export function bits(text: string, base: Base, w: Word): bigint {
  const out: (bigint | string)[] = [];
  // Spaces in 1111 0000 only group it
  let t = text.trim().replace(/[×]/g, '*').replace(/[÷]/g, '/').replace(/−/g, '-');
  while (t) {
    let m: RegExpExecArray | null;
    if ((m = /^\s+/.exec(t))) { t = t.slice(m[0].length); continue; }
    if ((m = /^(AND|OR|XOR|NOT|MOD|SHL|SHR|ROL|ROR)(?![0-9A-Z])/i.exec(t))) out.push(WORDS[m[0].toUpperCase()]!);
    else if ((m = /^0(x[0-9a-f_]+|b[01_]+|o[0-7_]+)/i.exec(t)) && !(base === 'hex' && /^0b/i.test(m[0]))) out.push(BigInt(m[0].replace(/_/g, '')));
    else if ((m = { hex: /^[0-9a-f]+([ _,][0-9a-f]+)*(?![0-9a-z])/i, dec: /^\d+([ _,]\d+)*(?![0-9a-z])/i, oct: /^[0-7]+([ _,][0-7]+)*(?![0-9a-z])/i, bin: /^[01]+([ _,][01]+)*(?![0-9a-z])/i }[base].exec(t))) { const d = m[0].replace(/[ _,]/g, ''); if (d.length > 80) throw new Wrong('That is too long'); out.push(BigInt({ hex: '0x', dec: '', oct: '0o', bin: '0b' }[base] + d)); }
    else if ((m = /^(>>>|<<|>>|[-+*/%&|^~()])/.exec(t))) out.push(m[0]);
    else throw new Wrong(/^\w/.test(t) ? `“${/^\w+/.exec(t)![0]}” isn’t a number in ${({ hex: 'HEX', dec: 'DEC', oct: 'OCT', bin: 'BIN' })[base]}` : `“${[...t][0]}” can’t be used here`);
    t = t.slice(m[0].length);
  }
  if (!out.length) throw new Wrong('');
  let i = 0;
  let deep = 0;
  const does = (a: bigint, o: string, b: bigint): bigint => {
    const by = BigInt.asUintN(w.size, b) % BigInt(w.size);
    const bare = BigInt.asUintN(w.size, a);
    if ((o === '/' || o === '%') && b === 0n) throw new Wrong('Nothing can be divided by zero');
    switch (o) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case '%': return a % b;
      case '&': return a & b;
      case '|': return a | b;
      case '^': return a ^ b;
      case '<<': return b < 0n || b >= BigInt(w.size) ? 0n : a << b;
      case '>>': return a >> (b < 0n || b >= BigInt(w.size) ? BigInt(w.size) : b);
      case '>>>': return b < 0n || b >= BigInt(w.size) ? 0n : bare >> b;
      case 'rol': return (bare << by) | (bare >> (BigInt(w.size) - by));
      default: return (bare >> by) | (bare << (BigInt(w.size) - by));
    }
  };
  const one = (): bigint => {
    if (++deep > 200) throw new Wrong('That is too long');
    const t = out[i++];
    let v: bigint;
    if (typeof t === 'bigint') v = t;
    else if (t === '-') v = -one();
    else if (t === '+') v = one();
    else if (t === '~') v = ~one();
    else if (t === '(') { v = level(1); if (i < out.length && out[i++] !== ')') throw new Wrong('There is a “)” missing'); } else throw new Wrong(t ? `Something is missing before “${t}”` : 'It isn’t finished yet');
    deep--;
    return fit(v, w);
  };
  const level = (least: number): bigint => {
    let a = one();
    for (;;) {
      const o = out[i];
      const rank = typeof o === 'string' ? RANK[o] : undefined;
      if (!rank || rank < least) return a;
      i++;
      a = fit(does(a, o as string, level(rank + 1)), w);
    }
  };
  const v = level(1);
  if (i < out.length) throw new Wrong(`“${out[i]}” can’t be there`);
  return v;
}
