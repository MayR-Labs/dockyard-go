// Gathers what the audit weighs. Pages come as text and are read with DOMParser, where nothing runs and nothing loads
import type { Visit } from '../main/seo.ts';
import { type Facts, type Got, allowed, readPage, readRobots, readSitemap, type Robots, same, urlOf } from '../shared/seo/facts.ts';
import { keywords } from '../shared/seo/keywords.ts';
import { type Report, type Row, unlisted } from '../shared/seo/judge.ts';

export interface Api {
  start(): Promise<{ url: string; app: string }>; get(url: string, from: string, how: 'page' | 'head' | 'picture'): Promise<Got>; visit(url: string, signed: boolean): Promise<Visit>; stop(): Promise<void>; keep(title: string, text: string): Promise<void>;
}
const page = (text: string) => new DOMParser().parseFromString(text, 'text/html');
/** What a server says that has too much to do just now */
const BUSY = [429, 502, 503, 504];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isPage = (g: Got) => g.status === 200 && (/html/i.test(g.headers['content-type'] ?? '') || /^\s*<(!doctype html|html)/i.test(g.text));
/** So many at once, in order */
export async function each<T>(all: Iterable<T>, n: number, f: (x: T) => Promise<unknown>): Promise<void> { const it = all[Symbol.iterator](); await Promise.all(Array.from({ length: n }, async () => { for (let x = it.next(); !x.done; x = it.next()) await f(x.value); })); }
const widthOf = (text: string, font: string) => { const c = document.createElement('canvas').getContext('2d')!; c.font = font; return c.measureText(text).width; };
const sizeOf = (src: string) => new Promise<[number, number]>((done) => { const i = new Image(); i.onload = () => done([i.naturalWidth, i.naturalHeight]); i.onerror = () => done([0, 0]); i.src = src; });

