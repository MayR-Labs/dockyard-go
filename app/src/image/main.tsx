import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { bytesText, type Crop, formatOf, type Hidden, type ImageKind, type ImageLook, isSame, kindOf, lookInto, NEW_OWN, newName, type Own, planOf, READY, type Ready as ReadySize, readImageLook, SHAPES, strip } from '../shared/images.ts';
import { MOST_MAIL } from '../shared/mail.ts';
import { newId } from '../shared/read.ts';
import { type FileOut, LetterBox } from '../pdf/letter.tsx';
import { bridge as reader, type How, type Pic, readHow, useReads, Words } from '../words/words.tsx';
import { Field, Glyph, NumberIn, Pick, type Says, useKit, useSays, varsOf } from '../pdf/room.tsx';

const { image: bridge, docs } = window as unknown as { image: { save(files: { name: string; data: Uint8Array }[]): Promise<string>; copy(png: Uint8Array): Promise<void>; /** What was open in a page */ wanted(): Promise<{ name: string; type: string; data: Uint8Array<ArrayBuffer> }[]> }; docs: { on(run: (what: string) => void): void } };
interface One { id: string; name: string; file: Blob; kind: ImageKind; url: string; /** As it stands, after its note about turning */ w: number; h: number; hidden: Hidden; own: Own }
interface Made { key: string; data: Uint8Array<ArrayBuffer>; w: number; h: number; format: string; url: string; note: string }

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); [c.width, c.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))]; return c; };
async function drawable(o: { file: Blob; url: string }): Promise<ImageBitmap | HTMLImageElement> {
  const b = await createImageBitmap(o.file).catch(() => null);
  if (b) return b;
  const i = new Image(); // a drawing in SVG is no bitmap
  i.src = o.url;
  await i.decode();
  if (!i.naturalWidth) i.width = i.height = 1024;
  return i;
}
const sizeOf = (x: ImageBitmap | HTMLImageElement) => (x instanceof HTMLImageElement ? { w: x.naturalWidth || 1024, h: x.naturalHeight || 1024 } : { w: x.width, h: x.height });
const encoded = async (c: HTMLCanvasElement, format: string, q: number) => new Uint8Array(await (await new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('It is too large to draw'))), `image/${format}`, q))).arrayBuffer());

/** Halved again and again on its way down, so that fine lines stay lines */
function drawn(src: ImageBitmap | HTMLImageElement, o: One, l: ImageLook, format: string, shrink = 1): HTMLCanvasElement {
  const { w, h } = sizeOf(src);
  const side = o.own.turn % 2 === 1;
  const p = planOf(side ? h : w, side ? w : h, l, o.own);
  let at = canvas(p.from.w, p.from.h);
  const pen = at.getContext('2d')!;
  pen.translate(-p.from.x, -p.from.y);
  pen.translate((side ? h : w) / 2, (side ? w : h) / 2);
  if (o.own.flip) pen.scale(-1, 1);
  pen.rotate((o.own.turn * Math.PI) / 2);
  pen.drawImage(src, -w / 2, -h / 2, w, h);
  const [tw, th] = [p.to.w * shrink, p.to.h * shrink];
  while (at.width > tw * 2 && at.height > th * 2) { const half = canvas(at.width / 2, at.height / 2); const x = half.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(at, 0, 0, half.width, half.height); at = half; }
  const out = canvas(p.w * shrink, p.h * shrink);
  const x = out.getContext('2d')!;
  // Nothing is see-through in a JPEG: without this it would be black
  if (format === 'jpeg' || (l.size === 'exact' && !l.fill)) { x.fillStyle = l.paper; x.fillRect(0, 0, out.width, out.height); }
  x.imageSmoothingQuality = 'high';
  x.drawImage(at, p.to.x * shrink, p.to.y * shrink, tw, th);
  return out;
}

