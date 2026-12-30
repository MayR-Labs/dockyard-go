// What a page says about itself, read from its HTML. The document is one that DOMParser made: nothing in it runs or loads

export interface Got { url: string; /** Where it was asked, and each place it was sent on from */ chain: { url: string; status: number }[]; status: number; headers: Record<string, string>; text: string; bytes: number; ms: number; /** Why there was no answer */ error: string; /** A picture, to show it */ data?: string }
export interface Link { url: string; raw: string; text: string; rel: string; inside: boolean }
export interface Picture { url: string; alt: string | null; width: boolean; height: boolean; lazy: boolean }
export interface Ld { types: string[]; error: string; things: Record<string, unknown>[] }
export interface Facts {
  url: string; titles: string[]; descriptions: string[]; /** Those of the tag that is called so */ keywords: string[]; robots: string; canonicals: string[]; lang: string; charset: string; viewport: string; refresh: string;
  headings: [number, string][]; words: number; text: string; first: string; links: Link[]; pictures: Picture[]; meta: Record<string, string>; hreflang: { lang: string; url: string }[]; ld: Ld[]; micro: string[]; icons: string[]; ids: string[];
  unnamed: { fields: string[]; buttons: string[] }; main: boolean; blocking: string[]; size: number; elements: number; frames: number;
}

const clean = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
const segments = new Intl.Segmenter(undefined, { granularity: 'word' });
export const wordsOf = (text: string): string[] => { const out: string[] = []; for (const s of segments.segment(text)) if (s.isWordLike) out.push(s.segment); return out; };
export const urlOf = (raw: string, base: string): string => { try { return new URL(raw.trim(), base).href; } catch { return ''; } };
const showOf = (e: Element) => { const c = e.cloneNode(false) as Element; return c.outerHTML.replace(/<\/[^>]+>$/, '').slice(0, 160); };

