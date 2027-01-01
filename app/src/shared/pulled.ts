// What comes out of the edge, drawn: on a page while two fingers move (preload/swipe.ts), and in the settings, to try it (ui/swipe.tsx)
import { BOX, type Dress, Pulling } from './pull.ts';

const PALE = { fill: 'rgba(255,255,255,.96)', line: '#3b4a52' };
const FULL = { fill: '#17242c', line: '#fff' };
const SVG = 'http://www.w3.org/2000/svg';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function part(name: string, of: Record<string, string>, style = ''): SVGElement {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(of)) el.setAttribute(k, v);
  if (style) el.style.cssText = style;
  return el;
}

export class Pulled {
  readonly el: SVGElement;
  readonly side: -1 | 1;
  readonly #dress: Dress;
  readonly #is: Pulling;
  readonly #skin = part('path', {}, 'transition:fill .18s');
  readonly #line = part('path', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, 'transition:stroke .18s');
  /** Under the line, so that a dark one is seen on a dark page too */
  readonly #rim = part('path', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', stroke: PALE.fill });
  readonly #shine = part('path', { d: 'M-12.500 -3.500A13 13 0 0 1 -3.500 -12.500', fill: 'none', stroke: '#fff', 'stroke-width': '2.600', 'stroke-linecap': 'round' }, 'opacity:0;transition:opacity .18s');
  readonly #arrow = part('g', { fill: 'none', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, 'transition:stroke .18s');
  #last = 0;
  /** The next picture */
  #next = 0;
  #gone: (() => void) | null = null;

  /** `side`: -1 is the left edge, and back */
  constructor(side: -1 | 1, dress: Dress) {
    this.side = side;
    this.#dress = dress;
    this.#is = new Pulling(dress.look);
    this.el = part('svg', { width: String(BOX.w * dress.scale), height: String(BOX.h * dress.scale), viewBox: `0 0 ${BOX.w} ${BOX.h}` }, 'display:block;filter:drop-shadow(0 0 .6px rgba(20,32,40,.5)) drop-shadow(0 4px 12px rgba(20,32,40,.28))');
    const body = part('g', side < 0 ? {} : { transform: `translate(${BOX.w} 0) scale(-1 1)` }); // it is drawn for the left, and the right is its mirror
    this.#arrow.append(part('path', { d: 'M5 0H-5m4.500-4.500L-5 0l4.500 4.500' }));
    body.append(this.#rim, this.#line, this.#skin, this.#shine, this.#arrow);
    this.el.append(body);
    this.fill(false);
    this.#paint();
  }

  /** How far it is: 1 is where letting go turns the page */
  pull(part: number): void { this.#is.pull(part); this.#move(); }
  /** It swells and takes its colour when it is far enough, and back again when somebody moves back */
  fill(full: boolean): void {
    const own = this.#dress.fill;
    const of = full ? { fill: own ?? FULL.fill, line: FULL.line } : { fill: PALE.fill, line: own ?? PALE.line };
    this.#is.fill(full);
    this.#skin.style.fill = of.fill;
    this.#line.style.stroke = own ?? FULL.fill;
    this.#arrow.style.stroke = of.line;
    this.#shine.style.opacity = full && (this.#dress.look === 'slime' || this.#dress.look === 'drop') ? '.34' : '0';
    this.#move();
  }
  /** As it is while fingers hold it there, without the way to it */
  hold(part: number, full: boolean): void { this.fill(full); this.#is.pull(part); this.#is.rest(); cancelAnimationFrame(this.#next); this.#next = 0; this.#paint(); }
  /** Nobody holds it any more: it goes back to the edge, and trembles there. If the page turns, it jumps once more before */
  leave(turned: boolean, gone: () => void): void {
    this.#gone = gone;
    if (calm()) { setTimeout(() => this.end(), turned ? 300 : 0); return; }
    this.#is.free(turned);
    if (turned) setTimeout(() => { this.#is.back(); this.#move(); }, 130); else this.fill(false);
    this.#move();
    setTimeout(() => this.end(), turned ? 1100 : 950); // also where nothing is drawn any more
  }
  end(): void { cancelAnimationFrame(this.#next); this.#next = 0; const gone = this.#gone; this.#gone = null; gone?.(); }

  #paint(): void {
    const d = this.#is.draw();
    const at = `translate(${d.x} ${BOX.h / 2}) scale(${d.wide} ${d.high})`;
    this.#skin.setAttribute('d', d.path);
    for (const [el, more] of [[this.#line, 0], [this.#rim, 2.4]] as const) {
      el.setAttribute('d', d.line);
      el.setAttribute('stroke-width', String(d.thick + more));
      el.style.display = d.thick ? '' : 'none';
    }
    this.#shine.setAttribute('transform', `${at} scale(${d.size})`);
    this.#arrow.setAttribute('transform', `${at} scale(${d.size * 1.33})`);
  }
  /** It moves for as long as there is something to move, and then it costs nothing */
  #move(): void {
    if (this.#next) return;
    this.#last = performance.now();
    const on = (t: number) => {
      this.#next = 0;
      if (calm()) this.#is.rest(); else this.#is.step(Math.max(0, t - this.#last) / 1000);
      this.#last = t;
      this.#paint();
      if (!this.#is.still) this.#next = requestAnimationFrame(on); else if (!this.#is.held) this.end();
    };
    this.#next = requestAnimationFrame(on);
  }
}
