import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, cutText, isWide, notesOf, type Pic, sharedOf, tagsText, type Tags } from '../src/shared/cards.ts';

const at = 'https://www.example.com/blog/one';
const tags = (meta: Record<string, string> = {}, x: Partial<Tags> = {}): Tags => ({ titles: ['Its title'], descriptions: ['For search'], canonicals: [], meta, ...x });
const pic = (x: Partial<Pic> = {}): Pic => ({ url: 'https://example.com/a.jpg', ok: true, width: 1200, height: 630, bytes: 90_000, type: 'image/jpeg', ...x });
const good = { 'og:title': 'One', 'og:description': 'About one', 'og:image': 'https://example.com/a.jpg', 'og:image:alt': 'A lamp', 'og:url': at, 'og:site_name': 'Example', 'twitter:card': 'summary_large_image' };

test('the tags for sharing go before those of the page', () => {
  const s = sharedOf(tags({ ...good, 'og:image': '/a.jpg' }), at);
  assert.deepEqual([s.title, s.text, s.site, s.host, s.picture], ['One', 'About one', 'Example', 'example.com', 'https://www.example.com/a.jpg']);
  const n = sharedOf(tags(), at, 'red;}');
  assert.deepEqual([n.title, n.text, n.site, n.picture, n.color], ['Its title', 'For search', '', '', '']);
  assert.equal(sharedOf(tags({}, { titles: [] }), at).title, 'example.com');
});
test('it says what is missing, and the worst first', () => {
  assert.deepEqual(notesOf(tags(good), at, pic()).map((n) => n.level), ['good']);
  const bare = notesOf(tags({}, { titles: [], descriptions: [] }), at, null);
  assert.deepEqual(bare.slice(0, 3).map((n) => n.level), ['bad', 'bad', 'bad']);
  const has = (m: object, p: Pic | null, part: RegExp) => assert.ok(notesOf(tags({ ...good, ...m }), at, p).some((n) => part.test(n.title)), String(part));
  has({ 'og:image': '/a.jpg' }, pic(), /isn’t whole/);
  has({}, pic({ ok: false }), /doesn’t come/);
  has({}, pic({ width: 200, height: 200 }), /small, 200/);
  has({}, pic({ width: 1200, height: 1200 }), /1200 × 1200/);
  has({}, pic({ bytes: 900_000 }), /WhatsApp/);
  has({}, pic({ type: 'image/svg+xml' }), /SVG/);
  has({ 'twitter:card': 'large' }, pic(), /“large”/);
  has({ 'og:url': 'https://other.org/' }, pic(), /another site/);
  assert.match(notesOf(tags(good), at, pic(), 404)[0]!.title, /404/);
});
test('the tags to copy can’t break out of their quotes', () => {
  const t = tagsText({ ...sharedOf(tags(good), at), title: 'A "b" <c> & d' }, pic());
  assert.match(t, /og:title" content="A &quot;b&quot; &lt;c&gt; &amp; d"/);
  assert.match(t, /og:image:width" content="1200"/);
  assert.match(tagsText({ ...sharedOf(tags(good), at), picture: 'data:image/png;base64,AA' }, pic()), /https:\/\/example\.com\/your-picture\.jpg/);
});
test('addresses and lengths', () => {
  assert.deepEqual(['mlabs.ng/a', 'localhost:3000', 'http://a.b/', 'hello', 'two words.com', 'file:///etc/passwd', 'javascript:alert(1)'].map(addressOf), ['https://mlabs.ng/a', 'http://localhost:3000/', 'http://a.b/', '', '', '', '']);
  assert.equal(cutText('one two three', 9), 'one two…');
  assert.ok(isWide(pic()) && !isWide(pic({ width: 500, height: 500 })) && !isWide(null) && !isWide(pic({ width: 200, height: 100 })));
});
