// What is good and what isn't, with a reason and a way to mend it. No page is touched here: it only weighs what was found
import { decoded, onTheWeb, siteOf } from '../web.ts';
import { allowed, type Facts, type Got, type Robots, same, urlOf, wordsOf } from './facts.ts';
import { type Key, type Keyword, keywords, type Place, PLACES } from './keywords.ts';
import type { Seen } from './measure.ts';
import { checkSchema } from './schema.ts';

export const PARTS = { found: 'Being found', words: 'Words', links: 'Links', pictures: 'Pictures', share: 'Sharing', data: 'Structured data', speed: 'Speed', phone: 'Phones and people', safe: 'Safety' } as const;
export type Part = keyof typeof PARTS;
export type Level = 'good' | 'warn' | 'bad' | 'info';
/** What a robots tag or header asks of search engines. In the header a name may stand before it, and then it is for that one alone */
export function wishes(text: string): string[] {
  let whose = '';
  return text.toLowerCase().split(',').flatMap((x) => {
    const m = /^\s*([\w.-]+)\s*:\s*(.*)$/.exec(x);
    if (m && !/^(max-|unavailable_after)/.test(m[1]!)) { whose = m[1]!; x = m[2]!; }
    return whose && !/^(googlebot|bingbot)$/.test(whose) ? [] : [x.trim()];
  });
}
const isNo = (x: string) => x === 'noindex' || x === 'none';
export const unlisted = (...texts: string[]): boolean => texts.flatMap(wishes).some(isNo);

