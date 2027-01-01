// Writes a document as RTF, which every word processor has read for thirty years. Maths stays as it is written

import { PAGES } from '../shared/docs.ts';
import { around, away, type Bit, COMMON, FILL, LINE, type Look, MONO, MUTED, type Paper, type Para, type Part, plain, room, sized, type Table } from './parts.ts';

const tw = (pt: number) => Math.round(pt * 20);
/** Letters that aren't of 1963 are numbers, with a ? for programs that know none */
const esc = (t: string) => t.replace(/[\\{}]/g, '\\$&').replace(/\t/g, '\\tab ').replace(/\n/g, '\\line ').replace(/[^\x20-\x7e]/g, (c) => (c.charCodeAt(0) < 32 ? '' : c === '\u00a0' ? '\\~' : `\\u${(c.charCodeAt(0) << 16) >> 16}?`));
const SIZE = [2.1, 1.5, 1.22, 1, 1, 1];
const hexOf = (b: Uint8Array) => { const all: string[] = []; for (let i = 0; i < b.length; i += 64) all.push([...b.subarray(i, i + 64)].map((x) => x.toString(16).padStart(2, '0')).join('')); return all.join('\n'); };

export function rtf(d: Paper): string {
  const { style: s } = d;
  const is = room(s, PAGES);
  const em = s.size;
  const fonts = [...new Set([COMMON[s.font], COMMON[s.headingFont], MONO, 'Arial'])];
  const f = (name: string) => `\\f${fonts.indexOf(name)}`;
  const colors: string[] = [];
  // The usual black is no colour at all, so that it can be read in a program that is dark
  const c = (color: string) => { if (color === '#14181f') return 0; let i = colors.indexOf(color); if (i < 0) i = colors.push(color) - 1; return i + 1; };
  const size = (pt: number) => `\\fs${Math.round(pt * 2)}`;
  const noted = new Map<string, number>();
  const counts = d.lists.map((l) => l.start);
  const body = `${f(COMMON[s.font])}${size(em)}\\cf${c(s.text)}`;
  const lead = (x: number) => `\\sl${Math.round((x / 1.15) * 240)}\\slmult1`;

  const look = (l: Look) => `${l.b ? '\\b' : ''}${l.i ? '\\i' : ''}${l.s ? '\\strike' : ''}${l.u ? '\\ul' : ''}${l.sup ? '\\super' : l.sub ? '\\sub' : ''}${l.code ? `${f(MONO)}${size(em * 0.88)}\\chcbpat${c(FILL)}` : ''}${l.color ? `\\cf${c(l.color)}` : ''}${l.mark ? `\\chcbpat${c('#ffe45c')}` : ''}`;
  const run = (t: string, as: string) => (as ? `{${as} ${esc(t)}}` : esc(t));
  const bitsOf = (bits: Bit[], width: number, inNote = false): string => bits.map((b): string => {
    switch (b.t) {
      case 'text': return run(b.text, look(b.look));
      case 'break': return '\\line ';
      case 'maths': return run(b.source, look({ code: true }));
      case 'picture': {
        const p = d.pictures.get(b.src);
        if (!p) return run(`[${b.alt || 'A picture'}]`, `\\i\\cf${c(MUTED)}`);
        const [w, h] = sized(p, b, width, is.tall * 0.92);
        return `{\\pict\\${p.kind}blip\\picw${p.width}\\pich${p.height}\\picwgoal${tw(w)}\\pichgoal${tw(h)}\n${hexOf(p.bytes)}}`;
      }
      case 'note': {
        const own = d.notes.get(b.id);
        if (inNote || !own) return '';
        const known = noted.get(b.id);
        if (known) return `{\\super ${known}}`;
        noted.set(b.id, noted.size + 1);
        return `{\\super\\chftn}{\\footnote\\pard\\plain${body}${size(em * 0.86)}{\\super\\chftn} ${own.map((p) => (p.t === 'p' ? bitsOf(p.bits, width, true) : p.t === 'code' ? esc(plain(p.bits)) : '')).join('\\par ')}}`;
      }
      case 'link': {
        const inside = bitsOf(b.bits, width, inNote);
        const to = b.to.startsWith('#') ? d.marks.get(b.to.slice(1)) : away(b.to) ? b.to : undefined;
        return to ? `{\\field{\\*\\fldinst{HYPERLINK ${b.to.startsWith('#') ? '\\\\l ' : ''}"${esc(to.replace(/"/g, '%22'))}"}}{\\fldrslt{\\ul\\cf${c(s.accent)} ${inside}}}}` : inside;
      }
    }
  }).join('');

  const jc = (a: string | undefined) => (a === 'right' ? '\\qr' : a === 'center' ? '\\qc' : a === 'justify' || (!a && s.justify) ? '\\qj' : '\\ql');
  const edge = (p: Part) => (p.box ? `\\brdrl\\brdrs\\brdrw45\\brsp160\\brdrcf${c(p.box.color)}${p.box.fill ? `\\cbpat${c(p.box.fill)}` : ''}` : '');
  /** A paragraph, without its end */
  function para(p: Para, width: number, cell: boolean): string {
    const left = tw(p.left * em);
    const step = tw(1.6 * em);
    const marks = p.ids.map((id) => d.marks.get(id)).filter((x) => x !== undefined);
    const places = marks.map((m) => `{\\*\\bkmkstart ${m}}`).join('') + marks.map((m) => `{\\*\\bkmkend ${m}}`).join('');
    const first = `${p.fresh ? '\\pagebb' : ''}${p.rtl ? '\\rtlpar' : ''}`;
    if (p.level) {
      const x = SIZE[p.level - 1]!;
      const number = p.numbered ? `${headNumber(p.numbered)} ` : '';
      return `${first}\\s${p.level}\\outlinelevel${p.level - 1}\\keepn\\sb${tw(1.3 * x * em)}\\sa${tw(0.5 * x * em)}${lead(1.2)}\\li${left}${edge(p)}${p.align ? jc(p.align) : '\\ql'}\\plain${f(COMMON[s.headingFont])}${size(x * em)}\\b\\cf${c(s.heading)} ${places}${number}${bitsOf(p.bits, width)}`;
    }
    const after = cell ? 0 : p.tight ? em * 0.3 : em;
    let item = '';
    if (p.item) {
      const { list, depth } = p.item;
      const shown = d.lists[list]!.ordered ? `${counts[list]!++}.` : '\\u8226?';
      item = `{\\listtext\\plain${f(COMMON[s.font])}${size(em)} ${shown}\\tab}\\ls${list + 1}\\ilvl${depth}`;
    }
    return `${first}\\sa${tw(after)}${lead(s.leading)}\\li${left}${p.item ? `\\fi-${step}\\tx${left}` : ''}${edge(p)}${jc(p.align)}\\plain${body}${p.box?.ink ? `\\cf${c(p.box.ink)}` : ''} ${item}${item ? ' ' : ''}${places}${bitsOf(p.bits, width - p.left * em)}`;
  }
  const numbers: number[] = [];
  const headNumber = (depth: number) => { numbers.length = Math.max(depth, Math.min(numbers.length, depth)); for (let i = 0; i < depth - 1; i++) numbers[i] ??= 1; numbers[depth - 1] = (numbers[depth - 1] ?? 0) + 1; numbers.length = depth; return numbers.join('.'); };
  const code = (p: Extract<Part, { t: 'code' }>) => `${p.fresh ? '\\pagebb' : ''}\\sb${tw(em * 0.4)}\\sa${tw(em * 1.2)}${lead(1.35)}\\li${tw(p.left * em) + 120}\\ri120\\cbpat${c(FILL)}\\ql\\plain${f(MONO)}${size(em * 0.84)}\\cf${c(s.text)} ${p.bits.map((b) => (b.t === 'text' ? run(b.text, look({ ...b.look, code: false })) : '\\line ')).join('')}`;

  function table(t: Table, width: number): string {
    const full = width - t.left * em;
    const from = tw(t.left * em);
    const rows = t.rows.map((r, n) => {
      let x = 0;
      const ends: string[] = [];
      const cells: string[] = [];
      r.forEach((one, i) => {
        x = Math.min(t.share.length, x + one.span);
        const upto = i === r.length - 1 ? 1 : t.share.slice(0, x).reduce((a, b) => a + b, 0);
        ends.push(`\\clbrdrb\\brdrs\\brdrw${one.head ? 30 : 10}\\brdrcf${c(one.head ? s.heading : LINE)}\\cellx${from + tw(upto * full)}`);
        // A table in a cell is its words
        const flat = one.parts.flatMap((p): Part[] => (p.t === 'table' ? p.rows.map((q): Part => ({ t: 'p', ids: [], left: 0, bits: [{ t: 'text', look: {}, text: q.map((z) => z.parts.map((y) => (y.t === 'p' || y.t === 'code' ? plain(y.bits) : '')).join(' ')).join(' | ') }] })) : [p]));
        cells.push(flat.map((p) => `\\pard\\intbl${p.t === 'p' ? para({ ...p, align: p.align ?? one.align }, (full * one.span) / t.share.length, true) : p.t === 'code' ? code(p) : ''}`).join('\\par\n') || '\\pard\\intbl');
      });
      return `\\trowd\\trgaph${tw(em * 0.4)}\\trleft${from}\\trpaddt${tw(em * 0.3)}\\trpaddb${tw(em * 0.3)}\\trpaddft3\\trpaddfb3\\trkeep${n === 0 && r.every((x) => x.head) ? '\\trhdr' : ''}${ends.join('')}\n${cells.map((x) => `${x}\\cell`).join('\n')}\\row\n`;
    });
    return `${t.fresh ? '\\page\n' : ''}${rows.join('')}\\pard\\sa0\\sl-${tw(em)}\\slmult0\\par\n`;
  }
  const parts = (all: Part[]) => all.map((p) => (p.t === 'table' ? table(p, is.inner) : `\\pard${p.t === 'p' ? para(p, is.inner, false) : p.t === 'code' ? code(p) : `${p.fresh ? '\\pagebb' : ''}\\sb${tw(em)}\\sa${tw(em * 2)}\\li${tw(p.left * em)}\\brdrb\\brdrs\\brdrw10\\brdrcf${c(LINE)}`}\\par\n`)).join('');

  const words = (t: string) => around(t, { title: d.title, date: d.date }).map((x) => (typeof x === 'string' ? esc(x) : x.field === 'page' ? '\\chpgn ' : '{\\field{\\*\\fldinst NUMPAGES}{\\fldrslt 1}}')).join('');
  const small = `\\plain${f(COMMON[s.font])}${size(em * 0.8)}\\cf${c(MUTED)}`;
  const slots = { left: '', center: '', right: '' };
  if (s.footer) slots[s.pageNumbers === 'left' ? 'right' : 'left'] = words(s.footer);
  if (s.pageNumbers !== 'none') slots[s.pageNumbers] = '\\chpgn ';
  const tabs = `\\tqc\\tx${Math.round(tw(is.inner) / 2)}\\tqr\\tx${tw(is.inner)}`;
  const bands = `${s.header ? `{\\header\\pard\\ql${small} ${words(s.header)}\\par}\n` : ''}${s.footer || s.pageNumbers !== 'none' ? `{\\footer\\pard\\ql${tabs}${small} ${slots.left}\\tab ${slots.center}\\tab ${slots.right}\\par}\n` : ''}`;

  let top = '';
  if (d.cover) {
    const line = (t: string, as: string) => (t ? `\\pard\\ql${as} ${esc(t)}\\par\n` : '');
    const logo = d.cover.logo && d.pictures.has(d.cover.logo) ? `\\pard\\ql\\plain ${bitsOf([{ t: 'picture', src: d.cover.logo, alt: '', high: 96 }], is.inner / 2)}\\par\n` : '';
    top += `${logo}${line(d.cover.title, `\\sb${tw(em * 12)}\\sa${tw(em)}\\plain${f(COMMON[s.headingFont])}${size(em * 3.2)}\\b\\cf${c(s.heading)}`)}${line(d.cover.subtitle, `\\sa${tw(em * 3)}\\plain${f(COMMON[s.font])}${size(em * 1.5)}\\cf${c(MUTED)}`)}${line(d.cover.author, `\\plain${body}\\cf${c(MUTED)}`)}${line(d.cover.date, `\\plain${body}\\cf${c(MUTED)}`)}\\page\n`;
  }
  if (d.toc?.length) {
    top += `\\pard\\ql\\sa${tw(em)}\\plain${f(COMMON[s.headingFont])}${size(em * 1.5)}\\b\\cf${c(s.heading)} Contents\\par\n${d.toc.map((r) => `\\pard\\ql\\sa${tw(em * 0.3)}\\li${tw((Math.min(3, r.depth) - 1) * 1.4 * em)}\\tqr\\tldot\\tx${tw(is.inner)}\\plain${body} {\\field{\\*\\fldinst{HYPERLINK \\\\l "${d.marks.get(r.id) ?? ''}"}}{\\fldrslt ${esc(r.text)}}}\\tab ${esc(r.page)}\\par\n`).join('')}\\page\n`;
  }
  const all = top + parts(d.parts);

  const step = tw(1.6 * em);
  const level = (ordered: boolean, i: number, start: number) => `{\\listlevel\\levelnfc${ordered ? 0 : 23}\\leveljc0\\levelstartat${start}\\levelfollow0{\\leveltext${ordered ? `\\'02\\'0${i}.` : "\\'01\\u8226?"};}{\\levelnumbers${ordered ? "\\'01" : ''};}\\fi-${step}\\li${(i + 1) * step}}`;
  const lists = d.lists.length ? `{\\*\\listtable${d.lists.map((l, n) => `{\\list\\listtemplateid${n + 1}${Array.from({ length: 9 }, (_, i) => level(l.ordered, i, i === Math.min(8, l.depth) ? l.start : 1)).join('')}\\listid${n + 1}}`).join('\n')}}\n{\\*\\listoverridetable${d.lists.map((_, n) => `{\\listoverride\\listid${n + 1}\\listoverridecount0\\ls${n + 1}}`).join('')}}\n` : '';
  const sheet = `{\\stylesheet{\\s0 Normal;}${SIZE.map((_, i) => `{\\s${i + 1}\\outlinelevel${i}\\sbasedon0\\snext0 heading ${i + 1};}`).join('')}}\n`;
  const family = (n: string) => (n === MONO ? 'fmodern' : /Arial|Verdana/.test(n) ? 'fswiss' : 'froman');
  // The colours are known only when all is written
  const table_ = `{\\colortbl;${colors.map((x) => `\\red${Number.parseInt(x.slice(1, 3), 16)}\\green${Number.parseInt(x.slice(3, 5), 16)}\\blue${Number.parseInt(x.slice(5, 7), 16)};`).join('')}}\n`;
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1\n{\\fonttbl${fonts.map((n, i) => `{\\f${i}\\${family(n)} ${n};}`).join('')}}\n${table_}${sheet}${lists}{\\info{\\title ${esc(d.title)}}${s.author ? `{\\author ${esc(s.author)}}` : ''}}\n\\paperw${tw(is.width)}\\paperh${tw(is.height)}\\margl${tw(is.margin)}\\margr${tw(is.margin)}\\margt${tw(is.margin)}\\margb${tw(is.margin)}${s.landscape ? '\\landscape' : ''}\\headery${tw(is.margin * 0.45)}\\footery${tw(is.margin * 0.45)}${d.cover ? '\\titlepg\\pgnstart0' : ''}${s.justify ? '\\hyphauto1' : ''}\\fet0\\ftnbj\n${bands}${all}}`;
}
