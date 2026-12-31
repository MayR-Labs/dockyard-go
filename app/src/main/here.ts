// Where this Mac is. macOS knows it by the networks around, and tells it to an app that it was allowed. See src/native/where.m

import { createRequire } from 'node:module';
import path from 'node:path';

/** `ask`: macOS hasn't asked yet. `off`: for no app at all. `none`: this Dockyard can't ask. `lost`: it doesn't know */
export type HereIs = 'yes' | 'no' | 'ask' | 'off' | 'none' | 'lost';
interface Native { state(): HereIs; find(done: (is: HereIs, lat: number, lon: number, near: number) => void): void }
export interface Found { is: HereIs; lat: number; lon: number; near: number }

const SOON = 20_000;
/** Somebody has to read the question of macOS first */
const LONG = 120_000;
/** A Mac doesn't move much */
const KEPT = 30_000;
/** The tests say where they are: 6.5,3.4,40, or only how it went */
const told = () => (process.env.DOCKYARD_HOME ? process.env.DOCKYARD_TEST_WHERE : undefined);
const nowhere = (is: HereIs): Found => ({ is, lat: 0, lon: 0, near: 0 });

export class Here {
  #native: Native | null | undefined;
  #last: { at: number; found: Found } | null = null;
  #looking: Promise<Found> | null = null;

  /** Only read when a site is told where somebody is */
  get #mac(): Native | null {
    if (this.#native === undefined) {
      this.#native = null;
      if (process.platform === 'darwin') try { this.#native = createRequire(path.join(import.meta.dirname, 'main.mjs'))('./where.node') as Native; } catch (e) { console.error('Dockyard can’t ask macOS where it is', e); }
    }
    return this.#native;
  }

  state(): HereIs {
    const test = told();
    return test ? read(test).is : (this.#mac?.state() ?? 'none');
  }

  /** It is written down nowhere */
  find(): Promise<Found> {
    const test = told();
    if (test) return Promise.resolve(read(test));
    const mac = this.#mac;
    if (!mac) return Promise.resolve(nowhere('none'));
    if (this.#last && Date.now() - this.#last.at < KEPT && mac.state() === 'yes') return Promise.resolve(this.#last.found);
    this.#looking ??= new Promise<Found>((done) => {
      const late = setTimeout(() => done(nowhere('lost')), mac.state() === 'ask' ? LONG : SOON);
      mac.find((is, lat, lon, near) => { clearTimeout(late); done({ is, lat, lon, near: Math.max(1, Math.round(near)) }); });
    }).then((found) => { this.#last = found.is === 'yes' ? { at: Date.now(), found } : null; return found; }).finally(() => { this.#looking = null; });
    return this.#looking;
  }
}

function read(text: string): Found {
  const [lat, lon, near] = text.split(',').map(Number);
  return near ? { is: 'yes', lat: lat!, lon: lon!, near } : nowhere(text as HereIs);
}