export interface Item { text: string; more?: string; url?: string }
export interface Finding { id: string; part: Part; level: Level; weight: number; title: string; why: string; fix: string; items: Item[]; /** Nobody finds the page until this is mended */ stop?: boolean }
export interface FileSeen { url: string; type: string; status: number; bytes: number; headers: Record<string, string>; protocol: string; failed: string }
export interface Report {
  at: number; asked: string; phrase: string; signed: boolean;
  raw: Got; rawPage: Facts | null; page: Facts; seen: Seen | null; files: FileSeen[]; errors: string[]; visit: string;
  robots: Got | null; rules: Robots; maps: { url: string; ok: boolean; kind: string; urls: string[]; why: string }[]; lost: Got | null; twin: Got | null; llms: boolean;
  checked: Record<string, { status: number; to: string; error: string }>; canonical: Got | null; card: { ok: boolean; width: number; height: number; bytes: number; data: string } | null; icon: { ok: boolean; data: string }; wide: { title: number; description: number };
}
export const AI = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'Meta-ExternalAgent', 'CCBot', 'Bytespider'];

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
export const size = (n: number) => (n < 1000 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1000)} KB` : `${(n / 1e6).toFixed(1)} MB`);
const secs = (ms: number) => (ms < 995 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const fold = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const inside = (text: string, phrase: string) => ` ${wordsOf(fold(text)).join(' ')} `.includes(` ${wordsOf(fold(phrase)).join(' ')} `);
const EMPTY = /^(click here|here|read more|more|learn more|link|this|this page|see more|details|continue|go|view|download)$/i;
/** How easy English is to read, by Flesch: 60 is plain, below 30 is hard */
export function ease(text: string): number {
  const words = wordsOf(text).filter((w) => /[a-z]/i.test(w)).slice(0, 5000);
  const lines = Math.max(1, text.split(/[.!?]+\s/).length);
  const beats = words.reduce((n, w) => n + Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) ?? []).length), 0);
  return words.length < 100 ? NaN : Math.round(Math.max(0, Math.min(100, 206.835 - 1.015 * (words.length / Math.min(lines, words.length)) - 84.6 * (beats / words.length))));
}

export const placesOf = (k: Keyword) => k.in.map((x) => PLACES[x][0].toLowerCase()).join(', ');

export function judge(r: Report): Finding[] {
  const out: Finding[] = [];
  const add = (part: Part, id: string, weight: number, level: Level, title: string, why = '', fix = '', items: (Item | string)[] = [], stop = false) => { out.push({ id, part, level, weight, title, why, fix, items: items.slice(0, 200).map((x) => (typeof x === 'string' ? { text: x } : x)), ...(stop ? { stop } : {}) }); };
  const { page: p, seen, raw } = r;
  const url = raw.status ? raw.url : p.url;
  const web = onTheWeb(url);
  const u = new URL(url);
  const head = raw.headers;

  // ---------- being found ----------
  const ok = raw.status >= 200 && raw.status < 300;
  if (raw.error && !raw.status) add('found', 'answer', 10, 'bad', 'The page doesn’t answer a visitor without a login', `It said: ${raw.error}.`, 'Open the address in another browser, and look at the server.', [], true);
  else if (!ok) add('found', 'answer', 10, 'bad', `The page answers with ${raw.status}`, raw.status === 401 || raw.status === 403 ? 'It is only for those who are let in, so search engines see nothing. For the inside of an app that is right.' : 'Search engines drop pages that don’t answer with 200.', 'Let it answer with 200, or send people on with a 301 to where it is now.', [], true);
  else add('found', 'answer', 10, 'good', `The page answers with ${raw.status}`);
  const login = r.signed && ok && (/\b(login|sign-?in|auth)\b/i.test(u.pathname) || raw.chain.length > 0 && !same(raw.url, p.url));
  if (login) add('found', 'login', 6, 'warn', 'A visitor is sent to another page than you', 'You are signed in, and search engines never are. They see what is behind this link.', 'Check it once more as a visitor.', [{ text: raw.url, url: raw.url }]);
  if (raw.chain.length > 1) add('found', 'chain', 4, 'warn', `It takes ${raw.chain.length} jumps to reach the page`, 'Every jump costs time, and search engines give up after a few.', 'Link to the last address, and send each old one straight there.', [...raw.chain.map((c) => ({ text: c.url, more: String(c.status) })), raw.url]);
  else if (raw.chain.length === 1 && [302, 303, 307].includes(raw.chain[0]!.status)) add('found', 'chain', 2, 'warn', `The page is sent on with ${raw.chain[0]!.status}, which means “for now”`, 'Search engines may keep the old address.', 'If it moved for good, use 301 or 308.', [raw.chain[0]!.url, raw.url]);
  const tag = [...wishes(p.robots), ...wishes(head['x-robots-tag'] ?? '')].join(', ');
  const no = unlisted(tag);
  if (no) add('found', 'noindex', 10, 'bad', 'The page asks not to be found', `${unlisted(p.robots) ? 'Its robots meta tag' : 'The X-Robots-Tag header of the server'} says noindex, so search engines leave it out.`, 'Take noindex away, if people should find this page. Often it is left over from a test site.', [], true);
  else add('found', 'noindex', 8, 'good', 'Search engines may list the page');
  if (!no && /\bnofollow\b/.test(tag)) add('found', 'nofollow', 3, 'warn', 'Search engines are asked not to follow any link here', 'The pages behind them get nothing from this one.', 'Take nofollow out of the robots meta tag, or out of X-Robots-Tag.');
  if (/\bnosnippet\b|max-snippet:\s*0\b/.test(tag)) add('found', 'nosnippet', 2, 'warn', 'No text of the page may be shown in results', 'A result without words is clicked less. Answers by AI leave the page out too.', 'Take nosnippet away.');
  if (r.robots) {
    const has = r.robots.status === 200 && !/^\s*</.test(r.robots.text);
    const google = allowed(r.rules, 'googlebot', url);
    const bing = allowed(r.rules, 'bingbot', url);
    if (r.robots.status >= 500) add('found', 'robots', 6, 'bad', `robots.txt answers with ${r.robots.status}`, 'Google stops reading the whole site while that lasts.', 'Let it answer with 200, or with 404 if there is none.');
    else if (has && (!google.ok || !bing.ok)) add('found', 'robots', 10, 'bad', `robots.txt keeps ${google.ok ? 'Bing' : 'search engines'} out of this page`, `The line is “${(google.ok ? bing : google).rule}”.`, 'Take the line away, or allow this address with a longer one.', [], true);
    else if (has) add('found', 'robots', 4, r.rules.odd.length ? 'warn' : 'good', r.rules.odd.length ? 'robots.txt has lines that nobody understands' : 'robots.txt lets search engines in', r.rules.odd.length ? 'They are skipped, so they don’t do what they were meant to.' : '', r.rules.odd.length ? 'Mend them or take them away.' : '', r.rules.odd.map((o) => ({ text: o.text, more: `line ${o.line}` })));
    else add('found', 'robots', 2, 'warn', 'There is no robots.txt', 'Everything may be read, which is fine. It is also where search engines look for your sitemap.', 'Add one with “User-agent: *”, “Allow: /” and the address of your sitemap.');
    if (has) { const shut = AI.filter((a) => !allowed(r.rules, a, url).ok); add('found', 'ai', 0, 'info', shut.length ? `${many(shut.length, 'AI crawler')} can’t read the page` : 'AI crawlers may read the page', 'This decides whether assistants like ChatGPT, Claude and Perplexity can use and name it. It is for you to choose.', '', AI.map((a) => ({ text: a, more: shut.includes(a) ? 'kept out' : 'may read' }))); }
  }
  const mapped = r.maps.filter((x) => x.ok);
  if (mapped.length) {
    const inIt = mapped.some((x) => x.urls.some((y) => same(y, url)));
    const total = mapped.reduce((n, x) => n + (x.kind === 'pages' ? x.urls.length : 0), 0);
    const all = mapped.every((x) => x.kind === 'pages');
    add('found', 'sitemap', 4, inIt || !all ? 'good' : 'warn', inIt ? 'The page is in the sitemap' : all ? 'The page isn’t in the sitemap' : 'There is a sitemap', inIt ? '' : all ? 'Search engines find new pages there first.' : 'It is made of many, and not all of them were read here.', inIt || !all ? '' : 'Add it, if it should be found.', mapped.map((x) => ({ text: x.url, url: x.url, more: x.kind === 'maps' ? many(x.urls.length, 'sitemap') : many(x.urls.length, 'page') })));
    if (total && !r.rules.sitemaps.length) add('found', 'sitemap-named', 1, 'warn', 'robots.txt doesn’t name the sitemap', 'Search engines that you don’t tell yourself won’t find it.', `Add a line: “Sitemap: ${mapped[0]!.url}”.`);
  } else add('found', 'sitemap', 3, 'warn', r.maps.some((x) => x.why && x.why !== '404') ? 'The sitemap can’t be read' : 'No sitemap was found', 'It is a list of your pages, so that search engines find all of them.', 'Most systems for websites can make one. Put it at /sitemap.xml and name it in robots.txt.', r.maps.map((x) => ({ text: x.url, more: x.why })));
  const canon = [...new Set(p.canonicals.map((c) => urlOf(c, url)))];
  if (!p.canonicals.length) add('found', 'canonical', 3, 'warn', 'The page doesn’t say which address is its own', 'With ?ref=… or a slash at the end, search engines may see several pages with the same words, and choose one themselves.', `Add <link rel="canonical" href="${u.origin}${u.pathname}"> to the head.`);
  else if (canon.length > 1 || !canon[0]) add('found', 'canonical', 5, 'bad', canon[0] ? 'The page names more than one address as its own' : 'The canonical address can’t be read', 'Search engines then ignore all of them.', 'Keep exactly one.', p.canonicals);
  else if (r.canonical && (r.canonical.status >= 300 || r.canonical.status === 0 || r.canonical.chain.length)) add('found', 'canonical', 6, 'bad', 'The canonical address doesn’t work', `It ${r.canonical.chain.length ? 'is sent on to another one' : `answers with ${r.canonical.status || r.canonical.error}`}.`, 'Name an address that answers with 200.', [{ text: canon[0], url: canon[0] }]);
  else if (!same(canon[0], url)) add('found', 'canonical', 4, 'warn', 'The page says that another one is the original', 'Search engines will show that one in place of this. That is right for a copy, and wrong for a page of its own.', 'If this page stands for itself, let it name its own address.', [{ text: canon[0], url: canon[0] }]);
  else add('found', 'canonical', 4, 'good', 'The page names its own address as the original', '', '', /^https?:/.test(p.canonicals[0]!.trim()) ? [] : ['It is best written in full, with https://.']);
  if (r.lost && !r.lost.error) add('found', 'lost', 3, r.lost.status === 404 || r.lost.status === 410 ? 'good' : 'warn', r.lost.status === 404 || r.lost.status === 410 ? 'Pages that don’t exist answer with 404' : `A page that doesn’t exist answers with ${r.lost.chain[0]?.status ?? r.lost.status}`, r.lost.status >= 400 ? '' : 'Search engines then keep looking at addresses that have nothing.', r.lost.status === 404 || r.lost.status === 410 ? '' : 'Let the server say 404, also when it shows a nice page.');
  if (r.twin && web) {
    const both = r.twin.status >= 200 && r.twin.status < 300 && !same(r.twin.url, url) && siteOf(r.twin.url) === siteOf(url);
    if (r.twin.status && !r.twin.error) add('found', 'twin', 3, both ? 'warn' : 'good', both ? 'The site answers with and without www' : 'There is one address, with www or without', both ? 'To a search engine those are two sites that share the honour.' : '', both ? 'Send one on to the other with a 301.' : '', both ? [r.twin.url, url] : []);
  }
  if (r.rawPage) {
    const [a, b] = [r.rawPage.words, p.words];
    const late = b > 80 && a < b * 0.5;
    const what = [!r.rawPage.titles[0] && p.titles[0] && 'the title', !r.rawPage.descriptions[0] && p.descriptions[0] && 'the description', !r.rawPage.canonicals[0] && p.canonicals[0] && 'the canonical address', !r.rawPage.headings.some(([l]) => l === 1) && p.headings.some(([l]) => l === 1) && 'the main heading'].filter((x): x is string => Boolean(x));
    if (!r.signed) add('found', 'script', 5, late || what.length ? 'warn' : 'good', late ? `Only ${Math.round((a / Math.max(1, b)) * 100)}% of the words are there without JavaScript` : what.length ? `JavaScript adds ${what.join(', ')}` : 'The words are there without JavaScript', late || what.length ? 'Google runs scripts, but later. Other search engines, chats that show a link, and most AI crawlers don’t run them at all.' : '', late || what.length ? 'Make the page on the server, or ahead of time.' : '', what);
  }
  if (p.hreflang.length) {
    const wrong = p.hreflang.filter((h) => !/^(x-default|[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|\d{3}))?)$/i.test(h.lang) || !/^https?:/i.test(h.url) || /-uk$/i.test(h.lang));
    const self = p.hreflang.some((h) => same(urlOf(h.url, url), url));
    add('found', 'hreflang', 3, wrong.length || !self ? 'warn' : 'good', wrong.length ? 'Some languages are written in a way that isn’t understood' : self ? `The page names its ${many(p.hreflang.length, 'language')}` : 'The page leaves itself out of its list of languages', wrong.length || !self ? 'Search engines then ignore the list.' : '', wrong.length ? 'Use codes such as en, pt-BR or x-default, and whole addresses. Great Britain is en-GB.' : self ? '' : 'Every page has to name itself, and all the others.', (wrong.length ? wrong : p.hreflang).map((h) => ({ text: h.lang, more: h.url })));
  }
  if (p.refresh) add('found', 'refresh', 3, 'warn', 'The page moves on by itself', 'A meta refresh confuses people and search engines.', 'Send people on with a 301 from the server.', [p.refresh]);
  const path = decoded(u.pathname);
  const untidy = [url.length > 115 && `${url.length} letters long`, /[A-Z]/.test(path) && 'capital letters', path.includes('_') && 'underscores, where a hyphen parts words', [...u.searchParams].length > 2 && `${[...u.searchParams].length} parameters`, /\/\//.test(path) && 'two slashes in a row', /\s/.test(path) && 'spaces'].filter((x): x is string => Boolean(x));
  add('found', 'address', 1, untidy.length ? 'warn' : 'good', untidy.length ? 'The address could be simpler' : 'The address is short and clear', untidy.length ? 'People read it in the result, and copy it.' : '', untidy.length ? 'Use a few small words with hyphens. Send the old address on to the new one.' : '', untidy);
  if (r.llms) add('found', 'llms', 0, 'info', 'There is an llms.txt', 'A short guide to the site for AI. No large search engine has said that it uses one.');

  // ---------- words ----------
  const [title, description] = [p.titles[0] ?? '', p.descriptions[0] ?? ''];
  if (!title) add('words', 'title', 10, 'bad', 'The page has no title', 'It is the blue line in a result, and the most important words of the page.', 'Add a <title> that says what is here, in about 50 letters.');
  else if (p.titles.length > 1) add('words', 'title', 5, 'warn', 'The page has more than one title', 'Search engines take one of them, and it may not be yours.', 'Keep one.', p.titles);
  else { const [short, long] = [title.length < 20, r.wide.title > 600]; add('words', 'title', 8, short || long ? 'warn' : 'good', short ? 'The title is short' : long ? 'The title is cut off in results' : 'The title has a good length', short ? 'There is room for the words that people look for.' : long ? 'On a computer there is room for about 60 letters.' : '', short ? 'Say what the page is, and who it is from.' : long ? 'Put what matters first, and keep the rest short.' : '', [{ text: title, more: many(title.length, 'letter') }]); }
  if (!description) add('words', 'description', 6, 'warn', 'The page has no description', 'Search engines then pick some words of the page, and links in chats show nothing.', 'Add <meta name="description"> with one or two sentences that make people want to open it.');
  else { const [short, long] = [description.length < 70, r.wide.description > 990]; add('words', 'description', 5, p.descriptions.length > 1 || short || long ? 'warn' : 'good', p.descriptions.length > 1 ? 'The page has more than one description' : short ? 'The description is short' : long ? 'The description is cut off in results' : 'The description has a good length', short ? 'There is room for about 150 letters.' : long ? 'About 155 letters fit, and fewer on a phone.' : '', short || long ? 'Say in one or two sentences what somebody gets here.' : p.descriptions.length > 1 ? 'Keep one.' : '', [{ text: description, more: many(description.length, 'letter') }]); }
  const h1 = p.headings.filter(([l]) => l === 1);
  add('words', 'h1', 6, h1.length === 1 && h1[0]![1] ? 'good' : h1.length ? 'warn' : 'bad', !h1.length ? 'There is no main heading' : h1.length > 1 ? `There are ${h1.length} main headings` : h1[0]![1] ? 'There is one main heading' : 'The main heading is empty', h1.length === 1 && h1[0]![1] ? '' : 'It says at once what the page is about, to people, to search engines and to those who listen to it.', h1.length === 1 && h1[0]![1] ? '' : 'Have one <h1> with the words that the page is about.', h1.map(([, t]) => t || '(empty)'));
  const jumps = p.headings.flatMap(([l, t], i) => (i && l > p.headings[i - 1]![0] + 1 ? [{ text: t || '(empty)', more: `from h${p.headings[i - 1]![0]} to h${l}` }] : []));
  const bare = p.headings.filter(([, t]) => !t).length;
  if (p.headings.length > 1) add('words', 'outline', 3, jumps.length || bare ? 'warn' : 'good', jumps.length ? 'Headings skip a step' : bare ? `${many(bare, 'heading')} without words` : 'The headings are in order', jumps.length || bare ? 'They are the contents of the page, and many people move by them.' : '', jumps.length || bare ? 'Choose them by their place in the page, and not by their size.' : '', jumps);
  add('words', 'amount', 4, p.words < 100 ? 'warn' : 'good', p.words < 100 ? `There are only ${many(p.words, 'word')}` : `There are ${many(p.words, 'word')}`, p.words < 100 ? 'It is hard to be found for something that isn’t said.' : '', p.words < 100 ? 'Answer the questions that people come with. There is no number to reach.' : '');
  add('words', 'lang', 3, !p.lang ? 'warn' : /^[a-z]{2,3}(-[a-z\d]+)*$/i.test(p.lang) ? 'good' : 'warn', p.lang ? `The language is set to ${p.lang}` : 'The page doesn’t say its language', p.lang ? '' : 'It helps with translation, and with how the page is read out.', p.lang ? '' : 'Add it to the start: <html lang="en">.');
  if (/lorem ipsum|dolor sit amet/i.test(p.text)) add('words', 'lorem', 5, 'bad', 'There is placeholder text', '“Lorem ipsum” is still on the page.', 'Write what belongs there.');
  if (/^en\b/i.test(p.lang)) { const e = ease(p.text); if (!Number.isNaN(e)) add('words', 'ease', 1, e < 30 ? 'warn' : 'good', e >= 60 ? 'It is easy to read' : e >= 30 ? 'It is fairly easy to read' : 'It is hard to read', `It has ${e} of 100 points by Flesch. Plain English is 60 or more.`, e < 30 ? 'Use shorter sentences and everyday words.' : ''); }
  const keys = keywords(p, 10);
  const [key] = keys;
  if (key && p.words >= 50) {
    const lack = (['title', 'heading', 'description'] as Place[]).filter((k) => !key.in.includes(k));
    const well = key.in.includes('title') && lack.length < 2;
    add('words', 'keywords', 4, well ? 'good' : 'warn', `Its strongest keyword is “${key.text}”`, well ? '' : `It isn’t in the ${lack.map((k) => PLACES[k][0].toLowerCase()).join(', nor in the ')}. Those say most about what the page is for.`, well ? '' : 'If that is what people should find it for, say it there. If it isn’t, say more about what is.', keys.map((k) => ({ text: k.text, more: `${many(k.n, 'time')}${k.in.length ? `, ${placesOf(k)}` : ''}` })));
  }
  if (p.keywords.length) add('words', 'tag', 0, 'info', `It has a keywords tag, with ${many(p.keywords.length, 'keyword')}`, 'Google doesn’t read that tag. What counts is what the page itself says.', '', p.keywords.map((k) => ({ text: k, more: inside(p.text, k) ? 'also in the text' : 'not in the text' })));
  if (r.phrase) {
    const where: [string, boolean][] = [['Title', inside(title, r.phrase)], ['Description', inside(description, r.phrase)], ['Main heading', h1.some(([, t]) => inside(t, r.phrase))], ['Another heading', p.headings.some(([l, t]) => l > 1 && inside(t, r.phrase))], ['First paragraph', inside(p.first, r.phrase)], ['Address', inside(path.replace(/[-_/]+/g, ' '), r.phrase)], ['What a picture shows', p.pictures.some((i) => i.alt && inside(i.alt, r.phrase))]];
    const n = where.filter(([, x]) => x).length;
    const times = ` ${wordsOf(fold(p.text)).join(' ')} `.split(` ${wordsOf(fold(r.phrase)).join(' ')} `).length - 1;
    const much = (times * wordsOf(r.phrase).length) / Math.max(1, p.words) > 0.05 && times > 6;
    add('words', 'phrase', 8, much ? 'warn' : where[0]![1] && n >= 4 ? 'good' : n >= 2 ? 'warn' : 'bad', much ? `“${r.phrase}” is said very often` : times ? `“${r.phrase}” is in ${n} of ${where.length} places that matter` : `“${r.phrase}” isn’t on the page`, much ? 'It reads as if it were written for a machine, and search engines see that too.' : n < 4 || !where[0]![1] ? 'Search engines also understand other words for the same thing, but these places say what the page is about.' : '', much ? 'Say it in other ways.' : n < 4 || !where[0]![1] ? 'Begin with the title and the main heading.' : '', [...where.map(([t, x]) => ({ text: t, more: x ? 'yes' : 'no' })), { text: 'In the text', more: many(times, 'time') }]);
  }

  // ---------- links ----------
  const go = p.links.filter((l) => /^https?:/.test(l.url));
  const inner = go.filter((l) => l.inside);
  add('links', 'inner', 4, inner.length ? 'good' : 'warn', inner.length ? `${many(inner.length, 'link')} to your own pages, and ${go.length - inner.length} to others` : 'There are no links to other pages of the site', inner.length ? '' : 'People and search engines go on from here by them.', inner.length ? '' : 'Link to pages that fit.');
  const state = (l: { url: string }) => r.checked[l.url.replace(/#.*/, '')];
  const busy = (l: { url: string }) => [429, 503].includes(state(l)?.status ?? 0);
  const broken = go.filter((l) => { const c = state(l); return c && !busy(l) && (c.status === 404 || c.status === 410 || c.status >= 500 || (c.error && c.error !== 'not asked' && c.error !== 'stopped' && !c.status)); });
  const asked = go.filter((l) => { const c = state(l); return c && !busy(l) && c.error !== 'not asked' && c.error !== 'stopped'; }).length;
  const show = (l: { url: string; text: string }) => ({ text: l.text || '(no words)', url: l.url });
  if (asked) add('links', 'broken', 8, broken.length ? 'bad' : 'good', broken.length ? `${many(broken.length, 'link')} ${broken.length === 1 ? 'leads' : 'lead'} nowhere` : `All ${asked} links that were tried work`, broken.length ? 'People turn back, and search engines trust the page less.' : '', broken.length ? 'Mend them or take them away.' : '', broken.map((l) => ({ ...show(l), more: state(l)!.status ? String(state(l)!.status) : state(l)!.error })));
  const full = go.filter(busy);
  if (full.length) add('links', 'busy', 0, 'info', `${many(full.length, 'link')} couldn’t be tried`, 'The server said twice that it has too much to do. That happens when many pages are asked for at once.', 'Check again later.', full.map((l) => ({ ...show(l), more: String(state(l)!.status) })));
  const sent = inner.filter((l) => state(l)?.to && !same(state(l)!.to, l.url));
  if (sent.length) add('links', 'sent', 2, 'warn', `${many(sent.length, 'link')} to your own pages ${sent.length === 1 ? 'is' : 'are'} sent on`, 'It costs a moment each time.', 'Link to where they lead.', sent.map((l) => ({ ...show(l), more: `→ ${state(l)!.to}` })));
  const mute = p.links.filter((l) => !l.text && !/^(javascript|data):/i.test(l.raw));
  if (p.links.length) add('links', 'named', 4, mute.length ? 'warn' : 'good', mute.length ? `${many(mute.length, 'link')} without words` : 'Every link has words', mute.length ? 'Nobody who listens to the page knows where they lead, and neither do search engines.' : '', mute.length ? 'Write words in them, or describe the picture in them with alt.' : '', mute.map((l) => ({ text: l.raw, url: l.url })));
  const vague = p.links.filter((l) => EMPTY.test(l.text));
  if (vague.length) add('links', 'vague', 2, 'warn', `${many(vague.length, 'link')} only ${vague.length === 1 ? 'says' : 'say'} “${vague[0]!.text}”`, 'The words of a link tell what is behind it.', 'Say where it leads: “Prices for schools” in place of “Read more”.', vague.map(show));
  const holes = p.links.filter((l) => /^#./.test(l.raw) && !/^#(top|:~:.*)$/i.test(l.raw) && !p.ids.includes(l.raw.slice(1)) && !p.ids.includes(decoded(l.raw.slice(1))) && !/^#[!/]/.test(l.raw));
  if (holes.length) add('links', 'holes', 2, 'warn', `${many(holes.length, 'link')} to a place on this page that isn’t there`, '', 'Give the place that name with id="…".', holes.map((l) => ({ text: l.text || l.raw, more: l.raw })));
  const dead = p.links.filter((l) => /^javascript:/i.test(l.raw) || l.raw === '#');
  if (dead.length) add('links', 'script', 2, 'warn', `${many(dead.length, 'link')} ${dead.length === 1 ? 'is' : 'are'} really a button`, 'Search engines can’t follow them, and nobody can open them in a new tab.', 'Use <button> for what does something, and a real address for what leads somewhere.', dead.map((l) => ({ text: l.text || l.raw, more: l.raw.slice(0, 80) })));
  const shy = inner.filter((l) => /\bnofollow\b/.test(l.rel));
  if (shy.length) add('links', 'shy', 1, 'warn', `${many(shy.length, 'link')} to your own pages ${shy.length === 1 ? 'has' : 'have'} nofollow`, 'You tell search engines not to trust your own pages.', 'Take nofollow away.', shy.map(show));
  if (u.protocol === 'https:') { const old = p.links.filter((l) => /^http:/.test(l.url) && onTheWeb(l.url)); if (old.length) add('links', 'http', 1, 'warn', `${many(old.length, 'link')} ${old.length === 1 ? 'goes' : 'go'} to http://`, 'Anyone on the way can read and change those pages.', 'Use https:// where it works.', old.map(show)); }

  // ---------- pictures ----------
  if (!p.pictures.length) add('pictures', 'none', 0, 'info', 'There are no pictures in the page', 'Pictures that are only in the styles aren’t looked at.');
  else {
    const none = p.pictures.filter((i) => i.alt === null);
    add('pictures', 'alt', 6, none.length ? (none.length > p.pictures.length / 2 ? 'bad' : 'warn') : 'good', none.length ? `${none.length} of ${many(p.pictures.length, 'picture')} ${none.length === 1 ? 'isn’t' : 'aren’t'} described` : 'Every picture is described', none.length ? 'Words in alt are read out, are shown when a picture is missing, and let it be found.' : '', none.length ? 'Say in alt what it shows. If it is only for looks, write alt="".' : '', none.map((i) => ({ text: i.url.split('/').pop()?.slice(0, 80) || i.url, url: i.url })));
    const jump = p.pictures.filter((i) => !i.width || !i.height);
    if (seen && seen.shift > 0.02 && jump.length) add('pictures', 'room', 3, 'warn', `${many(jump.length, 'picture')} without a size`, 'The page can’t keep room for them, so it jumps while it loads.', 'Add width and height to <img>.', jump.map((i) => ({ text: i.url.split('/').pop()?.slice(0, 80) || i.url, url: i.url })));
  }
  const weight = new Map(r.files.map((f) => [f.url, f]));
  if (seen) {
    const gone = seen.pictures.filter((i) => i.broken);
    if (gone.length) add('pictures', 'broken', 6, 'bad', `${many(gone.length, 'picture')} can’t be shown`, '', 'Mend the address, or take it away.', gone.map((i) => ({ text: i.url, url: i.url })));
    const big = seen.pictures.filter((i) => i.shown[0] > 0 && i.natural[0] > i.shown[0] * 3 && (weight.get(i.url)?.bytes ?? 0) > 60_000);
    if (big.length) add('pictures', 'big', 4, 'warn', `${many(big.length, 'picture')} ${big.length === 1 ? 'is' : 'are'} much larger than shown`, 'A phone loads all of it and throws most of it away.', 'Offer several sizes with srcset.', big.map((i) => ({ text: i.url.split('/').pop()!.slice(0, 80), url: i.url, more: `${i.natural.join(' × ')}, shown at ${i.shown.join(' × ')}, ${size(weight.get(i.url)!.bytes)}` })));
    const lead = p.pictures.find((i) => i.lazy && seen.big?.url && same(i.url, seen.big.url));
    if (lead) add('pictures', 'lead', 3, 'warn', 'The largest picture at the top waits until it is asked for', 'loading="lazy" makes the first view slower.', 'Take it off this picture, and give it fetchpriority="high".', [{ text: lead.url, url: lead.url }]);
  }
  const heavy = r.files.filter((f) => f.type === 'Image' && f.bytes > 250_000);
  if (r.files.some((f) => f.type === 'Image')) add('pictures', 'heavy', 4, heavy.length ? 'warn' : 'good', heavy.length ? `${many(heavy.length, 'picture')} ${heavy.length === 1 ? 'is' : 'are'} heavy` : 'No picture is heavy', '', heavy.length ? 'Save them as WebP or AVIF, and not larger than they are shown.' : '', heavy.map((f) => ({ text: f.url.split('/').pop()!.slice(0, 80), url: f.url, more: size(f.bytes) })));

  // ---------- sharing ----------
  const m = p.meta;
  const lacking = ['og:title', 'og:description', 'og:image', 'og:url'].filter((k) => !m[k]);
  add('share', 'og', 5, lacking.length > 2 ? 'bad' : lacking.length ? 'warn' : 'good', lacking.length ? `A shared link lacks ${lacking.join(', ')}` : 'A shared link has a title, words and a picture', lacking.length ? 'WhatsApp, LinkedIn, Facebook, Slack and others make a card of it when somebody shares the page.' : '', lacking.length ? `Add them to the head: ${lacking.map((k) => `<meta property="${k}" content="…">`).join(' ')}` : '');
  if (m['og:image']) {
    const c = r.card;
    if (!/^https?:/.test(m['og:image'])) add('share', 'card', 4, 'bad', 'The address of the picture isn’t whole', 'Most apps don’t show it then.', 'Begin it with https://.', [m['og:image']]);
    else if (c) add('share', 'card', 4, !c.ok ? 'bad' : c.width && (c.width < 600 || c.bytes > 5_000_000 || Math.abs(c.width / c.height - 1.91) > 0.35) ? 'warn' : 'good', !c.ok ? 'The picture of the card can’t be opened' : c.width < 600 && c.width ? 'The picture of the card is small' : c.bytes > 5_000_000 ? 'The picture of the card is too heavy' : c.width && Math.abs(c.width / c.height - 1.91) > 0.35 ? 'The picture of the card is cut off at some places' : 'The picture of the card fits', '', !c.ok ? 'Look at its address.' : 'The best size is 1200 × 630, below 5 MB.', [{ text: m['og:image'], url: m['og:image'], more: c.width ? `${c.width} × ${c.height}, ${size(c.bytes)}` : '' }]);
  }
  add('share', 'twitter', 1, m['twitter:card'] ? 'good' : 'warn', m['twitter:card'] ? `On X it is a card of the kind ${m['twitter:card']}` : 'X shows only a small card', '', m['twitter:card'] ? '' : 'Add <meta name="twitter:card" content="summary_large_image">.');
  add('share', 'icon', 2, r.icon.ok ? 'good' : 'warn', r.icon.ok ? 'The site has an icon' : 'The site has no icon that works', r.icon.ok ? '' : 'It is in the results of Google, in tabs and in bookmarks.', r.icon.ok ? '' : 'Add one of at least 48 × 48, with <link rel="icon">.');

  // ---------- structured data ----------
  const s = checkSchema(p);
  const wrong = p.ld.filter((x) => x.error);
  if (wrong.length) add('data', 'broken', 6, 'bad', `${many(wrong.length, 'block')} of structured data can’t be read`, 'Search engines skip all of it.', 'Mend the JSON. Often it is a comma too many, or quotes in a text.', wrong.map((x) => x.error));
  if (s.types.length) {
    add('data', 'types', 4, 'good', `It tells search engines about: ${s.types.slice(0, 8).join(', ')}${s.types.length > 8 ? ' and more' : ''}`);
    add('data', 'needs', 5, s.missing.length ? 'warn' : 'good', s.missing.length ? 'Some of it lacks what Google asks for' : 'It has all that Google asks for', s.missing.length ? 'Then there are no stars, prices or dates in the result.' : '', s.missing.length ? 'Add what is missing, if it is on the page too.' : '', s.missing);
    if (s.better.length) add('data', 'better', 0, 'info', 'It could say more', 'None of this has to be there.', '', s.better);
    for (const n of s.notes) add('data', 'note', 0, 'info', n);
  } else if (!wrong.length) add('data', 'types', 3, 'warn', 'There is no structured data', 'With it, a result can show stars, prices, dates, or the way to the page.', 'Add JSON-LD from schema.org for what the page is: a product, an article, a shop, an event. A home page can say Organization and WebSite.');

  // ---------- speed ----------
  const doc = r.files.find((f) => f.type === 'Document');
  if (seen) {
    const rate = (id: string, w: number, v: number, good: number, poor: number, said: string, fix: string, items: (Item | string)[] = []) => add('speed', id, w, v <= good ? 'good' : v <= poor ? 'warn' : 'bad', said, v <= good ? '' : `Good is ${good < 10 ? good : secs(good)} or less.`, v <= good ? '' : fix, items);
    if (seen.big) rate('lcp', 8, seen.big.ms, 2500, 4000, `The largest part is there after ${secs(seen.big.ms)}`, 'Load the picture or the words at the top first, and let scripts wait.', [{ text: seen.big.what || seen.big.url, ...(seen.big.url ? { url: seen.big.url } : {}) }]);
    rate('cls', 6, Math.round(seen.shift * 1000) / 1000, 0.1, 0.25, seen.shift < 0.005 ? 'Nothing jumps while it loads' : `Things jump while it loads: ${seen.shift.toFixed(2)}`, 'Keep room for pictures, ads and whatever comes later.');
    rate('ttfb', 4, seen.first, 800, 1800, `The server answers after ${secs(seen.first)}`, 'Keep finished pages in a cache, near the people who read them.');
    rate('busy', 5, seen.busy, 200, 600, seen.busy < 50 ? 'The page answers at once' : seen.busy <= 200 ? `The page answers almost at once, after ${secs(seen.busy)}` : `The page is too busy to answer for ${secs(seen.busy)}`, 'Send less JavaScript, and load what isn’t needed at first later.');
  }
  if (r.files.length) {
    const total = r.files.reduce((n, f) => n + f.bytes, 0);
    const kinds = Object.entries(Object.groupBy(r.files, (f) => f.type)).map(([t, l]) => ({ t, n: l!.length, b: l!.reduce((n, f) => n + f.bytes, 0) })).sort((a, b) => b.b - a.b);
    add('speed', 'weight', 4, total > 4_000_000 ? 'bad' : total > 2_000_000 ? 'warn' : 'good', `It loads ${size(total)} in ${many(r.files.length, 'file')}`, total > 2_000_000 ? 'On a slow or paid connection that is a long wait.' : '', total > 2_000_000 ? 'Begin with the kind that weighs most.' : '', kinds.map((k) => ({ text: k.t === 'Script' ? 'Scripts' : k.t === 'Image' ? 'Pictures' : k.t === 'Stylesheet' ? 'Styles' : k.t === 'Font' ? 'Fonts' : k.t === 'Document' ? 'Pages' : k.t === 'XHR' || k.t === 'Fetch' ? 'Data' : k.t, more: `${size(k.b)} in ${many(k.n, 'file')}` })));
    const texts = r.files.filter((f) => /text|javascript|json|xml|svg/.test(f.headers['content-type'] ?? '') && f.bytes > 5000 && f.status === 200);
    const plain = texts.filter((f) => !f.headers['content-encoding']);
    if (texts.length) add('speed', 'packed', 4, plain.length ? 'warn' : 'good', plain.length ? `${many(plain.length, 'file')} ${plain.length === 1 ? 'isn’t' : 'aren’t'} packed` : 'Texts are packed on their way', plain.length ? 'Packed, text is about a quarter of the size.' : '', plain.length ? 'Turn on Brotli or gzip at the server.' : '', plain.map((f) => ({ text: f.url, url: f.url, more: size(f.bytes) })));
    const own = r.files.filter((f) => ['Script', 'Stylesheet', 'Font', 'Image'].includes(f.type) && f.status === 200 && siteOf(f.url) === siteOf(url));
    const brief = own.filter((f) => { const c = f.headers['cache-control'] ?? ''; return !/immutable/.test(c) && Number(/max-age=(\d+)/.exec(c)?.[1] ?? 0) < 86_400 && !f.headers.expires; });
    if (own.length) add('speed', 'cache', 2, brief.length > own.length / 3 ? 'warn' : 'good', brief.length > own.length / 3 ? `${many(brief.length, 'file')} ${brief.length === 1 ? 'is' : 'are'} loaded again on every visit` : 'Files are kept for the next visit', '', brief.length > own.length / 3 ? 'Send Cache-Control with a long max-age for files whose name changes when they do.' : '', brief.length > own.length / 3 ? brief.map((f) => ({ text: f.url, url: f.url, more: f.headers['cache-control'] ?? 'no Cache-Control' })) : []);
    if (doc?.protocol && web) add('speed', 'h2', 1, /^(h2|h3)/.test(doc.protocol) ? 'good' : 'warn', /^(h2|h3)/.test(doc.protocol) ? `It comes over ${doc.protocol.startsWith('h3') ? 'HTTP/3' : 'HTTP/2'}` : 'It comes over HTTP/1.1', '', /^(h2|h3)/.test(doc.protocol) ? '' : 'HTTP/2 brings many files at once. Most servers have it, and only wait to be told.');
    const fail = r.files.filter((f) => f.status >= 400 || (f.failed && !/BLOCKED_BY_CLIENT/.test(f.failed)));
    if (fail.length) add('speed', 'failed', 3, 'warn', `${many(fail.length, 'file')} of the page ${fail.length === 1 ? 'doesn’t' : 'don’t'} come`, '', 'Mend or take away what asks for them.', fail.map((f) => ({ text: f.url, url: f.url, more: f.status ? String(f.status) : f.failed.replace(/^net::/, '') })));
    const others = Object.entries(Object.groupBy(r.files.filter((f) => /^https?:/.test(f.url) && siteOf(f.url) !== siteOf(url)), (f) => siteOf(f.url))).map(([k, l]) => ({ text: k, more: `${size(l!.reduce((n, f) => n + f.bytes, 0))} in ${many(l!.length, 'file')}` }));
    if (others.length) add('speed', 'others', 0, 'info', `It loads files of ${many(others.length, 'other site')}`, 'Each one costs time, and learns who reads the page.', '', others);
  }
  if (p.blocking.length) add('speed', 'blocking', 2, p.blocking.length > 6 ? 'warn' : 'good', `${many(p.blocking.length, 'file')} ${p.blocking.length === 1 ? 'has' : 'have'} to come before anything is shown`, '', p.blocking.length > 6 ? 'Give scripts defer, and put styles together.' : '', p.blocking.map((x) => ({ text: x, url: x })));
  add('speed', 'elements', 1, p.elements > 3000 ? 'warn' : 'good', `It is made of ${many(p.elements, 'element')}`, p.elements > 3000 ? 'Phones become slow with so many.' : '', p.elements > 3000 ? 'Show long lists in parts.' : '');
  if (r.errors.length) add('speed', 'errors', 2, 'warn', `${many(r.errors.length, 'mistake')} in the scripts of the page`, 'Something may not work.', 'Look at them in the inspector of the developer mode.', r.errors);

  // ---------- phones and people ----------
  const device = /width\s*=\s*device-width/i.test(p.viewport);
  add('phone', 'viewport', 8, device ? 'good' : 'bad', device ? 'The page fits itself to the screen' : 'The page isn’t made for phones', device ? '' : 'A phone shows it very small. Google looks at the phone’s view first.', device ? '' : 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0*)?\b/i.test(p.viewport)) add('phone', 'zoom', 3, 'warn', 'Nobody can make the page larger', 'People who see badly need that.', 'Take user-scalable and maximum-scale out of the viewport.');
  if (seen) {
    if (device) add('phone', 'wide', 5, seen.wide > seen.view + 4 ? 'warn' : 'good', seen.wide > seen.view + 4 ? `On a phone the page is ${seen.wide - seen.view} points too wide` : 'Nothing sticks out on a phone', seen.wide > seen.view + 4 ? 'It has to be moved from side to side.' : '', seen.wide > seen.view + 4 ? 'Look for a table, a picture or a long word without a limit.' : '');
    add('phone', 'small', 3, seen.small > 0.3 ? 'warn' : 'good', seen.small > 0.3 ? `${Math.round(seen.small * 100)}% of the text is smaller than 12 points` : 'The text is large enough', '', seen.small > 0.3 ? 'Use 16 for what is read.' : '');
    add('phone', 'taps', 3, seen.taps.length > 3 ? 'warn' : 'good', seen.taps.length > 3 ? `${many(seen.taps.length, 'button or link', 'buttons and links')} are hard to hit with a finger` : 'Buttons and links are easy to hit', '', seen.taps.length > 3 ? 'Make them at least 24 × 24, and better 44 × 44.' : '', seen.taps.length > 3 ? seen.taps : []);
  }
  const { fields, buttons } = p.unnamed;
  if (fields.length) add('phone', 'fields', 3, 'warn', `${many(fields.length, 'field')} without a name`, 'Who listens to the page doesn’t know what to write there. Passwords and addresses aren’t filled in by themselves.', 'Give each a <label>.', fields);
  if (buttons.length) add('phone', 'buttons', 3, 'warn', `${many(buttons.length, 'button')} without a name`, 'Buttons with only a drawing are silent.', 'Add aria-label="…".', buttons);
  if (!fields.length && !buttons.length) add('phone', 'names', 3, 'good', 'Buttons and fields have names');
  add('phone', 'main', 1, p.main ? 'good' : 'warn', p.main ? 'The main part is marked' : 'The main part isn’t marked', '', p.main ? '' : 'Put what the page is about in <main>, so that people can go straight there.');

  // ---------- safety ----------
  if (!web) add('safe', 'home', 0, 'info', 'This page is on your own computer or network', 'So https, and what a server on the web should send, aren’t judged.');
  else {
    add('safe', 'https', 8, u.protocol === 'https:' ? 'good' : 'bad', u.protocol === 'https:' ? 'The way to the page is locked' : 'The page comes over http://', u.protocol === 'https:' ? '' : 'Browsers call it “Not secure”, and Google prefers https.', u.protocol === 'https:' ? '' : 'Certificates are free from Let’s Encrypt, and most hosts set them up for you.');
    if (u.protocol === 'https:') {
      const loose = r.files.filter((f) => /^http:/.test(f.url));
      if (loose.length) add('safe', 'mixed', 4, 'warn', `${many(loose.length, 'file')} ${loose.length === 1 ? 'comes' : 'come'} over http://`, 'Browsers refuse many of them.', 'Load them over https://.', loose.map((f) => ({ text: f.url, url: f.url })));
      if (ok) add('safe', 'hsts', 2, head['strict-transport-security'] ? 'good' : 'warn', head['strict-transport-security'] ? 'Browsers are told to always use https' : 'Browsers aren’t told to always use https', '', head['strict-transport-security'] ? '' : 'Send Strict-Transport-Security: max-age=31536000.');
    }
    if (ok) {
      const csp = `${head['content-security-policy'] ?? ''}`;
      const lack = [!csp && 'Content-Security-Policy: which scripts may run', head['x-content-type-options'] !== 'nosniff' && 'X-Content-Type-Options: nosniff', !head['x-frame-options'] && !/frame-ancestors/.test(csp) && 'frame-ancestors or X-Frame-Options: who may show the page inside theirs', !head['referrer-policy'] && 'Referrer-Policy: what other sites learn'].filter((x): x is string => Boolean(x));
      add('safe', 'headers', 2, lack.length > 1 ? 'warn' : 'good', lack.length > 1 ? `${lack.length} headers that keep people safe are missing` : 'The headers that keep people safe are there', lack.length > 1 ? 'They hardly change the place in the results. They do protect whoever visits.' : '', lack.length > 1 ? 'Add them at the server, one at a time.' : '', lack);
      const tells = [head.server, head['x-powered-by']].filter((x) => x && /\d+\.\d+/.test(x)) as string[];
      if (tells.length) add('safe', 'tells', 1, 'warn', 'The server says which version it is', 'That helps those who look for old ones.', 'Turn it off.', tells);
    }
  }
  return out;
}

