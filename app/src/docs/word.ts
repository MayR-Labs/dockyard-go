// Writes a document for Word (.docx), with real headings, lists, notes and equations, so that it can be worked on there

import { PAGES } from '../shared/docs.ts';
import { zip } from '../shared/zip.ts';
import { omml } from './omml.ts';
import { around, away, type Bit, type Box, COMMON, FILL, LINE, type Look, MONO, MUTED, type Paper, type Para, type Part, plain, room, sized, type Table } from './parts.ts';

// Signs that XML can't have are left out
// eslint-disable-next-line no-control-regex
const esc = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hex = (c: string) => c.slice(1).toUpperCase();
/** Twentieths of a point */
const tw = (pt: number) => Math.round(pt * 20);
const EMU = 12700;
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** How large headings are beside the text, and what is above and below them, as in the pages of Dockyard */
const SIZE = [2.1, 1.5, 1.22, 1, 1, 1];

/** What a part of the file points to. Each part has a list of its own */
class Rels {
  #all: string[] = [];
  add(type: string, target: string, outside = false): string {
    const line = `Type="${REL}/${type}" Target="${esc(target)}"${outside ? ' TargetMode="External"' : ''}`;
    let i = this.#all.indexOf(line);
    if (i < 0) i = this.#all.push(line) - 1;
    return `rId${i + 1}`;
  }
  get size() { return this.#all.length; }
  get xml() { return `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.#all.map((l, i) => `<Relationship Id="rId${i + 1}" ${l}/>`).join('')}</Relationships>`; }
}

export async function docx(d: Paper, lang: string): Promise<Uint8Array> {
  const { style: s } = d;
  const is = room(s, PAGES);
  const font = COMMON[s.font], heads = COMMON[s.headingFont];
  const em = s.size;
  const media: [string, Uint8Array][] = [];
  const names = new Map<string, string>();
  const noted = new Map<string, number>();
  let ids = 0;

  const look = (l: Look, more = '') => {
    const code = l.code ? `<w:rStyle w:val="CodeText"/>` : more;
    return `${code}${l.b ? '<w:b/><w:bCs/>' : ''}${l.i ? '<w:i/><w:iCs/>' : ''}${l.s ? '<w:strike/>' : ''}${l.color ? `<w:color w:val="${hex(l.color)}"/>` : ''}${l.mark ? '<w:highlight w:val="yellow"/>' : ''}${l.u ? '<w:u w:val="single"/>' : ''}${l.sup ? '<w:vertAlign w:val="superscript"/>' : l.sub ? '<w:vertAlign w:val="subscript"/>' : ''}`;
  };
  const text = (t: string) => t.split(/(\n|\t)/).map((x) => (x === '\n' ? '<w:br/>' : x === '\t' ? '<w:tab/>' : x ? `<w:t xml:space="preserve">${esc(x)}</w:t>` : '')).join('');
  const run = (t: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${text(t)}</w:r>`;
  const field = (code: string, shown: string, props = '') => `<w:fldSimple w:instr=" ${code} "><w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t>${esc(shown)}</w:t></w:r></w:fldSimple>`;

  function picture(b: Extract<Bit, { t: 'picture' }>, rels: Rels, width: number): string {
    const p = d.pictures.get(b.src);
    if (!p) return run(`[${b.alt || 'A picture'}]`, `<w:i/><w:iCs/><w:color w:val="${hex(MUTED)}"/>`);
    if (!names.has(b.src)) { const name = `image${media.length + 1}.${p.kind === 'png' ? 'png' : 'jpg'}`; names.set(b.src, name); media.push([`word/media/${name}`, p.bytes]); }
    const [w, h] = sized(p, b, width, is.tall * 0.92);
    const [cx, cy] = [Math.round(w * EMU), Math.round(h * EMU)];
    const id = ++ids;
    const about = `id="${id}" name="Picture ${id}" descr="${esc(b.alt)}"`;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr ${about}/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr ${about}/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rels.add('image', `media/${names.get(b.src)!}`)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }
  const bitsOf = (bits: Bit[], rels: Rels, width: number, inLink = false, inNote = false): string => bits.map((b): string => {
    switch (b.t) {
      case 'text': return run(b.text, look(b.look, inLink ? '<w:rStyle w:val="Hyperlink"/>' : ''));
      case 'break': return '<w:r><w:br/></w:r>';
      case 'picture': return picture(b, rels, width);
      case 'maths': { const m = omml(b.math); return m ? (b.big && bits.length === 1 ? `<m:oMathPara><m:oMath>${m}</m:oMath></m:oMathPara>` : `<m:oMath>${m}</m:oMath>`) : run(b.source, '<w:rStyle w:val="CodeText"/>'); }
      case 'note': {
        if (inNote || !d.notes.has(b.id)) return '';
        const known = noted.get(b.id);
        // Word has one note for each sign. A second sign for the same note points to the first
        if (known) return field(`NOTEREF note_${known} \\f \\h`, String(known), '<w:rStyle w:val="FootnoteReference"/>');
        const n = noted.size + 1;
        noted.set(b.id, n);
        const mark = ++ids;
        return `<w:bookmarkStart w:id="${mark}" w:name="note_${n}"/><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${n}"/></w:r><w:bookmarkEnd w:id="${mark}"/>`;
      }
      case 'link': {
        const inside = (link: boolean) => bitsOf(b.bits, rels, width, link, inNote);
        if (inLink) return inside(true);
        if (b.to.startsWith('#')) { const to = d.marks.get(b.to.slice(1)); return to ? `<w:hyperlink w:anchor="${to}" w:history="1">${inside(true)}</w:hyperlink>` : inside(false); }
        return away(b.to) ? `<w:hyperlink r:id="${rels.add('hyperlink', b.to, true)}" w:history="1">${inside(true)}</w:hyperlink>` : inside(false);
      }
    }
  }).join('');

  const border = (side: string, color: string, size: number, space: number) => `<w:${side} w:val="single" w:sz="${size}" w:space="${space}" w:color="${hex(color)}"/>`;
  const boxed = (b: Box | undefined) => (b ? { edge: `<w:pBdr>${border('left', b.color, 18, 10)}</w:pBdr>`, fill: b.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${hex(b.fill)}"/>` : '' } : { edge: '', fill: '' });
  const gap = (fresh = false, size = 0.7) => `<w:p><w:pPr>${fresh ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="${tw(em * size)}" w:lineRule="exact"/></w:pPr></w:p>`;
  const jc = (a: string | undefined) => (a === 'right' ? 'right' : a === 'center' ? 'center' : a === 'justify' ? 'both' : a === 'left' ? 'left' : '');

  function para(p: Para, rels: Rels, width: number, where: 'body' | 'cell' | 'note', start = ''): string {
    const { edge, fill } = boxed(p.box);
    const left = tw(p.left * em);
    const pStyle = p.level ? `Heading${p.level}` : where === 'note' ? 'FootnoteText' : p.item || p.tight ? 'ListParagraph' : p.box && !p.box.fill ? 'Quote' : '';
    // Where the list itself says how far to the right it is, the paragraph needn't
    const own = p.item && left === tw((p.item.depth + 1) * 1.6 * em);
    const num = p.item ? `<w:numPr><w:ilvl w:val="${p.item.depth}"/><w:numId w:val="${p.item.list + 2}"/></w:numPr>` : p.numbered ? `<w:numPr><w:ilvl w:val="${p.numbered - 1}"/><w:numId w:val="1"/></w:numPr>` : '';
    const after = where === 'cell' ? '<w:spacing w:before="0" w:after="0"/>' : p.item && !p.tight ? `<w:spacing w:after="${tw(em)}"/>` : '';
    const align = jc(p.align) || (p.bits.length === 1 && p.bits[0]!.t === 'picture' && p.bits[0].src.startsWith('diagram:') ? 'center' : '');
    const props = `${pStyle ? `<w:pStyle w:val="${pStyle}"/>` : ''}${p.fresh ? '<w:pageBreakBefore/>' : ''}${num}${edge}${fill}${p.rtl ? '<w:bidi/>' : ''}${after}${left && !own ? `<w:ind w:left="${left}"${p.item ? ` w:hanging="${tw(1.6 * em)}"` : ''}/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}`;
    const marks = where === 'note' ? [] : p.ids.map((id) => d.marks.get(id)).filter((x) => x !== undefined).map((name) => ({ name, id: ++ids }));
    return `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ''}${marks.map((m) => `<w:bookmarkStart w:id="${m.id}" w:name="${m.name}"/>`).join('')}${start}${bitsOf(p.bits, rels, width - p.left * em, false, where === 'note')}${marks.map((m) => `<w:bookmarkEnd w:id="${m.id}"/>`).join('')}</w:p>`;
  }
  function table(t: Table, rels: Rels, width: number, where: 'body' | 'cell' | 'note'): string {
    const full = width - t.left * em;
    const cols = t.share.map((x) => tw(x * full));
    /** How many rows a cell above still takes here */
    const down: { left: number; span: number }[] = [];
    const cell = (w: number, span: number, merge: string, inside: string, head: boolean) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${merge}${head ? `<w:tcBorders>${border('bottom', s.heading, 12, 0)}</w:tcBorders>` : ''}</w:tcPr>${inside}</w:tc>`;
    const rows = t.rows.map((r, n) => {
      let x = 0;
      let out = '';
      const over = () => { while (down[x] && down[x]!.left > 0) { const at = down[x]!; at.left--; const w = cols.slice(x, x + at.span).reduce((a, b) => a + b, 0); out += cell(w, at.span, '<w:vMerge/>', '<w:p/>', false); x += at.span; } };
      for (const c of r) {
        over();
        const span = Math.min(c.span, cols.length - x);
        if (span < 1) break;
        const w = cols.slice(x, x + span).reduce((a, b) => a + b, 0);
        down[x] = { left: Math.min(c.down - 1, t.rows.length - n - 1), span };
        out += cell(w, span, c.down > 1 ? '<w:vMerge w:val="restart"/>' : '', parts(c.parts.map((p) => (p.t === 'p' && !p.align && c.align ? { ...p, align: c.align } : p)), rels, w / 20 - em, 'cell') || '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>', c.head);
        x += span;
      }
      over();
      if (x < cols.length) out += cell(cols.slice(x).reduce((a, b) => a + b, 0), cols.length - x, '', '<w:p/>', false);
      return `<w:tr><w:trPr><w:cantSplit/>${n === 0 && r.every((c) => c.head) && t.rows.length > 1 ? '<w:tblHeader/>' : ''}</w:trPr>${out}</w:tr>`;
    });
    return `${t.fresh ? gap(true, 0.1) : ''}<w:tbl><w:tblPr><w:tblStyle w:val="PlainRows"/><w:tblW w:w="${cols.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${t.left ? `<w:tblInd w:w="${tw(t.left * em)}" w:type="dxa"/>` : ''}<w:tblLayout w:type="fixed"/><w:tblLook w:val="0420" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>${cols.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>${gap(false, where === 'cell' ? 0.1 : 1)}`;
  }
  function parts(all: Part[], rels: Rels, width: number, where: 'body' | 'cell' | 'note'): string {
    return all.map((p) => {
      if (p.t === 'p') return para(p, rels, width, where);
      if (p.t === 'table') return table(p, rels, width, where);
      const left = p.left ? `<w:ind w:left="${tw(p.left * em) + (p.t === 'code' ? 120 : 0)}" w:right="120"/>` : '';
      if (p.t === 'rule') return `<w:p><w:pPr>${p.fresh ? '<w:pageBreakBefore/>' : ''}<w:pBdr>${border('bottom', LINE, 6, 1)}</w:pBdr><w:spacing w:before="${tw(em)}" w:after="${tw(2 * em)}"/>${left}</w:pPr></w:p>`;
      return `<w:p><w:pPr><w:pStyle w:val="Code"/>${p.fresh ? '<w:pageBreakBefore/>' : ''}${left}</w:pPr>${p.bits.map((b) => (b.t === 'text' ? run(b.text, look({ ...b.look, code: false })) : b.t === 'break' ? '<w:r><w:br/></w:r>' : run(plain([b])))).join('')}</w:p>`;
    }).join('');
  }

  // ---------- the parts of the file ----------
  const main = new Rels();
  for (const [type, file] of [['styles', 'styles.xml'], ['numbering', 'numbering.xml'], ['settings', 'settings.xml'], ['footnotes', 'footnotes.xml'], ['fontTable', 'fontTable.xml']] as const) main.add(type, file);
  const files: [string, string | Uint8Array][] = [];

  const line = (style: string, t: string) => (t ? `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${run(t)}</w:p>` : '');
  const size = `<w:pgSz w:w="${tw(is.width)}" w:h="${tw(is.height)}"${s.landscape ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${tw(is.margin)}" w:right="${tw(is.margin)}" w:bottom="${tw(is.margin)}" w:left="${tw(is.margin)}" w:header="${tw(is.margin * 0.45)}" w:footer="${tw(is.margin * 0.45)}" w:gutter="0"/>`;
  const water = s.watermark ? `<w:r><w:pict><v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e"><v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/><v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/><v:f eqn="if @0 @4 21600"/></v:formulas><v:path textpathok="t" o:connecttype="rect"/><v:textpath on="t" fitshape="t"/></v:shapetype><v:shape id="Watermark" o:spid="_x0000_s2049" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:${Math.round(is.inner * 0.95)}pt;height:${Math.round(Math.min(120, (is.inner * 1.5) / Math.max(4, s.watermark.length)))}pt;rotation:315;z-index:-251658752;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" o:allowincell="f" fillcolor="#d9dde2" stroked="f"><v:fill opacity=".5"/><v:textpath style="font-family:&quot;${heads}&quot;;font-size:1pt" string="${esc(s.watermark)}"/></v:shape></w:pict></w:r>` : '';
  const words = (t: string) => around(t, { title: d.title, date: d.date }).map((x) => (typeof x === 'string' ? run(x) : field(x.field === 'page' ? 'PAGE' : d.cover ? 'SECTIONPAGES' : 'NUMPAGES', '1'))).join('');
  const band = (name: 'header' | 'footer', inside: string) => {
    const root = name === 'header' ? 'hdr' : 'ftr';
    const no = files.filter(([f]) => f.startsWith(`word/${name}`)).length + 1;
    files.push([`word/${name}${no}.xml`, `${HEAD}<w:${root} ${NS}><w:p><w:pPr><w:pStyle w:val="${name === 'header' ? 'Header' : 'Footer'}"/></w:pPr>${inside}</w:p></w:${root}>`]);
    return `<w:${name}Reference w:type="default" r:id="${main.add(name, `${name}${no}.xml`)}"/>`;
  };
  const slots = { left: '', center: '', right: '' };
  if (s.footer) slots[s.pageNumbers === 'left' ? 'right' : 'left'] = words(s.footer);
  if (s.pageNumbers !== 'none') slots[s.pageNumbers] = field('PAGE', '1');
  const tab = '<w:r><w:tab/></w:r>';
  const foot = slots.center || slots.right ? `${slots.left}${tab}${slots.center}${slots.right ? tab + slots.right : ''}` : slots.left;

  let body = '';
  if (d.cover) {
    const logo = d.cover.logo && d.pictures.has(d.cover.logo) ? `<w:p>${picture({ t: 'picture', src: d.cover.logo, alt: '', high: 96 }, main, is.inner / 2)}</w:p>` : '';
    const first = `${band('header', water)}${band('footer', '')}`;
    body += `${logo}${gap(false, 12)}${line('Title', d.cover.title)}${line('Subtitle', d.cover.subtitle)}${line('CoverLine', d.cover.author)}${line('CoverLine', d.cover.date)}<w:p><w:pPr><w:sectPr>${first}${size}</w:sectPr></w:pPr></w:p>`;
  }
  if (d.toc?.length) {
    const rows = d.toc.map((r, i) => {
      const to = d.marks.get(r.id);
      const inside = `${run(r.text)}${tab}${to ? `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGEREF ${to} \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run(r.page || '1')}<w:r><w:fldChar w:fldCharType="end"/></w:r>` : run(r.page)}`;
      return `<w:p><w:pPr><w:pStyle w:val="TOC${Math.min(3, r.depth)}"/></w:pPr>${i ? '' : '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'}${to ? `<w:hyperlink w:anchor="${to}" w:history="1">${inside}</w:hyperlink>` : inside}</w:p>`;
    });
    body += `${line('TOCHeading', 'Contents')}${rows.join('')}<w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
    if (d.parts[0]) d.parts[0].fresh = true;
  }
  body += parts(d.parts, main, is.inner, 'body');
  const last = `${s.header || water ? band('header', `${water}${words(s.header)}`) : ''}${foot ? band('footer', foot) : ''}`;
  const wide = tw(is.inner);

  // Notes, in the order in which they are asked for
  const notesTo = new Rels();
  let notes = '';
  for (const [id, n] of noted) {
    const sign = '<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>';
    const own = d.notes.get(id)!;
    const [a, ...rest] = own;
    notes += `<w:footnote w:id="${n}">${a?.t === 'p' ? para(a, notesTo, is.inner, 'note', sign) + parts(rest, notesTo, is.inner, 'note') : `<w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr>${sign}</w:p>${parts(own, notesTo, is.inner, 'note')}`}</w:footnote>`;
  }

  const fonts = (f: string) => `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>`;
  const sz = (pt: number) => `<w:sz w:val="${Math.round(pt * 2)}"/><w:szCs w:val="${Math.round(pt * 2)}"/>`;
  const color = (c: string) => `<w:color w:val="${hex(c)}"/>`;
  // Word counts a line from what the typeface asks for, which is about 1.15 of its size
  const lead = (x: number) => Math.round((x / 1.15) * 240);
  const pst = (id: string, name: string, p: string, r: string, more = '<w:basedOn w:val="Normal"/>') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${more}<w:qFormat/>${p ? `<w:pPr>${p}</w:pPr>` : ''}${r ? `<w:rPr>${r}</w:rPr>` : ''}</w:style>`;
  const next = '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>';
  const styles = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${fonts(font)}${color(s.text)}${sz(em)}<w:lang w:val="${esc(lang)}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="${tw(em)}" w:line="${lead(s.leading)}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${[
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>${s.justify ? '<w:pPr><w:jc w:val="both"/></w:pPr>' : ''}</w:style>`,
    '<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>',
    '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>',
    `<w:style w:type="table" w:customStyle="1" w:styleId="PlainRows"><w:name w:val="Plain Rows"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>${border('bottom', LINE, 4, 0)}${border('insideH', LINE, 4, 0)}</w:tblBorders><w:tblCellMar><w:top w:w="${tw(em * 0.3)}" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="${tw(em * 0.3)}" w:type="dxa"/><w:right w:w="${tw(em * 0.9)}" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>`,
    ...SIZE.map((x, i) => pst(`Heading${i + 1}`, `heading ${i + 1}`, `<w:keepNext/><w:keepLines/><w:spacing w:before="${tw(1.6 * x * em * 0.8)}" w:after="${tw(0.5 * x * em)}" w:line="${lead(1.2)}" w:lineRule="auto"/><w:jc w:val="left"/><w:outlineLvl w:val="${i}"/>`, `${fonts(heads)}<w:b/><w:bCs/>${color(s.heading)}${sz(x * em)}`, next)),
    pst('Title', 'Title', `<w:spacing w:after="${tw(em)}" w:line="${lead(1.1)}" w:lineRule="auto"/><w:jc w:val="left"/>`, `${fonts(heads)}<w:b/><w:bCs/>${color(s.heading)}${sz(em * 3.2)}`, next),
    pst('Subtitle', 'Subtitle', `<w:spacing w:after="${tw(3 * em)}"/><w:jc w:val="left"/>`, `${color(MUTED)}${sz(em * 1.5)}`, next),
    pst('CoverLine', 'Cover Line', '<w:spacing w:after="0"/>', color(MUTED)),
    pst('Quote', 'Quote', '', color(MUTED)),
    pst('ListParagraph', 'List Paragraph', `<w:spacing w:after="${tw(em * 0.3)}"/>`, ''),
    pst('Code', 'Code', `<w:pBdr>${['top', 'left', 'bottom', 'right'].map((x) => border(x, FILL, 4, 6)).join('')}</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="${hex(FILL)}"/><w:spacing w:before="${tw(em * 0.6)}" w:after="${tw(em * 1.5)}" w:line="${lead(1.35)}" w:lineRule="auto"/><w:ind w:left="120" w:right="120"/><w:jc w:val="left"/>`, `${fonts(MONO)}<w:noProof/>${sz(em * 0.84)}`),
    pst('FootnoteText', 'footnote text', `<w:spacing w:after="${tw(em * 0.3)}" w:line="${lead(1.35)}" w:lineRule="auto"/>`, sz(em * 0.86)),
    pst('Header', 'header', `<w:tabs><w:tab w:val="center" w:pos="${Math.round(wide / 2)}"/><w:tab w:val="right" w:pos="${wide}"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/>`, `${color(MUTED)}${sz(em * 0.8)}`),
    pst('Footer', 'footer', `<w:tabs><w:tab w:val="center" w:pos="${Math.round(wide / 2)}"/><w:tab w:val="right" w:pos="${wide}"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/>`, `${color(MUTED)}${sz(em * 0.8)}`),
    pst('TOCHeading', 'TOC Heading', `<w:spacing w:after="${tw(em)}"/>`, `${fonts(heads)}<w:b/><w:bCs/>${color(s.heading)}${sz(em * 1.5)}`, next),
    ...[1, 2, 3].map((n) => pst(`TOC${n}`, `toc ${n}`, `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${wide}"/></w:tabs><w:spacing w:after="${tw(em * 0.3)}"/><w:ind w:left="${tw((n - 1) * 1.4 * em)}"/><w:jc w:val="left"/>`, '', next)),
    `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr>${color(s.accent)}<w:u w:val="single"/></w:rPr></w:style>`,
    '<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>',
    `<w:style w:type="character" w:customStyle="1" w:styleId="CodeText"><w:name w:val="Code Text"/><w:qFormat/><w:rPr>${fonts(MONO)}<w:noProof/>${sz(em * 0.88)}<w:shd w:val="clear" w:color="auto" w:fill="${hex(FILL)}"/></w:rPr></w:style>`,
  ].join('')}</w:styles>`;

  const SIGNS = ['•', '◦', '▪'];
  const step = tw(1.6 * em);
  const level = (i: number, fmt: string, shown: string, ind: string, more = '', start = 1, suffix = '') => `<w:lvl w:ilvl="${i}"><w:start w:val="${start}"/><w:numFmt w:val="${fmt}"/>${suffix}<w:lvlText w:val="${shown}"/><w:lvlJc w:val="left"/><w:pPr>${ind}</w:pPr>${more}</w:lvl>`;
  const nine = <T>(f: (i: number) => T) => Array.from({ length: 9 }, (_, i) => f(i));
  const hang = (i: number) => `<w:ind w:left="${(i + 1) * step}" w:hanging="${step}"/>`;
  // The first is for the numbers of headings, and each list has one of its own, so that it begins at its own number
  const numbering = `${HEAD}<w:numbering ${NS}>${[
    `<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/>${nine((i) => level(i, 'decimal', Array.from({ length: i + 1 }, (_, k) => `%${k + 1}`).join('.'), '<w:ind w:left="0" w:firstLine="0"/>', '', 1, '<w:suff w:val="space"/>')).join('')}</w:abstractNum>`,
    ...d.lists.map((l, n) => `<w:abstractNum w:abstractNumId="${n + 1}"><w:multiLevelType w:val="hybridMultilevel"/>${nine((i) => (l.ordered ? level(i, 'decimal', `%${i + 1}.`, hang(i), '', i === Math.min(8, l.depth) ? l.start : 1) : level(i, 'bullet', SIGNS[i % 3]!, hang(i), `<w:rPr>${fonts('Arial')}</w:rPr>`))).join('')}</w:abstractNum>`),
  ].join('')}${Array.from({ length: d.lists.length + 1 }, (_, n) => `<w:num w:numId="${n + 1}"><w:abstractNumId w:val="${n}"/></w:num>`).join('')}</w:numbering>`;

  files.push(
    ['word/document.xml', `${HEAD}<w:document ${NS}><w:body>${body}<w:sectPr>${last}${size}${d.cover ? '<w:pgNumType w:start="1"/>' : ''}</w:sectPr></w:body></w:document>`],
    ['word/styles.xml', styles],
    ['word/numbering.xml', numbering],
    ['word/settings.xml', `${HEAD}<w:settings ${NS}><w:zoom w:percent="100"/>${s.justify ? '<w:autoHyphenation/>' : ''}<w:defaultTabStop w:val="720"/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/fontTable.xml', `${HEAD}<w:fonts ${NS}>${[...new Set([font, heads, MONO, 'Cambria Math'])].map((f) => `<w:font w:name="${f}"/>`).join('')}</w:fonts>`],
    ['word/footnotes.xml', `${HEAD}<w:footnotes ${NS}><w:footnote w:type="separator" w:id="-1"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${notes}</w:footnotes>`],
    ['word/_rels/document.xml.rels', main.xml],
    ...(notesTo.size ? [['word/_rels/footnotes.xml.rels', notesTo.xml] as [string, string]] : []),
    ...media,
    ['docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(d.title)}</dc:title><dc:creator>${esc(s.author)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
  );
  const kind = (f: string) => /^word\/(\w+?)\d*\.xml$/.exec(f)?.[1];
  const types = files.flatMap(([f]) => { const k = kind(f); return k ? [`<Override PartName="/${f}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${k === 'document' ? 'document.main' : k}+xml"/>`] : []; });
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>${types.join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ...files,
  ]);
}
