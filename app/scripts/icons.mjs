// Collects the icons of the catalogue into assets/icons, once, so that the app needs
// no network for them and tells nobody that someone looks at the catalogue:
//
//   npx electron scripts/icons.mjs              the apps that have none yet
//   npx electron scripts/icons.mjs Gmail Slack  these again
//
// scripts/icons.json says where each one came from. Put an address there to use that one.
// `#x,y,width,height` after it takes a part of a drawing, and "" keeps the letter.
// Chromium reads the images in its sandbox, because they come from anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, net } from 'electron';

const SIZE = 96;
const root = path.join(import.meta.dirname, '..');
const dir = path.join(root, 'assets/icons');
const listFile = path.join(root, 'src/shared/catalogue.json');
const fromFile = path.join(import.meta.dirname, 'icons.json');
const list = JSON.parse(fs.readFileSync(listFile, 'utf8'));
const from = JSON.parse(fs.readFileSync(fromFile, 'utf8'));
const names = process.argv.slice(process.argv.findIndex((a) => a.endsWith('icons.mjs')) + 1);
const slug = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function get(url, ms = 9000) {
  if (url.startsWith('data:')) return net.fetch(url);
  const res = await net.fetch(url, { signal: AbortSignal.timeout(ms), credentials: 'omit' });
  if (!res.ok) throw new Error(String(res.status));
  return res;
}

/** The icons that a page says it has, the best ones first */
async function ofPage(url) {
  const res = await get(url);
  const html = (await res.text()).slice(0, 600_000);
  const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)?.slice(1).find(Boolean)?.replaceAll('&amp;', '&');
  return (html.match(/<link\b[^>]*>/gi) ?? []).flatMap((tag) => {
    const rel = attr(tag, 'rel')?.toLowerCase() ?? '';
    const href = attr(tag, 'href');
    if (!href || !/\bicon\b|apple-touch-icon/.test(rel) || rel.includes('mask')) return [];
    const size = Number.parseInt(attr(tag, 'sizes') ?? '', 10) || (rel.includes('apple') ? 180 : /\.svg/.test(href) ? 170 : 32);
    try { return [{ url: new URL(href, res.url || url).href, size }]; } catch { return []; }
  }).sort((a, b) => b.size - a.size).slice(0, 3).map((x) => x.url);
}

let w;
const open = () => {
  w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'icons' } });
  return w.loadURL('data:text/html,<meta charset=utf-8>');
};

/** Makes a tile of our size of an image. It says how large it was, or null if it is none, or empty */
async function draw(url, color) {
  const res = await get(url);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (!bytes.length || bytes.length > 3_000_000) return null;
  const text = bytes.subarray(0, 400).toString('latin1');
  const type = /<svg|<\?xml/i.test(text) ? 'image/svg+xml' : (res.headers.get('content-type') ?? 'image/png').split(';')[0];
  if (/html/.test(type)) return null;
  const part = /^#([-\d., ]+)$/.exec(new URL(url).hash)?.[1];
  const drawing = part ? Buffer.from(bytes.toString('utf8').replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height|viewBox|x|y)="[^"]*"/g, '').replace('<svg', `<svg viewBox="${part.replaceAll(',', ' ')}"`))) : bytes;
  const src = `data:${type.startsWith('image/') ? type : 'image/x-icon'};base64,${drawing.toString('base64')}`;
  return w.webContents.executeJavaScript(`new Promise((done) => {
    const img = new Image();
    setTimeout(() => done(null), 5000);
    img.onerror = () => done(null);
    img.onload = () => {
      const svg = ${type === 'image/svg+xml'};
      const real = svg ? 512 : Math.max(img.naturalWidth, img.naturalHeight);
      const [iw, ih] = [img.naturalWidth || 1, img.naturalHeight || 1];
      const S = ${SIZE};
      const canvas = (w, h = w) => { const x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return x; };
      const x = canvas(S);
      const k = S / Math.max(iw, ih);
      x.drawImage(img, (S - iw * k) / 2, (S - ih * k) / 2, iw * k, ih * k);
      const px = x.getImageData(0, 0, S, S).data;
      const at = (a, b) => px.subarray((b * S + a) * 4, (b * S + a) * 4 + 4);
      let [seen, light] = [0, 0];
      const grow = (q, i, y) => [Math.min(q[0], i), Math.min(q[1], y), Math.max(q[2], i + 1), Math.max(q[3], y + 1)];
      let [any, dark] = [[S, S, 0, 0], [S, S, 0, 0]];
      for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
        const p = at(i, y);
        if (p[3] < 40) continue;
        seen++;
        any = grow(any, i, y);
        if (Math.min(p[0], p[1], p[2]) > 225) light++;
        else dark = grow(dark, i, y);
      }
      if (seen < S * S * 0.03) return done(null);
      // A square, also with round corners, is a tile already. Anything else gets one:
      // white, or in the colour of the app when it is white itself
      const [e, m, c1, c2] = [2, S / 2, Math.round(S * 0.1), Math.round(S * 0.9)];
      const full = [[e, m], [S - 1 - e, m], [m, e], [m, S - 1 - e], [c1, c1], [c2, c1], [c1, c2], [c2, c2]].every(([i, y]) => at(i, y)[3] > 235);
      const first = at(m, m);
      let plain = full;
      for (let q = 0; q < px.length && plain; q += 4) plain = px[q + 3] < 235 || Math.abs(px[q] - first[0]) + Math.abs(px[q + 1] - first[1]) + Math.abs(px[q + 2] - first[2]) < 40;
      if (plain) return done(null);
      // A small picture on a white square is better a bit larger
      const lost = Math.min(...at(e, m).slice(0, 3)) > 250 && Math.max(dark[2] - dark[0], dark[3] - dark[1]) < S * 0.5;
      const square = full && !lost;
      const white = !full && light / seen > 0.9;
      // White around a picture is lost on a white tile, so it doesn't count for the size
      const [l, t, r, b] = white ? any : dark;
      const out = canvas(S);
      if (square) {
        const p = at(e, m);
        out.fillStyle = 'rgb(' + p[0] + ' ' + p[1] + ' ' + p[2] + ')';
        out.fillRect(0, 0, S, S);
        // What is cut out of the middle is meant to be light
        out.fillStyle = '#ffffff';
        out.fillRect(S * 0.1, S * 0.1, S * 0.8, S * 0.8);
        out.drawImage(x.canvas, 0, 0);
      } else {
        out.fillStyle = white ? ${JSON.stringify(color)} : '#ffffff';
        out.fillRect(0, 0, S, S);
        const f = (S * 0.74) / Math.max(r - l, b - t);
        // From the image itself, which may be sharper than ours
        const [ox, oy] = [(S - iw * k) / 2, (S - ih * k) / 2];
        out.drawImage(img, (S - (r + l) * f) / 2 + ox * f, (S - (b + t) * f) / 2 + oy * f, iw * k * f, ih * k * f);
      }
      const c = out.canvas;
      c.convertToBlob({ type: 'image/webp', quality: 0.86 }).then((b) => { const r = new FileReader(); r.onload = () => done({ real, wide: Math.max(iw / ih, ih / iw), data: r.result.split(',')[1] }); r.readAsDataURL(b); });
    };
    img.src = ${JSON.stringify(src)};
  })`);
}