/** Every thing in structured data, also those inside others */
function thingsIn(x: unknown, out: Record<string, unknown>[] = [], depth = 0): Record<string, unknown>[] {
  if (Array.isArray(x)) for (const y of x) thingsIn(y, out, depth + 1);
  else if (x && typeof x === 'object' && depth < 12 && out.length < 500) {
    const o = x as Record<string, unknown>;
    if (o['@type']) out.push(o);
    for (const [k, y] of Object.entries(o)) if (k !== '@context' && y && typeof y === 'object') thingsIn(y, out, depth + 1);
  }
  return out;
}
export const typesOf = (o: Record<string, unknown>) => [o['@type']].flat().filter((t): t is string => typeof t === 'string').map((t) => t.replace(/^https?:\/\/schema\.org\//, ''));

export function readPage(d: Document, at: string, size: number): Facts {
  const base = urlOf(d.querySelector('base[href]')?.getAttribute('href') ?? '', at) || at;
  const all = <T extends Element = Element>(q: string) => [...d.querySelectorAll<T>(q)];
  const metas = (name: string) => all('meta[name]').filter((m) => m.getAttribute('name')!.toLowerCase() === name).map((m) => clean(m.getAttribute('content')));
  const meta: Record<string, string> = {};
  for (const m of all('meta')) { const k = (m.getAttribute('property') ?? m.getAttribute('name') ?? '').toLowerCase(); if (/^(og|twitter|article|fb|al):/.test(k) && !Object.hasOwn(meta, k)) meta[k] = clean(m.getAttribute('content')); }
  const body = d.body?.cloneNode(true) as HTMLElement | undefined;
  for (const x of body?.querySelectorAll('script, style, noscript, template, svg, [hidden]') ?? []) x.remove();
  // Words of two blocks aren't one word
  for (const x of body?.querySelectorAll('p, div, li, td, th, h1, h2, h3, h4, h5, h6, br, section, article, header, footer, a, button, option') ?? []) x.after(' ');
  const text = clean(body?.textContent).slice(0, 400_000);
  const host = URL.parse(at)?.host;
  const label = (e: Element) => clean(e.getAttribute('aria-label')) || clean(e.getAttribute('title')) || (e.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((x) => (x ? clean(d.getElementById(x)?.textContent) : '')).join('') || clean(e.textContent) || [...e.querySelectorAll('img[alt], svg title, [aria-label]')].map((x) => clean(x.getAttribute('alt') ?? x.getAttribute('aria-label') ?? x.textContent)).join(' ').trim();
  const noscripts = all('noscript');
  const shown = (e: Element) => !noscripts.some((n) => n.contains(e));
  return {
    url: at, titles: all('title').filter((t) => !t.closest('svg')).map((t) => clean(t.textContent)), descriptions: metas('description'), keywords: metas('keywords').flatMap((k) => k.split(/[,;]/)).map(clean).filter(Boolean).slice(0, 200), robots: [...metas('robots'), ...metas('googlebot')].join(', ').toLowerCase(),
    canonicals: all('link[rel~="canonical" i]').map((l) => l.getAttribute('href') ?? ''), lang: clean(d.documentElement.getAttribute('lang')), charset: clean(d.querySelector('meta[charset]')?.getAttribute('charset') ?? /charset=([\w-]+)/i.exec(d.querySelector('meta[http-equiv="content-type" i]')?.getAttribute('content') ?? '')?.[1]).toLowerCase(),
    viewport: metas('viewport').at(-1) ?? '', refresh: clean(d.querySelector('meta[http-equiv="refresh" i]')?.getAttribute('content')),
    headings: all('h1, h2, h3, h4, h5, h6').filter(shown).slice(0, 1000).map((h) => [Number(h.tagName[1]), label(h)]), words: wordsOf(text).length, text, first: clean(all('main p, article p, p').map((p) => clean(p.textContent)).find((t) => t.length > 40) ?? '').slice(0, 1000),
    links: all('a[href]').filter(shown).slice(0, 5000).map((a) => { const raw = a.getAttribute('href')!; const url = urlOf(raw, base); return { url, raw: raw.slice(0, 500), text: label(a).slice(0, 200), rel: (a.getAttribute('rel') ?? '').toLowerCase(), inside: URL.parse(url)?.host === host }; }),
    pictures: all<HTMLImageElement>('img').filter(shown).slice(0, 2000).map((i) => ({ url: urlOf(i.getAttribute('src') ?? i.getAttribute('data-src') ?? '', base), alt: i.getAttribute('role') === 'presentation' || i.getAttribute('aria-hidden') === 'true' ? '' : i.getAttribute('alt'), width: i.hasAttribute('width') || /width|aspect-ratio/.test(i.getAttribute('style') ?? ''), height: i.hasAttribute('height') || /height|aspect-ratio/.test(i.getAttribute('style') ?? ''), lazy: i.getAttribute('loading') === 'lazy' })),
    meta, hreflang: all('link[rel~="alternate" i][hreflang]').map((l) => ({ lang: l.getAttribute('hreflang')!, url: l.getAttribute('href') ?? '' })),
    ld: all('script[type="application/ld+json" i]').map((s) => { try { const things = thingsIn(JSON.parse(s.textContent!)); return { types: things.flatMap(typesOf), error: '', things }; } catch (e) { return { types: [], error: (e as Error).message, things: [] }; } }),
    micro: all('[itemscope][itemtype]').map((x) => x.getAttribute('itemtype')!.split('/').pop()!), icons: all('link[rel~="icon" i], link[rel="apple-touch-icon" i]').map((l) => `${l.getAttribute('rel')!.toLowerCase()} ${urlOf(l.getAttribute('href') ?? '', base)}`), ids: all('[id], a[name]').map((x) => x.id || x.getAttribute('name')!).slice(0, 20_000),
    unnamed: {
      fields: all('input:not([type=hidden], [type=submit], [type=button], [type=reset], [type=image]), select, textarea').filter((f) => shown(f) && !f.closest('label') && !(f.id && d.querySelector(`label[for="${CSS.escape(f.id)}"]`)) && !clean(f.getAttribute('aria-label')) && !f.getAttribute('aria-labelledby') && !clean(f.getAttribute('title'))).map(showOf),
      buttons: all('button, [role="button"]').filter((b) => shown(b) && !label(b)).map(showOf),
    },
    main: Boolean(d.querySelector('main, [role="main"]')),
    blocking: all('head script[src]:not([async], [defer], [type="module"]), head link[rel="stylesheet" i]:not([media="print"])').map((x) => urlOf(x.getAttribute('src') ?? x.getAttribute('href') ?? '', base)),
    size, elements: all('*').length, frames: all('iframe').length,
  };
}

// ---------- robots.txt and sitemaps ----------

export interface Robots { groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[]; sitemaps: string[]; odd: { line: number; text: string }[] }
export function readRobots(text: string): Robots {
  const out: Robots = { groups: [], sitemaps: [], odd: [] };
  let group: Robots['groups'][number] | null = null;
  let open = false; // names one after another share their rules
  text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).slice(0, 20_000).forEach((raw, i) => {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) return;
    const [, k, v] = /^([\w-]+)\s*:\s*(.*)$/.exec(line) ?? [];
    const key = k?.toLowerCase();
    if (key === 'user-agent') { if (!open) { group = { agents: [], rules: [] }; out.groups.push(group); } group!.agents.push(v!.toLowerCase()); open = true; }
    else if (key === 'allow' || key === 'disallow') { open = false; if (!group) out.odd.push({ line: i + 1, text: raw }); else if (v) group.rules.push({ allow: key === 'allow', path: v }); }
    else if (key === 'sitemap') out.sitemaps.push(v!);
    else if (!key || !/^(crawl-delay|host|clean-param|request-rate|visit-time|noindex|content-signal|content-usage)$/.test(key)) out.odd.push({ line: i + 1, text: raw.slice(0, 200) });
    else open = false;
  });
  return out;
}
const matches = (rule: string, path: string) => {
  const end = rule.endsWith('$');
  const parts = (end ? rule.slice(0, -1) : rule).split('*');
  if (!path.startsWith(parts[0]!)) return false;
  let at = parts[0]!.length;
  for (const [i, p] of parts.slice(1).entries()) {
    if (end && i === parts.length - 2) return path.length - p.length >= at && path.endsWith(p);
    const next = path.indexOf(p, at);
    if (next < 0) return false;
    at = next + p.length;
  }
  return !end || at === path.length;
};
/** Whether a crawler may read an address: the longest rule counts, and of two the one that allows */
export function allowed(r: Robots, agent: string, url: string): { ok: boolean; rule: string } {
  const u = URL.parse(url);
  if (!u) return { ok: true, rule: '' };
  const name = agent.toLowerCase();
  const own = r.groups.filter((g) => g.agents.includes(name));
  const rules = (own.length ? own : r.groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const path = u.pathname + u.search;
  const [best] = rules.filter((x) => matches(x.path, path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return { ok: best?.allow ?? true, rule: best ? `${best.allow ? 'Allow' : 'Disallow'}: ${best.path}` : '' };
}
export function readSitemap(d: Document): { kind: 'pages' | 'maps' | 'none'; urls: string[] } {
  const kind = d.documentElement.localName === 'urlset' ? 'pages' : d.documentElement.localName === 'sitemapindex' ? 'maps' : 'none';
  return { kind, urls: kind === 'none' ? [] : [...d.documentElement.children].flatMap((x) => [...x.children].filter((y) => y.localName === 'loc').map((y) => clean(y.textContent))).slice(0, 60_000) };
}
/** Two addresses that are the same page, for people */
export const same = (a: string, b: string) => { const [x, y] = [URL.parse(a), URL.parse(b)]; return Boolean(x && y) && x!.origin === y!.origin && x!.pathname === y!.pathname && x!.search === y!.search; };
