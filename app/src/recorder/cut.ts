// A film is written again when it is done: first so that one can jump in it, and then without its beginning and its end.

import { ALL_FORMATS, Conversion, CustomSource, Input, Mp4OutputFormat, Output, QUALITY_HIGH, StreamTarget, WebMOutputFormat } from 'mediabunny';
import type { Left } from '../shared/recorder.ts';
import { bridge } from './bridge.ts';

/** How long it is, and whether it has a picture. Null: it can't be read */
export async function lengthOf(it: Left): Promise<number | null> {
  const input = open(it);
  try { return await input.computeDuration(); } catch (e) { console.error(e); return null; } finally { input.dispose(); }
}
const open = ({ id, size }: Left) => new Input({ formats: ALL_FORMATS, source: new CustomSource({ getSize: () => size, read: (from, to) => bridge.read(id, from, to) }) });

/**
 * Into the file beside it. Whole, it is copied as it is. What is cut off isn't in the new file: a film can only be
 * copied from one of its full pictures on, which may be seconds earlier, so after a cut there its picture is made anew.
 */
export async function write(it: Left, trim: { start: number; end: number } | null, far: (part: number) => void): Promise<void> {
  const input = open(it);
  const mp4 = /\.(mp4|m4a)$/.test(it.id);
  let said = '';
  const target = new StreamTarget(new WritableStream({ async write(x) { const bad = await bridge.put(x.position, x.data); if (bad) { said = bad; throw new Error(bad); } } }), { chunked: true, chunkSize: 4 * 1024 * 1024 });
  try {
    const c = await Conversion.init({ input, output: new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: false }) : new WebMOutputFormat(), target }), ...(trim ? { trim, copy: { boundaryPolicy: 'shrink', boundaryTolerance: 0.06 }, video: { quality: QUALITY_HIGH } } : {}) });
    if (!c.isValid) throw new Error('This computer can’t write it.');
    c.onProgress = far;
    await c.execute();
  } catch (e) { console.error(e); throw new Error(said || 'This computer can’t write it.'); } finally { input.dispose(); }
}
