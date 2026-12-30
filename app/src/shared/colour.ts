// Colours the way a person picks them: a hue, how strong it is and how light

export interface Hsv { h: number; s: number; v: number }
const two = (n: number) => Math.round(n).toString(16).padStart(2, '0');

export function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const d = most - least;
  const h = !d ? 0 : most === r ? ((g - b) / d + 6) % 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: most ? d / most : 0, v: most };
}
export function toHex({ h, s, v }: Hsv): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; };
  return `#${two(f(5))}${two(f(3))}${two(f(1))}`;
}
/** From what somebody typed or pasted: #fc0, ffcc00, rgb(255, 204, 0) */
export function readColour(text: string): string | null {
  const t = text.trim().toLowerCase();
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (short) return `#${short.slice(1).map((x) => x + x).join('')}`;
  const long = /^#?([0-9a-f]{6})$/.exec(t);
  if (long) return `#${long[1]}`;
  const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/.exec(t);
  return rgb && rgb.slice(1, 4).every((n) => Number(n) < 256) ? `#${rgb.slice(1, 4).map((n) => two(Number(n))).join('')}` : null;
}
