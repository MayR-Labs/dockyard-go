// Texts, lines, shapes and pictures as they are drawn: in the PDF editor and on the drawing board

import { Component } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Colour } from '../ui/colour.tsx';
import type { Pictured } from './bake.ts';
import { type Box, dashes, type Face, faceOf, FACES, fontOf, type ImageItem, inkBox, type Item, LINE, rules, type Shape, shapeBox, type ShapeItem, shapePath, SHAPES, svgPath, type TextItem, type Type } from './model.ts';

export const COLORS: [string, string][] = [['Black', '#1a1d1f'], ['Blue', '#1254c4'], ['Red', '#c8321f'], ['Green', '#17753f'], ['Yellow', '#ffe14d'], ['Pink', '#ff9fcf'], ['Mint', '#9df0c0']];

export const place = (i: TextItem | ImageItem) => `translate(${i.x} ${i.y}) rotate(${-i.turn})`;
const pen = document.createElement('canvas').getContext('2d')!;
type Texted = Pick<TextItem, 'text' | 'size'> & Type;
/** How wide each line of a text is, as the browser draws it */
const widths = (t: Texted) => { pen.font = fontOf(t, 100); return t.text.split('\n').map((l) => (pen.measureText(l).width * t.size) / 100); };
export function textSize(t: Texted): { w: number; h: number } {
  const all = widths(t);
  return { w: Math.max(t.size * 0.6, ...all), h: all.length * LINE * t.size };
}
/** From its own corner for what can be turned, and on the page for the rest */
export const sizeOf = (i: Item): Box => (i.kind === 'text' ? { x: 0, y: 0, ...textSize(i) } : i.kind === 'image' ? { x: 0, y: 0, w: i.w, h: i.h } : i.kind === 'shape' ? shapeBox(i) : inkBox(i));
export const isPlaced = (i: Item): i is TextItem | ImageItem => i.kind === 'text' || i.kind === 'image';

/** The typefaces that Dockyard brings are only loaded when something is measured or drawn with them */
export function useFaces(): number {
  const [n, set] = useState(0);
  useEffect(() => { void Promise.all((['round', 'hand'] as const).flatMap((face) => [document.fonts.load(fontOf({ face }, 20)), document.fonts.load(fontOf({ face, bold: true }, 20))])).then(() => set(1)); }, []);
  return n;
}

export class Drawn extends Component<{ i: Item; faces?: number }> {
  // A drawing has thousands of points, and most of them stay as they are
  override shouldComponentUpdate(next: { i: Item; faces?: number }) { return next.i !== this.props.i || next.faces !== this.props.faces; }
  override render() {
    const { i } = this.props;
    if (i.kind === 'text') {
      const lines = rules(i);
      const wide = lines.length ? widths(i) : [];
      return <g transform={place(i)}><text font-family={faceOf(i).css} font-size={i.size} font-weight={i.bold ? 700 : 400} font-style={i.italic ? 'italic' : 'normal'} fill={i.color} style={{ whiteSpace: 'pre' }}>{i.text.split('\n').map((l, n) => <tspan key={n} x="0" y={(n * LINE + faceOf(i).base) * i.size}>{l}</tspan>)}</text>{lines.flatMap(({ y, h }) => wide.map((w, n) => <rect key={`${y}${n}`} x={0} y={(n * LINE + y) * i.size} width={w} height={h * i.size} fill={i.color} />))}</g>;
    }
    if (i.kind === 'image') return <image transform={place(i)} href={i.src} width={i.w} height={i.h} preserveAspectRatio="none" />;
    if (i.kind === 'shape') return <path d={shapePath(i)} fill={i.fill ?? 'none'} stroke={i.color} stroke-width={i.width} stroke-linecap={i.dash ? 'butt' : 'round'} stroke-linejoin="round" stroke-dasharray={i.dash ? dashes(i.width).join(' ') : undefined} />;
    return <path d={svgPath(i.strokes)} fill="none" stroke={i.color} stroke-width={i.width} stroke-linecap="round" stroke-linejoin="round" style={i.marker ? { mixBlendMode: 'multiply' } : {}} />;
  }
}

/** Where something can be taken hold of. A line is held by the line, so that what is inside a loop can be reached */
export function Hold({ i, near = 12 }: { i: Item; near?: number }) {
  if (i.kind === 'ink') return <path class="hold line" d={svgPath(i.strokes)} stroke-width={Math.max(near, i.width)} />;
  if (i.kind === 'shape') return <path class={`hold line ${i.fill ? 'full' : ''}`} d={shapePath(i)} stroke-width={Math.max(near, i.width)} />;
  const s = sizeOf(i);
  return <rect class="hold" transform={place(i)} x={-3} y={-3} width={s.w + 6} height={s.h + 6} />;
}

