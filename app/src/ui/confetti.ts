// A little joy when something is done. It lies over everything, and takes no click

interface Bit { x: number; y: number; vx: number; vy: number; w: number; h: number; turn: number; spin: number; sway: number; color: string; life: number; round: boolean }
const COLORS = ['#ffd91c', '#ff7a59', '#4cc9a7', '#5aa9ff', '#ff8fc7', '#b79bff', '#ffffff'];

const some = (low: number, high: number) => low + Math.random() * (high - low);

let canvas: HTMLCanvasElement | null = null;
let bits: Bit[] = [];
let last = 0;

function draw(t: number): void {
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const by = Math.min(2.2, (t - last) / 16.7);
  last = t;
  const dense = devicePixelRatio;
  pen.setTransform(dense, 0, 0, dense, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  bits = bits.filter((b) => b.life > 0 && b.y < innerHeight + 30);
  for (const b of bits) {
    b.vx *= 0.978 ** by;
    b.vy = b.vy * 0.978 ** by + 0.26 * by;
    b.x += (b.vx + Math.sin(b.sway += 0.09 * by) * 0.7) * by;
    b.y += b.vy * by;
    b.turn += b.spin * by;
    b.life -= by;
    pen.save();
    pen.globalAlpha = Math.min(1, b.life / 22);
    pen.translate(b.x, b.y);
    pen.rotate(b.turn);
    pen.scale(1, Math.cos(b.turn * 1.7) * 0.8 + 0.2); // it tumbles
    pen.fillStyle = b.color;
    pen.beginPath();
    if (b.round) pen.arc(0, 0, b.w / 2, 0, 7);
    else pen.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 1.5);
    pen.fill();
    pen.restore();
  }
  if (bits.length) requestAnimationFrame(draw);
  else { canvas.remove(); canvas = null; }
}

function burst(x: number, y: number, n: number, angle: number, wide: number, fast: number, size: number, life: number): void {
  for (let i = 0; i < n; i++) {
    const [a, v] = [((angle + some(-wide, wide)) * Math.PI) / 180, fast * some(0.45, 1)];
    bits.push({ x, y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, w: size * some(0.7, 1.2), h: size * some(0.4, 0.8), turn: some(0, 6), spin: some(-0.2, 0.2), sway: some(0, 6), color: COLORS[Math.floor(Math.random() * COLORS.length)]!, life: life * some(0.7, 1), round: Math.random() < 0.25 });
  }
}

/** A puff out of a small thing, or for what mattered most today, from both sides of the window too */
export function confetti(from: Element, big = false): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  if (big) {
    const fast = Math.min(26, 12 + innerHeight / 70);
    burst(x, y, 60, 90, 80, fast * 0.65, 10, 130);
    burst(-10, innerHeight * 0.82, 70, 58, 22, fast, 11, 170);
    burst(innerWidth + 10, innerHeight * 0.82, 70, 122, 22, fast, 11, 170);
  } else burst(x, y, 16, 90, 75, 6.5, 6.5, 48);
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  [canvas.width, canvas.height] = [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio];
  document.body.append(canvas);
  last = performance.now();
  requestAnimationFrame(draw);
}
