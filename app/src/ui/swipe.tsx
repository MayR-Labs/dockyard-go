import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { BOX, type Dress, dressOf, INK_IDS, INKS, LOOK_IDS, LOOKS, type Pull, type PullLook, SIZE_IDS, SIZES } from '../shared/pull.ts';
import { Pulled } from '../shared/pulled.ts';
import { palette } from '../shared/theme.ts';
import type { View } from '../shared/view.ts';
import { Choice, Icon } from './parts.tsx';

/** So many pixels until it is far enough, here where there is less room than on a page */
const FAR = 120;
/** A wheel doesn't say when the fingers are gone, so this long without one is taken for that */
const REST = 170;

/** A small one that stands still, as it is when it is far enough */
function Still({ dress }: { dress: Dress }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const is = new Pulled(-1, { ...dress, scale: 0.42 });
    is.hold(1, true);
    box.current!.replaceChildren(is.el);
    return () => is.end();
  }, [dress.look, dress.fill]);
  return <span ref={box} class="pulls_" aria-hidden="true" />;
}

/** A page to try it on: with two fingers, by dragging, or with a button that shows it */
function Stage({ dress }: { dress: Dress }) {
  const box = useRef<HTMLDivElement>(null);
  const does = useRef<{ show: () => void }>({ show: () => {} });
  const first = useRef(true);
  useEffect(() => {
    const el = box.current!;
    let now: Pulled | null = null;
    let x = 0, full = false, later = 0, next = 0;
    let from: number | null = null;
    const to = (by: number) => {
      x = Math.max(-FAR * 1.3, Math.min(FAR * 1.3, by));
      const side = x < 0 ? 1 : -1;
      if (Math.abs(x) < 4 && !now) return;
      if (now && now.side !== side) { now.el.remove(); now.end(); now = null; }
      if (!now) {
        now = new Pulled(side, dress);
        now.el.style.cssText += `;position:absolute;pointer-events:none;top:calc(50% - ${(BOX.h * dress.scale) / 2}px);${side < 0 ? 'left' : 'right'}:0`;
        el.append(now.el);
        full = false;
      }
      now.pull(Math.abs(x) / FAR);
      const is = Math.abs(x) >= FAR * (full ? 0.8 : 1);
      if (is !== full) now.fill((full = is));
    };
    const go = () => { const was = now; now = null; x = 0; was?.leave(full, () => was.el.remove()); full = false; };
    const still = () => { cancelAnimationFrame(next); clearTimeout(later); };
    does.current.show = () => {
      still(); go();
      const began = performance.now();
      const on = (t: number) => {
        const at = Math.max(0, Math.min(1, (t - began) / 750));
        to(FAR * 1.12 * at * at * (3 - 2 * at));
        if (at < 1) next = requestAnimationFrame(on); else later = window.setTimeout(go, 650);
      };
      next = requestAnimationFrame(on);
    };
    const wheel = (e: WheelEvent) => {
      if (!x && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // up and down moves the settings, as everywhere
      e.preventDefault();
      still();
      to(x - e.deltaX);
      later = window.setTimeout(go, REST);
    };
    const down = (e: PointerEvent) => { if (e.button || (e.target as Element).closest('button')) return; still(); go(); from = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (from !== null) to(e.clientX - from); };
    const up = () => { if (from !== null) { from = null; go(); } };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    // What was just chosen shows itself. What was there before doesn't, when the settings open
    if (first.current) first.current = false; else does.current.show();
    return () => {
      still();
      el.removeEventListener('wheel', wheel); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      for (const s of el.querySelectorAll(':scope > svg')) s.remove();
      now?.end();
    };
  }, [dress.look, dress.fill, dress.scale]);
  return (
    <div ref={box} class="stage_">
      <i /><i /><i />
      <p>Swipe here with two fingers, or drag</p>
      <button type="button" class="calm soft_" onClick={() => does.current.show()}>Show me</button>
    </div>
  );
}

/** What comes out of the edge of a page when two fingers go back or forward */
export function SwipeLooks({ v, asked, set }: { v: View; /** It is what the settings were opened for */ asked: boolean; set: (x: Partial<Pull>) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (asked) { box.current!.scrollIntoView({ block: 'start' }); box.current!.querySelector<HTMLElement>('[role=radio][tabindex="0"]')!.focus({ preventScroll: true }); } }, []);
  const is = v.browse.pull;
  const theme = palette(v.profile.look, false).fill;
  const dress = dressOf(is, theme);
  const keys = (e: KeyboardEvent, all: readonly string[], at: string, pick: (id: string) => void) => {
    const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const to = (all.indexOf(at) + by + all.length) % all.length;
    pick(all[to]!);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')[to]?.focus();
  };
  return (
    <div ref={box} class="swipes_">
      <h3 id="swipe-look">How the swipe looks</h3>
      <Stage dress={dress} />
      <div class="five_" role="radiogroup" aria-labelledby="swipe-look" onKeyDown={(e) => keys(e, LOOK_IDS, is.look, (look) => set({ look: look as PullLook }))}>
        {LOOK_IDS.map((look) => <button key={look} type="button" role="radio" aria-checked={is.look === look} tabIndex={is.look === look ? 0 : -1} class={is.look === look ? 'on' : ''} onClick={() => set({ look })}><Still dress={{ ...dress, look }} /><span>{LOOKS[look][0]}</span></button>)}
      </div>
      <p class="hint" role="status">{LOOKS[is.look][1]}</p>
      <h3 id="swipe-ink">Its colour</h3>
      <div class="inks_" role="radiogroup" aria-labelledby="swipe-ink" onKeyDown={(e) => keys(e, INK_IDS, is.ink, (ink) => set({ ink: ink as Pull['ink'] }))}>
        {INK_IDS.map((ink) => <button key={ink} type="button" role="radio" aria-checked={is.ink === ink} tabIndex={is.ink === ink ? 0 : -1} aria-label={INKS[ink][0]} title={INKS[ink][0]} class={`${ink} ${is.ink === ink ? 'on' : ''}`} style={{ background: ink === 'plain' ? undefined : (INKS[ink][1] ?? theme) }} onClick={() => set({ ink })}>{is.ink === ink && <Icon name="check" />}</button>)}
      </div>
      <p class="hint">{INKS[is.ink][0]}</p>
      <Choice title="Its size" value={is.size} options={SIZE_IDS.map((x) => [SIZES[x][0], x] as const)} pick={(size) => set({ size })} />
    </div>
  );
}