/** What the plain fonts of PDF lack is put in as a sharp picture */
export const pictured: Pictured = async (t) => {
  await document.fonts.load(fontOf(t, 20), t.text);
  const { w, h } = textSize(t);
  const k = 6;
  const c = document.createElement('canvas');
  // Slanted letters lean over the edge
  [c.width, c.height] = [Math.ceil((w + t.size * 0.2) * k), Math.ceil((h + t.size * 0.1) * k)];
  const p = c.getContext('2d')!;
  p.scale(k, k);
  p.font = fontOf(t, t.size);
  p.fillStyle = t.color;
  // Now and then the typeface isn't there yet, whatever the browser says, and then nothing is drawn
  const drawn = () => p.getImageData(0, 0, c.width, c.height).data.some((x, n) => n % 4 === 3 && x > 0);
  for (let round = 0; round < 20; round++) {
    t.text.split('\n').forEach((l, n) => p.fillText(l, 0, (n * LINE + faceOf(t).base) * t.size));
    if (!t.text.trim() || drawn()) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  for (const { y, h: thick } of rules(t)) widths(t).forEach((x, n) => p.fillRect(0, (n * LINE + y) * t.size, x, thick * t.size));
  return { src: c.toDataURL('image/png'), w: c.width / k, h: c.height / k };
};

/** The field that a text is written in, right where it will be */
export function Writing({ t, scale, change, stop }: { t: TextItem; scale: number; change: (text: string) => void; stop: (done: boolean) => void }) {
  return (
    <textarea aria-label="Text" spellcheck={false} value={t.text} wrap="off" ref={(el) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } }}
      style={{ left: `${t.x * scale}px`, top: `${t.y * scale}px`, font: fontOf(t, t.size * scale), lineHeight: LINE, color: t.color, textDecoration: [t.under && 'underline', t.strike && 'line-through'].filter(Boolean).join(' ') || 'none', transform: `rotate(${-t.turn}deg)`, minWidth: `${t.size * scale * 4}px` }}
      onInput={(e) => change(e.currentTarget.value)} onBlur={(e) => { if (document.activeElement === e.currentTarget) return; /* only the window lost it */ if (!(e.relatedTarget as Element | null)?.closest('.styles')) stop(false); }}
      onKeyDown={(e) => {
        const by = (e.metaKey || e.ctrlKey) && !e.altKey ? ({ b: 'bold', i: 'italic', u: 'under' } as const)[e.key.toLowerCase()] : undefined;
        if (by) { e.preventDefault(); document.querySelector<HTMLElement>(`[data-type="${by}"]`)?.click(); }
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); stop(true); }
      }} />
  );
}

// ---------- the bar at the bottom: how it looks ----------
export interface Look extends Type { color: string; size: number; shape?: Shape; fill?: string | null; dash?: boolean }
const STYLES: [keyof Type, string, string][] = [['bold', 'B', 'Bold'], ['italic', 'I', 'Italic'], ['under', 'U', 'Underline'], ['strike', 'S', 'Strikethrough']];
const DRAW: Record<Shape, string> = { box: 'M3 4.500h12v9H3z', oval: 'M9 3.500a6 5.500 0 1 0 .01 0z', triangle: 'M9 3 16 15H2z', diamond: 'M9 2.500 15.500 9 9 15.500 2.500 9z', line: 'M3.500 14.500 14.500 3.500', arrow: 'M3.500 14.500 14.500 3.500M8.500 3.500h6v6' };
/** Buttons that don't take the caret out of a text that is being written */
const still = { onPointerDown: (e: PointerEvent) => { if (!(e.target as Element).closest('input, select, [popover]')) e.preventDefault(); } };

