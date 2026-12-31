import { useEffect, useRef } from 'preact/hooks';
import { type Season, type SeasonId, SEASONS, type Shape } from '../shared/season.ts';

// What drifts over Home on a holiday. Each drawing is made once, as a small picture, and only its place changes after that.
// It takes no click, runs at half the speed of the screen, and stands still for those who want less motion.

type Pen = CanvasRenderingContext2D;
/** Each is drawn around the middle, about 2 wide and 2 high */
const DRAW: Record<Shape, (p: Pen, color: string) => void> = {
  dot: (p) => { const g = p.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); p.fillStyle = g; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); },
  flake: (p, c) => { p.strokeStyle = c; p.lineWidth = 0.13; p.lineCap = 'round'; for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(0, 0); p.lineTo(0, -0.92); p.moveTo(-0.24, -0.78); p.lineTo(0, -0.54); p.lineTo(0.24, -0.78); p.moveTo(-0.17, -0.45); p.lineTo(0, -0.28); p.lineTo(0.17, -0.45); p.stroke(); p.rotate(Math.PI / 3); } },
  heart: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M0 .88C-.5.45-1 .1-1-.35c0-.32.25-.55.53-.55.2 0 .38.1.47.28C.09-.8.27-.9.47-.9c.28 0 .53.23.53.55C1 .1.5.45 0 .88Z')); p.fillStyle = 'rgba(255,255,255,.4)'; p.beginPath(); p.ellipse(-0.5, -0.48, 0.2, 0.13, -0.7, 0, 7); p.fill(); },
  petal: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M0-.85C.5-.6.62.1 0 .85-.62.1-.5-.6 0-.85Z')); p.strokeStyle = 'rgba(255,255,255,.45)'; p.lineWidth = 0.06; p.stroke(new Path2D('M0-.6V.5')); },
  flower: (p, c) => { p.fillStyle = c; for (let i = 0; i < 6; i++) { p.beginPath(); p.ellipse(0, -0.56, 0.27, 0.42, 0, 0, 7); p.fill(); p.rotate(Math.PI / 3); } p.fillStyle = c === '#ffd43b' ? '#e8590c' : '#ffd43b'; p.beginPath(); p.arc(0, 0, 0.27, 0, 7); p.fill(); },
  egg: (p, c) => { const e = new Path2D('M0-.95C.45-.95.72-.1.72.28.72.7.4.95 0 .95S-.72.7-.72.28C-.72-.1-.45-.95 0-.95Z'); p.fillStyle = c; p.fill(e); p.save(); p.clip(e); p.strokeStyle = 'rgba(255,255,255,.85)'; p.lineWidth = 0.13; p.stroke(new Path2D('M-1-.12l.25-.2.25.2.25-.2.25.2.25-.2.25.2.25-.2.25.2M-1 .5H1')); p.fillStyle = 'rgba(255,255,255,.85)'; for (const x of [-0.45, 0, 0.45]) { p.beginPath(); p.arc(x, 0.22, 0.09, 0, 7); p.fill(); } p.restore(); },
  clover: (p, c) => { p.strokeStyle = c; p.lineWidth = 0.12; p.lineCap = 'round'; p.stroke(new Path2D('M0 0C.05.4.1.6.3.92')); p.fillStyle = c; for (const a of [-2.1, 0, 2.1]) { p.save(); p.rotate(a); p.translate(0, -0.5); p.scale(0.47, 0.47); p.fill(new Path2D('M0 .95C-.5.5-1 .1-1-.35c0-.32.25-.55.53-.55.2 0 .38.1.47.28C.09-.8.27-.9.47-.9c.28 0 .53.23.53.55C1 .1.5.5 0 .95Z')); p.restore(); } },
  leaf: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M0-.95C.7-.6.7.25 0 .7-.7.25-.7-.6 0-.95Z')); p.strokeStyle = 'rgba(0,0,0,.28)'; p.lineWidth = 0.07; p.lineCap = 'round'; p.stroke(new Path2D('M0-.6V.95M0-.1l.3-.28M0-.1l-.3-.28M0 .3l.3-.28M0 .3l-.3-.28')); },
  bat: (p) => { p.fillStyle = '#1b1226'; p.fill(new Path2D('M0-.2C.06-.24.08-.36.1-.46l.12.12c.02.1.02.18.06.24C.5-.3.75-.42 1-.4.86-.2.84 0 .86.2.7.06.56.08.46.24.36.12.24.14.14.34L0 .52-.14.34C-.24.14-.36.12-.46.24-.56.08-.7.06-.86.2-.84 0-.86-.2-1-.4-.75-.42-.5-.3-.28-.1-.24-.16-.24-.24-.22-.34L-.1-.46C-.08-.36-.06-.24 0-.2Z')); p.fillStyle = '#ffd43b'; for (const x of [-0.06, 0.06]) { p.beginPath(); p.arc(x, -0.1, 0.028, 0, 7); p.fill(); } },
  pumpkin: (p) => { p.fillStyle = '#5c940d'; p.fill(new Path2D('M-.08-.5C-.1-.75 0-.9.2-.92L.24-.78C.1-.74.08-.62.1-.5Z')); for (const [x, w, c] of [[-0.5, 0.45, '#d9480f'], [0.5, 0.45, '#d9480f'], [-0.25, 0.45, '#f76707'], [0.25, 0.45, '#f76707'], [0, 0.38, '#ff922b']] as const) { p.fillStyle = c; p.beginPath(); p.ellipse(x, 0.2, w, 0.68, 0, 0, 7); p.fill(); } p.fillStyle = '#2b1300'; p.fill(new Path2D('M-.48.05-.28-.2-.12.05ZM.48.05.28-.2.12.05ZM-.55.35 -.35.42-.25.33-.1.45.05.35.2.45.32.33.55.35C.4.66.2.74 0 .74S-.4.66-.55.35Z')); },
  lantern: (p, c) => { const g = p.createRadialGradient(0, 0.05, 0, 0, 0.05, 0.98); g.addColorStop(0, 'rgba(255,190,90,.75)'); g.addColorStop(1, 'rgba(255,150,60,0)'); p.fillStyle = g; p.fillRect(-1, -1, 2, 2); p.fillStyle = c; p.beginPath(); p.roundRect(-0.44, -0.46, 0.88, 0.8, 0.36); p.fill(); p.strokeStyle = 'rgba(255,236,170,.75)'; p.lineWidth = 0.04; p.stroke(new Path2D('M-.2-.44C-.3-.2-.3.1-.2.32M.2-.44C.3-.2.3.1.2.32M0-.46V.34')); p.fillStyle = '#ffd43b'; p.fillRect(-0.2, -0.55, 0.4, 0.1); p.fillRect(-0.2, 0.33, 0.4, 0.09); p.fillRect(-0.03, 0.42, 0.06, 0.4); },
  moon: (p, c) => { p.shadowColor = c; p.shadowBlur = 18; p.fillStyle = c; p.fill(new Path2D('M.25-.78A.8.8 0 1 0 .72.42.66.66 0 1 1 .25-.78Z')); },
  star: (p, c) => { p.shadowColor = c; p.shadowBlur = 10; p.fillStyle = c; p.fill(new Path2D('M0-.9C.08-.25.25-.08.9 0 .25.08.08.25 0 .9-.08.25-.25.08-.9 0-.25-.08-.08-.25 0-.9Z')); },
  flame: (p, c) => { const g = p.createRadialGradient(0, 0.1, 0, 0, 0.1, 0.95); g.addColorStop(0, 'rgba(255,200,90,.6)'); g.addColorStop(1, 'rgba(255,170,60,0)'); p.fillStyle = g; p.fillRect(-1, -1, 2, 2); p.fillStyle = c; p.fill(new Path2D('M0-.75C.1-.35.36-.12.36.22.36.48.2.62 0 .62S-.36.48-.36.22C-.36-.12-.1-.35 0-.75Z')); p.fillStyle = '#fff7d6'; p.fill(new Path2D('M0-.12C.05.06.17.17.17.34.17.48.09.55 0 .55S-.17.48-.17.34C-.17.17-.05.06 0-.12Z')); },
};
const SIDE = 96;
function pictureOf(shape: Shape, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const p = c.getContext('2d')!;
  p.translate(SIDE / 2, SIDE / 2);
  p.scale(SIDE / 2.3, SIDE / 2.3);
  DRAW[shape](p, color);
  return c;
}