const keyOf = (o: One, l: ImageLook) => JSON.stringify([o.id, o.own, l]);
async function make(o: One, l: ImageLook): Promise<Omit<Made, 'key' | 'url'>> {
  const format = formatOf(l, o.kind);
  const own = new Uint8Array(await o.file.arrayBuffer());
  if (l.how === 'untouched' && isSame(l, o.own, o.kind)) {
    const bare = strip(own);
    if (bare) return { data: bare, w: o.w, h: o.h, format, note: o.hidden.any ? 'The same picture, without its hidden details' : 'The same picture. It had no hidden details' };
  }
  const src = await drawable(o);
  const done = (data: Uint8Array<ArrayBuffer>, c: HTMLCanvasElement, note = '') => { if (src instanceof ImageBitmap) src.close(); return { data, w: c.width, h: c.height, format, note }; };
  const first = drawn(src, o, l, format);
  if (l.how !== 'most') {
    const data = await encoded(first, format, l.how === 'untouched' ? 0.95 : l.quality);
    // Written anew it may be larger than it was. Then the first one is the better one
    const bare = isSame(l, o.own, o.kind) ? strip(own) : null;
    return bare && bare.length <= data.length ? done(bare, first, 'It can’t get smaller this way') : done(data, first);
  }
  const most = l.most * 1000;
  // First worse, then smaller
  let c = first;
  for (let shrink = 1; ; shrink *= 0.8) {
    if (shrink < 1) c = drawn(src, o, l, format, shrink);
    let data = await encoded(c, format, 0.92);
    if (data.length <= most) return done(data, c, shrink < 1 ? 'Made smaller to fit' : '');
    if (format !== 'png') {
      let [low, high, best] = [0.35, 0.92, null as Uint8Array<ArrayBuffer> | null];
      for (let i = 0; i < 6; i++) { const q = (low + high) / 2; data = await encoded(c, format, q); if (data.length <= most) { best = data; low = q; } else high = q; }
      if (best) return done(best, c, shrink < 1 ? 'Made smaller to fit' : '');
    }
    if (c.width < 24 || c.height < 24) return done(data, c, 'It can’t get that small');
  }
}