export async function readMaps(api: Api, origin: string, rules: Robots, most: number): Promise<Report['maps']> {
  const maps: Report['maps'] = [];
  const todo = rules.sitemaps.length ? rules.sitemaps.map((s) => urlOf(s, origin)).filter(Boolean) : [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`];
  for (const url of todo.slice(0, 5)) {
    if (!rules.sitemaps.length && maps.some((m) => m.ok)) break;
    const read = async (at: string) => {
      const g = await api.get(at, origin, 'page');
      if (g.status !== 200) return { url: at, ok: false, kind: '', urls: [], why: String(g.status || g.error) };
      if (/\.gz$/i.test(at) && !/^\s*</.test(g.text)) return { url: at, ok: true, kind: 'maps', urls: [], why: 'packed, not read' };
      const m = readSitemap(new DOMParser().parseFromString(g.text.replace(/^\s+/, ''), 'application/xml'));
      return { url: at, ok: m.kind !== 'none', kind: m.kind, urls: m.urls, why: m.kind === 'none' ? 'It isn’t a sitemap' : '' };
    };
    const one = await read(url);
    maps.push(one);
    if (one.kind === 'maps') { const parts: Report['maps'] = []; await each(one.urls.slice(0, most), 4, async (x) => { parts.push(await read(x)); }); maps.push(...parts.filter((x) => x.ok)); }
  }
  // Two guesses that aren't there are one thing to say
  return maps.some((m) => m.ok) ? maps.filter((m) => m.ok || rules.sitemaps.length) : maps.slice(0, rules.sitemaps.length || 1);
}

export async function audit(api: Api, asked: string, phrase: string, signed: boolean, say: (what: string) => void, stopped: () => boolean): Promise<Report> {
  const go = () => { if (stopped()) throw new Error('stopped'); };
  say('Asking for the page');
  const raw = await api.get(asked, asked, 'page');
  go();
  if (!raw.status && !signed) throw new Error(raw.error);
  say('Opening it as a phone does');
  let visit: Visit | null = null;
  let why = '';
  try { visit = await api.visit(signed ? asked : raw.url, signed); } catch (e) { why = (e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); }
  go();
  const rawPage = isPage(raw) ? readPage(page(raw.text), raw.url, raw.text.length) : null;
  const now = visit?.seen ? readPage(page(visit.seen.html), visit.seen.url, visit.seen.html.length) : null;
  if (!now && !rawPage) throw new Error(raw.status && raw.status < 400 ? 'There is no web page at this address' : raw.status ? `The page answers with ${raw.status}` : why || raw.error);
  const p = (now ?? rawPage) as Facts;
  const url = raw.status ? raw.url : p.url;
  const { origin, host, protocol } = new URL(url);

  say('Reading robots.txt and the sitemap');
  const bare = host.replace(/^www\./, '');
  const twinHost = host === bare ? `www.${bare}` : bare;
  const canon = p.canonicals.length === 1 ? urlOf(p.canonicals[0]!, url) : '';
  const card = p.meta['og:image'] ? urlOf(p.meta['og:image'], url) : '';
  const icons = p.icons.map((i) => i.split(' ').pop()!).filter((i) => /^(https?|data):/.test(i));
  const [robots, lost, twin, llms, canonical, picture, icon] = await Promise.all([
    api.get(`${origin}/robots.txt`, url, 'page'), api.get(`${origin}/dockyard-${Math.random().toString(36).slice(2, 10)}`, url, 'page'),
    bare.split('.').length <= 3 && !/^[\d.:[\]]+$/.test(bare) ? api.get(`${protocol}//${twinHost}/`, url, 'head') : null, api.get(`${origin}/llms.txt`, url, 'head'), canon && !same(canon, url) ? api.get(canon, url, 'head') : null,
    card ? api.get(card, url, 'picture') : null, icons[0]?.startsWith('data:') ? null : api.get(icons[0] ?? `${origin}/favicon.ico`, url, 'picture'),
  ]);
  go();
  const rules = readRobots(robots.status === 200 && !/^\s*</.test(robots.text) ? robots.text : '');
  const maps = await readMaps(api, origin, rules, 3);
  go();

  const checked: Report['checked'] = {};
  const links = [...new Set(p.links.filter((l) => /^https?:/.test(l.url)).map((l) => l.url.replace(/#.*/, '')))].filter((l) => !same(l, url));
  // Nothing is asked that could change something, such as signing out
  const some = [...links.filter((l) => URL.parse(l)?.host === host).slice(0, 120), ...links.filter((l) => URL.parse(l)?.host !== host).slice(0, 60)].filter((l) => !/(log|sign)-?_?out|delete|remove|unsubscribe/i.test(l));
  let n = 0;
  const ask = async (l: string) => {
    let g = await api.get(l, url, 'head');
    // Some servers don't know this way to ask
    if ([400, 403, 404, 405, 501].includes(g.status) || (g.error && !g.status && !/not asked|NAME_NOT_RESOLVED|stopped/.test(g.error))) g = await api.get(l, url, 'page');
    checked[l] = { status: g.status, to: g.chain.length ? g.url : '', error: g.error };
  };
  await each(some, 5, async (l) => { if (stopped()) return; await ask(l); say(`Trying links: ${++n} of ${some.length}`); });
  // So many questions at once can be too much for a server. That says nothing about the link, so it is asked again, slowly
  const busy = some.filter((l) => BUSY.includes(checked[l]?.status ?? 0));
  if (busy.length && !stopped()) { say('Trying some links again'); await pause(1500); await each(busy.slice(0, 40), 2, async (l) => { if (!stopped()) await ask(l); }); }
  go();
  const [w, h] = picture?.data ? await sizeOf(picture.data) : [0, 0];
  return {
    at: Date.now(), asked, phrase, signed, raw, rawPage, page: p, seen: visit?.seen ? { ...visit.seen, html: '' } : null, files: visit?.files ?? [], errors: visit?.errors ?? [], visit: why,
    robots, rules, maps, lost, twin, llms: llms.status === 200 && !llms.chain.length && /text\/(plain|markdown)/.test(llms.headers['content-type'] ?? ''), checked, canonical, card: picture ? { ok: Boolean(picture.data) && picture.status === 200, width: w, height: h, bytes: picture.bytes, data: picture.data ?? '' } : null,
    icon: icons[0]?.startsWith('data:') ? { ok: true, data: icons[0] } : { ok: icon?.status === 200 && Boolean(icon.data), data: icon?.data ?? '' }, wide: { title: widthOf(p.titles[0] ?? '', '20px Arial'), description: widthOf(p.descriptions[0] ?? '', '14px Arial') },
  };
}

/** Goes from page to page of one site, as robots.txt lets it, and never faster than a few at a time */
export async function crawl(api: Api, from: string, most: number, say: (n: number, all: number) => void, stopped: () => boolean): Promise<Row[]> {
  const { origin } = new URL(from);
  const tidy = (u: string) => u.replace(/#.*/, '');
  const robots = await api.get(`${origin}/robots.txt`, from, 'page');
  const rules = readRobots(robots.status === 200 && !/^\s*</.test(robots.text) ? robots.text : '');
  const mapped = new Set((await readMaps(api, origin, rules, 20)).filter((m) => m.kind === 'pages').flatMap((m) => m.urls).map(tidy));
  const depth = new Map<string, number>([[tidy(from), 0]]);
  const into = new Map<string, number>();
  const rows = new Map<string, Row>();
  const may = (u: string) => URL.parse(u)?.origin === origin && allowed(rules, 'googlebot', u).ok && !/\.(pdf|zip|png|jpe?g|gif|webp|avif|svg|mp[34]|webm|docx?|xlsx?|pptx?|csv|xml|json|rss|dmg|exe|css|js)$/i.test(new URL(u).pathname) && !/(log|sign)-?_?out|\/(cart|wp-admin|wp-json|cdn-cgi)\b|add-to-cart|delete|unsubscribe/i.test(u);
  let layer = [tidy(from)];
  let rest = [...mapped].filter((u) => may(u));
  while (rows.size < most && !stopped()) {
    // First what is linked, a step at a time. Then what only the sitemap knows
    if (!layer.length) { layer = rest.filter((u) => !depth.has(u)); rest = []; for (const u of layer) depth.set(u, 99); if (!layer.length) break; }
    const now = layer.slice(0, most - rows.size);
    const next: string[] = [];
    await each(now, 4, async (url) => {
      if (stopped()) return;
      let g = await api.get(url, from, 'page');
      if (BUSY.includes(g.status)) { await pause(1500); g = await api.get(url, from, 'page'); }
      const row: Row = { url, status: g.chain[0]?.status ?? g.status, to: g.chain.length ? g.url : '', title: '', description: '', h1: '', words: 0, depth: depth.get(url)!, into: 0, noindex: false, canonical: '', ms: g.ms, error: g.error, mapped: mapped.has(url), mute: 0, keys: [] };
      rows.set(url, row);
      let links: string[] = [];
      if (row.to) links = [tidy(g.url)];
      else if (isPage(g)) {
        const p = readPage(page(g.text), g.url, g.text.length);
        Object.assign(row, { title: p.titles[0] ?? '', description: p.descriptions[0] ?? '', h1: p.headings.find(([l]) => l === 1)?.[1] ?? '', words: p.words, noindex: unlisted(p.robots, g.headers['x-robots-tag'] ?? ''), canonical: p.canonicals[0] ? urlOf(p.canonicals[0], g.url) : '', mute: p.pictures.filter((i) => i.alt === null).length, keys: keywords(p, 8).map(({ text, n }) => ({ text, n })) });
        links = [...new Set(p.links.filter((l) => l.inside).map((l) => tidy(l.url)))];
      }
      for (const l of links) {
        if (l === url) continue;
        into.set(l, (into.get(l) ?? 0) + 1);
        if (!depth.has(l) && may(l) && depth.size < 20_000) { depth.set(l, row.to ? row.depth : row.depth === 99 ? 99 : row.depth + 1); next.push(l); }
      }
      say(rows.size, Math.min(most, depth.size + rest.length));
    });
    layer = [...layer.slice(now.length), ...next];
  }
  for (const r of rows.values()) r.into = into.get(r.url) ?? 0;
  return [...rows.values()];
}
