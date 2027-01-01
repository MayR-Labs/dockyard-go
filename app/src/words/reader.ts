// Reads the text in a picture, with Tesseract. It runs in this window, and the picture goes nowhere

import { createWorker, type Worker as Engine } from 'tesseract.js';
import type { Lang, Para } from '../shared/ocr.ts';

export interface Read { paras: Para[]; ms: number }
let engine: { is: Promise<Engine>; langs: string } | null = null;
let tell: (share: number) => void = () => {};
const at = (name: string) => new URL(name, location.href).href;

function engineFor(langs: Lang[]): Promise<Engine> {
  const key = langs.join('+');
  if (engine?.langs === key) return engine.is;
  void engine?.is.then((e) => e.terminate(), () => {});
  // 1: the newer way to read, which is all that the files of the languages are for
  const is = createWorker(langs, 1, { workerBlobURL: false, workerPath: at('ocr/worker.js'), corePath: at('ocr/tesseract-core-simd-lstm.js'), langPath: at('ocr'), gzip: false, cacheMethod: 'none', logger: (m) => { if (m.status === 'recognizing text') tell(m.progress); }, errorHandler: (e) => console.error(e) });
  engine = { is, langs: key };
  is.catch(() => { if (engine?.is === is) engine = null; });
  return is;
}

const MOST = 4200; // points on the longer side. More is slow, and is read no better
/** As black on white, and large enough: letters of less than about 20 points are guessed */
async function prepared(file: Blob, turn: number): Promise<HTMLCanvasElement> {
  const pic = await createImageBitmap(file);
  const long = Math.max(pic.width, pic.height);
  const by = long > MOST ? MOST / long : long < 2200 ? Math.min(3, 2200 / long) : 1;
  const [w, h] = [Math.round(pic.width * by), Math.round(pic.height * by)];
  const c = document.createElement('canvas');
  [c.width, c.height] = turn % 2 ? [h, w] : [w, h];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.translate(c.width / 2, c.height / 2);
  g.rotate((turn * Math.PI) / 2);
  g.drawImage(pic, -w / 2, -h / 2, w, h);
  pic.close();
  const all = g.getImageData(0, 0, c.width, c.height);
  const d = all.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i]! * 77 + d[i + 1]! * 150 + d[i + 2]! * 29) >> 8; d[i] = d[i + 1] = d[i + 2] = v; sum += v; }
  // Light letters on a dark window
  if (sum / (d.length / 4) < 110) for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i]!;
  g.putImageData(all, 0, 0);
  return c;
}

/** One after the other: there is one engine */
let queue: Promise<unknown> = Promise.resolve();
export function read(file: Blob, langs: Lang[], turn: number, how: (share: number) => void): Promise<Read> {
  const now = queue.then(async () => {
    const t = performance.now();
    const c = await prepared(file, turn);
    const e = await engineFor(langs);
    tell = how;
    const { data } = await e.recognize(c, {}, { blocks: true, text: false });
    const paras = (data.blocks ?? []).flatMap((b) => b.paragraphs).map((p): Para => p.lines.map((l) => ({ text: l.text.trim(), sure: l.confidence, box: [l.bbox.x0 / c.width, l.bbox.y0 / c.height, l.bbox.x1 / c.width, l.bbox.y1 / c.height] as [number, number, number, number] }))
      // Edges and shadows look like letters now and then
      .filter((r) => /[\p{L}\p{N}]/u.test(r.text) && (r.sure > 30 || r.text.length > 12) && (r.sure > 88 || /[\p{L}\p{N}]{2}|[\u3000-\u9fff]/u.test(r.text)))).filter((p) => p.length);
    return { paras, ms: Math.round(performance.now() - t) };
  });
  queue = now.catch(() => {});
  return now;
}
