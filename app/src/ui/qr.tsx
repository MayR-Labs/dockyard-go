import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import decode from 'qr/decode.js';
import { DOTS, EYES, MOST, type QrLook, qrSvg, readQr, USUAL_QR } from '../shared/qr.ts';
import type { AppView, Toast } from '../shared/view.ts';
import { Colour } from './colour.tsx';
import { act, Choice, full, Toggle } from './parts.tsx';
import { Afloat } from './afloat.tsx';
import { iconFrom } from './picture.ts';

const INKS = [['#10394f', null], ['#111417', null], ['#0b7a56', '#0b5f78'], ['#5b2a86', '#c33c23'], ['#1d3fb8', '#8b2fc9'], ['#a3165d', '#e0662b']] as const;

async function drawn(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  c.getContext('2d')!.drawImage(image, 0, 0, w, h);
  return c;
}
const bytes = async (c: HTMLCanvasElement) => new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('It is too large'))), 'image/png'))).arrayBuffer());

export function Qr({ a, close, say }: { a: AppView | undefined; close: () => void; say: (t: Toast) => void }) {
  const [l, setL] = useState<QrLook | null>(null);
  const [text, setText] = useState(a?.address ?? '');
  const [title, setTitle] = useState(a ? full(a) : '');
  const [pics, setPics] = useState<{ app: string | null; brand: string | null }>({ app: null, brand: null });
  const [reads, setReads] = useState<boolean | null>(null);
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    void act('kit', 'qr').then((x) => setL(readQr(x)));
    void Promise.all([a ? act('iconData', a.id) : null, act('iconData', null)]).then(([app, brand]) => setPics({ app: app as string | null, brand: brand as string | null }));
  }, []);
  const change = (x: Partial<QrLook>) => {
    if (!l) return;
    const next = { ...l, ...x };
    setL(next);
    clearTimeout(later.current);
    later.current = setTimeout(() => void act('saveKit', 'qr', next), 300);
  };
  const logo = !l || l.logo === 'none' ? null : l.logo === 'mine' ? l.mine : (pics.app ?? pics.brand);
  const made = useMemo(() => {
    if (!l || !text.trim()) return null;
    try { return qrSvg(text.trim(), l, { logo, brand: pics.brand }, title.trim(), text.trim().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')); } catch { return null; }
  }, [l, text, title, logo, pics.brand]);
  // It is read again the way a phone would, so nobody prints one that doesn't work
  useEffect(() => {
    setReads(null);
    if (!made) return;
    let gone = false;
    const look = async (w: number): Promise<boolean> => {
      const h = Math.round((w * made.h) / made.w);
      try {
        const c = await drawn(made.svg, w, h);
        const p = document.createElement('canvas');
        [p.width, p.height] = [w + 80, h + 80];
        const x = p.getContext('2d', { willReadFrequently: true })!;
        x.fillStyle = l!.paper;
        x.fillRect(0, 0, p.width, p.height);
        x.drawImage(c, 40, 40);
        return decode(x.getImageData(0, 0, p.width, p.height)) === text.trim();
      } catch { return false; /* it can't be read */ }
    };
    const t = setTimeout(async () => {
      // A second look, a little larger, before anybody is told that it is bad
      const ok = (await look(500)) || (await look(640));
      if (!gone) setReads(ok);
    }, 250);
    return () => { gone = true; clearTimeout(t); };
  }, [made]);
  if (!l) return null;

  const name = `QR ${title.trim() || 'code'}`;
  const save = async (kind: 'png' | 'svg') => {
    const file = kind === 'svg' ? await act('keepFile', name, 'svg', made!.svg) : await act('keepFile', name, 'png', await bytes(await drawn(made!.svg, 2000, 2 * made!.h)));
    say({ text: `${String(file).split(/[/\\]/).at(-1)} is in your Downloads`, detail: 'Click to show it', file: String(file) });
  };
  const copy = async () => { await act('copyPicture', await bytes(await drawn(made!.svg, 1000, made!.h))); say({ text: 'QR code copied' }); };
  const choose = async (f: File | undefined) => { if (f) await iconFrom(f).then((mine) => change({ mine, logo: 'mine' }), () => say({ text: 'That file isn’t a picture that Dockyard can read' })); };
  const same = JSON.stringify(l) === JSON.stringify({ ...USUAL_QR, mine: l.mine });
  return (
    <Afloat name="QR code" width={860} height={650} close={close}>
      <div class="qr">
        <div class="show_">
          {made ? <div class="qrcard" role="img" aria-label={`QR code of ${text}`} dangerouslySetInnerHTML={{ __html: made.svg }} /> : <p>{text.length > MOST ? 'That is too much for one code. A shorter address is also easier to read.' : 'Write an address or some words, and the code is here.'}</p>}
          <p class="reads" role="status">{made && (reads === null ? 'Checking that it can be read' : reads ? '✓ It can be read' : <b>This can’t be read well. Take a darker colour on a lighter one, or a smaller logo.</b>)}</p>
          <div class="row"><button class="main" disabled={!made} onClick={() => void save('png')}>Save as PNG</button><button class="calm" disabled={!made} onClick={() => void save('svg')}>Save as SVG</button><button class="calm" disabled={!made} onClick={() => void copy()}>Copy</button></div>
        </div>
        <div class="side_"><header class="top"><h2>QR code</h2></header><div class="set_">
          <label for="qr-text">Address, or any words</label>
          <textarea id="qr-text" class="field" ref={(el) => { if (el && !el.dataset.was) { el.dataset.was = '1'; el.focus(); } }} rows={2} maxLength={MOST} spellcheck={false} value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <label for="qr-title">Name under it</label>
          <input id="qr-title" class="field" maxLength={60} value={title} onInput={(e) => setTitle(e.currentTarget.value)} />
          <h3>Colours</h3>
          <div class="row inks">
            {INKS.map(([x, y]) => <button key={x} class={`ink_ ${l.ink === x && l.ink2 === y ? 'on' : ''}`} aria-label={`Colour ${x}`} aria-pressed={l.ink === x && l.ink2 === y} style={{ background: `linear-gradient(135deg, ${x}, ${y ?? x})` }} onClick={() => change({ ink: x, ink2: y, paper: '#ffffff' })} />)}
          </div>
          <div class="row wells">
            <span><Colour name="The code" value={l.ink} set={(ink) => change({ ink })} />Code</span>
            <span><Colour name="The code goes over into" value={l.ink2 ?? l.ink} set={(ink2) => change({ ink2 })} />goes into</span>
            <span><Colour name="The paper" value={l.paper} set={(paper) => change({ paper })} />Paper</span>
          </div>
          <Choice title="Dots" value={l.dots} options={DOTS.map((x) => [{ square: 'Square', round: 'Flowing', dots: 'Dots' }[x], x] as const)} pick={(dots) => change({ dots })} />
          <Choice title="Corners" value={l.eyes} options={EYES.map((x) => [{ square: 'Square', round: 'Rounded', circle: 'Round' }[x], x] as const)} pick={(eyes) => change({ eyes })} />
          <Choice<QrLook['logo']> title="In the middle" value={l.logo} options={[[a ? 'The app’s logo' : 'Dockyard', 'app'], ['My picture', 'mine'], ['Nothing', 'none']]} pick={(x) => (x === 'mine' && !l.mine ? document.querySelector<HTMLInputElement>('#qr-file')!.click() : change({ logo: x }))} />
          <input id="qr-file" type="file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/*" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void choose(f); }} />
          {l.logo === 'mine' && <button class="calm" onClick={() => document.querySelector<HTMLInputElement>('#qr-file')!.click()}>Choose another picture</button>}
          {l.logo !== 'none' && <label class="slide">Its size<input type="range" min={12} max={26} value={l.size} onInput={(e) => change({ size: Number(e.currentTarget.value) })} /></label>}
          <Toggle title="Dockyard’s logo at the bottom left" on={l.brand} set={(brand) => change({ brand })} />
          <Toggle title="Name and address under it" on={l.words} set={(words) => change({ words })} />
          <Toggle title="Rounded card" on={l.soft} set={(soft) => change({ soft })} />
          <button class="calm" disabled={same} onClick={() => change({ ...USUAL_QR, mine: l.mine })}>Back to how it was at first</button>
        </div></div>
      </div>
    </Afloat>
  );
}
