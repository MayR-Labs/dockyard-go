// What somebody wants on paper, and how Electron calls that

import { bool, list, num, oneOf, rec, str, within } from './read.ts';

export const PAPERS = { A4: 'A4', Letter: 'Letter', Legal: 'Legal', A3: 'A3', A5: 'A5', Tabloid: 'Tabloid' } as const;
export type Paper = keyof typeof PAPERS;
export interface PrintLook {
  /** Empty is all of them, or like `1-3, 5` */
  pages: string;
  landscape: boolean;
  paper: Paper;
  margins: 'usual' | 'narrow' | 'none';
  /** In percent */
  scale: number;
  /** Colours and pictures behind the text */
  background: boolean;
  /** The date, the title, the address and the number of the page */
  lines: boolean;
  // Only for a printer
  copies: number;
  colour: boolean;
  sides: 'one' | 'long' | 'short';
}
export const USUAL_PRINT: PrintLook = { pages: '', landscape: false, paper: 'A4', margins: 'usual', scale: 100, background: true, lines: false, copies: 1, colour: true, sides: 'one' };

export function readPrint(raw: unknown): PrintLook {
  const r = rec(raw);
  const u = USUAL_PRINT;
  return {
    pages: str(r.pages, '').slice(0, 100), landscape: bool(r.landscape, u.landscape), paper: oneOf(r.paper, Object.keys(PAPERS) as Paper[], u.paper), margins: oneOf(r.margins, ['usual', 'narrow', 'none'], u.margins),
    scale: Math.round(within(r.scale, 20, 200, u.scale)), background: bool(r.background, u.background), lines: bool(r.lines, u.lines), copies: Math.round(within(r.copies, 1, 99, 1)), colour: bool(r.colour, u.colour), sides: oneOf(r.sides, ['one', 'long', 'short'], u.sides),
  };
}

/** `1-3, 5` as pairs that begin at 1. Null if it can't be understood */
export function ranges(text: string): [number, number][] | null {
  if (!text.trim()) return [];
  const all = text.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map((x): [number, number] | null => {
    const m = /^(\d{1,5})?\s*(?:([-–])\s*(\d{1,5})?)?$/.exec(x);
    if (!m || (!m[1] && !m[3])) return null;
    const from = Number(m[1] ?? 1);
    const to = m[2] ? Number(m[3] ?? 99_999) : from;
    return from >= 1 && to >= from ? [from, to] : null;
  });
  return all.length && all.every((x) => x !== null) ? all : null;
}

const INCH = { usual: 0.4, narrow: 0.2, none: 0 };
const safe = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function toPdf(l: PrintLook, now: string) {
  const m = l.lines ? Math.max(0.45, INCH[l.margins]) : INCH[l.margins];
  const line = (a: string, b: string) => `<div style="width:100%;margin:0 .35in;display:flex;justify-content:space-between;gap:24px;font:8px Arial,sans-serif;color:#444;white-space:nowrap"><span>${a}</span><span style="overflow:hidden;text-overflow:ellipsis">${b}</span></div>`;
  return {
    landscape: l.landscape, printBackground: l.background, scale: l.scale / 100, pageSize: l.paper, preferCSSPageSize: false, margins: { top: m, bottom: m, left: INCH[l.margins], right: INCH[l.margins] },
    generateTaggedPDF: true, generateDocumentOutline: true,
    ...(l.lines ? { displayHeaderFooter: true, headerTemplate: line(safe(now), '<span class="title"></span>'), footerTemplate: line('<span class="url"></span>', '<span><span class="pageNumber"></span>/<span class="totalPages"></span></span>') } : {}),
    ...(ranges(l.pages)?.length ? { pageRanges: ranges(l.pages)!.map(([a, b]) => (a === b ? `${a}` : `${a}-${b === 99_999 ? '' : b}`)).join(',') } : {}),
  };
}
export function toPaper(l: PrintLook, printer: string) {
  const px = Math.round(INCH[l.margins] * 72);
  return {
    silent: true, deviceName: printer, printBackground: l.background, color: l.colour, copies: l.copies, landscape: l.landscape, scaleFactor: l.scale, pageSize: l.paper, duplexMode: ({ one: 'simplex', long: 'longEdge', short: 'shortEdge' } as const)[l.sides],
    margins: l.margins === 'none' ? { marginType: 'none' as const } : l.margins === 'narrow' ? { marginType: 'custom' as const, top: px, bottom: px, left: px, right: px } : { marginType: 'default' as const },
    ...(ranges(l.pages)?.length ? { pageRanges: ranges(l.pages)!.map(([from, to]) => ({ from: from - 1, to: to - 1 })) } : {}),
  };
}
export interface Printer { name: string; title: string; usual: boolean }
export const readPrinters = (raw: unknown): Printer[] => list(raw).map(rec).filter((p) => typeof p.name === 'string').map((p) => ({ name: str(p.name, ''), title: str(p.displayName, '') || str(p.name, ''), usual: p.isDefault === true || num(rec(p.options)['printer-is-default'], 0) === 1 }));
