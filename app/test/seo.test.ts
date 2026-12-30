import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowed, type Facts, type Got, readRobots, same } from '../src/shared/seo/facts.ts';
import { ease, judge, judgeSite, type Report, type Row, score, unlisted, urgent } from '../src/shared/seo/judge.ts';
import { keywords, siteKeywords } from '../src/shared/seo/keywords.ts';
import { checkSchema } from '../src/shared/seo/schema.ts';
import { asMarkdown, findingsCsv, keywordsCsv, pagesCsv } from '../src/seo/text.ts';

const URL_ = 'https://shop.example.org/solar-lamps';
const got = (x: Partial<Got> = {}): Got => ({ url: URL_, chain: [], status: 200, headers: { 'content-type': 'text/html', 'strict-transport-security': 'max-age=1', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'origin' }, text: '', bytes: 1, ms: 100, error: '', ...x });
const text = `Solar lamps for homes and schools. ${'Bright, safe and cheap to run. Charge them by day. Hang one where the children read. '.repeat(6)}Our solar lamps come with a guarantee. Solar lamps are safe for children.`;
const facts = (x: Partial<Facts> = {}): Facts => ({ url: URL_, titles: ['Solar lamps for homes and schools, Ada’s Shop'], descriptions: ['Bright solar lamps that shine for twelve hours, with a guarantee of two years. We bring them to your door all over Nigeria.'], keywords: [], robots: '', canonicals: [URL_], lang: 'en', charset: 'utf-8', viewport: 'width=device-width, initial-scale=1', refresh: '', headings: [[1, 'Solar lamps'], [2, 'Prices']], words: 140, text, first: text.slice(0, 80), links: [{ url: 'https://shop.example.org/', raw: '/', text: 'Home', rel: '', inside: true }], pictures: [{ url: 'https://shop.example.org/lamp.webp', alt: 'A solar lamp', width: true, height: true, lazy: false }], meta: { 'og:title': 'x', 'og:description': 'x', 'og:image': 'https://shop.example.org/card.png', 'og:url': URL_, 'twitter:card': 'summary_large_image' }, hreflang: [], ld: [], micro: [], icons: [], ids: [], unnamed: { fields: [], buttons: [] }, main: true, blocking: [], size: 1000, elements: 100, frames: 0, ...x });
const report = (x: Partial<Report> = {}): Report => { const page = x.page ?? facts(); return { at: 0, asked: URL_, phrase: '', signed: false, raw: got(), rawPage: page, page, seen: null, files: [], errors: [], visit: '', robots: got({ text: 'x' }), rules: readRobots(`User-agent: *\nAllow: /\nSitemap: https://shop.example.org/sitemap.xml`), maps: [{ url: 'https://shop.example.org/sitemap.xml', ok: true, kind: 'pages', urls: [URL_], why: '' }], lost: got({ status: 404 }), twin: got({ url: URL_, status: 200 }), llms: false, checked: { 'https://shop.example.org/': { status: 200, to: '', error: '' } }, canonical: null, card: { ok: true, width: 1200, height: 630, bytes: 1000, data: '' }, icon: { ok: true, data: '' }, wide: { title: 400, description: 800 }, ...x }; };
const level = (r: Report, part: string, id: string) => judge(r).find((f) => f.part === part && f.id === id)?.level;

