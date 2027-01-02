import type { Pic } from '../shared/ai.ts';
import { rec } from '../shared/read.ts';

/** A picture as it is sent: on white, small enough to cost little, and without what a camera writes into it, such as the place */
export async function picOf(file: Blob, most = 1600): Promise<Pic> {
  const pic = await createImageBitmap(file);
  const by = Math.min(1, most / Math.max(pic.width, pic.height));
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.max(1, Math.round(pic.width * by)), Math.max(1, Math.round(pic.height * by))];
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(pic, 0, 0, c.width, c.height);
  pic.close();
  return { type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '' };
}
/** From a “data:” address */
export async function blobOf(data: string): Promise<Blob> {
  const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(data);
  return new Blob([Uint8Array.from(atob(m?.[2] ?? ''), (c) => c.charCodeAt(0))], { type: m?.[1] ?? '' });
}
/** A picture that is open at the page. Null if it can't be read */
export const picAt = async (got: unknown): Promise<Pic | null> => { const { data } = rec(got); return typeof data === 'string' && data ? blobOf(data).then((b) => picOf(b, 1000)).catch(() => null) : null; };
