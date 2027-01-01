import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMBLEM_COLORS, EMBLEM_GROUPS, emblemOf, EMBLEMS, findEmblems } from '../src/shared/emblems.ts';
import { firstState, readEmblem, readState } from '../src/shared/model.ts';
import { contrast } from '../src/shared/theme.ts';

const first = (q: string) => findEmblems(q)[0]?.id;

test('every icon can be drawn, kept and found by its name', () => {
  assert.ok(EMBLEMS.length > 150 && EMBLEM_GROUPS.length > 5);
  assert.equal(new Set(EMBLEMS.map((x) => x.name)).size, EMBLEMS.length, 'no two have the same name');
  for (const x of EMBLEMS) {
    assert.match(x.d, /^M[-\d. ,a-zA-Z]+$/, x.id);
    assert.deepEqual(readEmblem({ name: x.id, color: '#2563eb' }), { name: x.id, color: '#2563eb' });
    assert.ok(findEmblems(x.name).some((y) => y.id === x.id), x.name);
  }
});

test('an icon is found by what a workspace is for', () => {
  for (const [q, id] of [['Rocket', 'rocket'], ['brief', 'briefcase'], ['  CODE ', 'code']]) assert.equal(first(q!), id, q);
  for (const [q, id] of [['law', 'scale'], ['trave', 'plane'], ['gym', 'dumbbell'], ['startup', 'rocket'], ['finance', 'wallet'], ['school', 'graduation-cap'], ['wrench', 'wrench'], ['money pay', 'banknote']]) assert.ok(findEmblems(q!).some((x) => x.id === id), q);
  assert.equal(first('car'), 'car', 'the name comes before what is about it');
  assert.ok(!findEmblems('car').some((x) => x.id === 'leaf'));
  assert.deepEqual(findEmblems('zzzz'), []);
  assert.equal(findEmblems('  ').length, EMBLEMS.length);
});

test('what is drawn on a colour can be seen', () => {
  for (const [name, c] of EMBLEM_COLORS) assert.ok(Math.max(contrast(c, '#ffffff') < 2.6 ? 0 : contrast(c, '#ffffff'), contrast(c, '#ffffff') < 2.6 ? contrast(c, '#1a1d1f') : 0) >= 3, name);
});

test('a workspace keeps its icon, also one that only a newer Dockyard knows', () => {
  const s = firstState();
  assert.equal(readState(s).profiles[0]!.workspaces[0]!.emblem, null);
  for (const emblem of [{ name: 'rocket', color: '#dc2626' }, { name: 'from-next-year', color: '#dc2626' }]) {
    s.profiles[0]!.workspaces[0]!.emblem = emblem;
    assert.deepEqual(readState(structuredClone(s)).profiles[0]!.workspaces[0]!.emblem, emblem);
  }
  assert.equal(emblemOf('from-next-year'), undefined);
});