const some = (low: number, high: number) => low + Math.random() * (high - low);
interface Bit { img: HTMLCanvasElement; shape: Shape; x: number; y: number; size: number; vx: number; vy: number; turn: number; spin: number; sway: number; o: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; long: number; color: string }
/** How many there are in a usual window */
const MANY: Record<Season['drift'], number> = { snow: 110, fireworks: 0, rise: 36, fall: 46, fly: 34, glow: 30 };
const SIZE: Record<Shape, [number, number]> = { dot: [4, 12], flake: [14, 32], heart: [16, 44], petal: [14, 26], flower: [24, 46], egg: [28, 50], clover: [24, 48], leaf: [20, 40], bat: [48, 100], pumpkin: [80, 130], lantern: [60, 130], moon: [130, 170], star: [14, 38], flame: [44, 76] };

function begin(s: Season, w: number, h: number): Bit[] {
  const many = Math.round(MANY[s.drift] * Math.min(1.7, Math.max(0.5, (w * h) / 1_240_000)));
  const pictures = new Map<string, HTMLCanvasElement>();
  let moons = 0;
  let pumpkins = 0;
  return Array.from({ length: many }, (_, i): Bit => {
    let shape = s.shapes[i % s.shapes.length]!;
    if (shape === 'moon' && moons++ >= 1) shape = 'star';
    if (shape === 'pumpkin' && pumpkins++ >= 3) shape = 'leaf';
    const color = s.colors[i % s.colors.length]!;
    const key = `${shape} ${color}`;
    const img = pictures.get(key) ?? pictureOf(shape, color);
    pictures.set(key, img);
    const size = some(...SIZE[shape]);
    const near = size / SIZE[shape][1]; // what is larger is nearer, and faster
    const bit: Bit = { img, shape, x: some(0, w), y: some(-0.05 * h, h), size, vx: 0, vy: 0, turn: some(0, 6.3), spin: some(-0.012, 0.012), sway: some(0, 6.3), o: some(0.6, 0.95) };
    if (shape === 'bat') return { ...bit, y: some(0.04, 0.5) * h, vx: some(1, 2.2) * (i % 8 < 4 ? 1 : -1) * near, turn: 0, spin: 0, o: 0.95 };
    if (shape === 'pumpkin') return { ...bit, x: [size * 0.7, size * 1.75, w - size * 0.8][pumpkins - 1]!, y: h - size * 0.36, turn: 0, spin: 0, o: 1 };
    if (shape === 'moon') return { ...bit, x: w * 0.2, y: h * 0.27, turn: 0, spin: 0, o: 0.95 };
    if (shape === 'star' || shape === 'flame') return { ...bit, y: some(0.03, shape === 'star' ? 0.62 : 0.95) * h, turn: 0, spin: 0 };
    if (shape === 'lantern') return { ...bit, vy: -some(0.18, 0.5) * near, turn: 0, spin: 0 };
    if (s.drift === 'rise') return { ...bit, vy: -some(0.4, 1) * near, turn: some(-0.3, 0.3), spin: 0 };
    return { ...bit, vy: some(0.5, 1.15) * (s.drift === 'snow' ? 0.9 : 1) * (0.45 + near * 0.7), o: s.drift === 'snow' ? some(0.5, 0.95) : bit.o };
  });
}

