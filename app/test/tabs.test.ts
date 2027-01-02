import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCK_AFTER, readLocks, waitAfter } from '../src/shared/lock.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { around, plain, search } from '../src/shared/search.ts';
import { goalOf, isSearch, MOST_TABS, readBrowse, readTabs, readVisits, searchFor, suggested, USUAL_BROWSE, visited } from '../src/shared/tabs.ts';
import { placeFrom } from '../src/shared/weather.ts';
import { EVERY, isDue, isLate, isOffered, KEEP, OFFER_AFTER, OFFER_AGAIN, outdated, weeklyName } from '../src/shared/weekly.ts';

const DAY = 86_400_000;

test('what is typed is an address, or words to search for', () => {
  assert.equal(goalOf('example.org/a?b=1', 'google'), 'https://example.org/a?b=1');
  assert.equal(goalOf('http://localhost:3000', 'google'), 'http://localhost:3000/');
  assert.match(goalOf('how tall is a crane', 'duckduckgo')!, /^https:\/\/duckduckgo\.com\/.*how%20tall%20is%20a%20crane$/);
  assert.match(goalOf('what is node.js?', 'google')!, /google/);
  assert.equal(goalOf('   ', 'google'), null);
  for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x']) assert.ok(!/^(javascript|file|data):/.test(goalOf(bad, 'google') ?? ''));
  assert.ok(isSearch(searchFor('a b', 'google')));
  assert.ok(!isSearch('https://mail.google.com/mail/u/0'));
});

test('tabs of a file are only read if they are pages', () => {
  const t = (id: string, url: string) => ({ id, url, name: 'A', login: 'login001', at: 1 });
  const all = readTabs({ spaceone1: [t('tabone1', 'https://a.example/'), t('tabtwo2', 'javascript:alert(1)'), t('tabsix3', 'file:///etc/passwd'), 5], spacetwo2: 'x' });
  assert.deepEqual(all.spaceone1!.map((x) => x.id), ['tabone1']);
  assert.ok(!all.spacetwo2?.length);
  assert.ok(readTabs({ spaceone1: Array.from({ length: 99 }, (_, i) => t(`tabtab${i}`, 'https://a.example/')) }).spaceone1!.length <= MOST_TABS);
  assert.deepEqual(readBrowse({ links: 'x', engine: 'constructor', days: 3 }, USUAL_BROWSE), USUAL_BROWSE);
  assert.equal(readBrowse({ days: 0 }, USUAL_BROWSE).days, 0);
});

test('pages that somebody was on are suggested, the best ones first', () => {
  const now = Date.now();
  let all = readVisits([], now);
  for (let i = 0; i < 5; i++) all = visited(all, 'https://docs.example/start', 'Start here', now - (5 - i) * 120_000);
  all = visited(all, 'https://other.example/', 'Another start', now);
  assert.equal(all.length, 2);
  assert.equal(suggested(all, 'start', now)[0]!.url, 'https://docs.example/start');
  assert.equal(suggested(all, 'nothing like it', now).length, 0);
});

test('a lock waits longer after each wrong guess, and a broken one is none', () => {
  assert.deepEqual([1, 4, 5, 6, 7, 50].map(waitAfter), [0, 0, 30, 60, 120, 3600]);
  const good = { salt: 'a'.repeat(32), hash: 'b'.repeat(64), recovery: 'c'.repeat(64), pin: true, minutes: 5, wrong: 2, until: 9 };
  assert.deepEqual(readLocks({ profile1: good, profile2: { ...good, hash: '' }, profile3: 1 }), { profile1: good });
  assert.ok(LOCK_AFTER.includes(readLocks({ profile1: { ...good, minutes: 4 } }).profile1!.minutes as never));
});

test('tabs, locks and settings of them survive being read again', () => {
  const s = firstState();
  const w = s.profiles[0]!.workspaces[0]!.id;
  s.tabs = { [w]: [{ id: 'tabone1', url: 'https://a.example/', name: 'A', login: 'login001', at: 5 }] };
  s.browse = { links: 'browser', engine: 'ecosia', days: 7, history: false, swipe: false, hover: false, pull: { look: 'band', ink: 'theme', size: 'large' }, where: 'town', town: { name: 'Jos, Nigeria', lat: 9.92, lon: 8.89 } };
  s.locks = { [s.profiles[0]!.id]: { salt: 'a'.repeat(32), hash: 'b'.repeat(64), recovery: 'c'.repeat(64), pin: false, minutes: 0, wrong: 0, until: 0 } };
  const again = readState(JSON.parse(JSON.stringify(s)))!;
  assert.deepEqual([again.tabs, again.browse, again.locks], [s.tabs, s.browse, s.locks]);
});