function Tools() {
  const [ready, l, change] = useKit<ImageLook>(readImageLook);
  const [all, setAll] = useState<One[]>([]);
  const [at, setAt] = useState<string | null>(null);
  const [made, setMade] = useState<Record<string, Made>>({});
  const [busy, setBusy] = useState('');
  const [before, setBefore] = useState(false);
  const [says, say] = useSays();
  const files = useRef<HTMLInputElement>(null);
  const one = all.find((o) => o.id === at) ?? all[0];
  const known = useRef(made);
  known.current = made;

  const take = async (list: Iterable<File>, front = false) => {
    let bad = 0;
    for (const f of [...list].slice(0, 200)) {
      const url = URL.createObjectURL(f);
      try {
        const head = new Uint8Array(await f.arrayBuffer());
        const src = await drawable({ file: f, url });
        const { w, h } = sizeOf(src);
        if (src instanceof ImageBitmap) src.close();
        const o: One = { id: newId(), name: f.name || 'Picture', file: f, kind: kindOf(head), url, w, h, hidden: lookInto(head), own: NEW_OWN };
        setAll((x) => [...x, o]);
        setAt((x) => (front ? o.id : (x ?? o.id)));
      } catch { bad++; URL.revokeObjectURL(url); }
    }
    if (bad) say({ text: `${bad === 1 ? 'One file' : `${bad} files`} couldn’t be read as a picture. Photos in HEIC have to be saved as JPEG first, on the phone or the Mac that they come from.` });
  };
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); void take(f); } };
    window.addEventListener('paste', paste);
    const wanted = () => void bridge.wanted().then((all) => take(all.map((x) => new File([x.data], x.name, { type: x.type })), true));
    docs.on((what) => { if (what === 'open') wanted(); });
    wanted();
    return () => window.removeEventListener('paste', paste);
  }, []);
  // The one that is seen comes first, then the others, one at a time. A change in between begins anew
  useEffect(() => {
    if (!l || !one) return;
    let gone = false;
    const t = setTimeout(async () => {
      for (const o of [one, ...all.filter((x) => x !== one)]) {
        const key = keyOf(o, l);
        if (gone) return;
        if (known.current[o.id]?.key === key) continue;
        try {
          const x = await make(o, l);
          if (gone) return;
          const url = URL.createObjectURL(new Blob([x.data], { type: `image/${x.format}` }));
          setMade((m) => { if (m[o.id]) URL.revokeObjectURL(m[o.id]!.url); return { ...m, [o.id]: { ...x, key, url } }; });
        } catch (e) { console.error(e); say({ text: `${o.name} is too large to work with.` }); }
      }
    }, 180);
    return () => { gone = true; clearTimeout(t); };
  }, [l, all, one?.id]);
  const [letter, setLetter] = useState<FileOut[] | null>(null);
  const [words, setWords] = useState<Pic | null>(null);
  if (!ready || !l) return null;

  const own = (o: One, x: Partial<Own>) => setAll((y) => y.map((z) => (z.id === o.id ? { ...z, own: { ...z.own, ...x } } : z)));
  const drop = (o: One) => { URL.revokeObjectURL(o.url); if (made[o.id]) URL.revokeObjectURL(made[o.id]!.url); setAll((x) => x.filter((y) => y.id !== o.id)); setMade(({ [o.id]: _, ...rest }) => rest); if (one === o) setAt(null); };
  const outOf = async (list: One[]) => {
    const taken = new Set<string>();
    const out: FileOut[] = [];
    for (const o of list) { const m = made[o.id]?.key === keyOf(o, l) ? made[o.id]! : await make(o, l); out.push({ name: newName(o.name, m.format, taken), data: m.data }); }
    return out;
  };
  const mail = async () => {
    setBusy('One moment');
    try { setLetter(await outOf(all)); } catch (e) { console.error(e); say({ text: 'That didn’t work. Try it again.' }); }
    setBusy('');
  };
  const save = async (list: One[]) => {
    setBusy('Saving');
    try {
      const name = await bridge.save(await outOf(list));
      say({ text: `${list.length > 1 ? `${list.length} pictures are` : 'It is'} in your Downloads as ${name}`, file: true });
    } catch (e) { console.error(e); say({ text: 'It couldn’t be saved. Is the disk full?' }); }
    setBusy('');
  };
  const copy = async () => { const m = one && made[one.id]; if (!m) return; const src = await createImageBitmap(new Blob([m.data])); const c = canvas(m.w, m.h); c.getContext('2d')!.drawImage(src, 0, 0); await bridge.copy(await encoded(c, 'png', 1)); say({ text: 'The picture is copied' }); };
  const m = one && made[one.id];
  const fresh = Boolean(one && m?.key === keyOf(one, l));
  const total = (f: (o: One) => number) => all.reduce((n, o) => n + f(o), 0);
  const allDone = all.length > 0 && all.every((o) => made[o.id]?.key === keyOf(o, l));
  const readyNow = (Object.entries(READY) as [ReadySize, (typeof READY)[ReadySize]][]).find(([, [, w, h]]) => l.size === 'exact' && l.width === w && l.height === h)?.[0] ?? '';
  const cuts = one && (l.crop !== 'free' || (l.size === 'exact' && l.fill));
  const spare = one && cuts ? planOf(one.own.turn % 2 ? one.h : one.w, one.own.turn % 2 ? one.w : one.h, l, one.own) : null;
  const [across, down] = one && spare ? [(one.own.turn % 2 ? one.h : one.w) - spare.from.w > 1, (one.own.turn % 2 ? one.w : one.h) - spare.from.h > 1] : [false, false];
  const same = one ? isSame(l, one.own, one.kind) : true;
  return (
    <div class={`editor images ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void take(e.dataTransfer?.files ?? []); }}>
      <input ref={files} type="file" id="image-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/*" multiple onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(f); }} />
      {!one ? (
        <main class="empty">
          <div class="leaf" aria-hidden="true"><Glyph d="M2.500 4h13v10h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M11.500 7h.01" /></div>
          <h1>Choose your pictures</h1>
          <p>Make them smaller, cut them to a shape, turn them, or save them as another kind of file. What a photo tells about where you were is taken out. It all happens on this computer.</p>
          <button class="main" onClick={() => files.current!.click()}>Choose pictures</button>
          <small>Or drop them here, or paste one</small>
        </main>
      ) : (
        <div class="under">
          <nav aria-label="Pictures">
            <ul>{all.map((o) => { const x = made[o.id]; return (
              <li key={o.id} class={o === one ? 'on' : ''}><button aria-current={o === one} title={o.name} onClick={() => setAt(o.id)}><img src={o.url} alt="" /><span><b>{o.name}</b><small>{bytesText(o.file.size)}{x && <> to {bytesText(x.data.length)}</>}</small></span></button><button class="icon" aria-label={`Take ${o.name} out`} title="Take it out" onClick={() => drop(o)}><Glyph d="m5 5 8 8M13 5l-8 8" /></button></li>
            ); })}</ul>
            <button class="calm add" onClick={() => files.current!.click()}><Glyph d="M9 3.500v11M3.500 9h11" />Add pictures</button>
          </nav>
          <main>
            <div class="stage_"><img class={`${fresh || before ? '' : 'old_'}`} src={before || !m ? one.url : m.url} alt={before ? 'How it was' : 'How it becomes'} /></div>
            <div class="told_">
              <div class="sizes_"><span><small>Before</small><b>{one.w} × {one.h}</b> {bytesText(one.file.size)}</span><Glyph d="M3 9h12M11 5l4 4-4 4" /><span><small>After</small>{m ? <><b data-made={fresh ? 'yes' : 'no'}>{m.w} × {m.h}</b> {bytesText(m.data.length)}{one.file.size > m.data.length && <em>{Math.round((1 - m.data.length / one.file.size) * 100)}% smaller</em>}</> : 'One moment'}</span></div>
              {m?.note && <p>{m.note}.</p>}
              {one.hidden.place ? <p class="place_"><b>This photo says where it was taken:</b> {one.hidden.place.lat}, {one.hidden.place.lon}{one.hidden.camera && `, with ${one.hidden.camera}`}{one.hidden.taken && ` on ${one.hidden.taken}`}. The saved one won’t.</p>
                : one.hidden.any && <p>Hidden in it: {[one.hidden.camera, one.hidden.taken].filter(Boolean).join(', ') || 'notes of the program that made it'}. The saved one won’t have that.</p>}
              <div class="row">
                <button class="tool" title="Turn it to the right" onClick={() => own(one, { turn: ((one.own.turn + 1) % 4) as Own['turn'] })}><Glyph d="M14 6.500A5.500 5.500 0 1 0 14.500 10M14.500 3v4h-4" /><span>Turn</span></button>
                <button class={`tool ${one.own.flip ? 'on' : ''}`} aria-pressed={one.own.flip} title="As in a mirror" onClick={() => own(one, { flip: !one.own.flip })}><Glyph d="M9 2.500v13M6.500 5v8L2.500 13zM11.500 5v8l4 0z" /><span>Mirror</span></button>
                <button class="tool" title="Hold it to see how it was" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setBefore(true); }} onKeyUp={() => setBefore(false)} onBlur={() => setBefore(false)}><Glyph d="M1.800 9S4.500 4 9 4s7.200 5 7.200 5S13.500 14 9 14 1.800 9 1.800 9ZM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4" /><span>Before</span></button>
                <button class="tool" disabled={!fresh} onClick={() => void copy()}><Glyph d="M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3" /><span>Copy</span></button>
                <button class="tool" title="Read the text in it" onClick={() => setWords({ id: one.id, name: one.name, file: one.file, url: one.url, turn: one.own.turn })}><Glyph d="M3 6V3.500h2.500M12.500 3.500H15V6M15 12v2.500h-2.500M5.500 14.500H3V12M6 7h6M9 7v5" /><span>Text</span></button>
                <span class="grow" />
                {all.length > 1 && <button class="calm" disabled={Boolean(busy)} onClick={() => void save([one])}>Save this one</button>}
                <button class="icon" aria-label="Send by email" title={all.length > MOST_MAIL.files ? `${MOST_MAIL.files} pictures at most go with one email` : 'Send by email'} disabled={Boolean(busy) || all.length > MOST_MAIL.files} onClick={() => void mail()}><Glyph d="M2.500 4.500h13v9.500h-13zM2.500 5l6.500 5 6.500-5" /></button>
                <button class="main" disabled={Boolean(busy)} onClick={() => void save(all)}>{busy || (all.length > 1 ? `Save all ${all.length}` : 'Save it')}</button>
              </div>
            </div>
          </main>
          <aside aria-label="What to do">
            <h2>Size</h2>
            <Field label="For"><select class="in_" value={readyNow} onChange={(e) => { const x = READY[e.currentTarget.value as ReadySize]; if (x) change({ size: 'exact', width: x[1], height: x[2], fill: true }); else change({ size: 'same' }); }}><option value="">Anything</option>{(Object.entries(READY) as [ReadySize, (typeof READY)[ReadySize]][]).map(([id, [name, w, h]]) => <option key={id} value={id}>{name}, {w} × {h}</option>)}</select></Field>
            <Pick label="Size" value={l.size} options={[['same', 'Same'], ['side', 'Longest side'], ['percent', 'Percent'], ['exact', 'Exact']]} set={(size) => change({ size })} />
            {l.size === 'side' && <Field label="Pixels at most"><NumberIn label="Longest side" value={l.side} set={(side) => change({ side: Math.round(side) })} /></Field>}
            {l.size === 'percent' && <Field label="Percent"><NumberIn label="Percent" max={400} value={l.percent} set={(percent) => change({ percent })} /></Field>}
            {l.size === 'exact' && <><div class="two_"><Field label="Width"><NumberIn label="Width" value={l.width} set={(width) => change({ width: Math.round(width) })} /></Field><Field label="Height"><NumberIn label="Height" value={l.height} set={(height) => change({ height: Math.round(height) })} /></Field></div>
              <Pick label="What doesn’t fit" value={l.fill ? 'fill' : 'fit'} options={[['fill', 'Cut it off'], ['fit', 'Leave a margin']]} set={(x) => change({ fill: x === 'fill' })} /></>}
            {!(l.size === 'exact' && l.fill) && <Field label="Shape"><select class="in_" value={l.crop} onChange={(e) => change({ crop: e.currentTarget.value as Crop })}>{Object.entries(SHAPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>}
            {cuts && (across || down) && <div class="which_">{across && <label>What stays, left to right<input type="range" min={0} max={100} value={one.own.x * 100} onInput={(e) => own(one, { x: e.currentTarget.valueAsNumber / 100 })} /></label>}{down && <label>What stays, top to bottom<input type="range" min={0} max={100} value={one.own.y * 100} onInput={(e) => own(one, { y: e.currentTarget.valueAsNumber / 100 })} /></label>}</div>}
            <h2>Kind of file</h2>
            <Pick label="Kind of file" value={l.format} options={[['same', 'Same'], ['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']]} set={(format) => change({ format })} />
            <p>{{ same: 'What it was. Those that few programs open become PNG.', jpeg: 'For photos. Every program opens it.', png: 'For logos and screenshots. It stays sharp, and see-through.', webp: 'Smaller than both. For websites.' }[l.format]}</p>
            {(formatOf(l, one.kind) === 'jpeg' || (l.size === 'exact' && !l.fill)) && <Field label="Behind it, if it is see-through"><input class="in_ well_" type="color" value={l.paper} onInput={(e) => change({ paper: e.currentTarget.value })} /></Field>}
            <h2>Quality</h2>
            <Pick label="Quality" value={l.how} options={[['good', 'By eye'], ['most', 'Up to a size'], ['untouched', 'Untouched']]} set={(how) => change({ how })} />
            {l.how === 'good' && (formatOf(l, one.kind) === 'png' ? <p>A PNG is always as good as it can be. To make it smaller, make the picture smaller, or save it as WebP.</p> : <label class="slide_">{Math.round(l.quality * 100)}%<input type="range" aria-label="Quality" min={10} max={100} value={l.quality * 100} onInput={(e) => change({ quality: e.currentTarget.valueAsNumber / 100 })} /></label>)}
            {l.how === 'most' && <Field label="Kilobytes at most"><NumberIn label="Kilobytes at most" min={5} max={100_000} value={l.most} set={(most) => change({ most: Math.round(most) })} /></Field>}
            {l.how === 'untouched' && <p>{same ? 'Only what is hidden in it is taken out. Every point of the picture stays.' : 'Something else about it changes, so it is drawn again, as well as it can be.'}</p>}
            {all.length > 1 && <p class="sum_">{allDone ? <>All {all.length}: {bytesText(total((o) => o.file.size))} become <b>{bytesText(total((o) => made[o.id]!.data.length))}</b></> : `Working on ${all.length} pictures`}</p>}
          </aside>
        </div>
      )}
      {words && <TextOf pic={words} turn={() => setWords({ ...words, turn: (words.turn + 1) % 4 })} close={() => setWords(null)} say={say} />}
      {letter && <LetterBox start={{ to: [], subject: letter.length > 1 ? 'Pictures' : letter[0]!.name.replace(/\.\w+$/, ''), text: `Hello,\n\nHere ${letter.length > 1 ? 'are the pictures' : 'is the picture'}.\n\nBest wishes` }} files={letter} close={() => setLetter(null)} sent={(to) => { setLetter(null); say({ text: `On the way to ${to}` }); }} />}
      {says}
    </div>
  );
}
/** The text in one of them, over the rest */
function TextOf({ pic, turn, close, say }: { pic: Pic; turn: () => void; close: () => void; say: (x: Says) => void }) {
  const [list, setList] = useState([pic]);
  /** As in the tool that does nothing else */
  const [how, setHow] = useState<How | null>(null);
  useEffect(() => { void reader.how().then((x) => setHow(readHow(x))); }, []);
  const set = (x: Partial<How>) => { const next = { ...how!, ...x }; setHow(next); void reader.how(next); };
  useEffect(() => setList([pic]), [pic]);
  const state = useReads(list, how?.langs ?? null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const was = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('header button')?.focus(); return () => was?.focus(); }, []);
  return (
    <div ref={box} class="words__" role="dialog" aria-modal="true" aria-label="Text in the picture" onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); } }}>
      <header><h1>Text in {pic.name}</h1><button class="calm" onClick={close}>Back to the pictures</button></header>
      {how && <Words pic={pic} state={state(pic)} how={how} set={set} say={say} turn={turn} />}
    </div>
  );
}
render(<Tools />, document.getElementById('root')!);