async function one(a) {
  const file = path.join(dir, `${slug(a.name)}.webp`);
  if (from[a.name] === '') return;
  const tried = [];
  const attempt = async (url, where) => {
    const got = await draw(url, a.color).catch(() => null);
    if (got && got.wide < 1.4 && got.real >= 24) tried.push({ url, where, ...got });
    return got?.real ?? 0;
  };
  const enough = () => tried.some((t) => t.real >= 64);
  // Someone chose this one, so it is the right picture. It only gives way if it is small
  if (from[a.name]) await attempt(from[a.name], 'chosen');
  if (!enough()) for (const u of await ofPage(a.url).catch(() => [])) if (await attempt(u, 'page') >= SIZE) break;
  if (!tried.length) await attempt(new URL('/favicon.ico', a.url).href, 'favicon.ico');
  if (!enough()) await attempt(`https://www.google.com/s2/favicons?domain=${new URL(a.url).hostname}&sz=128`, 'google');
  const best = tried.sort((x, y) => Math.min(y.real, SIZE) - Math.min(x.real, SIZE))[0];
  if (!best) {
    fs.rmSync(file, { force: true });
    return console.log(`none   ${a.name}`);
  }
  fs.writeFileSync(file, Buffer.from(best.data, 'base64'));
  from[a.name] = best.url;
  console.log(`${String(best.real).padStart(4)}   ${a.name}   ${best.where}`);
}

async function all() {
  fs.mkdirSync(dir, { recursive: true });
  const todo = list.apps.filter((a) => (names.length ? names.includes(a.name) : !fs.existsSync(path.join(dir, `${slug(a.name)}.webp`))));
  let next = 0;
  await Promise.all(Array.from({ length: 16 }, async () => { while (next < todo.length) await one(todo[next++]); }));

  // The catalogue says which apps have one
  const lines = list.apps.map((a) => {
    const { icon: _, ...rest } = a;
    const has = fs.existsSync(path.join(dir, `${slug(a.name)}.webp`));
    return `    ${JSON.stringify({ ...rest, ...(has ? { icon: slug(a.name) } : {}) }).replaceAll('":', '": ').replaceAll(',"', ', "')}`;
  });
  const rest = fs.readFileSync(listFile, 'utf8');
  fs.writeFileSync(listFile, rest.replace(/("apps": \[\n)[\s\S]*?(\n {2}\])/, (_, a, b) => a + lines.join(',\n') + b));
  fs.writeFileSync(fromFile, `${JSON.stringify(Object.fromEntries(Object.entries(from).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
  app.quit();
}

// Electron is ready only after this file is read to its end, so nothing here waits for it
app.whenReady().then(open).then(all).catch((e) => { console.error(e); app.exit(1); });
