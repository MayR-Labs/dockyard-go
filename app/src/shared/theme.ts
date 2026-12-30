import { type Blend, COLORS, type Look } from './model.ts';

const parts = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));

/** How much of a, and the rest of b */
export function mix(a: string, b: string, k: number): string {
  const [x, y] = [parts(a), parts(b)];
  return `#${x.map((n, i) => Math.round(n * k + y[i]! * (1 - k)).toString(16).padStart(2, '0')).join('')}`;
}

const light = (h: string) => {
  const [r, g, b] = parts(h).map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** How well two colours can be told apart, from 1 to 21. Small text needs 4.5. */
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const INK = '#1a1d1f';
/** Between red and green lies a darker colour than either, so the middle counts too */
const worst = (b: Blend, text: string) => Math.min(...Array.from({ length: 9 }, (_, i) => contrast(mix(b.to, b.from, i / 8), text)));

/** The colours for a frame, changed as little as it takes to read what is on them, and the colour of that text */
export function readable(b: Blend): Blend & { on: string } {
  const on = worst(b, '#ffffff') >= Math.min(4.5, worst(b, INK)) ? '#ffffff' : INK;
  let now = b;
  for (let i = 0; i < 40 && worst(now, on) < 4.6; i++) {
    const away = on === INK ? '#ffffff' : '#000000';
    now = { ...now, from: mix(now.from, away, 0.94), to: mix(now.to, away, 0.94) };
  }
  return { ...now, on };
}

/** A colour that white text can be read on, for buttons */
function solid(color: string): string {
  let c = color;
  while (contrast(c, '#ffffff') < 4.6) c = mix(c, '#000000', 0.92);
  return c;
}

/** The colour of a blend at a point of a window, as CSS paints it */
export function colorAt(b: Blend, x: number, y: number, width: number, height: number): string {
  const a = (b.angle * Math.PI) / 180;
  const long = Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a)) || 1;
  const at = 0.5 + ((x - width / 2) * Math.sin(a) - (y - height / 2) * Math.cos(a)) / long;
  return mix(b.to, b.from, Math.max(0, Math.min(1, at)));
}

/** What the frame is painted with, or null if it has one colour */
export function blendOf(look: Look, dark: boolean): (Blend & { on: string }) | null {
  if (!look.tint || !look.blend) return null;
  const b = look.blend;
  return readable(dark ? { ...b, from: mix(b.from, '#0b0e10', 0.55), to: mix(b.to, '#0b0e10', 0.55) } : b);
}
export const css = (b: Blend) => `linear-gradient(${b.angle}deg, ${b.from}, ${b.to})`;

export function palette(look: Look, dark: boolean) {
  const accent = look.blend ? solid(look.blend.from) : COLORS[look.color][1];
  const p = dark
    ? { frame: look.tint ? mix(accent, '#0b0e10', 0.5) : '#1d2022', on: '#ffffff', active: 'rgba(255,255,255,.16)', surface: '#141718', soft: '#202426', ink: '#f1f3f3', ink2: '#adb5b9', line: '#2c3235', line2: '#77838a', edge: '#3d464a', fill: accent, accentInk: mix(accent, '#ffffff', 0.45), danger: '#ff9d8f' }
    : { frame: look.tint ? accent : '#e6e7e4', on: look.tint ? '#ffffff' : INK, active: look.tint ? 'rgba(255,255,255,.17)' : 'rgba(0,0,0,.08)', surface: '#ffffff', soft: '#f2f3f1', ink: INK, ink2: '#555d62', line: '#e2e4e1', line2: '#7f878b', edge: 'rgba(0,0,0,.08)', fill: accent, accentInk: accent, danger: '#a52a1c' };
  const b = blendOf(look, dark);
  if (!b) return { ...p, paint: p.frame };
  return { ...p, frame: mix(b.from, b.to, 0.5), on: b.on, active: b.on === INK ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.17)', paint: css(b) };
}
export type Palette = ReturnType<typeof palette>;
