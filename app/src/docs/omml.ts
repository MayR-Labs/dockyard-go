// Maths as KaTeX gives it (MathML) to the equations of Word (OMML), so that they can be changed there

import { find, type N, wordsOf } from './parts.ts';

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const isN = (x: N | string): x is N => typeof x !== 'string';
const kids = (n: N) => n.kids.filter(isN);
/** Sums, products and integrals: they take what follows them along */
const BIG = /^[∑∏∐∫∬∭∮∯∰⋃⋂⨆⋁⋀⨁⨂⨀⨄]$/;
/** Where what a sum is over ends */
const ENDS = /^[=<>≤≥≠≈≡∼→⇒⇔∈,;+−±]$/;
const OPEN = /^[([{⟨⌊⌈|‖∣∥]$/, CLOSE = /^[)\]}⟩⌋⌉|‖∣∥]$/;
/** What is written above or below a letter, as its own sign */
const ACCENTS: Record<string, string> = { '^': '\u0302', ˆ: '\u0302', '~': '\u0303', '˜': '\u0303', '˙': '\u0307', '¨': '\u0308', '⃗': '\u20d7', '→': '\u20d7', ˇ: '\u030c', '´': '\u0301', '`': '\u0300', ˋ: '\u0300', ˊ: '\u0301', '˘': '\u0306', '˚': '\u030a' };
const SCR: Record<string, string> = { 'double-struck': 'double-struck', script: 'script', fraktur: 'fraktur', 'sans-serif': 'sans-serif', monospace: 'monospace' };

/** The one thing in rows that hold only one */
const core = (n: N): N => { const k = kids(n); return /^(mrow|mstyle|mpadded|semantics)$/.test(n.tag) && (k.length === 1 || n.tag === 'semantics') && k[0] ? core(k[0]) : n; };
const sign = (n: N | undefined): string => { const c = n && core(n); return c?.tag === 'mo' ? wordsOf(c).trim() : ''; };
const val = (tag: string, v: string) => `<m:${tag} m:val="${esc(v)}"/>`;
const e = (inside: string, tag = 'e') => `<m:${tag}>${inside}</m:${tag}>`;

function run(text: string, n: N): string {
  if (!text) return '';
  const v = n.at.mathvariant ?? '';
  const upright = n.tag === 'mtext' || v === 'normal' || (n.tag === 'mi' && !v && [...text].length > 1);
  const scr = Object.keys(SCR).find((k) => v.includes(k));
  const style = v === 'bold-italic' ? 'bi' : v.startsWith('bold') ? 'b' : upright || scr ? 'p' : '';
  const is = `${n.tag === 'mtext' ? '<m:nor/>' : `${scr ? val('scr', SCR[scr]!) : ''}${style ? val('sty', style) : ''}`}`;
  return `<m:r>${is ? `<m:rPr>${is}</m:rPr>` : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${esc(text)}</m:t></m:r>`;
}
const fence = (open: string, close: string, inside: string) => `<m:d><m:dPr>${val('begChr', open)}${val('endChr', close)}</m:dPr>${e(inside)}</m:d>`;

