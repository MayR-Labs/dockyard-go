import fs from 'node:fs';
import path from 'node:path';
import { app as electron, clipboard, ClipboardItem, type NativeImage, nativeImage, type WebContents } from 'electron';
import type { Part, Shot } from '../shared/view.ts';
import { freeName, type Page } from './page.ts';

/** Chromium can't draw a picture that is longer */
const LONGEST = 16_000;

/** Pictures of pages. Each window has one, until the next or until it is closed: nothing is kept that nobody saved. */
export class Shots {
  readonly #kept = new Map<string, { image: NativeImage; name: string }>();

  async take(window: string, page: Page, name: string, whole: boolean): Promise<Shot> {
    const { png, cut } = whole ? await long(page.contents) : { png: (await page.contents.capturePage()).toPNG(), cut: false };
    // Made again from the file, so that one point of it is one pixel on every screen
    const image = nativeImage.createFromBuffer(png);
    if (image.isEmpty()) throw new Error('There is nothing to take a picture of');
    this.#kept.set(window, { image, name });
    const { width, height } = image.getSize();
    const small = whole && width > 1400 ? image.resize({ width: 1400 }) : image;
    return { src: small.toDataURL(), width, height, cut };
  }

  #part(window: string, p: Part | null): { image: NativeImage; name: string } {
    const it = this.#kept.get(window);
    if (!it) throw new Error('There is no picture');
    if (!p) return it;
    const { width, height } = it.image.getSize();
    const at = (n: unknown, size: number) => Math.round(Math.max(0, Math.min(1, Number(n) || 0)) * size);
    const [x, y] = [at(p.x, width), at(p.y, height)];
    return { ...it, image: it.image.crop({ x, y, width: Math.max(1, Math.min(width - x, at(p.w, width))), height: Math.max(1, Math.min(height - y, at(p.h, height))) }) };
  }

  copy(window: string, p: Part | null): Promise<void> { return clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(this.#part(window, p).image.toPNG())], { type: 'image/png' }) })]); }

  /** For a tool that reads what is in it */
  png(window: string, p: Part | null): { name: string; type: string; data: Uint8Array } { const { image, name } = this.#part(window, p); return { name, type: 'image/png', data: new Uint8Array(image.toPNG()) }; }

  save(window: string, p: Part | null): string {
    const { image, name } = this.#part(window, p);
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, '0');
    const file = freeName(electron.getPath('downloads'), `${name} ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}.png`);
    fs.writeFileSync(file, image.toPNG());
    return path.resolve(file);
  }

  forget(window: string): void { this.#kept.delete(window); }
}

/** The whole page, also what one would have to scroll to */
async function long(wc: WebContents): Promise<{ png: Buffer; cut: boolean }> {
  const had = wc.debugger.isAttached();
  if (!had) wc.debugger.attach('1.3');
  try {
    const { cssContentSize: size, cssVisualViewport: view } = (await wc.debugger.sendCommand('Page.getLayoutMetrics')) as { cssContentSize: { width: number; height: number }; cssVisualViewport: { clientWidth: number } };
    const dense = Number(await wc.debugger.sendCommand('Runtime.evaluate', { expression: 'devicePixelRatio', returnByValue: true }).then((r: { result: { value: unknown } }) => r.result.value)) || 1;
    const height = Math.min(size.height, LONGEST / dense);
    const { data } = (await wc.debugger.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.max(view.clientWidth, Math.min(size.width, 8000 / dense)), height, scale: 1 } })) as { data: string };
    return { png: Buffer.from(data, 'base64'), cut: height < size.height };
  } finally {
    if (!had && wc.debugger.isAttached()) wc.debugger.detach();
  }
}