export function Styles({ kind, look, sizes, set, children }: { kind: 'text' | 'draw' | 'marker' | 'shape'; look: Look; sizes: [string, number][]; set: (x: Partial<Look>) => void; children?: preact.ComponentChildren }) {
  return (
    <div class="styles" role="group" aria-label="How it looks" {...still}>
      {kind === 'shape' && <>{(Object.keys(SHAPES) as Shape[]).map((s) => <button key={s} type="button" class={`icon ${look.shape === s ? 'on' : ''}`} aria-label={SHAPES[s]} title={SHAPES[s]} aria-pressed={look.shape === s} onClick={() => set({ shape: s })}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={DRAW[s]} /></svg></button>)}<i /></>}
      {kind === 'text' && <>
        <select aria-label="Typeface" title={faceOf(look).pdf ? 'Typeface' : 'Typeface. In a PDF this one is a sharp picture'} value={look.face ?? 'sans'} style={{ fontFamily: faceOf(look).css }} onChange={(e) => set({ face: e.currentTarget.value as Face })}>{(Object.keys(FACES) as Face[]).map((x) => <option key={x} value={x}>{FACES[x].name}</option>)}</select>
        {STYLES.map(([id, letter, name]) => <button key={id} type="button" data-type={id} class={`icon type-${id} ${look[id] ? 'on' : ''}`} aria-label={name} title={name} aria-pressed={Boolean(look[id])} onClick={() => set({ [id]: !look[id] })}>{letter}</button>)}<i />
      </>}
      {COLORS.map(([name, c]) => <button key={c} type="button" class={`dot ${look.color === c ? 'on' : ''}`} aria-label={name} title={name} aria-pressed={look.color === c} style={{ background: c }} onClick={() => set({ color: c })} />)}
      <Colour up name="Another colour" value={look.color} set={(color) => set({ color })} />
      {kind === 'shape' && look.shape !== 'line' && look.shape !== 'arrow' && <><i /><button type="button" class={`size ${look.fill ? 'on' : ''}`} aria-pressed={Boolean(look.fill)} onClick={() => set({ fill: look.fill ? null : '#ffe14d' })}>Filled</button>{look.fill && <Colour up name="What it is filled with" value={look.fill} set={(fill) => set({ fill })} />}</>}
      {kind === 'shape' && <button type="button" class={`size ${look.dash ? 'on' : ''}`} aria-pressed={Boolean(look.dash)} onClick={() => set({ dash: !look.dash })}>Dashed</button>}
      <i />
      {kind === 'text' ? <input class="num" type="number" min={4} max={300} aria-label="Size" title="Size" value={Math.round(look.size)} onChange={(e) => set({ size: Math.max(4, Math.min(300, Number(e.currentTarget.value) || 14)) })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
        : sizes.map(([name, n]) => <button key={name} type="button" class={`size ${Math.abs(look.size - n) < 0.05 ? 'on' : ''}`} aria-pressed={Math.abs(look.size - n) < 0.05} onClick={() => set({ size: n })}>{name}</button>)}
      {children}
    </div>
  );
}

/** What is changed of something that is there already */
export function restyled(i: Item, x: Partial<Look>): Item {
  const color = x.color ?? ('color' in i ? i.color : '');
  if (i.kind === 'image') return i;
  if (i.kind === 'ink') return { ...i, color, width: x.size ?? i.width };
  if (i.kind === 'shape') return { ...i, color, width: x.size ?? i.width, shape: x.shape ?? i.shape, fill: x.fill === undefined ? i.fill : x.fill, dash: x.dash ?? i.dash };
  const { shape: _, fill: __, dash: ___, ...type } = x;
  return { ...i, ...type, color };
}
export function lookOf(i: Item): Look | null {
  if (i.kind === 'image') return null;
  if (i.kind === 'text') { const { color, size, face, bold, italic, under, strike } = i; return { color, size, face: face ?? 'sans', bold: Boolean(bold), italic: Boolean(italic), under: Boolean(under), strike: Boolean(strike) }; }
  if (i.kind === 'shape') return { color: i.color, size: i.width, shape: i.shape, fill: i.fill, dash: i.dash };
  return { color: i.color, size: i.width };
}
export const newShape = (id: string, x: number, y: number, l: Look): ShapeItem => ({ id, kind: 'shape', shape: l.shape ?? 'box', x, y, w: 0, h: 0, color: l.color, width: l.size, fill: l.shape === 'line' || l.shape === 'arrow' ? null : (l.fill ?? null), dash: Boolean(l.dash) });
/** Shift makes a square, a circle, or a line that is level, upright or halfway */
export function even(s: ShapeItem): ShapeItem {
  if (s.shape === 'line' || s.shape === 'arrow') { const a = Math.round(Math.atan2(s.h, s.w) / (Math.PI / 4)) * (Math.PI / 4); const long = Math.hypot(s.w, s.h); return { ...s, w: long * Math.cos(a), h: long * Math.sin(a) }; }
  const k = Math.max(Math.abs(s.w), Math.abs(s.h));
  return { ...s, w: Math.sign(s.w || 1) * k, h: Math.sign(s.h || 1) * k };
}
