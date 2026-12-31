// The list of sites that steal passwords and money. It is only their short sums, in order: small, quick to look
// through, and nobody can read bad addresses out of it. `danger.mjs` makes it once a day, for everybody

import { createHash } from 'node:crypto';
import { atHome } from '../shared/web.ts';

const MARK = Buffer.from('DOCKYARD');
/** The mark, when it was made in seconds, and how many there are */
const HEAD = 16;
/** Bytes of each. With half a million, one page in a hundred million would be taken for another */
const SIZE = 6;
const MOST = 5_000_000;

const sum = (text: string): number => createHash('sha256').update(text).digest().readUIntBE(0, SIZE);
const bare = (host: string) => host.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
const isIp = (host: string) => /^[\d.]+$|:/.test(host);
/** a.b.example.com, b.example.com and example.com */
export function up(host: string): string[] {
  if (isIp(host)) return [host];
  const parts = host.split('.');
  return parts.slice(0, -1).map((_, i) => parts.slice(i).join('.'));
}
const wayOf = (u: URL) => u.pathname.replace(/\/+$/, '');

/** What of an address may be in the list: its site, and those that this is under, or only this page */
export function partsOf(url: string): string[] {
  const u = URL.parse(url);
  if (!u || !/^https?:$/.test(u.protocol) || !u.hostname) return [];
  const host = bare(u.hostname);
  return [...up(host), ...(wayOf(u) ? [host + wayOf(u)] : [])];
}

export function pack(all: Iterable<string>, at: number): Buffer {
  const sums = Float64Array.from(new Set([...all].map(sum))).sort();
  const out = Buffer.alloc(HEAD + sums.length * SIZE);
  MARK.copy(out);
  out.writeUInt32BE(Math.floor(at / 1000), 8);
  out.writeUInt32BE(sums.length, 12);
  sums.forEach((x, i) => out.writeUIntBE(x, HEAD + i * SIZE, SIZE));
  return out;
}

export interface DangerList { /** When it was made */ at: number; count: number; has: (url: string) => boolean }
/** Null if it isn't such a list, or not a whole one */
export function openList(file: Uint8Array): DangerList | null {
  const b = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  if (b.length < HEAD + SIZE || !b.subarray(0, 8).equals(MARK)) return null;
  const count = b.readUInt32BE(12);
  if (count > MOST || b.length !== HEAD + count * SIZE) return null;
  const there = (x: number): boolean => {
    let [low, high] = [0, count - 1];
    while (low <= high) {
      const mid = (low + high) >> 1;
      const is = b.readUIntBE(HEAD + mid * SIZE, SIZE);
      if (is === x) return true;
      if (is < x) low = mid + 1; else high = mid - 1;
    }
    return false;
  };
  return { at: b.readUInt32BE(8) * 1000, count, has: (url) => partsOf(url).some((x) => there(sum(x))) };
}

/**
 * What goes into it, out of the lists that others keep. A site that many others link to, or that is in our catalogue,
 * is never in it as a whole: anybody can put a page there, and one bad page doesn't make the rest bad
 */
export function choose(hosts: Iterable<string>, pages: Iterable<string>, popular: ReadonlySet<string>, ours: Iterable<string>): Set<string> {
  const fine = new Set([...ours].flatMap((h) => up(bare(h))));
  const known = (h: string) => fine.has(h) || popular.has(h) || popular.has(`www.${h}`);
  const out = new Set<string>();
  const add = (h: string) => { if (!known(h)) out.add(h); };
  for (const raw of hosts) {
    const h = bare(raw.trim());
    if (h.length < 254 && /^[a-z\d_-]+(\.[a-z\d_-]+)*\.[a-z\d-]+$/.test(h) && URL.canParse(`http://${h}/`) && !atHome(`http://${h}/`)) add(h);
  }
  for (const raw of pages) {
    const u = URL.parse(raw.trim());
    if (!u || !/^https?:$/.test(u.protocol) || atHome(u.href)) continue;
    const h = bare(u.hostname);
    if (up(h).some((x) => out.has(x))) continue;
    if (!wayOf(u)) add(h);
    // What comes after the ? isn't kept. On a large site the rest could be the page of everybody
    else if (!known(h) || !u.search) out.add(h + wayOf(u));
  }
  return out;
}
