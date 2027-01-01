import { useEffect, useRef, useState } from 'preact/hooks';
import type { AppView, Part, Shot as Picture, Toast } from '../shared/view.ts';
import { act, full, Panel } from './parts.tsx';

const Way = ({ name, text, draw, run }: { name: string; text: string; draw: string; run: () => void }) => (
  <button class="way" onClick={run}><svg aria-hidden="true" width="44" height="36" viewBox="0 0 44 36" fill="none" stroke="currentColor" stroke-width="2"><path d={draw} /></svg><span><b>{name}</b><small>{text}</small></span></button>
);

/** Takes a picture of the page that is open: what is seen, a part of it, or all of it */
export function Shot({ a, read, close, say }: { a: AppView; /** The tool for it isn't turned off */ read: boolean; close: () => void; say: (t: Toast) => void }) {
  const [it, set] = useState<Picture | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  const [step, go] = useState<'choose' | 'wait' | 'select' | 'done'>('choose');
  const take = (whole: boolean, then: 'select' | 'done') => {
    go('wait');
    void act('shot', a.id, whole).then((x) => { set(x as Picture); setPart(null); go(then); }, () => { close(); say({ text: 'That didn’t work', detail: 'The page may still be loading' }); });
  };
  useEffect(() => () => void act('forgetShot'), []);
  if (step === 'select' && it) return <Select it={it} id={a.id} close={close} done={(p) => { setPart(p); go('done'); }} />;
  if (step === 'done' && it) {
    const w = Math.round(it.width * (part?.w ?? 1));
    const h = Math.round(it.height * (part?.h ?? 1));
    return (
      <Panel name="Screenshot" place="sheet picture" close={close} dim>
        <div class="row" style={{ justifyContent: 'space-between' }}>
          <h2>{full(a)}</h2>
          <div class="row">
            <button class="calm" onClick={() => go('choose')}>Take another</button>
            {read && <button class="calm" onClick={() => void act('readShot', part).then(close)}>Get its text</button>}
            <button class="calm" onClick={() => void act('saveShot', part).then((file) => { close(); say({ text: 'Saved in your Downloads', detail: 'Click to show it', file: String(file) }); }, () => say({ text: 'It couldn’t be saved', detail: 'Is the disk full?' }))}>Save</button>
            <button class="main" data-first onClick={() => void act('copyShot', part).then(() => { close(); say({ text: 'Copied', detail: 'Paste it where you need it' }); })}>Copy</button>
          </div>
        </div>
        <p class="hint">{w} by {h} pixels{it.cut && '. The page is longer than a picture can be, so the end is missing'}</p>
        <div class="frame_"><Cut it={it} part={part} /></div>
      </Panel>
    );
  }
  return (
    <Panel name="Screenshot" place="right" close={close}>
      <h2>Screenshot of {a.name}</h2>
      {step === 'wait' ? <p class="lead" role="status" style={{ margin: '14px 0' }}>One moment…</p> : (
        <>
          <div class="ways">
            <Way name="What you see" text="The page as it is now" draw="M3 5h38v26H3zM3 11h38" run={() => take(false, 'done')} />
            <Way name="A part of it" text="Draw a box around it" draw="M3 5h7M3 5v7M41 31h-7M41 31v-7M3 31v-7M3 31h7M41 5h-7M41 5v7M14 13h16v10H14z" run={() => take(false, 'select')} />
            <Way name="The whole page" text="Also what is further down" draw="M12 2h20v32H12zM12 12h20M22 17v11M18 24l4 4 4-4" run={() => take(true, 'done')} />
          </div>
          <p class="hint">Some apps, such as Gmail, scroll inside the page. There the whole page is what you see.</p>
        </>
      )}
    </Panel>
  );
}

/** Only a part of the picture, without making another one */
function Cut({ it, part }: { it: Picture; part: Part | null }) {
  if (!part) return <img src={it.src} alt="The screenshot" />;
  const ratio = (it.width * part.w) / (it.height * part.h);
  return <div role="img" aria-label="The screenshot" style={{ width: `min(100%, ${Math.round((it.width * part.w) / devicePixelRatio)}px)`, aspectRatio: String(ratio), backgroundImage: `url(${it.src})`, backgroundSize: `${100 / part.w}% ${100 / part.h}%`, backgroundPosition: `${part.w < 1 ? (part.x / (1 - part.w)) * 100 : 0}% ${part.h < 1 ? (part.y / (1 - part.h)) * 100 : 0}%` }} />;
}

/** The picture lies exactly over the page it was taken of, so that it looks as if one draws on the page */
function Select({ it, id, close, done }: { it: Picture; id: string; close: () => void; done: (p: Part | null) => void }) {
  const [at] = useState(() => document.querySelector(`[data-page="${id}"]`)?.getBoundingClientRect());
  const [box, setBox] = useState<Part | null>(null);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    area.current?.focus();
    window.addEventListener('resize', close);
    return () => window.removeEventListener('resize', close);
  }, []);
  if (!at) return null;
  const down = (e: PointerEvent) => {
    if (e.button) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const x0 = (e.clientX - at.x) / at.width;
    const y0 = (e.clientY - at.y) / at.height;
    let now: Part | null = null;
    const in_ = (n: number) => Math.max(0, Math.min(1, n));
    el.onpointermove = (m) => {
      const [x1, y1] = [in_((m.clientX - at.x) / at.width), in_((m.clientY - at.y) / at.height)];
      now = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      setBox(now);
    };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      // A click without a box is nothing yet
      if (now && now.w * at.width > 5 && now.h * at.height > 5) done(now);
      else setBox(null);
    };
  };
  const pc = (n: number) => `${n * 100}%`;
  return (
    <div ref={area} role="dialog" aria-modal="true" aria-label="Draw a box around the part you want. Enter takes all of it, Escape stops." tabIndex={-1} class="select_" style={{ left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px`, backgroundImage: `url(${it.src})` }}
      onPointerDown={down} onKeyDown={(e) => { if (e.key === 'Escape') close(); if (e.key === 'Enter') done(null); }}>
      {box ? <div class="box_" style={{ left: pc(box.x), top: pc(box.y), width: pc(box.w), height: pc(box.h) }}><span>{Math.round(box.w * it.width)} × {Math.round(box.h * it.height)}</span></div> : <><div class="shade" /><p>Draw a box around the part you want</p></>}
    </div>
  );
}
