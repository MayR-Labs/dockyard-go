import { COLORS, type Look } from './model.ts';

/** How much of a, and the rest of b */
export function mix(a: string, b: string, k: number): string {
  const n = (h: string, i: number) => Number.parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(n(a, i) * k + n(b, i) * (1 - k)).toString(16).padStart(2, '0')).join('')}`;
}

export function palette(look: Look, dark: boolean) {
  const accent = COLORS[look.color][1];
  return dark
    ? { frame: look.tint ? mix(accent, '#0b0e10', 0.5) : '#1d2022', on: '#ffffff', active: 'rgba(255,255,255,.16)', surface: '#141718', soft: '#202426', ink: '#f1f3f3', ink2: '#adb5b9', line: '#2c3235', line2: '#77838a', edge: '#3d464a', fill: accent, accentInk: mix(accent, '#ffffff', 0.45), danger: '#ff9d8f' }
    : { frame: look.tint ? accent : '#e6e7e4', on: look.tint ? '#ffffff' : '#1a1d1f', active: look.tint ? 'rgba(255,255,255,.17)' : 'rgba(0,0,0,.08)', surface: '#ffffff', soft: '#f2f3f1', ink: '#1a1d1f', ink2: '#555d62', line: '#e2e4e1', line2: '#7f878b', edge: 'rgba(0,0,0,.08)', fill: accent, accentInk: accent, danger: '#a52a1c' };
}
export type Palette = ReturnType<typeof palette>;