export function Drift({ of, calm }: { of: SeasonId; /** Something is open that somebody reads */ calm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const pen = canvas.getContext('2d')!;
    const s: Season = SEASONS[of];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dense = Math.min(2, devicePixelRatio);
    let [w, h] = [1, 1];
    let bits: Bit[] = [];
    let sparks: Spark[] = [];
    let next = 0;
    let last = 0;
    let frame = 0;
    const burst = () => {
      const [x, y] = [some(0.08, 0.92) * w, some(0.08, 0.48) * h];
      const color = () => s.colors[Math.floor(Math.random() * s.colors.length)]!;
      const [one, other, fast] = [color(), color(), some(4.5, 8.5)];
      const n = Math.round(some(60, 96));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + some(-0.05, 0.05); const v = fast * (i % 3 ? some(0.85, 1) : some(0.35, 0.6)); const long = some(70, 120); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: long, long, color: i % 3 ? one : other }); }
    };
    const draw = (by: number) => {
      pen.setTransform(dense, 0, 0, dense, 0, 0);
      pen.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.sway += 0.022 * by;
        b.turn += b.spin * by;
        b.x += (b.vx + (b.vy ? Math.sin(b.sway) * 0.45 : 0)) * by;
        b.y += b.vy * by;
        const room = b.size;
        if (b.y > h + room) { b.y = -room; b.x = some(0, w); }
        if (b.y < -room && b.vy < 0) { b.y = h + room; b.x = some(0, w); }
        if (b.x > w + room) b.x = -room;
        if (b.x < -room) b.x = w + room;
        const twinkle = b.shape === 'star' ? 0.55 + 0.45 * Math.sin(b.sway * 1.7) : b.shape === 'flame' ? 0.86 + 0.14 * Math.sin(b.sway * 9) : 1;
        pen.save();
        pen.globalAlpha = b.o * twinkle;
        pen.translate(b.x, b.y + (b.shape === 'bat' ? Math.sin(b.sway * 2) * 16 : 0));
        pen.rotate(b.shape === 'moon' || b.shape === 'lantern' ? Math.sin(b.sway) * 0.06 : b.turn);
        if (b.shape === 'bat') pen.scale(1, 0.72 + 0.4 * Math.sin(b.sway * 13));
        else if (b.shape === 'petal' || b.shape === 'leaf') pen.scale(0.35 + 0.65 * Math.abs(Math.cos(b.sway * 0.8)), 1); // it tumbles
        pen.drawImage(b.img, -b.size / 2, -b.size / 2, b.size, b.size);
        pen.restore();
      }
      if (sparks.length) {
        pen.save();
        pen.globalCompositeOperation = 'lighter';
        pen.lineCap = 'round';
        for (const x of sparks) {
          x.vx *= 0.965 ** by;
          x.vy = x.vy * 0.965 ** by + 0.045 * by;
          x.x += x.vx * by;
          x.y += x.vy * by;
          x.life -= by;
          pen.globalAlpha = Math.max(0, Math.min(1, x.life / (x.long * 0.6)));
          pen.strokeStyle = x.color;
          pen.lineWidth = 2.3;
          pen.beginPath();
          pen.moveTo(x.x, x.y);
          pen.lineTo(x.x - x.vx * 2.6 - 0.1, x.y - x.vy * 2.6);
          pen.stroke();
        }
        pen.restore();
        sparks = sparks.filter((x) => x.life > 0);
      }
    };
    const run = (t: number) => {
      frame = requestAnimationFrame(run);
      if (t - last < 30) return;
      const by = Math.min(3, (t - last) / 16.7);
      last = t;
      if (s.drift === 'fireworks' && t > next) { burst(); next = t + some(350, 1300); }
      draw(by);
    };
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1)) return;
      [w, h] = [r.width, r.height];
      [canvas.width, canvas.height] = [Math.round(w * dense), Math.round(h * dense)];
      bits = begin(s, w, h);
      if (still) { if (s.drift === 'fireworks') { for (let i = 0; i < 4; i++) burst(); draw(14); } else draw(0); }
    };
    const size = new ResizeObserver(fit);
    size.observe(canvas);
    fit();
    if (!still) frame = requestAnimationFrame(run);
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [of]);
  return <canvas ref={ref} class={`drift ${calm ? 'calm_' : ''}`} data-season={of} aria-hidden="true" />;
}