test('robots.txt: the longest rule counts, and a crawler’s own group comes first', () => {
  const r = readRobots('User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\nDisallow:\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n# a note\nSitemap: https://a.org/s.xml\nNonsense\n');
  const ok = (who: string, p: string) => allowed(r, who, `https://a.org${p}`).ok;
  assert.deepEqual([ok('googlebot', '/'), ok('googlebot', '/private/x'), ok('googlebot', '/private/open/x'), ok('googlebot', '/a.pdf'), ok('googlebot', '/a.pdf?x=1')], [true, false, true, false, true]);
  assert.deepEqual([ok('GPTBot', '/'), ok('ccbot', '/x'), ok('ClaudeBot', '/')], [false, false, true]);
  assert.deepEqual([r.sitemaps, r.odd], [['https://a.org/s.xml'], [{ line: 12, text: 'Nonsense' }]]);
  const star = readRobots('User-agent: *\nDisallow: /a*b*c$\nDisallow: *\\/x');
  assert.deepEqual(['/abc', '/a1b2c', '/abcd', '/ac', '/abcbc'].map((x) => allowed(star, 'x', `https://a.org${x}`).ok), [false, false, true, true, false]);
  assert.ok(allowed(readRobots('Disallow: /'), 'googlebot', 'https://a.org/').ok, 'a rule for nobody');
});
test('a good page has no fault', () => {
  const all = judge(report({ phrase: 'solar lamps' }));
  assert.deepEqual(urgent(all).map((f) => f.id), ['types'], JSON.stringify(urgent(all)));
  assert.ok(score(all).all >= 95);
  assert.equal(level(report({ phrase: 'solar lamps' }), 'words', 'phrase'), 'good');
  assert.ok(all.every((f) => f.level === 'good' || f.level === 'info' || f.fix), 'everything that is wrong says what to do');
});
test('what keeps a page out of the results comes first, and takes the points', () => {
  for (const [x, id] of [[{ page: facts({ robots: 'noindex, follow' }) }, 'noindex'], [{ raw: got({ headers: { 'x-robots-tag': 'none' } }) }, 'noindex'], [{ rules: readRobots('User-agent: Googlebot\nDisallow: /solar') }, 'robots'], [{ raw: got({ status: 503 }) }, 'answer'], [{ raw: got({ status: 0, error: 'CONNECTION_REFUSED' }) }, 'answer']] as [Partial<Report>, string][]) {
    const all = judge(report(x));
    assert.deepEqual([urgent(all)[0]!.id, urgent(all)[0]!.stop, score(all).all <= 39], [id, true, true], id);
  }
});
test('faults are found where they are', () => {
  const l = (raw: string, t: string, more = {}) => ({ url: new URL(raw, URL_).href, raw, text: t, rel: '', inside: !raw.startsWith('http'), ...more });
  const page = facts({ titles: ['Home'], descriptions: [], canonicals: ['https://shop.example.org/other'], headings: [[2, 'A'], [4, 'B']], viewport: '', lang: '', meta: {}, pictures: [{ url: 'x', alt: null, width: false, height: false, lazy: false }], links: [l('/gone', 'Old'), l('/moved', 'Moved'), l('#no', 'Down'), l('/a', ''), l('/b', 'Read more'), l('javascript:void(0)', 'Menu')], unnamed: { fields: ['<input name="q">'], buttons: [] }, text: 'Lorem ipsum', words: 2 });
  const r = report({ page, rawPage: facts({ words: 0, titles: [] }), lost: got({ status: 200 }), checked: { 'https://shop.example.org/gone': { status: 404, to: '', error: '' }, 'https://shop.example.org/moved': { status: 200, to: 'https://shop.example.org/new', error: '' } }, phrase: 'water pumps', card: null, icon: { ok: false, data: '' } });
  const bad = new Set(judge(r).filter((f) => f.level === 'bad' || f.level === 'warn').map((f) => `${f.part}.${f.id}`));
  for (const x of ['found.canonical', 'found.lost', 'found.script', 'words.title', 'words.description', 'words.h1', 'words.outline', 'words.amount', 'words.lang', 'words.lorem', 'words.phrase', 'links.broken', 'links.sent', 'links.named', 'links.vague', 'links.holes', 'links.script', 'pictures.alt', 'share.og', 'share.icon', 'phone.viewport', 'phone.fields', 'data.types']) assert.ok(bad.has(x), x);
  assert.equal(judge(r).find((f) => f.id === 'broken')!.items.length, 1);
});
test('a page on your own computer isn’t asked for https', () => {
  const at = 'http://localhost:3000/';
  const all = judge(report({ raw: got({ url: at }), page: facts({ url: at, canonicals: [at] }) }));
  assert.deepEqual(all.filter((f) => f.part === 'safe').map((f) => f.id), ['home']);
  assert.equal(score(all).parts.safe, undefined);
});
test('structured data', () => {
  const ld = (o: Record<string, unknown>) => checkSchema(facts({ ld: [{ types: [], error: '', things: [o] }] }));
  assert.deepEqual(ld({ '@type': 'Product', name: 'Lamp' }).missing, ['Product “Lamp”: offers or review or aggregateRating']);
  assert.deepEqual(ld({ '@type': 'Product', name: 'Lamp', offers: {} }).missing, []);
  assert.deepEqual(ld({ '@type': ['constructor', 'Event'], name: 'Fair' }).missing, ['Event “Fair”: startDate, location']);
  assert.deepEqual(ld({ '@type': 'Organization', '@id': '#us' }).better, []);
});
test('keywords are listed, with the places that they are in', () => {
  const all = keywords(facts());
  assert.deepEqual([all[0]!.text, all[0]!.n, all[0]!.weight, all[0]!.in.join()], ['solar lamps', 3, 100, 'title,heading,address,description,start']);
  assert.ok(all.every((x) => !/^(the|and|for) | (the|and|for)$/.test(x.text)));
  assert.ok(!all.some((x) => x.text === 'solar' || x.text === 'lamps'), 'not the parts of one that is there');
  assert.ok(!all.some((x) => x.text === 'run charge'), 'not over the end of a sentence');
  const plain = (x: Partial<Facts>) => keywords(facts({ titles: [''], headings: [], descriptions: [], pictures: [], url: 'https://a.org/', ...x })).map((k) => k.text);
  assert.ok(plain({ text: 'SEO tools. Good SEO. An SEO audit. ' }).includes('seo'), 'short ones too');
  assert.deepEqual(plain({ text: 'les lampes et les lampes et les lampes', lang: 'fr' }), ['lampes']);
  assert.ok(plain({ titles: ['Water pumps'], text: 'Nothing about it here.' }).includes('water pumps'), 'what only the title names');
  assert.deepEqual(keywords(facts({ titles: [], headings: [], text: '', words: 0 })), []);
  assert.equal(level(report(), 'words', 'keywords'), 'good');
  assert.equal(level(report({ page: facts({ titles: ['Welcome'], headings: [[1, 'Hello']] }) }), 'words', 'keywords'), 'warn');
  assert.equal(level(report({ page: facts({ keywords: ['lamps', 'pumps'] }) }), 'words', 'tag'), 'info');
  assert.match(keywordsCsv(all), /"?solar lamps"?,"?3"?/);
  assert.match(asMarkdown(report(), judge(report()), null, []), /## Keywords[\s\S]*\| solar lamps \| 3 \|/);
});
test('the keywords of a site, and pages that go for the same one', () => {
  const k = (text: string, n = 3) => ({ text, n });
  const rows = [row('/a', { keys: [k('solar lamps'), k('ada')] }), row('/b', { keys: [k('solar lamps', 9)] }), row('/c', { keys: [k('pumps')] }), ...['/d', '/e', '/f', '/g', '/h'].map((x) => row(x, { keys: [k(x)] }))];
  assert.deepEqual(siteKeywords(rows)[0], { text: 'solar lamps', pages: 2, n: 12, best: 'https://a.org/b' });
  assert.deepEqual(judgeSite(rows).map((f) => [f.id, f.items.length]), [['rivals', 2]]);
  assert.deepEqual(judgeSite(rows.map((r) => ({ ...r, keys: [k('ada')] }))), [], 'the name of the site');
});
test('how hard it is to read', () => {
  assert.ok(ease('The cat sat on the mat. It was warm. The dog ran to the gate. '.repeat(12)) > 80);
  assert.ok(ease('Organisational interoperability necessitates comprehensive institutional collaboration notwithstanding administrative complications. '.repeat(14)) < 20);
  assert.ok(Number.isNaN(ease('Too short.')));
});
const row = (path: string, x: Partial<Row> = {}): Row => ({ url: `https://a.org${path}`, status: 200, to: '', title: path, description: path, h1: path, words: 300, depth: 1, into: 1, noindex: false, canonical: '', ms: 100, error: '', mapped: true, mute: 0, keys: [], ...x });
test('a whole site is compared', () => {
  const rows = [row('/', { depth: 0, into: 0 }), row('/a', { title: 'Same' }), row('/b', { title: 'Same' }), row('/c', { title: 'Same', canonical: 'https://a.org/b' }), row('/gone', { status: 404 }), row('/old', { status: 301, to: 'https://a.org/a' }), row('/lone', { into: 0, depth: 99 }), row('/x', { mapped: false, noindex: true })];
  const by = Object.fromEntries(judgeSite(rows).map((f) => [f.id, f.items.map((i) => i.url!.slice(13))]));
  assert.deepEqual(by, { broken: ['/gone'], titles: ['/a', '/b'], alone: ['/lone'], hidden: ['/x'], moved: ['/old'] });
});
test('tables and Markdown can’t be turned into something else', () => {
  const csv = pagesCsv([row('/a', { title: '=HYPERLINK("http://evil")', description: 'one, "two"\nthree' })]);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`) && csv.includes('"one, ""two""\nthree"'));
  const r = report({ page: facts({ titles: ['A [b](javascript:1) <img>'] }) });
  const md = asMarkdown(r, judge(r), [row('/')], []);
  assert.ok(md.startsWith('# SEO audit of A \\[b\\](javascript:1) \\<img\\>') && !/[^\\]<(?!https?:)/.test(md), /[^\\]<(?!https?:).{0,60}/.exec(md)?.[0]);
  assert.ok(findingsCsv(judge(r)).split('\r\n').length > 20);
  assert.ok(same('https://a.org', 'https://a.org/') && !same('https://a.org/a', 'https://a.org/a/') && !same('x', 'x'));
});
test('old signs in an address, and wishes that are for others', () => {
  assert.ok(judge(report({ asked: 'https://a.org/caf%E9', page: facts({ url: 'https://a.org/caf%E9', links: [{ ...facts().links[0]!, raw: '#caf%E9', url: 'https://a.org/caf%E9#caf%E9' }] }) })).length > 20);
  assert.deepEqual([['noindex'], ['none'], ['', 'googlebot: noindex'], ['max-image-preview:none'], ['all', 'otherbot: noindex, nofollow'], ['', 'unavailable_after: 25 Jun 2027 15:00:00 GMT, noindex']].map((x) => unlisted(...x)), [true, true, true, false, false, true]);
});
