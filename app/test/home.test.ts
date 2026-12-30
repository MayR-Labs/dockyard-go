import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { dayOf, greeting, jotName, jotRest, newHome, newMe, ofDay, ownQuotes, readHome, readJots, readMe } from '../src/shared/home.ts';
import { firstState, readState } from '../src/shared/model.ts';
import { PHOTOS } from '../src/shared/photos.ts';
import { QUOTES } from '../src/shared/quotes.ts';

test('Home keeps what is good of a change', () => {
  const was = newHome();
  const h = readHome({ tasks: [{ id: '../../x', text: '  a\n b ', done: true }, { text: ' ' }, 7], aim: { text: 'ship', day: '2026-12-30' }, show: { clock: false, tasks: 'no' }, skip: -4, first: 1 }, was);
  assert.deepEqual(h.tasks.map((t) => [t.text, t.done]), [['a b', true]]);
  assert.match(h.tasks[0]!.id, /^[a-z0-9]{12}$/);
  assert.deepEqual(h.aim, { text: 'ship', day: '2026-12-30', done: false });
  assert.equal(h.show.clock, false);
  assert.equal(h.show.tasks, true);
  assert.equal(h.skip, 0);
  assert.equal(h.first, false);
  assert.deepEqual(readHome({}, h), h);
  assert.equal(readMe({ photos: 'spy', name: 'x'.repeat(99) }, newMe()).name.length, 40);
  assert.equal(readMe({ photos: 'spy' }, newMe()).photos, 'dockyard');
});

test('an older file gets a Home, and notes come back', () => {
  const s = firstState() as unknown as { profiles: { workspaces: Record<string, unknown>[] }[]; me?: unknown };
  delete s.me;
  delete s.profiles[0]!.workspaces[0]!.home;
  s.profiles[0]!.workspaces[0]!.jots = [{ id: 'abcdef123456', text: 'line one\nline two', at: 5 }, { text: '  ' }];
  const w = readState(s).profiles[0]!.workspaces[0]!;
  assert.deepEqual(w.home, newHome());
  assert.deepEqual(w.jots, [{ id: 'abcdef123456', title: '', text: 'line one\nline two', at: 5 }]);
  assert.deepEqual([jotName(w.jots[0]!), jotRest(w.jots[0]!)], ['line one', 'line two']);
  assert.deepEqual([jotName({ title: 'T', text: 'a\nb' }), jotRest({ title: 'T', text: 'a\nb' })], ['T', 'a b']);
  assert.equal(readJots([{ title: 'only a title' }]).length, 1);
  assert.equal(readMe({}, newMe()).asked, false);
  assert.deepEqual(readJots('x'), []);
});

test('every day brings another one, and it stays the whole day', () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  for (const count of [2, 12, 59]) {
    const all = ['2026-12-30', '2026-12-31', '2027-01-01'].map((d) => ofDay('work000001', d, count));
    assert.ok(all[0] !== all[1] && all[1] !== all[2] && all.every((n) => n >= 0 && n < count), String(all));
    assert.notEqual(ofDay('work000001', '2026-12-30', count, 1), all[0]);
  }
  assert.equal(ofDay('x', '2026-12-30', 0), 0);
  assert.deepEqual([3, 5, 12, 17].map(greeting), ['Still up', 'Good morning', 'Good afternoon', 'Good evening']);
});

test('own quotes, with or without a name', () => {
  assert.deepEqual(ownQuotes('Do it — Ada\n\nJust do\nSelf-made is well-made - Bola'), [['Do it', 'Ada'], ['Just do', ''], ['Self-made is well-made', 'Bola']]);
  assert.ok(QUOTES.length > 50 && QUOTES.every(([t, by]) => t && by));
});

test('every photo is there, with a name and a page', () => {
  for (const p of PHOTOS) assert.ok(fs.existsSync(new URL(`../assets/${p.src}`, import.meta.url)) && p.by && p.page.startsWith('https://commons.wikimedia.org/wiki/File:'), p.src);
});
