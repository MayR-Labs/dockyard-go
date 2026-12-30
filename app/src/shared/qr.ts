// A QR code as a drawing: the code itself, a logo in its middle, and a line under it

import encode from 'qr';
import { bool, isColor, oneOf, rec, within } from './read.ts';

export const DOTS = ['square', 'round', 'dots'] as const;
export const EYES = ['square', 'round', 'circle'] as const;
export interface QrLook {
  dots: (typeof DOTS)[number];
  eyes: (typeof EYES)[number];
  ink: string;
  /** Where the ink goes over into another one, down to the right. Null is one colour */
  ink2: string | null;
  paper: string;
  /** What is in the middle: the icon of the app, a picture of one's own, or nothing */
  logo: 'app' | 'mine' | 'none';
  mine: string | null;
  /** Its width, in percent of the code */
  size: number;
  /** Dockyard's logo at the bottom left */
  brand: boolean;
  /** The words beside it */
  words: boolean;
  /** Rounded corners */
  soft: boolean;
}
export const USUAL_QR: QrLook = { dots: 'round', eyes: 'round', ink: '#10394f', ink2: null, paper: '#ffffff', logo: 'app', mine: null, size: 20, brand: true, words: true, soft: true };
const isPicture = (v: unknown): v is string => typeof v === 'string' && v.length < 90_000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v);

export function readQr(raw: unknown): QrLook {
  const r = rec(raw);
  const u = USUAL_QR;
  const color = (v: unknown, or: string) => (isColor(v) ? v : or);
  return {
    dots: oneOf(r.dots, DOTS, u.dots), eyes: oneOf(r.eyes, EYES, u.eyes), ink: color(r.ink, u.ink), ink2: isColor(r.ink2) ? r.ink2 : null, paper: color(r.paper, u.paper), logo: oneOf(r.logo, ['app', 'mine', 'none'], u.logo),
    mine: isPicture(r.mine) ? r.mine : null, size: Math.round(within(r.size, 12, 26, u.size)), brand: bool(r.brand, u.brand), words: bool(r.words, u.words), soft: bool(r.soft, u.soft),
  };
}

const safe = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const cut = (t: string, most: number) => (t.length > most ? `${t.slice(0, most - 1)}…` : t);
export interface Pictures { logo: string | null; brand: string | null }
/** The most that fits in a code that phones still read well */
export const MOST = 900;

export function matrix(text: string, logo: boolean): boolean[][] {
  // A logo hides a part of it, so more of it is said twice
  return encode(text, 'raw', { ecc: logo ? 'high' : text.length > 300 ? 'low' : 'medium', border: 1 }).slice(1, -1).map((r) => r.slice(1, -1));
}

/** The whole card as SVG, 1000 wide */
export function qrSvg(text: string, l: QrLook, pics: Pictures, title = '', under = ''): { svg: string; w: number; h: number } {
  const logo = l.logo === 'none' ? null : pics.logo;
  const m = matrix(text, Boolean(logo));
  const n = m.length;
  const W = 1000;
  const words = l.words && (title || under);
  const foot = l.brand || words ? 118 : 0;
  const u = (W - 80) / (n + 2); // the edge of the card is a part of the light around the code
  const o = 40 + u;
  const H = W + foot;
  // The place for the logo: whole squares, so that none is cut in half
  const hole = logo ? (() => { let k = Math.round((n * l.size) / 100); if ((n - k) % 2) k++; return { a: (n - k) / 2, b: (n + k) / 2 }; })() : null;
  const eye = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const on = (x: number, y: number) => Boolean(m[y]?.[x]) && !eye(x, y) && !(hole && x >= hole.a && x < hole.b && y >= hole.a && y < hole.b);
  const f = (v: number) => String(Math.round(v * 100) / 100);
  const at = (v: number) => f(o + v * u);
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!on(x, y)) continue;
    if (l.dots === 'square') { let k = 1; while (on(x + k, y)) k++; d += `M${at(x)} ${at(y)}h${f(k * u)}v${f(u + 0.3)}h${f(-k * u)}z`; x += k - 1; continue; }
    const r = l.dots === 'dots' ? u * 0.43 : u / 2;
    d += `M${f(o + (x + 0.5) * u - r)} ${at(y + 0.5)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0z`;
    // Neighbours run into each other
    if (l.dots === 'round' && on(x + 1, y)) d += `M${at(x + 0.5)} ${at(y)}h${f(u)}v${f(u)}h${f(-u)}z`;
    if (l.dots === 'round' && on(x, y + 1)) d += `M${at(x)} ${at(y + 0.5)}h${f(u)}v${f(u)}h${f(-u)}z`;
  }
  const round = { square: [0, 0, 0], round: [2.200, 1.300, 1], circle: [3.500, 2.500, 1.500] }[l.eyes] as [number, number, number];
  const eyes = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => [[0, 7, round[0]], [1, 5, round[1]], [2, 3, round[2]]].map(([i, s, r], k) => `<rect x="${at(x! + i!)}" y="${at(y! + i!)}" width="${f(s! * u)}" height="${f(s! * u)}" rx="${f(r! * u)}" fill="${k === 1 ? l.paper : 'url(#ink)'}"/>`).join('')).join('');
  const mid = hole && (() => { const s = (hole.b - hole.a) * u; const x = o + hole.a * u; const p = s * 0.09; return `<clipPath id="logo"><rect x="${f(x + p)}" y="${f(x + p)}" width="${f(s - 2 * p)}" height="${f(s - 2 * p)}" rx="${f(s * 0.19)}"/></clipPath><image href="${logo}" x="${f(x + p)}" y="${f(x + p)}" width="${f(s - 2 * p)}" height="${f(s - 2 * p)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#logo)"/>`; })();
  const left = l.brand && pics.brand ? 172 : 72;
  const font = "font-family=\"'Helvetica Neue', Helvetica, 'Segoe UI', Arial, sans-serif\"";
  const lines = words ? `<text x="${left}" y="${W + (title && under ? 20 : 38)}" ${font} font-size="38" font-weight="700" fill="${l.ink}">${safe(cut(title || under, 38))}</text>${title && under ? `<text x="${left}" y="${W + 66}" ${font} font-size="29" fill="${l.ink}" fill-opacity=".8">${safe(cut(under, 52))}</text>` : ''}` : '';
  return {
    w: W, h: H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="40" y1="40" x2="960" y2="960"><stop stop-color="${l.ink}"/><stop offset="1" stop-color="${l.ink2 ?? l.ink}"/></linearGradient></defs><rect width="${W}" height="${H}" rx="${l.soft ? 56 : 0}" fill="${l.paper}"/><path d="${d}" fill="url(#ink)"/>${eyes}${mid ?? ''}${l.brand && pics.brand ? `<image href="${pics.brand}" x="66" y="${W - 16}" width="86" height="86"/>` : ''}${lines}</svg>`,
  };
}
