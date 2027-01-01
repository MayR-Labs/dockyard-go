import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { newId } from '../shared/read.ts';
import { copyText, Glyph, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { bridge, type Pic, readHow, textOf, useReads, Words } from './words.tsx';

const { docs } = window as unknown as { docs: { on(run: (what: string) => void): void } };
const MOST = 60;
const jpeg = (c: HTMLCanvasElement) => new Promise<Blob>((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('No picture'))), 'image/jpeg', 0.92));
/** A scan is often a PDF: a picture of each of its pages */
async function pagesOf(f: File): Promise<File[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = 'worker.mjs';
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), cMapUrl: 'cmaps/', cMapPacked: true, standardFontDataUrl: 'fonts/', wasmUrl: 'wasm/', iccUrl: 'iccs/', enableXfa: false, isEvalSupported: false } as Parameters<typeof pdfjs.getDocument>[0]).promise;
  const out: File[] = [];
  for (let n = 1; n <= Math.min(MOST, pdf.numPages); n++) {
    const page = await pdf.getPage(n);
    const one = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(4, 2400 / Math.max(one.width, one.height)) });
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(viewport.width), Math.round(viewport.height)];
    await page.render({ canvas: c, viewport }).promise;
    out.push(new File([await jpeg(c)], pdf.numPages > 1 ? `${f.name.replace(/\.pdf$/i, '')}, page ${n}` : f.name, { type: 'image/jpeg' }));
  }
  await pdf.loadingTask.destroy();
  return out;
}

function Room() {
  const [ready, how, set] = useKit(readHow);
  const [says, say] = useSays();
  const [all, setAll] = useState<Pic[]>([]);
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const state = useReads(all, how?.langs ?? null);
  const take = async (list: Iterable<File>) => {
    const fresh: Pic[] = [];
    let bad = 0;
    setBusy(true);
    for (const f of list) {
      const parts = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? await pagesOf(f).catch((e: unknown) => { console.error(e); return []; }) : [f];
      if (!parts.length) bad++;
      for (const x of parts) {
        const b = await createImageBitmap(x).catch(() => null);
        if (!b) { bad++; continue; }
        b.close();
        fresh.push({ id: newId(), name: x.name || 'Picture', file: x, url: URL.createObjectURL(x), turn: 0 });
      }
    }
    setBusy(false);
    const room = Math.max(0, MOST - all.length);
    setAll((a) => [...a, ...fresh.slice(0, room)]);
    if (fresh[0] && room) setAt(fresh[0].id);
    if (fresh.length > room) say({ text: `${MOST} pages at once at most. Close some first` });
    else if (bad) say({ text: bad > 1 ? `${bad} files couldn’t be opened` : 'That file couldn’t be opened. It takes pictures and PDFs' });
  };
  const taking = useRef(take);
  taking.current = take;
  useEffect(() => {
    const look = () => void bridge.wanted().then((x) => { if (x.length) void taking.current(x.map((f) => new File([f.data], f.name, { type: f.type }))); });
    look();
    docs.on((what) => { if (what === 'open') look(); });
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); void taking.current(f); } };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);
  if (!ready || !how) return null;
  const one = all.find((x) => x.id === at) ?? all[0];
  const drop = (p: Pic) => { URL.revokeObjectURL(p.url); setAll((a) => a.filter((x) => x !== p)); };
  const done = all.filter((p) => state(p).read || state(p).bad).length;
  const whole = () => all.map((p) => textOf(state(p), how.flow)).filter(Boolean).join('\n\n');
  return (
    <div class={`editor words_ ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void take(e.dataTransfer?.files ?? []); }}>
      <input ref={files} type="file" id="words-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/*,application/pdf" multiple onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(f); }} />
      {!one ? (
        <main class="empty">
          <div class="leaf" aria-hidden="true"><Glyph d="M3 6V3.500h2.500M12.500 3.500H15V6M15 12v2.500h-2.500M5.500 14.500H3V12M6 7h6M9 7v5" /></div>
          <h1>Choose a picture with text</h1>
          <p>A photo of a page, a screenshot, a receipt or a scanned PDF. You get its words, to copy or to change. It is read on this computer, and sent nowhere.</p>
          <button class="main" disabled={busy} onClick={() => files.current!.click()}>{busy ? 'One moment' : 'Choose pictures'}</button>
          <small>Or drop them here, or paste one</small>
        </main>
      ) : <>
        {all.length > 1 && <nav class="strip_" aria-label="Pictures">{all.map((p) => <span key={p.id} class={p === one ? 'on' : ''} ref={(x) => { if (x && p === one) x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}><button aria-current={p === one} title={p.name} onClick={() => setAt(p.id)}><img src={p.url} alt="" /><b>{p.name}</b></button><button class="icon" aria-label={`Take ${p.name} out`} onClick={() => drop(p)}><Glyph d="m5 5 8 8M13 5l-8 8" size={14} /></button></span>)}</nav>}
        <Words key={one.id} pic={one} state={state(one)} how={how} set={set} say={say} turn={() => setAll((a) => a.map((x) => (x === one ? { ...x, turn: (x.turn + 1) % 4 } : x)))}>
          <button class="calm" disabled={busy} onClick={() => files.current!.click()}><Glyph d="M9 3.500v11M3.500 9h11" />{busy ? 'One moment' : 'Add pictures'}</button>
          {all.length > 1 && <button class="calm" disabled={done < all.length} onClick={() => void copyText(whole()).then(() => say({ text: `The text of all ${all.length} is copied` }))}>{done < all.length ? `${done} of ${all.length} read` : `Copy all ${all.length}`}</button>}
        </Words>
      </>}
      {says}
    </div>
  );
}
render(<Room />, document.getElementById('root')!);