/** From 0 to 100, for each part and for all. A page that can’t be found has no good score, however fast it is */
export function score(all: Finding[]): { all: number; parts: Partial<Record<Part, number>> } {
  const of = (l: Finding[]) => { const w = l.reduce((n, f) => n + (f.level === 'info' ? 0 : f.weight), 0); return w ? Math.round((l.reduce((n, f) => n + f.weight * (f.level === 'good' ? 1 : f.level === 'warn' ? 0.45 : 0), 0) / w) * 100) : NaN; };
  const parts = Object.fromEntries((Object.keys(PARTS) as Part[]).map((k) => [k, of(all.filter((f) => f.part === k))]).filter(([, n]) => !Number.isNaN(n)));
  const n = of(all);
  return { all: all.some((f) => f.stop) ? Math.min(39, n) : n || 0, parts };
}
export const RANK: Record<Level, number> = { bad: 0, warn: 1, info: 2, good: 3 };
/** What to do first: what matters most, and is worst */
export const urgent = (all: Finding[]) => all.filter((f) => f.level === 'bad' || f.level === 'warn').sort((a, b) => Number(b.stop ?? false) - Number(a.stop ?? false) || b.weight * (b.level === 'bad' ? 2 : 1) - a.weight * (a.level === 'bad' ? 2 : 1));

