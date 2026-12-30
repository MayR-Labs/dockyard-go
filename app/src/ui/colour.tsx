import { useEffect, useRef, useState } from 'preact/hooks';
import { type Hsv, readColour, toHex, toHsv } from '../shared/colour.ts';

// The colours of one's own, in Dockyard's window and in those of the tools. Its styles are in colour.css

interface Dropper { open(): Promise<{ sRGBHex: string }> }
const recent: string[] = [];
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** A button in the colour, that opens a field to choose another. It follows while one drags */
export function Colour({ name, value, set, up = false }: { name: string; value: string; set: (hex: string) => void; /** It opens above the button */ up?: boolean }) {
  const [open, setOpen] = useState(false);
  const [c, setC] = useState<Hsv>(() => toHsv(value));
  const [text, setText] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const now = toHex(c);
  useEffect(() => { if (value !== now) setC(toHsv(value)); }, [value]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) shut(); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open, value]);
  const keep = () => { if (recent[0] !== value) { recent.splice(0, recent.length, ...[value, ...recent.filter((x) => x !== value)].slice(0, 8)); } };
  const shut = () => { keep(); setText(null); setOpen(false); };
  const put = (next: Hsv) => { setC(next); set(toHex(next)); };
  const pick = (hex: string) => { setC(toHsv(hex)); set(hex); };
  const field = (e: PointerEvent, to: (x: number, y: number) => Hsv) => {
    const el = e.currentTarget as HTMLElement;
    const at = (p: PointerEvent) => { const r = el.getBoundingClientRect(); put(to(clamp((p.clientX - r.left) / r.width), clamp((p.clientY - r.top) / r.height))); };
    el.setPointerCapture(e.pointerId);
    at(e);
    el.onpointermove = at;
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };
  /** Above everything, and never past the edge of the window */
  const place = (el: HTMLDivElement | null) => {
    if (!el || el.matches(':popover-open')) return;
    el.showPopover();
    const r = box.current!.getBoundingClientRect();
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const above = up || r.bottom + h + 14 > window.innerHeight;
    el.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.x + r.width / 2 - w / 2))}px`;
    el.style.top = `${Math.max(8, above ? r.top - h - 10 : r.bottom + 10)}px`;
    el.querySelector<HTMLElement>('[tabindex]')!.focus({ preventScroll: true });
  };
  const step = (e: KeyboardEvent, to: (x: number, y: number) => Hsv) => {
    const n = e.shiftKey ? 0.1 : 0.01;
    const by = ({ ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] } as Record<string, [number, number]>)[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    put(to(...by));
  };
  const drop = async () => {
    const Eye = (window as unknown as { EyeDropper?: new () => Dropper }).EyeDropper;
    if (Eye) await new Eye().open().then((r) => pick(readColour(r.sRGBHex) ?? value), () => {});
  };
  return (
    <div class="colour_" ref={box} onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); shut(); box.current!.querySelector('button')!.focus(); } }}>
      <button type="button" class="well" aria-label={`${name}, ${value}`} title={name} aria-expanded={open} onClick={() => (open ? shut() : setOpen(true))}><i style={{ background: value }} /></button>
      {open && (
        <div class="picker" popover="manual" role="dialog" aria-label={name} ref={place}>
          <div class="field_" role="slider" tabIndex={0} aria-label="How strong and how light" aria-valuetext={now} style={{ background: `linear-gradient(transparent, #000), linear-gradient(90deg, #fff, ${toHex({ h: c.h, s: 1, v: 1 })})` }}
            onPointerDown={(e) => field(e, (x, y) => ({ ...c, s: x, v: 1 - y }))} onKeyDown={(e) => step(e, (x, y) => ({ ...c, s: clamp(c.s + x), v: clamp(c.v - y) }))}><i style={{ left: `${c.s * 100}%`, top: `${(1 - c.v) * 100}%`, background: now }} /></div>
          <div class="hues" role="slider" tabIndex={0} aria-label="Hue" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(c.h)} onPointerDown={(e) => field(e, (x) => ({ ...c, h: x * 359.9 }))} onKeyDown={(e) => step(e, (x, y) => ({ ...c, h: (c.h + (x - y) * 360 + 360) % 360 }))}><i style={{ left: `${c.h / 3.6}%`, background: toHex({ h: c.h, s: 1, v: 1 }) }} /></div>
          <div class="hexes">
            <button type="button" aria-label="Take a colour from the screen" title="Take a colour from the screen" onClick={() => void drop()}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"><path d="m10 5.500 2.300-2.300a1.800 1.800 0 0 1 2.500 2.500L12.500 8M8.500 4l5.500 5.500M10.500 6 4.200 12.300 3.500 14.500l2.200-.700L12 7.500" /></svg></button>
            <input aria-label="Its code" spellcheck={false} value={text ?? now} onFocus={(e) => e.currentTarget.select()} onInput={(e) => { setText(e.currentTarget.value); const x = readColour(e.currentTarget.value); if (x) pick(x); }} onBlur={() => setText(null)} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); shut(); } }} />
          </div>
          {recent.length > 0 && <div class="last_">{recent.map((x) => <button key={x} type="button" aria-label={x} title={x} style={{ background: x }} onClick={() => pick(x)} />)}</div>}
        </div>
      )}
    </div>
  );
}
