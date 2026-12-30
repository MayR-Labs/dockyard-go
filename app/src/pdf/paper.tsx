// Opens a PDF and shows its pages: for the editor, and for what goes on paper
import { useEffect, useRef, useState } from 'preact/hooks';
import * as pdfjs from 'pdfjs-dist';
import { type Matrix, unlock } from './bake.ts';

pdfjs.GlobalWorkerOptions.workerSrc = 'worker.mjs';

export interface PageSize { w: number; h: number; view: Matrix }
export interface Doc { name: string; data: Uint8Array; pdf: pdfjs.PDFDocumentProxy; sizes: PageSize[] }
/** It has a password, or its maker allows no changes without one */
export class Locked extends Error {
  readonly forbids: boolean;
  constructor(forbids: boolean) { super(); this.forbids = forbids; }
}

/** Opens a file. The bytes are kept, because what PDF.js is given is gone afterwards */
export async function openPdf(name: string, data: Uint8Array, password?: string): Promise<Doc> {
  const task = pdfjs.getDocument({ data: data.slice(), ...(password ? { password } : {}), cMapUrl: 'cmaps/', cMapPacked: true, standardFontDataUrl: 'fonts/', wasmUrl: 'wasm/', iccUrl: 'iccs/', enableXfa: false, isEvalSupported: false } as Parameters<typeof pdfjs.getDocument>[0]);
  let pdf: pdfjs.PDFDocumentProxy;
  try {
    pdf = await task.promise;
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Locked(false);
    throw e;
  }
  const may = await pdf.getPermissions();
  if (!password && may && !may.has(pdfjs.PermissionFlag.MODIFY_CONTENTS)) { await task.destroy(); throw new Locked(true); }
  const { info } = await pdf.getMetadata();
  if (password || (info as { EncryptFilterName?: string | null }).EncryptFilterName) {
    // From here on it is a file without a password, as the copy will be
    await task.destroy();
    return openPdf(name, await unlock(data, password ?? ''));
  }
  const sizes: PageSize[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const v = (await pdf.getPage(i)).getViewport({ scale: 1 });
    sizes.push({ w: v.width, h: v.height, view: v.transform as Matrix });
  }
  return { name, data, pdf, sizes };
}

/** A page as it is in the file. It is drawn when it comes near, and let go when it is far, so that a long file stays light */
export function Paper({ doc, n, scale }: { doc: Doc; n: number; scale: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { w, h } = doc.sizes[n]!;
  useEffect(() => {
    const o = new IntersectionObserver((all) => setNear(all.at(-1)!.isIntersecting), { rootMargin: '700px' });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const at = box.current!;
    if (!near) return void at.replaceChildren();
    let gone = false;
    let job: pdfjs.RenderTask | null = null;
    const t = setTimeout(async () => {
      const page = await doc.pdf.getPage(n + 1);
      if (gone) return;
      // Sharp on a dense screen, but never larger than a canvas can be
      const dense = Math.min(window.devicePixelRatio, Math.sqrt(16_000_000 / (w * h * scale * scale)));
      const viewport = page.getViewport({ scale: scale * dense });
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [Math.max(1, Math.floor(viewport.width)), Math.max(1, Math.floor(viewport.height))];
      job = page.render({ canvas, viewport });
      await job.promise.then(() => { if (!gone) at.replaceChildren(canvas); }, () => {});
    }, 60);
    return () => { gone = true; clearTimeout(t); job?.cancel(); };
  }, [near, scale, doc, n]);
  return <div ref={box} class="paper" />;
}