export interface Row { url: string; status: number; to: string; title: string; description: string; h1: string; words: number; depth: number; into: number; noindex: boolean; canonical: string; ms: number; error: string; mapped: boolean; mute: number; keys: Key[] }
/** The site as a whole */
export function judgeSite(rows: Row[]): Finding[] {
  const out: Finding[] = [];
  const good = rows.filter((r) => r.status === 200 && !r.to);
  const open = good.filter((r) => !r.noindex && (!r.canonical || same(r.canonical, r.url)));
  const say = (id: string, part: Part, level: Level, weight: number, rows_: Row[], title: string, why: string, fix: string, more: (r: Row) => string = () => '') => { if (rows_.length) out.push({ id, part, level, weight, title, why, fix, items: rows_.slice(0, 200).map((r) => ({ text: r.title || r.url, url: r.url, more: more(r) })) }); };
  const twice = (k: 'title' | 'description') => Object.values(Object.groupBy(open.filter((r) => r[k]), (r) => r[k])).filter((l) => l!.length > 1).flatMap((l) => l!);
  const pages = (n: number) => many(n, 'page');
  const bad = rows.filter((r) => r.status >= 400 || (r.error && !r.status));
  say('broken', 'links', 'bad', 8, bad, `${pages(bad.length)} ${bad.length === 1 ? 'doesn’t' : 'don’t'} open`, 'Links on the site or its sitemap lead there.', 'Mend the links, or send the address on.', (r) => (r.status ? String(r.status) : r.error));
  const moved = rows.filter((r) => r.to);
  say('moved', 'links', 'warn', 2, moved, `${pages(moved.length)} ${moved.length === 1 ? 'is' : 'are'} sent on`, 'Links on the site still use the old address.', 'Link to the new one.', (r) => `→ ${r.to}`);
  const hidden = good.filter((r) => r.noindex);
  say('hidden', 'found', 'warn', 3, hidden, `${pages(hidden.length)} ${hidden.length === 1 ? 'asks' : 'ask'} not to be found`, '', 'Check that you want that.');
  const nameless = open.filter((r) => !r.title);
  say('title', 'words', 'bad', 8, nameless, `${pages(nameless.length)} without a title`, '', 'Give each its own.');
  const t = twice('title');
  say('titles', 'words', 'warn', 5, t, `${pages(t.length)} share a title with another`, 'Search engines and people can’t tell them apart.', 'Say in each what only that page has.', (r) => r.url);
  const blank = open.filter((r) => !r.description);
  say('description', 'words', 'warn', 4, blank, `${pages(blank.length)} without a description`, '', 'Write one or two sentences for each, and begin with the pages that matter most.');
  const d = twice('description');
  say('descriptions', 'words', 'warn', 3, d, `${pages(d.length)} share a description with another`, '', 'Write one for each.', (r) => r.description.slice(0, 80));
  const headless = open.filter((r) => !r.h1);
  say('h1', 'words', 'warn', 4, headless, `${pages(headless.length)} without a main heading`, '', 'Add an <h1>.');
  const thin = open.filter((r) => r.words < 100);
  say('thin', 'words', 'warn', 3, thin, `${pages(thin.length)} with fewer than 100 words`, 'Unless JavaScript adds more, there is little to find.', 'Say more, or put them together.', (r) => many(r.words, 'word'));
  // What is strongest on many pages is the name of the site, and nobody competes for that
  const rivals = Object.values(Object.groupBy(open.filter((r) => r.keys[0]), (r) => r.keys[0]!.text)).filter((l) => l!.length > 1 && l!.length <= Math.max(2, open.length / 4)).flatMap((l) => l!);
  say('rivals', 'words', 'info', 0, rivals, `${pages(rivals.length)} share their strongest keyword with another`, 'A search engine may not know which of them to show.', 'If they are about the same, put them together, or say in each what only that one has.', (r) => r.keys[0]!.text);
  const mapped = rows.some((r) => r.mapped);
  const alone = open.filter((r) => !r.into && r.depth !== 0);
  say('alone', 'links', 'warn', 4, alone, `${pages(alone.length)} that no other page links to`, 'They are only in the sitemap. What nobody links to seems unimportant.', 'Link to them from pages that fit.');
  const missing = mapped ? open.filter((r) => !r.mapped) : [];
  say('unmapped', 'found', 'warn', 2, missing, `${pages(missing.length)} missing from the sitemap`, '', 'Add them.');
  const deep = open.filter((r) => r.depth > 3 && r.depth < 99);
  say('deep', 'links', 'warn', 2, deep, `${pages(deep.length)} more than three clicks away`, 'The further from the start, the less they are looked at.', 'Link to them from higher up.', (r) => `${r.depth} clicks`);
  const slow = good.filter((r) => r.ms > 1800);
  say('slow', 'speed', 'warn', 3, slow, `${pages(slow.length)} for which the server needs long`, '', 'Good is less than 0.8 seconds.', (r) => secs(r.ms));
  const mute = open.filter((r) => r.mute);
  say('alt', 'pictures', 'warn', 2, mute, `${pages(mute.length)} with pictures that aren’t described`, '', 'Say in alt what they show.', (r) => many(r.mute, 'picture'));
  return out.sort((a, b) => RANK[a.level] - RANK[b.level] || b.weight - a.weight);
}
