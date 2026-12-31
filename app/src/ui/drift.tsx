import { useEffect, useRef } from 'preact/hooks';
import { type Season, type SeasonId, SEASONS, type Shape } from '../shared/season.ts';

// What drifts behind the things on Home on a holiday. Each drawing is made once, as a small picture, and only its place
// changes after that. It takes no click, draws less often on a computer that is busy, and stands still for those who want less motion.

type Pen = CanvasRenderingContext2D;
/** Each is drawn around the middle, about 2 wide and 2 high */
const DRAW: Record<Shape, (p: Pen, color: string) => void> = {
  dot: (p) => { const g = p.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); p.fillStyle = g; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); },
  flake: (p, c) => { p.strokeStyle = c; p.lineWidth = 0.13; p.lineCap = 'round'; for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(0, 0); p.lineTo(0, -0.92); p.moveTo(-0.24, -0.78); p.lineTo(0, -0.54); p.lineTo(0.24, -0.78); p.moveTo(-0.17, -0.45); p.lineTo(0, -0.28); p.lineTo(0.17, -0.45); p.stroke(); p.rotate(Math.PI / 3); } },
  heart: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M0 .88C-.5.45-1 .1-1-.35c0-.32.25-.55.53-.55.2 0 .38.1.47.28C.09-.8.27-.9.47-.9c.28 0 .53.23.53.55C1 .1.5.45 0 .88Z')); p.fillStyle = 'rgba(255,255,255,.4)'; p.beginPath(); p.ellipse(-0.5, -0.48, 0.2, 0.13, -0.7, 0, 7); p.fill(); },
  petal: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M0-.85C.5-.6.62.1 0 .85-.62.1-.5-.6 0-.85Z')); p.strokeStyle = 'rgba(255,255,255,.45)'; p.lineWidth = 0.06; p.stroke(new Path2D('M0-.6V.5')); },
  flower: (p, c) => { p.fillStyle = c; for (let i = 0; i < 6; i++) { p.beginPath(); p.ellipse(0, -0.56, 0.27, 0.42, 0, 0, 7); p.fill(); p.rotate(Math.PI / 3); } p.fillStyle = c === '#ffd43b' ? '#e8590c' : '#ffd43b'; p.beginPath(); p.arc(0, 0, 0.27, 0, 7); p.fill(); },
  egg: (p, c) => { const e = new Path2D('M0-.95C.45-.95.72-.1.72.28.72.7.4.95 0 .95S-.72.7-.72.28C-.72-.1-.45-.95 0-.95Z'); p.fillStyle = c; p.fill(e); p.save(); p.clip(e); p.strokeStyle = 'rgba(255,255,255,.85)'; p.lineWidth = 0.13; p.stroke(new Path2D('M-1-.12l.25-.2.25.2.25-.2.25.2.25-.2.25.2.25-.2.25.2M-1 .5H1')); p.fillStyle = 'rgba(255,255,255,.85)'; for (const x of [-0.45, 0, 0.45]) { p.beginPath(); p.arc(x, 0.22, 0.09, 0, 7); p.fill(); } p.restore(); },
  cog: (p, c) => { p.fillStyle = c; p.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; for (const [r, by] of [[0.7, -0.24], [0.94, -0.14], [0.94, 0.14], [0.7, 0.24]] as const) p.lineTo(Math.cos(a + by) * r, Math.sin(a + by) * r); } p.closePath(); p.moveTo(0.32, 0); p.arc(0, 0, 0.32, 0, Math.PI * 2, true); p.fill(); },
  dove: (p, c) => { p.fillStyle = c; p.fill(new Path2D('M1 -.14 .8-.2C.74-.34.58-.38.46-.3.34-.22.3-.14.2-.1.16-.42-.06-.76-.44-.95-.4-.72-.42-.6-.36-.44-.5-.52-.62-.54-.76-.52-.6-.34-.5-.16-.3.02-.5.1-.74.12-1 .08-.9.22-.84.28-.72.32-.8.4-.84.44-.88.54-.5.56-.16.5.14.4.5.28.66.08.76-.08Z')); p.fillStyle = '#3b5568'; p.beginPath(); p.arc(0.62, -0.19, 0.035, 0, 7); p.fill(); p.fillStyle = '#ffa94d'; p.fill(new Path2D('M1-.14.8-.2.77-.1Z')); },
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
interface Spark { x: number; y: number; vx: number; vy: number; life: number; long: number; color: string; wide: number; /** It falls like the branch of a willow */ heavy: boolean; past: number[] }
/** On its way from a corner to the place where it bursts */
interface Rocket { from: [number, number]; to: [number, number]; bend: number; age: number; long: number; colors: [string, string]; x: number; y: number }
/** How many there are in a usual window */
const MANY: Record<Season['drift'], number> = { snow: 110, fireworks: 0, rise: 36, fall: 46, fly: 34, glow: 30 };
const SIZE: Record<Shape, [number, number]> = { dot: [4, 12], flake: [14, 32], heart: [16, 44], petal: [14, 26], flower: [24, 46], egg: [28, 50], cog: [22, 52], dove: [44, 92], leaf: [20, 40], bat: [48, 100], pumpkin: [80, 130], lantern: [60, 130], moon: [130, 170], star: [14, 38], flame: [44, 76] };

