// One file out of a ZIP, on each system: the tar of Linux can't read one, and Windows has no unzip
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

export function unzip(file, name) {
  const b = readFileSync(file);
  const end = b.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  for (let at = b.readUInt32LE(end + 16), n = b.readUInt16LE(end + 10); n > 0; n--) {
    const [how, size, long, extra, note, local] = [b.readUInt16LE(at + 10), b.readUInt32LE(at + 20), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32), b.readUInt32LE(at + 42)];
    if (b.toString('utf8', at + 46, at + 46 + long) === name) {
      const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
      const part = b.subarray(from, from + size);
      return how ? inflateRawSync(part) : part;
    }
    at += 46 + long + extra + note;
  }
  throw new Error(`${name} isn't in it`);
}
