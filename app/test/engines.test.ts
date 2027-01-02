import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, askedOf, KNOWN, lacksEngine, MOST_ENGINES, type OwnEngine, readEngines, wayOf, waysFor, waysOf } from '../src/shared/engines.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { asRecords, flatten } from '../src/shared/sync/records.ts';
import { goalOf, isSearch, readBrowse, USUAL_BROWSE } from '../src/shared/tabs.ts';

const yt: OwnEngine = { id: 'own-abcdefgh', name: 'YouTube', word: 'yt', url: 'https://www.youtube.com/results?search_query=%s' };

test('the word after @ says where to search', () => {
  assert.equal(goalOf('@google red shoes', 'bing'), 'https://www.google.com/search?q=red%20shoes');
  assert.equal(goalOf('  @BING  red shoes', 'google'), 'https://www.bing.com/search?q=red%20shoes');
  assert.equal(goalOf('@ddg a & b = c?', 'google'), 'https://duckduckgo.com/?q=a%20%26%20b%20%3D%20c%3F');
  assert.equal(goalOf('@bing example.org', 'google'), 'https://www.bing.com/search?q=example.org', 'also of an address');
  assert.equal(goalOf('@yt $& jazz', 'google', [yt]), 'https://www.youtube.com/results?search_query=%24%26%20jazz');
  assert.equal(goalOf('@bing ', 'google'), null, 'there is nothing to look for yet');
});

test('what has no @ with an engine stays what it was', () => {
  assert.equal(goalOf('http://localhost:3000', 'google'), 'http://localhost:3000/');
  assert.equal(goalOf('localhost:3000', 'google'), 'http://localhost:3000/');
  assert.equal(goalOf('google.com:443', 'google'), 'https://google.com/');
  assert.match(goalOf('recipe: soup', 'google')!, /q=recipe%3A%20soup$/);
  assert.match(goalOf('bing: soup', 'google')!, /google.*q=bing%3A%20soup$/);
  assert.match(goalOf('@ada red shoes', 'google')!, /q=%40ada%20red%20shoes$/);
  for (const x of ['@constructor x', '@ada@example.social hello', 'ada@bing red', '@bing']) assert.equal(askedOf(x, []), null, x);
});

test('an engine of one’s own needs a name, a free word and an address with a place for the words', () => {
  assert.equal(lacksEngine(yt, []), '');
  for (const bad of [{ name: ' ' }, { word: '' }, { word: 'google' }, { word: 'G' }, { word: 'a/b' }, { word: '12' }, { url: 'https://a.example/' }, { url: 'https://%s.example/' }, { url: 'javascript:%s' }, { url: 'file:///%s' }, { url: 'https://me:pw@a.example/%s' }]) assert.ok(lacksEngine({ ...yt, ...bad }, []), JSON.stringify(bad));
  assert.ok(lacksEngine(yt, [{ ...yt, id: 'own-other123' }]), 'the word is taken');
  assert.equal(addressOf('a.example/?q={searchTerms}'), 'https://a.example/?q=%s');
  const all = readEngines([yt, { ...yt, id: 'own-again123' }, { word: 'x', url: 'javascript:%s' }, 5, { name: '', word: 'Wiki', url: 'en.wikipedia.org/w/?search=%s', id: 'google' }]);
  assert.deepEqual(all.map((x) => [x.name, x.word]), [['YouTube', 'yt'], ['wiki', 'wiki']]);
  assert.match(all[1]!.id, /^own-/);
  assert.equal(readEngines(Array.from({ length: 99 }, (_, i) => ({ ...yt, id: '', word: `w${i}x` }))).length, MOST_ENGINES);
});

test('no two engines have the same word, and one can be the usual one', () => {
  const words = waysOf([yt]).flatMap((w) => w.words);
  assert.equal(new Set(words).size, words.length);
  for (const id of KNOWN) assert.equal(wayOf(id, []).id, id);
  assert.equal(readBrowse({ engine: yt.id }, USUAL_BROWSE).engine, yt.id);
  assert.equal(wayOf(yt.id as never, [yt]).name, 'YouTube');
  assert.equal(wayOf(yt.id as never, []).name, 'Google', 'it was removed');
  assert.deepEqual(waysFor('@b', [])!.map((x) => x.id), ['bing', 'brave']);
  assert.equal(waysFor('@', [yt])!.length, KNOWN.length + 1);
  assert.deepEqual(waysFor('@you', [yt])!.map((x) => x.id), [yt.id], 'by its name too');
  assert.deepEqual([waysFor('@zzz', []), waysFor('bi', []), waysFor('@bing x', [])], [[], null, null]);
  assert.ok(!isSearch('https://www.youtube.com/results?search_query=x'), 'a site of one’s own may need its login');
});

test('they are kept, and go to the other computers', () => {
  const s = firstState();
  assert.ok(!('engines' in flatten(s, {}, { device: 'd', ownLayout: false, others: {} })['me:me']!), 'nothing is no news');
  s.me.engines = [yt];
  assert.deepEqual(readState(JSON.parse(JSON.stringify(s)))!.me.engines, [yt]);
  assert.deepEqual(asRecords(flatten(s, {}, { device: 'd', ownLayout: false, others: {} }))['me:me']!.f.engines![0], [yt]);
});
