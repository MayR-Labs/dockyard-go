import { appendBezierCurve, beginText, closePath, concatTransformationMatrix, degrees, drawObject, endText, fill, fillAndStroke, LineCapStyle, LineJoinStyle, lineTo, moveTo, PDFDocument, type PDFFont, PDFName, PDFStream, type PDFOperator, popGraphicsState, pushGraphicsState, setFillingColor, setDashPattern, setFontAndSize, setGraphicsState, setLineCap, setLineJoin, setLineWidth, setStrokingColor, setTextMatrix, showText, type StandardFonts, rgb, stroke } from '@cantoo/pdf-lib';
import { curve, dashes, faceOf, type Item, LINE, outline, rules, type TextItem, type Turn } from './model.ts';

/** From the page as PDF has it to the page as it is seen, in the way of PDF.js */
export type Matrix = [number, number, number, number, number, number];
export interface Baked { items: Item[]; turn: Turn; view: Matrix }
/** A picture of a text whose letters the plain font of PDF doesn't have, such as ẹ, ọ and ṣ */
export type Pictured = (t: TextItem) => Promise<{ src: string; w: number; h: number }>;

function inverse([a, b, c, d, e, f]: Matrix): Matrix {
  const k = a * d - b * c;
  return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k];
}
const colour = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255); return rgb(r!, g!, b!); };
const bytesOf = (src: string) => Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), (c) => c.charCodeAt(0));
/** To a place on the page, and upright there for whoever put it on a page that was turned */
function placed(x: number, y: number, turn: Turn): PDFOperator {
  const [c, s] = ({ 0: [1, 0], 90: [0, -1], 180: [-1, 0], 270: [0, 1] } as const)[turn];
  return concatTransformationMatrix(c, s, -s, c, x, y);
}
/** The library would put a question mark for a letter that it lacks, and say nothing */
const has = (font: PDFFont, text: string) => { const all = new Set(font.getCharacterSet()); return Array.from(text).every((c) => all.has(c.codePointAt(0)!)); };

/** The same file without its password. PDF.js can read a locked one, but not take pages out of it */
export async function unlock(data: Uint8Array, password: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { password, updateMetadata: false });
  // Its old tables would go along, and still say that it is locked. Only without the password are they seen for what they are
  const before = (await PDFDocument.load(data, { ignoreEncryption: true, updateMetadata: false })).context;
  for (const [ref, o] of before.enumerateIndirectObjects()) if (o instanceof PDFStream && ['/XRef', '/ObjStm'].includes(String(o.dict.get(PDFName.of('Type'))))) doc.context.delete(ref);
  doc.context.trailerInfo.Info ??= before.trailerInfo.Info;
  return doc.save();
}

/** Puts everything on the pages for good, so that every program shows it */
export async function bake(data: Uint8Array, pages: Baked[], pictured: Pictured): Promise<Uint8Array> {
  if (pages.every((p) => !p.items.length && !p.turn)) return data;
  const doc = await PDFDocument.load(data, { updateMetadata: false });
  const fonts = new Map<string, PDFFont>();
  /** Null where the typeface isn't one that every program has */
  const fontFor = async (t: TextItem): Promise<PDFFont | null> => {
    const name = faceOf(t).pdf?.[(t.bold ? 1 : 0) + (t.italic ? 2 : 0)];
    if (!name) return null;
    const known = fonts.get(name) ?? (await doc.embedFont(name as StandardFonts));
    fonts.set(name, known);
    return known;
  };
  const images = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
  const image = async (src: string) => {
    const known = images.get(src);
    if (known) return known;
    const made = await (src.startsWith('data:image/png') ? doc.embedPng(bytesOf(src)) : doc.embedJpg(bytesOf(src)));
    images.set(src, made);
    return made;
  };
  for (const [i, p] of pages.entries()) {
    const page = doc.getPage(i);
    if (p.items.length) {
      const ops: PDFOperator[] = [pushGraphicsState(), concatTransformationMatrix(...inverse(p.view))];
      const picture = async (src: string, x: number, y: number, w: number, h: number, turn: Turn) => {
        const name = page.node.newXObject('DockyardImage', (await image(src)).ref);
        ops.push(pushGraphicsState(), placed(x, y, turn), concatTransformationMatrix(w, 0, 0, -h, 0, h), drawObject(name), popGraphicsState());
      };
      for (const it of p.items) {
        if (it.kind === 'image') await picture(it.src, it.x, it.y, it.w, it.h, it.turn);
        else if (it.kind === 'text') {
          const font = await fontFor(it);
          const lines = it.text.split('\n');
          if (!font || !lines.every((l) => has(font, l))) {
            const { src, w, h } = await pictured(it);
            await picture(src, it.x, it.y, w, h, it.turn);
            continue;
          }
          const name = page.node.newFontDictionary('DockyardFont', font.ref);
          const { base } = faceOf(it);
          ops.push(pushGraphicsState(), placed(it.x, it.y, it.turn), beginText(), setFillingColor(colour(it.color)), setFontAndSize(name, it.size));
          lines.forEach((l, n) => ops.push(setTextMatrix(1, 0, 0, -1, 0, (n * LINE + base) * it.size), showText(font.encodeText(l))));
          ops.push(endText());
          for (const { y, h } of rules(it)) lines.forEach((l, n) => {
            const [w, top] = [font.widthOfTextAtSize(l, it.size), (n * LINE + y) * it.size];
            if (w) ops.push(moveTo(0, top), lineTo(w, top), lineTo(w, top + h * it.size), lineTo(0, top + h * it.size), closePath(), fill());
          });
          ops.push(popGraphicsState());
        } else if (it.kind === 'shape') {
          ops.push(pushGraphicsState(), setLineWidth(it.width), setLineCap(it.dash ? LineCapStyle.Butt : LineCapStyle.Round), setLineJoin(LineJoinStyle.Round), setStrokingColor(colour(it.color)));
          if (it.fill) ops.push(setFillingColor(colour(it.fill)));
          if (it.dash) ops.push(setDashPattern(dashes(it.width), 0));
          for (const s of outline(it)) ops.push(s[0] === 'M' ? moveTo(...s[1]) : s[0] === 'L' ? lineTo(...s[1]) : s[0] === 'C' ? appendBezierCurve(...s[1], ...s[2], ...s[3]) : closePath());
          ops.push(it.fill ? fillAndStroke() : stroke(), popGraphicsState());
        } else {
          ops.push(pushGraphicsState(), setLineWidth(it.width), setLineCap(LineCapStyle.Round), setLineJoin(LineJoinStyle.Round), setStrokingColor(colour(it.color)));
          if (it.marker) ops.push(setGraphicsState(page.node.newExtGState('DockyardMarker', doc.context.register(doc.context.obj({ Type: 'ExtGState', BM: 'Multiply' })))));
          for (const s of it.strokes) {
            const c = curve(s);
            ops.push(moveTo(...c.from), ...c.parts.map(([a, b, to]) => appendBezierCurve(...a, ...b, ...to)));
          }
          ops.push(stroke(), popGraphicsState());
        }
      }
      page.pushOperators(...ops, popGraphicsState());
    }
    if (p.turn) page.setRotation(degrees((page.getRotation().angle + p.turn) % 360));
  }
  return doc.save();
}