function row(all: N[]): string {
  let out = '';
  for (let i = 0; i < all.length; i++) {
    const n = all[i]!;
    const c = core(n);
    const base = /^(msub|msup|msubsup|munder|mover|munderover)$/.test(c.tag) ? kids(c)[0] : c;
    const big = BIG.exec(sign(base))?.[0];
    if (big) {
      let to = i + 1;
      while (to < all.length && !ENDS.test(sign(all[to])) && !CLOSE.test(sign(all[to]))) to++;
      const [, a, b] = kids(c);
      const sub = /^(msub|msubsup|munder|munderover)$/.test(c.tag) ? a : undefined;
      const sup = /^(msup|mover)$/.test(c.tag) ? a : /^(msubsup|munderover)$/.test(c.tag) ? b : undefined;
      out += `<m:nary><m:naryPr>${val('chr', big)}${val('limLoc', c.tag.startsWith('mu') || c.tag === 'mover' ? 'undOvr' : 'subSup')}${sub ? '' : val('subHide', '1')}${sup ? '' : val('supHide', '1')}</m:naryPr>${e(sub ? one(sub) : '', 'sub')}${e(sup ? one(sup) : '', 'sup')}${e(row(all.slice(i + 1, to)))}</m:nary>`;
      i = to - 1;
    } else out += one(n);
  }
  return out;
}
/** A table: lines that stand below each other at their =, or a matrix */
function table(n: N): string {
  const rows = kids(n).filter((r) => r.tag === 'mtr' || r.tag === 'mlabeledtr').map((r) => kids(r).filter((c) => c.tag === 'mtd'));
  if (n.at.width === '100%' && rows[0]) return rows.map((r) => r.filter((c) => c.kids.length).map((c) => row(kids(c))).join(run('\u2003\u2003', { tag: 'mtext', at: {}, kids: [] }))).join(''); // an equation with its number
  const sides = (n.at.columnalign ?? '').split(' ');
  if (sides[0] === 'right' && (sides.length < 2 || sides[1] === 'left')) return `<m:eqArr>${rows.map((r) => e(r.map((c, i) => (i % 2 ? run('&', { tag: 'mo', at: {}, kids: [] }) : '') + row(kids(c))).join(''))).join('')}</m:eqArr>`;
  const most = Math.max(1, ...rows.map((r) => r.length));
  return `<m:m><m:mPr><m:mcs>${Array.from({ length: most }, (_, i) => `<m:mc><m:mcPr>${val('count', '1')}${val('mcJc', /left|right/.exec(sides[i] ?? '')?.[0] ?? 'center')}</m:mcPr></m:mc>`).join('')}</m:mcs></m:mPr>${rows.map((r) => `<m:mr>${Array.from({ length: most }, (_, i) => e(r[i] ? row(kids(r[i]!)) : '')).join('')}</m:mr>`).join('')}</m:m>`;
}
function one(n: N): string {
  const k = kids(n);
  const [a, b, c] = k;
  switch (n.tag) {
    case 'mi': case 'mn': case 'mo': case 'mtext': case 'ms': return run(wordsOf(n).replace(/[\u2061-\u2064]/g, ''), n);
    case 'mspace': return Number.parseFloat(n.at.width ?? '0') >= 0.16 ? run(Number.parseFloat(n.at.width!) >= 0.9 ? '\u2003' : '\u2005', { tag: 'mo', at: {}, kids: [] }) : '';
    case 'mfrac': return `<m:f>${/^0/.test(n.at.linethickness ?? '') ? `<m:fPr>${val('type', 'noBar')}</m:fPr>` : ''}${e(a ? one(a) : '', 'num')}${e(b ? one(b) : '', 'den')}</m:f>`;
    case 'msqrt': return `<m:rad><m:radPr>${val('degHide', '1')}</m:radPr><m:deg/>${e(row(k))}</m:rad>`;
    case 'mroot': return `<m:rad>${e(b ? one(b) : '', 'deg')}${e(a ? one(a) : '')}</m:rad>`;
    case 'msub': return `<m:sSub>${e(a ? one(a) : '')}${e(b ? one(b) : '', 'sub')}</m:sSub>`;
    case 'msup': return `<m:sSup>${e(a ? one(a) : '')}${e(b ? one(b) : '', 'sup')}</m:sSup>`;
    case 'msubsup': return `<m:sSubSup>${e(a ? one(a) : '')}${e(b ? one(b) : '', 'sub')}${e(c ? one(c) : '', 'sup')}</m:sSubSup>`;
    case 'mover': case 'munder': {
      const over = n.tag === 'mover';
      const mark = sign(b);
      const inside = a ? one(a) : '';
      if (over && ACCENTS[mark] && !/^(→)$/.test(n.at.accent ? '' : mark)) return `<m:acc><m:accPr>${val('chr', ACCENTS[mark]!)}</m:accPr>${e(inside)}</m:acc>`;
      if (/^[‾¯ˉ_―─]$/.test(mark)) return `<m:bar><m:barPr>${val('pos', over ? 'top' : 'bot')}</m:barPr>${e(inside)}</m:bar>`;
      if (/^[⏞⏟⎴⎵⏜⏝←→↔⇐⇒]$/.test(mark)) return `<m:groupChr><m:groupChrPr>${val('chr', mark)}${val('pos', over ? 'top' : 'bot')}${val('vertJc', over ? 'bot' : 'top')}</m:groupChrPr>${e(inside)}</m:groupChr>`;
      const tag = over ? 'limUpp' : 'limLow';
      return `<m:${tag}>${e(inside)}${e(b ? one(b) : '', 'lim')}</m:${tag}>`;
    }
    case 'munderover': return `<m:limUpp>${e(`<m:limLow>${e(a ? one(a) : '')}${e(b ? one(b) : '', 'lim')}</m:limLow>`)}${e(c ? one(c) : '', 'lim')}</m:limUpp>`;
    case 'mtable': return table(n);
    case 'mphantom': return `<m:phant><m:phantPr>${val('show', '0')}</m:phantPr>${e(row(k))}</m:phant>`;
    case 'menclose': {
      const is = n.at.notation ?? '';
      const hide = /box|circle/.test(is) ? '' : ['hideTop', 'hideBot', 'hideLeft', 'hideRight'].map((x) => val(x, '1')).join('');
      return `<m:borderBox><m:borderBoxPr>${hide}${/horizontalstrike/.test(is) ? val('strikeH', '1') : ''}${/updiagonalstrike/.test(is) ? val('strikeBLTR', '1') : ''}${/downdiagonalstrike/.test(is) ? val('strikeTLBR', '1') : ''}</m:borderBoxPr>${e(row(k))}</m:borderBox>`;
    }
    case 'semantics': return a ? one(a) : '';
    case 'annotation': case 'annotation-xml': return '';
    default: {
      // \left( and \right): signs that grow with what is between them
      const first = a && core(a), last = k.at(-1) && core(k.at(-1)!);
      if (k.length > 1 && first?.tag === 'mo' && last?.tag === 'mo' && first.at.fence === 'true' && last.at.fence === 'true' && (OPEN.test(sign(first)) || !sign(first)) && (CLOSE.test(sign(last)) || !sign(last))) return fence(sign(first), sign(last), row(k.slice(1, -1)));
      return row(k);
    }
  }
}
/** What goes in m:oMath, or nothing if there is no maths in it */
export const omml = (math: N): string => row(kids(find(math, (n) => n.tag === 'semantics') ?? math).filter((n) => !n.tag.startsWith('annotation')));
