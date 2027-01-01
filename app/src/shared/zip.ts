// Writes a ZIP file, which is what a Word document is. No folders, no password, and less than 4 GB

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const deflate = async (data: Uint8Array) => new Uint8Array(await new Response(new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());

/** The files in their order. Pictures are small already, so they are stored as they are */
export async function zip(files: [name: string, data: string | Uint8Array][]): Promise<Uint8Array> {
  const out: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  const put = (b: Uint8Array) => { out.push(b); at += b.length; };
  for (const [name, given] of files) {
    const data = typeof given === 'string' ? new TextEncoder().encode(given) : given;
    const title = new TextEncoder().encode(name);
    const stored = /\.(png|jpe?g)$/i.test(name);
    const body = stored ? data : await deflate(data);
    // What both heads say: the version, UTF-8 names, the way, 1 January 1980, the check and the sizes
    const same = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x0800], [4, stored ? 0 : 8], [6, 0], [8, 0x21]].forEach(([o, v]) => same.setUint16(o!, v!, true));
    [[10, crc32(data)], [14, body.length], [18, data.length]].forEach(([o, v]) => same.setUint32(o!, v!, true));
    same.setUint16(22, title.length, true);
    const head = new Uint8Array(same.buffer);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer).set(head, 6);
    entry.setUint32(42, at, true);
    list.push(new Uint8Array(entry.buffer), title);
    put(Uint8Array.of(0x50, 0x4b, 3, 4));
    put(head);
    put(title);
    put(body);
  }
  const from = at;
  for (const b of list) put(b);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, at - from, true);
  end.setUint32(16, from, true);
  put(new Uint8Array(end.buffer));
  const all = new Uint8Array(at);
  let n = 0;
  for (const b of out) { all.set(b, n); n += b.length; }
  return all;
}
