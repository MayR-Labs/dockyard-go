// Takes the paper away from a photo or a scan of something written, so that only the ink is left.
//
// Paper isn't one colour: a photo has shadows, and a corner that is darker than the ink elsewhere. So how the paper looks
// is measured in every part of the picture, and a point is ink if it is darker than the paper right there.

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export interface Cut { data: Uint8ClampedArray<ArrayBuffer>; /** Where the ink is */ box: { x: number; y: number; w: number; h: number } }

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much is taken away, from 0 to 1 */
export const USUAL_CUT = 0.35;

/** The paper in every part of the picture: red, green and blue of its light points, without the holes that ink makes */
function paperOf({ data, width, height }: Pixels): { cols: number; rows: number; size: number; of: Float32Array } {
  const size = Math.max(6, Math.round(Math.max(width, height) / 32));
  const [cols, rows] = [Math.ceil(width / size), Math.ceil(height / size)];
  const first = new Float32Array(cols * rows * 3);
  const count = new Uint32Array(256);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x1, y1] = [Math.min(width, (c + 1) * size), Math.min(height, (r + 1) * size)];
    count.fill(0);
    let n = 0;
    const light = (i: number) => (data[i]! * 3 + data[i + 1]! * 6 + data[i + 2]!) / 10 | 0;
    for (let y = r * size; y < y1; y++) for (let x = c * size; x < x1; x++) { count[light((y * width + x) * 4)]!++; n++; }
    // The lightest third is paper, also where much is written
    let from = 255;
    for (let left = n / 3; from > 0 && (left -= count[from]!) > 0; from--);
    const sum = [0, 0, 0];
    let k = 0;
    for (let y = r * size; y < y1; y++) for (let x = c * size; x < x1; x++) { const i = (y * width + x) * 4; if (light(i) >= from) { sum[0]! += data[i]!; sum[1]! += data[i + 1]!; sum[2]! += data[i + 2]!; k++; } }
    for (let j = 0; j < 3; j++) first[(r * cols + c) * 3 + j] = sum[j]! / Math.max(1, k);
  }
  // A part that is all ink takes after the lighter ones around it, and then the steps between them are made soft
  const around = (from: Float32Array, pick: (all: number[]) => number): Float32Array => {
    const to = new Float32Array(from.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let j = 0; j < 3; j++) {
      const all: number[] = [];
      for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) all.push(from[(y * cols + x) * 3 + j]!);
      to[(r * cols + c) * 3 + j] = pick(all);
    }
    return to;
  };
  const upper = around(first, (all) => all.sort((a, b) => a - b)[Math.floor(all.length * 0.75)]!);
  return { cols, rows, size, of: around(upper, (all) => all.reduce((a, b) => a + b, 0) / all.length) };
}

/** Leaves out dust, and what comes in from the edge, such as the table under the paper */
function clean(alpha: Uint8Array, width: number, height: number): void {
  const mark = new Int32Array(width * height);
  const stack: number[] = [];
  const parts: { size: number; edge: boolean }[] = [{ size: 0, edge: false }];
  for (let s = 0; s < alpha.length; s++) {
    if (alpha[s]! < 40 || mark[s]) continue;
    const id = parts.length;
    const p = { size: 0, edge: false };
    parts.push(p);
    mark[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      const [x, y] = [i % width, (i / width) | 0];
      p.size++;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) p.edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [u, v] = [x + dx, y + dy];
        if (u < 0 || v < 0 || u >= width || v >= height) continue;
        const j = v * width + u;
        if (!mark[j] && alpha[j]! >= 40) { mark[j] = id; stack.push(j); }
      }
    }
  }
  const least = Math.max(4, (width * height) / 90_000);
  const real = parts.filter((p) => p.size >= least);
  const inside = real.reduce((n, p) => n + (p.edge ? 0 : p.size), 0);
  const all = real.reduce((n, p) => n + p.size, 0);
  // A name that was cut close touches the edge too, and then there is little else
  const edges = inside > all * 0.25;
  const keeps = parts.map((p) => p.size >= least && !(edges && p.edge));
  for (let i = 0; i < alpha.length; i++) {
    if (mark[i]) { if (!keeps[mark[i]!]) alpha[i] = 0; continue; }
    if (!alpha[i]) continue;
    // The soft rim of a line belongs to it, and what is faint by itself is paper
    const [x, y] = [i % width, (i / width) | 0];
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const [u, v] = [x + dx, y + dy]; if (u >= 0 && v >= 0 && u < width && v < height && keeps[mark[v * width + u]!] && mark[v * width + u]) { near = true; break; } }
    if (!near) alpha[i] = 0;
  }
}

/** The picture without its paper. Null if there is no ink on it, or no paper to take away */
export function cutPaper(from: Pixels, how = USUAL_CUT): Cut | null {
  const { data, width, height } = from;
  const points = width * height;
  if (width < 4 || height < 4) return null;
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]! < 20) clear++;
  if (clear > points * 0.2) return null; // somebody did it before
  const { cols, rows, size, of } = paperOf(from);
  const alpha = new Uint8Array(points);
  const out = new Uint8ClampedArray(data.length);
  const low = 0.05 + 0.32 * Math.max(0, Math.min(1, how));
  const high = low + 0.2;
  const paper = [0, 0, 0];
  for (let y = 0; y < height; y++) {
    const v = Math.max(0, Math.min(rows - 1, (y + 0.5) / size - 0.5));
    const r0 = v | 0;
    const r1 = Math.min(rows - 1, r0 + 1);
    for (let x = 0; x < width; x++) {
      const u = Math.max(0, Math.min(cols - 1, (x + 0.5) / size - 0.5));
      const c0 = u | 0;
      const c1 = Math.min(cols - 1, c0 + 1);
      const [fu, fv] = [u - c0, v - r0];
      const n = y * width + x;
      const i = n * 4;
      let dark = 0;
      for (let j = 0; j < 3; j++) {
        const top = of[(r0 * cols + c0) * 3 + j]! * (1 - fu) + of[(r0 * cols + c1) * 3 + j]! * fu;
        const under = of[(r1 * cols + c0) * 3 + j]! * (1 - fu) + of[(r1 * cols + c1) * 3 + j]! * fu;
        const p = Math.max(24, top * (1 - fv) + under * fv);
        paper[j] = p;
        dark = Math.max(dark, (p - data[i + j]!) / p); // blue ink hardly takes any blue away, but much of the red
      }
      const a = smooth(low, high, dark);
      if (a <= 0) continue;
      alpha[n] = Math.round(a * 255);
      // The rim of a line is ink with paper in it. The ink alone goes on the page
      for (let j = 0; j < 3; j++) out[i + j] = (data[i + j]! - (1 - a) * paper[j]!) / a;
    }
  }
  clean(alpha, width, height);
  let [x0, y0, x1, y1, ink] = [width, height, -1, -1, 0];
  for (let n = 0; n < points; n++) {
    out[n * 4 + 3] = alpha[n]!;
    if (alpha[n]! < 40) continue;
    const [x, y] = [n % width, (n / width) | 0];
    ink++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (ink < Math.max(8, points / 50_000)) return null;
  const edge = Math.round(Math.max(width, height) / 100) + 1;
  [x0, y0, x1, y1] = [Math.max(0, x0 - edge), Math.max(0, y0 - edge), Math.min(width - 1, x1 + edge), Math.min(height - 1, y1 + edge)];
  return { data: out, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}