function begin(s: Season, w: number, h: number): Bit[] {
  const many = Math.round((s.shapes[0] === 'dove' ? 14 : MANY[s.drift]) * Math.min(1.7, Math.max(0.5, (w * h) / 1_240_000)));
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
    if (shape === 'dove') return { ...bit, y: some(0.05, 0.92) * h, vx: some(0.5, 1.1) * (i % 8 < 4 ? 1 : -1) * near, turn: 0, spin: 0, o: some(0.75, 0.95) };
    if (shape === 'pumpkin') return { ...bit, x: [size * 0.7, size * 1.75, w - size * 0.8][pumpkins - 1]!, y: h - size * 0.36, turn: 0, spin: 0, o: 1 };
    if (shape === 'moon') return { ...bit, x: w * 0.2, y: h * 0.27, turn: 0, spin: 0, o: 0.95 };
    if (shape === 'star' || shape === 'flame') return { ...bit, y: some(0.03, shape === 'star' ? 0.62 : 0.95) * h, turn: 0, spin: 0 };
    if (shape === 'lantern') return { ...bit, vy: -some(0.18, 0.5) * near, turn: 0, spin: 0 };
    if (s.drift === 'rise') return { ...bit, vy: -some(0.4, 1) * near, turn: some(-0.3, 0.3), spin: 0 };
    return { ...bit, vy: some(0.5, 1.15) * (s.drift === 'snow' ? 0.9 : 1) * (0.45 + near * 0.7), o: s.drift === 'snow' ? some(0.5, 0.95) : bit.o };
  });
}