test('⌘K finds what is written, in this profile only', () => {
  const s = firstState();
  const p = s.profiles[0]!;
  const w = p.workspaces[0]!;
  w.jots = [{ id: 'j1', title: 'Trip', text: `${'word '.repeat(60)}the Café in Lagos has the best jollof ${'word '.repeat(60)}`, at: 5 }] as never;
  w.home.tasks = [{ id: 'k1', text: 'Book the cafe', done: false }, { id: 'k2', text: 'An article', done: false, url: 'https://cafe.example/x' }] as never;
  const at = { profile: p, contacts: [], events: [], docs: [{ id: 'd1', text: '# Menu\n\nCafé and tea', at: 7 }] as never, notes: [{ id: 'n1', app: 'a1', title: 'Ada', text: 'meet me at the cafe', at: 8 }], visits: [{ url: 'https://cafe.example/', title: 'Cafe', at: 9 }], off: [] };
  const found = search(at, 'CAFE');
  assert.deepEqual(new Set(found.map((f) => f.kind)), new Set(['jot', 'task', 'later', 'doc', 'note', 'visit']));
  const jot = found.find((f) => f.kind === 'jot')!;
  assert.match(jot.text, /^….*Café in Lagos.*…$/);
  assert.equal(jot.workspace, w.id);
  assert.deepEqual(search(at, 'jollof lagos').map((f) => f.id), ['j1']);
  assert.deepEqual(search(at, 'c'), []);
  assert.ok(!search({ ...at, off: ['jots', 'docs'] }, 'cafe').some((f) => f.kind === 'jot' || f.kind === 'doc'));
  assert.equal(plain('ÀÉß𝒳İ').length, 'ÀÉß𝒳İ'.length);
  assert.equal(around('a  b\nc', ['b']), 'a b c');
});

test('the weekly backup is due after a week, and offered after five days', () => {
  const now = 100 * DAY;
  assert.ok(isDue(0, now) && isDue(now - EVERY, now) && !isDue(now - EVERY + 1000, now) && isDue(now + 9 * DAY, now));
  const x = { on: false, sync: false, welcomed: true, since: now - OFFER_AFTER, asked: 0, never: false };
  assert.ok(isOffered(x, now));
  for (const y of [{ on: true }, { sync: true }, { welcomed: false }, { since: now - OFFER_AFTER + 1000 }, { asked: now - DAY }, { never: true }]) assert.ok(!isOffered({ ...x, ...y }, now), JSON.stringify(y));
  assert.ok(isOffered({ ...x, asked: now - OFFER_AGAIN }, now));
  assert.ok(!isLate({ on: true, bad: 'x', last: now - EVERY, from: 0 }, now) && isLate({ on: true, bad: 'x', last: now - EVERY - 3 * DAY, from: 0 }, now) && !isLate({ on: true, bad: '', last: 0, from: 0 }, now));
});

test('only old backups of this computer are deleted', () => {
  const mine = Array.from({ length: KEEP + 2 }, (_, i) => weeklyName('Ada: Mac', new Date(2026, 0, i + 1)));
  assert.equal(mine[0], 'Dockyard weekly, Ada Mac, 2026-01-01.dockyard-backup');
  const others = [weeklyName('Bo', new Date(2020, 0, 1)), 'Dockyard weekly, Ada Mac, old.dockyard-backup', 'taxes.pdf', `${mine[0]} copy`, 'Dockyard 2020-01-01.dockyard-backup'];
  assert.deepEqual(outdated([...others, ...mine.toReversed()], 'Ada: Mac'), mine.slice(0, 2));
});

test('a town can be two numbers of a map', () => {
  assert.deepEqual(placeFrom(' 6.4512, -3.39 '), { name: '6.45, -3.39', lat: 6.45, lon: -3.39 });
  for (const no of ['Lagos', '6.45', '96, 3', '6.45, 200', '1, 2, 3', '']) assert.equal(placeFrom(no), null, no);
});
