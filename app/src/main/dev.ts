import type { WebContents } from 'electron';
import { type DevLook, isPlain, needsLine, PLAIN, readLook } from '../shared/devlook.ts';

const BOXES = '*, *::before, *::after { outline: 1px solid color-mix(in srgb, #e0218a 65%, transparent) !important; outline-offset: -1px !important; } :is(div, section, article, main, header, footer, nav, aside) { outline-color: #1d7fe0 !important; }';
const EYES = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'blurredVision'];
/** As the developer tools of Chrome have them: bytes in a second, and how long an answer takes */
const SPEED = { '': { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, fast: { offline: false, latency: 165, downloadThroughput: 1_012_500, uploadThroughput: 168_750 }, slow: { offline: false, latency: 2000, downloadThroughput: 50_000, uploadThroughput: 50_000 }, offline: { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 } } as const;

interface Kept { look: DevLook; /** The outlines, to take them out again */ css: string | null; /** The line to it is ours */ ours: boolean; turn: Promise<unknown> }

/** What the bar for developers does to a page. None of it is kept, and it ends with the page */
export class Dev {
  #all = new WeakMap<WebContents, Kept>();
  readonly changed: () => void;
  constructor(changed: () => void) { this.changed = changed; }

  of(wc: WebContents): DevLook | null { const x = this.#all.get(wc)?.look; return x && !isPlain(x) ? x : null; }

  /** One after the other, so that the last word counts */
  set(wc: WebContents, raw: unknown): Promise<void> {
    const k = this.#all.get(wc) ?? this.#begin(wc);
    const now = k.turn.then(async () => {
      if (wc.isDestroyed()) return;
      const was = k.look;
      const look = readLook(raw, was);
      await this.#tell(wc, k, look);
      k.look = look;
      if (was.boxes !== look.boxes) await this.#boxes(wc, k);
      if (was.type !== look.type) await wc.executeJavaScript(`void (document.designMode = ${look.type ? "'on'" : "'off'"})`);
    }).finally(() => this.changed());
    k.turn = now.catch(() => {});
    return now;
  }

  end(wc: WebContents): void { if (this.of(wc)) void this.set(wc, PLAIN).catch(() => {}); }

  #begin(wc: WebContents): Kept {
    const k: Kept = { look: PLAIN, css: null, ours: false, turn: Promise.resolve() };
    this.#all.set(wc, k);
    wc.on('did-navigate', () => { k.css = null; if (k.look.type) { k.look = { ...k.look, type: false }; this.changed(); } });
    wc.on('dom-ready', () => { if (k.look.boxes) void this.#boxes(wc, k).catch(() => {}); });
    // Something else took the line, and all that was said over it is forgotten
    wc.debugger.on('detach', () => { if (!k.ours) return; k.ours = false; k.look = { ...k.look, scheme: '', seen: '', line: '' }; this.changed(); });
    // The inspector sets all of it to what it has itself, a moment after it opens, and back when it closes. On a slow computer that moment is long
    const again = () => { for (const ms of [300, 1200, 4000]) setTimeout(() => { if (k.ours && !wc.isDestroyed()) k.turn = k.turn.then(() => (k.ours && !wc.isDestroyed() ? this.#tell(wc, k, k.look, true) : undefined)).catch(() => {}); }, ms); };
    wc.on('devtools-opened', again);
    wc.on('devtools-closed', again);
    return k;
  }

  async #boxes(wc: WebContents, k: Kept): Promise<void> {
    const old = k.css;
    k.css = null;
    if (old) await wc.removeInsertedCSS(old);
    if (k.look.boxes) k.css = await wc.insertCSS(BOXES, { cssOrigin: 'user' });
  }

  async #tell(wc: WebContents, k: Kept, x: DevLook, all = false): Promise<void> {
    const d = wc.debugger;
    if (!needsLine(x) && !k.ours) return;
    if (!d.isAttached()) { d.attach('1.3'); k.ours = true; }
    // Not “Page”: with that, a question of the page would wait for an answer that never comes
    await d.sendCommand('Emulation.setEmulatedMedia', { media: x.seen === 'print' ? 'print' : '', features: [{ name: 'prefers-color-scheme', value: x.scheme }, { name: 'prefers-reduced-motion', value: x.seen === 'calm' ? 'reduce' : '' }, { name: 'prefers-contrast', value: x.seen === 'contrast' ? 'more' : '' }] });
    await d.sendCommand('Emulation.setEmulatedVisionDeficiency', { type: EYES.includes(x.seen) ? x.seen : 'none' });
    if (x.line !== k.look.line || (all && x.line)) { await d.sendCommand('Network.enable', { maxTotalBufferSize: 0, maxResourceBufferSize: 0 }); await d.sendCommand('Network.emulateNetworkConditions', SPEED[x.line]); if (!x.line) await d.sendCommand('Network.disable'); }
    if (!needsLine(x)) { k.ours = false; d.detach(); }
  }
}