export function Drift({ of }: { of: SeasonId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const pen = canvas.getContext('2d')!;
    const s: Season = SEASONS[of];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dense = Math.min(1.5, devicePixelRatio); // sharper than that isn't seen in something that moves, and costs a lot
    let [w, h] = [1, 1];
    let bits: Bit[] = [];
    let sparks: Spark[] = [];
    let next = 0;
    let last = 0;
    let frame = 0;
    let rockets: Rocket[] = [];
    /** The light of a burst, which fills the sky around it for a moment */
    let flashes: { x: number; y: number; age: number; color: string }[] = [];
    let left = Math.random() < 0.5;
    const color = () => s.colors[Math.floor(Math.random() * s.colors.length)]!;
    /** From the corners at the bottom, now one and now the other */
    const launch = () => {
      left = !left;
      const from: [number, number] = [left ? some(-0.01, 0.07) * w : some(0.93, 1.01) * w, h + 8];
      const to: [number, number] = [left ? some(0.1, 0.58) * w : some(0.42, 0.9) * w, some(0.1, 0.44) * h];
      rockets.push({ from, to, bend: some(0.05, 0.16) * h, age: 0, long: some(105, 145), colors: [color(), color()], x: from[0], y: from[1] });
    };
    const burst = (x: number, y: number, [one, other]: [string, string]) => {
      const heavy = Math.random() < 0.3;
      flashes.push({ x, y, age: 0, color: heavy ? '#ffdf8a' : one });
      const fast = some(3.6, 5.6) * Math.min(1.5, Math.max(0.7, h / 860));
      const n = Math.round(some(110, 150));
      // Thrown in every direction, as from the middle of a ball. Some of it is a ring, seen from the side
      const [tilt, flat] = [some(0, 3), some(0.3, 0.9)];
      for (let i = 0; i < n; i++) {
        const ring = !heavy && i % 4 === 0;
        const a = ring ? (i / n) * Math.PI * 2 : some(0, Math.PI * 2);
        const out = fast * (ring ? 1.12 : Math.sqrt(1 - some(-1, 1) ** 2) * some(0.86, 1));
        const [vx, vy] = [Math.cos(a) * out, Math.sin(a) * out * (ring ? flat : 1)];
        const long = some(130, 215) * (heavy ? 1.35 : 1);
        sparks.push({ x, y, vx: ring ? vx * Math.cos(tilt) - vy * Math.sin(tilt) : vx, vy: ring ? vx * Math.sin(tilt) + vy * Math.cos(tilt) : vy, life: long, long, color: heavy ? '#ffdf8a' : ring ? other : one, wide: some(1.8, 3), heavy, past: [] });
      }
    };
    /** It is fast at first, and nearly stands still before it bursts */
    const fly = (r: Rocket, by: number) => {
      r.age += by;
      const t = Math.min(1, r.age / r.long);
      const up = 1 - (1 - t) ** 2.4;
      const [px, py] = [r.x, r.y];
      r.x = r.from[0] + (r.to[0] - r.from[0]) * (t * 0.45 + up * 0.55);
      r.y = r.from[1] + (r.to[1] - r.from[1]) * up - Math.sin(t * Math.PI) * r.bend * 0.3;
      // Embers stay behind it, sink a little and go out
      if (Math.random() < 0.75 * by) sparks.push({ x: r.x, y: r.y, vx: some(-0.12, 0.12), vy: some(0.05, 0.3), life: 46, long: some(46, 80), color: '#ffcf87', wide: 1.5, heavy: false, past: [] });
      pen.globalAlpha = 0.95;
      pen.strokeStyle = '#fff3d6';
      pen.lineWidth = 2.6;
      pen.beginPath();
      pen.moveTo(r.x, r.y);
      pen.lineTo(r.x - (r.x - px) * 3.2 - 0.1, r.y - (r.y - py) * 3.2);
      pen.stroke();
      if (t >= 1) burst(r.x, r.y, r.colors);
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
        pen.translate(b.x, b.y + (b.shape === 'bat' || b.shape === 'dove' ? Math.sin(b.sway * (b.shape === 'bat' ? 2 : 1)) * 16 : 0));
        pen.rotate(b.shape === 'moon' || b.shape === 'lantern' ? Math.sin(b.sway) * 0.06 : b.turn);
        if (b.shape === 'dove') pen.scale(b.vx < 0 ? -1 : 1, 0.86 + 0.16 * Math.sin(b.sway * 5));
        else if (b.shape === 'bat') pen.scale(1, 0.72 + 0.4 * Math.sin(b.sway * 13));
        else if (b.shape === 'petal' || b.shape === 'leaf') pen.scale(0.35 + 0.65 * Math.abs(Math.cos(b.sway * 0.8)), 1); // it tumbles
        pen.drawImage(b.img, -b.size / 2, -b.size / 2, b.size, b.size);
        pen.restore();
      }
      if (sparks.length || rockets.length) {
        pen.save();
        pen.globalCompositeOperation = 'lighter';
        pen.lineCap = 'round';
        for (const r of rockets) fly(r, by);
        for (const f of flashes) {
          f.age += by;
          const [part, size] = [Math.max(0, 1 - f.age / 50), Math.min(620, h * 0.6) * (0.35 + Math.min(1, f.age / 24) * 0.65)];
          const g = pen.createRadialGradient(f.x, f.y, 0, f.x, f.y, size / 2);
          for (const [at, o] of [[0, 'cc'], [0.12, '66'], [0.4, '1f'], [1, '00']] as const) g.addColorStop(at, f.color + o);
          pen.globalAlpha = 0.6 * part * part;
          pen.fillStyle = g;
          pen.fillRect(f.x - size / 2, f.y - size / 2, size, size);
        }
        flashes = flashes.filter((f) => f.age < 50);
        rockets = rockets.filter((r) => r.age < r.long);
        for (const x of sparks) {
          const drag = (x.heavy ? 0.984 : 0.977) ** by;
          x.vx *= drag;
          x.vy = x.vy * drag + (x.heavy ? 0.021 : 0.016) * by;
          x.x += x.vx * by;
          x.y += x.vy * by;
          x.life -= by;
          const rest = Math.max(0, x.life / x.long);
          pen.globalAlpha = Math.min(1, rest * 1.7) ** 1.4;
          pen.strokeStyle = x.color;
          pen.lineWidth = x.wide * (0.45 + 0.55 * rest);
          const bright = pen.globalAlpha * (rest < 0.4 && x.long % 3 < 1 ? some(0.25, 1) : 1); // some glitter before they go out
          x.past.push(x.x, x.y);
          if (x.past.length > (x.heavy ? 64 : 44)) x.past.splice(0, 2);
          // Where it was, fainter the longer ago
          const p = x.past;
          for (let part = 0; part < 3; part++) {
            const [from, to] = [Math.floor((p.length / 2 - 1) * (part / 3)) * 2, Math.floor((p.length / 2 - 1) * ((part + 1) / 3)) * 2];
            pen.globalAlpha = bright * [0.12, 0.34, 1][part]!;
            pen.beginPath();
            pen.moveTo(p[from]!, p[from + 1]!);
            const half = Math.floor((from + to) / 4) * 2;
            pen.lineTo(p[half]!, p[half + 1]!);
            pen.lineTo(p[to]! + 0.1, p[to + 1]!);
            pen.stroke();
          }
        }
        pen.restore();
        sparks = sparks.filter((x) => x.life > 0);
      }
    };
    // As smooth as the screen, up to 60 times a second. If that is too much for the computer, half as often
    let each = 15;
    let late = 0;
    const run = (t: number) => {
      frame = requestAnimationFrame(run);
      const since = t - last;
      if (since < each) return;
      last = t;
      if (each === 15 && since < 500) { late = Math.max(0, late + (since > 25 ? 1 : -0.25)); if (late > 40) each = 30; }
      if (s.drift === 'fireworks' && t > next) { if (rockets.length < 3) launch(); next = t + some(1300, 2900); }
      draw(Math.min(3, since / 16.7));
    };
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1)) return;
      [w, h] = [r.width, r.height];
      [canvas.width, canvas.height] = [Math.round(w * dense), Math.round(h * dense)];
      bits = begin(s, w, h);
      if (still) { if (s.drift === 'fireworks') { for (const [x, y] of [[0.2, 0.24], [0.5, 0.16], [0.8, 0.3]] as const) burst(x * w, y * h, [color(), color()]); for (let i = 0; i < 14; i++) draw(3); } else draw(0); }
    };
    const size = new ResizeObserver(fit);
    size.observe(canvas);
    fit();
    if (!still) frame = requestAnimationFrame(run);
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [of]);
  return <canvas ref={ref} class="drift" data-season={of} aria-hidden="true" />;
}
