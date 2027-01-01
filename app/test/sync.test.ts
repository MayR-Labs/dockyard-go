import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addApp, addIdentity, defaultLook, firstState, mainLogin, moveApp, newProfile, newWorkspace, placeWorkspace, readState, removeApp, removeIdentity, removeProfile, removeWorkspace, type Saved } from '../src/shared/model.ts';
import { between, words } from '../src/shared/sync/order.ts';
import { bothTexts, Clock, followed, type Rec, worthKeeping } from '../src/shared/sync/records.ts';
import { type Kept, newKept, readKept, Replica } from '../src/shared/sync/replica.ts';
import { Box, newKey, newRecovery, readRecovery, tells, unwrap, unwrapRecovery, wrap, wrapRecovery, WrongKey } from '../src/main/sync/crypto.ts';

/** A database, as far as the computers see it */
class Shelf {
  seq = 0;
  rows = new Map<string, { rec: Rec; rev: number; seq: number }>();
  since(n: number) { return [...this.rows].filter(([, r]) => r.seq > n).map(([key, r]) => ({ key, ...structuredClone(r) })); }
  put(all: { key: string; rec: Rec; rev: number }[]): boolean {
    if (all.some((x) => (this.rows.get(x.key)?.rev ?? 0) !== x.rev)) return false;
    this.seq++;
    for (const x of all) this.rows.set(x.key, { rec: structuredClone(x.rec), rev: x.rev + 1, seq: this.seq });
    return true;
  }
}
class Computer {
  state: Saved;
  r: Replica;
  constructor(state: Saved, name: string, now?: () => number) { this.state = state; this.r = new Replica(newKept(name), now); }
  pull(s: Shelf) { for (const x of s.since(this.r.kept.cursor)) this.r.receive(x.key, x.rec, x.rev); this.r.kept.cursor = s.seq; }
  sync(s: Shelf) {
    for (let i = 0; i < 9; i++) {
      this.r.collect(this.state);
      this.pull(s);
      this.r.collect(this.state);
      this.state = this.r.apply(this.state);
      this.r.collect(this.state);
      const out = this.r.outgoing();
      if (!out.length) return;
      if (s.put(out)) this.r.sent(out);
    }
    assert.equal(this.r.waiting, 0, 'it never came to rest');
  }
  join(s: Shelf, how: 'joined' | 'replaced') { this.pull(s); this.state = this.r[how](this.state); this.sync(s); }
}
const plain = (s: Saved) => ({ profiles: s.profiles.map((p) => ({ id: p.id, name: p.name, look: p.look, art: p.art, identities: p.identities, workspaces: p.workspaces.map((w) => ({ id: w.id, name: w.name, identity: w.identity, apps: w.apps.map(({ zoom: _, ...a }) => a), home: w.home, jots: w.jots })) })), mine: s.mine, me: s.me, off: s.off, pomodoro: s.pomodoro, days: s.days });
const usual = (): Saved => {
  const s = firstState();
  const [p] = s.profiles;
  addApp(p!, p!.workspaces[0]!, { name: 'Mail', url: 'https://mail.example/', color: '#112233' });
  addApp(p!, p!.workspaces[0]!, { name: 'Chat', url: 'https://chat.example/', color: '#112233' });
  p!.workspaces[0]!.jots = [{ id: 'notenote1', title: 'Plan', text: 'one', at: 1 }];
  p!.workspaces[0]!.home.tasks = [{ id: 'tasktask1', text: 'Buy rope', done: false }];
  return s;
};
/** Two computers that have the same */
const pair = () => {
  let t = 1_800_000_000_000;
  const now = () => ++t;
  const [s, a, b] = [new Shelf(), new Computer(usual(), 'Desk', now), new Computer(firstState(), 'Laptop', now)];
  a.sync(s);
  b.join(s, 'replaced');
  return { s, a, b, first: (c: Computer) => c.state.profiles[0]!.workspaces[0]!, both: () => { a.sync(s); b.sync(s); a.sync(s); assert.deepEqual(plain(a.state), plain(b.state)); } };
};

test('words for an order: always room between, and few change', () => {
  let [a, b] = [between(null, null), between(null, null)].sort() as [string, string];
  if (a === b) b = between(a, null);
  for (let i = 0; i < 300; i++) { const m = between(a, b); assert.ok(a < m && m < b, `${a} ${m} ${b}`); if (i % 2) a = m; else b = m; }
  let first = between(null, null);
  for (let i = 0; i < 200; i++) { const x = between(null, first); assert.ok(x < first); first = x; }
  let last = '';
  for (let i = 0; i < 300; i++) { const x = between(last || null, null); assert.ok(x > last); last = x; }
  assert.ok(last.length < 24, `a list that grows keeps short words: ${last}`);
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const w = words(ids, () => undefined);
  assert.deepEqual([...w].sort(), w);
  const by = new Map(ids.map((x, i) => [x, w[i]!]));
  const moved = words(['e', 'a', 'b', 'c', 'd'], (x) => by.get(x));
  assert.deepEqual(moved.slice(1), w.slice(0, 4), 'only the one that was moved gets another');
  assert.ok(moved[0]! < moved[1]!);
  assert.equal(new Set(words(['a', 'b'], () => 'V')).size, 2, 'two that have the same word');
});

test('moments go up, also when the clock of the computer goes back', () => {
  let t = 1000;
  const a = new Clock('aaaaaa', '', () => t);
  const one = a.next();
  t = 10;
  const two = a.next();
  assert.ok(two > one);
  const b = new Clock('bbbbbb', '', () => 5);
  b.heard(two);
  assert.ok(b.next() > two, 'a change that was made after another counts after it');
});

test('a second computer gets everything, and keeps what is its own', () => {
  const { a, b, first, both } = pair();
  assert.deepEqual(plain(a.state), plain(b.state));
  first(a).ratio = 70;
  a.state.profiles[0]!.bounds = { x: 1, y: 2, width: 800, height: 600 };
  first(a).apps[0]!.zoom = 2;
  first(a).open = first(a).apps[1]!.id;
  both();
  assert.equal(first(b).ratio, 50);
  assert.equal(b.state.profiles[0]!.bounds, undefined);
  assert.equal(first(b).apps[0]!.zoom, 0);
  assert.notEqual(first(b).open, first(a).open);
  assert.equal(first(a).apps[0]!.zoom, 2, 'and a sync doesn’t change that');
});

test('two computers change different things of the same app, and both stay', () => {
  const { a, b, first, both } = pair();
  first(a).apps[0]!.name = 'Post';
  first(b).apps[0]!.label = 'billing';
  first(b).home.tasks.push({ id: 'tasktask2', text: 'Call Ada', done: false });
  first(a).home.tasks[0]!.done = true;
  both();
  assert.deepEqual([first(a).apps[0]!.name, first(a).apps[0]!.label], ['Post', 'billing']);
  assert.deepEqual(first(a).home.tasks.map((t) => [t.text, t.done]), [['Buy rope', true], ['Call Ada', false]]);
});

test('the later change of the same thing wins', () => {
  const { a, b, first, both } = pair();
  first(b).name = 'From the laptop';
  b.r.collect(b.state);
  first(a).name = 'From the desk, later';
  both();
  assert.equal(first(b).name, 'From the desk, later');
});

test('a note that was written on at both ends stays twice, once', () => {
  const { a, b, first, both } = pair();
  first(a).jots[0]!.text = 'one, and two';
  first(b).jots[0]!.text = 'one, and three';
  both();
  both();
  assert.deepEqual(first(a).jots.map((j) => j.text).sort(), ['one, and three', 'one, and two']);
  assert.match(first(a).jots.map((j) => j.title).join(), /Plan \((Laptop|other version)\)/);
});

test('a note is not lost when one deletes it while the other writes on it', () => {
  for (const who of ['a', 'b'] as const) {
    const x = pair();
    const [deletes, writes] = who === 'a' ? [x.a, x.b] : [x.b, x.a];
    x.first(writes).jots[0]!.text = 'much more';
    writes.r.collect(writes.state);
    x.first(deletes).jots = [];
    x.both();
    assert.deepEqual(x.first(x.a).jots.map((j) => j.text), ['much more']);
  }
});

test('what is deleted stays deleted, also on a computer that was away', () => {
  const { a, b, first, both } = pair();
  removeApp(a.state, first(a).apps[0]!.id);
  first(a).home.tasks = [];
  first(b).name = 'Changed meanwhile';
  both();
  assert.deepEqual(first(b).apps.map((x) => x.name), ['Chat']);
  assert.equal(first(b).home.tasks.length, 0);
  assert.equal(first(a).name, 'Changed meanwhile');
});

test('an app that goes to a workspace which is deleted elsewhere finds a place', () => {
  const { a, b, first, both } = pair();
  a.state.profiles[0]!.workspaces.push(newWorkspace('Talk'));
  both();
  const talk = b.state.profiles[0]!.workspaces[1]!.id;
  moveApp(b.state.profiles[0]!, first(b).apps[0]!.id, talk);
  removeWorkspace(a.state, a.state.profiles[0]!, talk);
  both();
  assert.equal(a.state.profiles[0]!.workspaces.length, 1);
  assert.deepEqual(first(a).apps.map((x) => x.name).sort(), ['Chat', 'Mail']);
});

test('both delete a workspace, and the profile still has one', () => {
  const { a, b, both } = pair();
  a.state.profiles[0]!.workspaces.push(newWorkspace('Talk'));
  both();
  const p = (c: Computer) => c.state.profiles[0]!;
  removeWorkspace(a.state, p(a), p(a).workspaces[0]!.id);
  removeWorkspace(b.state, p(b), p(b).workspaces[1]!.id);
  both();
  assert.equal(p(a).workspaces.length, 1);
  p(a).workspaces[0]!.name = 'Again';
  both();
  assert.equal(p(b).workspaces[0]!.name, 'Again');
});

test('a computer can keep its own layout, and still has the colours', () => {
  const { a, b, s } = pair();
  b.r.kept.ownLayout = true;
  b.r.collect(b.state);
  a.state.profiles[0]!.look = { ...a.state.profiles[0]!.look, list: 'right', color: 'plum' };
  a.sync(s);
  b.sync(s);
  assert.deepEqual([b.state.profiles[0]!.look.list, b.state.profiles[0]!.look.color], [defaultLook().list, 'plum']);
  b.state.profiles[0]!.look.list = 'bottom';
  b.sync(s);
  a.sync(s);
  assert.equal(a.state.profiles[0]!.look.list, 'right');
});

test('minutes of focus of both computers are added up, once', () => {
  const { a, b, both } = pair();
  a.state.days = { '2026-12-30': 25 };
  b.state.days = { '2026-12-30': 50, '2026-12-29': 10 };
  both();
  both();
  assert.deepEqual(a.state.days, { '2026-12-29': 10, '2026-12-30': 75 });
  a.state.days['2026-12-30']! += 25;
  both();
  assert.equal(b.state.days['2026-12-30'], 100);
});

test('a Dockyard that had something joins, and nothing of either is lost', () => {
  const s = new Shelf();
  const a = new Computer(usual(), 'Desk');
  a.sync(s);
  const own = usual();
  own.profiles[0]!.workspaces[0]!.jots = [{ id: 'notenote9', title: 'Mine', text: 'x', at: 1 }];
  own.profiles.push(newProfile('Empty'), { ...newProfile('Studio'), workspaces: [{ ...newWorkspace('Film'), jots: [{ id: 'notenote8', title: 'Cut', text: 'x', at: 1 }] }] });
  own.days = { '2026-12-01': 5 };
  own.me.name = 'Laptop name';
  const client = addIdentity(own.profiles[0]!, 'Client');
  own.profiles[0]!.workspaces[0]!.apps[1]!.login = client.id;
  a.state.me.name = 'Ada';
  a.sync(s);
  const b = new Computer(readState(own), 'Laptop');
  assert.ok(worthKeeping(b.state) && !worthKeeping(firstState()));
  b.join(s, 'joined');
  a.sync(s);
  assert.deepEqual(plain(a.state), plain(b.state));
  assert.deepEqual(a.state.profiles.map((p) => [p.name, p.workspaces.map((w) => w.name)]), [['Personal', ['Main', 'Main, Laptop']], ['Studio', ['Film']]]);
  assert.equal(b.state.me.name, 'Ada');
  assert.equal(a.state.days['2026-12-01'], 5);
  const [one] = a.state.profiles;
  assert.deepEqual([one!.identities, one!.workspaces[1]!.apps.map((x) => x.login)], [[client], [mainLogin(one!.id), client.id]], 'its main identity goes on as the one that is there');
});

/** Reads all that is in the database, as somebody does who knocks at the door */
const door = (s: Shelf) => { const c = new Computer(firstState(), 'Laptop'); c.pull(s); return c.r.kept; };
test('a computer that was disconnected for a while and comes back brings what was done on it', () => {
  const { s, a, b, first, both } = pair();
  a.state.days = { '2026-12-30': 25 };
  b.state.days = { '2026-12-30': 25 };
  both();
  const before = JSON.stringify(b.r.kept);
  first(b).jots[0]!.text = 'one, laptop';
  first(b).home.tasks[0]!.text = 'Buy more rope';
  const [gone] = first(b).apps.splice(0, 1);
  addApp(b.state.profiles[0]!, first(b), { name: 'Maps', url: 'https://maps.example/', color: '#112233' });
  b.state.days['2026-12-30']! += 5;
  first(a).jots[0]!.text = 'one, desk';
  first(a).name = 'Renamed';
  a.state.days['2026-12-30']! += 10;
  a.sync(s);
  const known = new Replica(readKept(JSON.parse(before)));
  known.rejoined(b.state, door(s));
  b.r = known;
  b.state = known.apply(b.state);
  both();
  assert.deepEqual(first(a).jots.map((j) => j.text).sort(), ['one, desk', 'one, laptop']);
  assert.equal(first(a).home.tasks[0]!.text, 'Buy more rope');
  assert.equal(first(b).name, 'Renamed');
  assert.ok(first(b).apps.some((x) => x.id === gone!.id) && first(a).apps.some((x) => x.name === 'Maps'), 'nothing is deleted because of that');
  assert.deepEqual([a.state.days, b.state.days], [{ '2026-12-30': 65 }, { '2026-12-30': 65 }], 'and no minute counts twice');
});
test('the other text of a note is in sight at once, also where one’s own counts', () => {
  const { s, a, b, first } = pair();
  first(a).jots[0]!.text = 'one, desk';
  a.sync(s);
  first(b).jots[0]!.text = 'one, laptop';
  b.r.collect(b.state);
  assert.ok(s.since(b.r.kept.cursor).map((x) => b.r.receive(x.key, x.rec, x.rev)).some(Boolean), 'there is something to show');
});
test('without knowing what was there before, no text is lost, and no minute counts twice', () => {
  const { s, a, b, first, both } = pair();
  a.state.days = { '2026-12-30': 25 };
  both();
  first(b).jots[0]!.text = 'one, laptop';
  first(b).home.tasks[0]!.text = 'Buy more rope';
  b.r = new Replica(door(s));
  b.state = b.r.joined(b.state, true);
  both();
  assert.deepEqual(first(a).jots.map((j) => j.text).sort(), ['one', 'one, laptop']);
  assert.deepEqual(first(a).home.tasks.map((x) => x.text).sort(), ['Buy more rope', 'Buy rope']);
  assert.deepEqual(a.state.days, { '2026-12-30': 25 });
});
test('after the database was put back, what it lost comes from the computers', () => {
  const { s, a, b, first, both } = pair();
  const old = structuredClone([...s.rows]);
  first(a).name = 'Later';
  first(b).jots.push({ id: 'notenote2', title: 'New', text: 'two', at: 2 });
  both();
  s.rows = new Map(old);
  first(a).jots[0]!.text = 'three';
  for (const c of [a, b]) {
    c.r.collect(c.state);
    c.r.whole();
    c.pull(s);
    c.r.missing();
    c.sync(s);
  }
  both();
  assert.deepEqual([first(b).name, first(b).jots.map((j) => j.text).sort()], ['Later', ['three', 'two']]);
  assert.equal(s.rows.size, Object.keys(a.r.kept.records).length);
});

test('an old file that was put back deletes nothing', () => {
  const { a, b, first, both, s } = pair();
  const old = structuredClone(a.state);
  first(a).home.tasks.push({ id: 'tasktask7', text: 'New', done: false });
  removeApp(a.state, first(a).apps[0]!.id);
  both();
  a.state = a.r.recovered(old);
  a.sync(s);
  b.sync(s);
  assert.deepEqual(first(b).home.tasks.map((t) => t.text), ['Buy rope', 'New']);
  assert.deepEqual(first(b).apps.map((x) => x.name), ['Chat']);
});

test('what this Dockyard has no room for, or doesn’t know, stays in the database', () => {
  const { a, b, first, both, s } = pair();
  const key = `workspace:${first(a).id}`;
  const row = s.rows.get(key)!;
  s.put([{ key, rec: { f: { ...row.rec.f, hologram: [true, row.rec.f.name![1]] } }, rev: row.rev }, { key: 'orb:fromlater', rec: { f: { spin: [1, row.rec.f.name![1]] } }, rev: 0 }]);
  first(a).home.tasks = Array.from({ length: 290 }, (_, i) => ({ id: `taska${i}xx`, text: `a${i}`, done: false }));
  first(b).home.tasks = Array.from({ length: 290 }, (_, i) => ({ id: `taskb${i}xx`, text: `b${i}`, done: false }));
  both();
  assert.equal(first(a).home.tasks.length, 300);
  first(a).name = 'Another';
  both();
  assert.equal([...s.rows].filter(([k, r]) => k.startsWith('task:') && !r.rec.gone).length, 580, 'none was deleted');
  assert.deepEqual(s.rows.get(key)!.rec.f.hologram?.[0], true);
  assert.ok(!s.rows.get('orb:fromlater')!.rec.gone);
});

test('whatever three computers do, in any order, they end with the same', () => {
  let seed = 7;
  const chance = (n: number) => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return Math.floor((seed / 2_147_483_648) * n); };
  let t = 1_800_000_000_000;
  for (let round = 0; round < 40; round++) {
    const s = new Shelf();
    // Their clocks don't agree
    const all = ['Desk', 'Laptop', 'Studio'].map((n, i) => new Computer(i ? firstState() : usual(), n, () => (t += 3) + i * 90_000));
    all[0]!.sync(s);
    all[1]!.join(s, 'replaced');
    all[2]!.join(s, 'joined');
    let made = 0;
    for (let step = 0; step < 60; step++) {
      const c = all[chance(3)]!;
      const p = c.state.profiles[chance(c.state.profiles.length)]!;
      const w = p.workspaces[chance(p.workspaces.length)]!;
      const app = w.apps[chance(w.apps.length)];
      const jot = w.jots[chance(w.jots.length)];
      const n = `${round}x${++made}`.padStart(8, 'q');
      [
        () => addApp(p, w, { name: n, url: `https://${n}.example/`, color: '#445566' }),
        () => app && removeApp(c.state, app.id),
        () => app && moveApp(p, app.id, p.workspaces[chance(p.workspaces.length)]!.id, chance(3)),
        () => p.workspaces.push(newWorkspace(n)),
        () => removeWorkspace(c.state, p, w.id),
        () => placeWorkspace(p, w.id, chance(p.workspaces.length)),
        () => c.state.profiles.push(newProfile(n)),
        () => chance(3) === 0 && removeProfile(c.state, p.id),
        () => w.jots.push({ id: `note${n}`, title: n, text: n, at: 1 }),
        () => { if (jot) jot.text += ` ${n}`; },
        () => { if (jot) w.jots = w.jots.filter((x) => x !== jot); },
        () => { p.look = { ...p.look, icon: 20 + chance(40) }; },
        () => w.home.tasks.unshift({ id: `task${n}`, text: n, done: false }),
        () => c.sync(s), () => c.sync(s), () => c.sync(s), () => c.pull(s),
        () => { c.r = new Replica(readKept(JSON.parse(JSON.stringify(c.r.kept)) as Kept), () => (t += 3)); }, // it is started again
      ][chance(18)]!();
    }
    for (let i = 0; i < 3; i++) for (const c of all) c.sync(s);
    assert.deepEqual(plain(all[0]!.state), plain(all[1]!.state), `round ${round}`);
    assert.deepEqual(plain(all[1]!.state), plain(all[2]!.state), `round ${round}`);
    const before = s.seq;
    for (const c of all) c.sync(s);
    assert.equal(s.seq, before, 'and then it is quiet');
  }
});

test('what a newer Dockyard has there, and this one doesn’t know, stays as it was', () => {
  const { s, a, b, first, both } = pair();
  const t = '1800000001000-0-newone';
  s.put([{ key: 'secret:abc', rec: { f: { x: ['locked', t] } }, rev: 0 }]);
  const key = `app:${first(a).apps[0]!.id}`;
  const app = s.rows.get(key)!;
  s.put([{ key, rec: { ...app.rec, f: { ...app.rec.f, shiny: [true, t] } }, rev: app.rev }]);
  both();
  // It works on, is started again, and changes the very thing that has more to it
  a.r = new Replica(readKept(JSON.parse(JSON.stringify(a.r.kept))));
  a.state = readState(JSON.parse(JSON.stringify(a.state)))!;
  first(a).apps[0]!.name = 'Post';
  first(b).name = 'Other';
  both();
  a.state = a.r.recovered(a.state);
  both();
  assert.deepEqual(s.rows.get('secret:abc')!.rec, { f: { x: ['locked', t] } });
  assert.deepEqual([s.rows.get(key)!.rec.f.shiny![0], s.rows.get(key)!.rec.f.name![0]], [true, 'Post']);
});
test('when a task is due goes along, and is gone on both when somebody takes it away', () => {
  const { a, b, s, first, both } = pair();
  const put = (c: Computer, x: object) => { const w = first(c); w.home.tasks = [{ id: 'taskrent', text: 'Rent', done: false, ...x }]; };
  put(a, { due: '2027-01-31T09:00', rep: 'month 31', through: true });
  both();
  assert.deepEqual(first(b).home.tasks, [{ id: 'taskrent', text: 'Rent', done: false, due: '2027-01-31T09:00', rep: 'month 31', through: true }]);
  put(b, { due: '2027-02-28T09:00', rep: 'month 31' });
  both();
  assert.deepEqual(first(a).home.tasks, [{ id: 'taskrent', text: 'Rent', done: false, due: '2027-02-28T09:00', rep: 'month 31' }]);
  put(a, {});
  both();
  assert.deepEqual(first(b).home.tasks, [{ id: 'taskrent', text: 'Rent', done: false }]);
  assert.equal(s.rows.get('task:taskrent')!.rec.f.due![0], null, 'written down as gone');
});
test('the CSS of an app goes along, and is gone on both when somebody empties it', () => {
  const { a, b, s, first, both } = pair();
  both();
  const app = (c: Computer) => first(c).apps[0]!;
  assert.ok(!('css' in s.rows.get(`app:${app(a).id}`)!.rec.f), 'nothing is written of an app without any');
  Object.assign(app(a), { css: 'body { color: red; }', cssOff: true });
  both();
  assert.deepEqual([app(b).css, app(b).cssOff], ['body { color: red; }', true]);
  delete app(b).css;
  delete app(b).cssOff;
  both();
  assert.ok(!('css' in app(a)) && !('cssOff' in app(a)));
});
test('a window that has an old list doesn’t undo what came in', () => {
  const x = (id: string, text = id) => ({ id, text });
  const seen = [x('a'), x('b'), x('c')];
  assert.deepEqual(followed(seen, [x('a', 'A!'), x('c')], [x('a'), x('new'), x('b', 'other'), x('c', 'see')]), [x('a', 'A!'), x('new'), x('c', 'see')]);
  assert.deepEqual(followed(seen, [x('a'), x('b', 'mine'), x('c')], [x('a')]), [x('a'), x('b', 'mine')], 'deleted elsewhere, but written on here');
  assert.deepEqual(followed(undefined, seen, []), seen);
  const jot = (text: string) => ({ id: 'notenote1', title: 'Plan', text, at: 1 });
  const two = followed([jot('one')], [jot('one, here')], [jot('one, there')], bothTexts);
  assert.deepEqual(two.map((j) => [j.title, j.text]), [['Plan', 'one, here'], ['Plan (other version)', 'one, there']]);
  assert.notEqual(two[0]!.id, two[1]!.id);
  assert.deepEqual(followed([jot('one')], [{ ...jot('one'), title: 'Better' }], [jot('one, there')], bothTexts).length, 1, 'only the title is another one here');
});

test('only the password, or the recovery key, opens the key', async () => {
  const cheap = { name: 'scrypt', N: 2 ** 15, r: 8, p: 1 } as const;
  const key = newKey();
  const w = await wrap(key, 'correct horse', 'vault1', 1, cheap);
  assert.deepEqual(await unwrap(w, 'correct horse', 'vault1', 1), key);
  await assert.rejects(unwrap(w, 'correct horsf', 'vault1', 1), WrongKey);
  await assert.rejects(unwrap(w, 'correct horse', 'vault2', 1), WrongKey, 'that of another vault');
  await assert.rejects(unwrap({ ...w, kdf: { ...cheap, N: 2 } }, 'correct horse', 'vault1', 1), WrongKey, 'a cheap one');
  const code = newRecovery();
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
  const r = wrapRecovery(key, code, 'vault1', 1);
  assert.deepEqual(unwrapRecovery(r, ` ${code.toLowerCase().replaceAll('-', ' ')} `, 'vault1', 1), key);
  assert.throws(() => unwrapRecovery(r, newRecovery(), 'vault1', 1), WrongKey);
  assert.equal(readRecovery('K7QM'), null);
  assert.deepEqual(readRecovery('O'.repeat(32)), readRecovery('0'.repeat(32)));
});

test('a hint can’t give the password away', () => {
  assert.ok(tells('It is Blue Whale 7', 'bluewhale7'));
  assert.ok(tells('blue', 'blue whale 7'));
  assert.ok(!tells('The animal from the trip', 'blue whale 7'));
  assert.ok(!tells('', 'blue whale 7'));
});

test('a record can’t be read, moved, brought back from before, or be told by its length', () => {
  const box = new Box(newKey(), 'vault1', 1);
  const [a, b] = [box.name('jot:one'), box.name('jot:two')];
  const body = box.seal(a, 3, { f: { text: ['a secret', 't'] } });
  assert.deepEqual(box.open(a, 3, body), { f: { text: ['a secret', 't'] } });
  assert.throws(() => box.open(b, 3, body), WrongKey);
  assert.throws(() => box.open(a, 4, body), WrongKey);
  const wrong = Buffer.from(body);
  wrong[40]! ^= 1;
  assert.throws(() => box.open(a, 3, wrong), WrongKey);
  assert.throws(() => new Box(newKey(), 'vault1', 1).open(a, 3, body), WrongKey);
  assert.ok(!body.includes('secret') && !a.includes('jot'));
  assert.equal(box.seal(a, 1, 'x').length, box.seal(a, 1, 'x'.repeat(90)).length);
});

test('identities go to the other computer, and so does who an app is', () => {
  const { a, b, both } = pair();
  const p = a.state.profiles[0]!;
  const work = addIdentity(p, 'Work');
  p.workspaces[0]!.identity = work.id;
  p.art = 'data:image/webp;base64,AAAA';
  const app = addApp(p, p.workspaces[0]!, { name: 'Gmail', url: 'https://mail.google.com', color: '#112233' });
  both();
  const there = b.state.profiles[0]!;
  assert.deepEqual([there.identities, there.workspaces[0]!.identity, there.art], [[work], work.id, p.art]);
  assert.equal(there.workspaces[0]!.apps.find((x) => x.id === app.id)!.login, work.id);
  there.workspaces[0]!.identity = null;
  removeIdentity(there, work.id);
  both();
  assert.deepEqual([a.state.profiles[0]!.identities, a.state.profiles[0]!.workspaces[0]!.identity], [[], null]);
  assert.equal(a.state.profiles[0]!.workspaces[0]!.apps.find((x) => x.id === app.id)!.login, mainLogin(p.id));
});

test('the icon of a workspace goes to the other computer, and an older Dockyard doesn’t take it away', () => {
  const { a, b, both } = pair();
  both();
  assert.ok(!Object.values(a.r.kept.base).some((f) => 'emblem' in f), 'one that nobody chose isn’t written');
  const icon = (c: typeof a) => c.state.profiles[0]!.workspaces[0]!.emblem;
  a.state.profiles[0]!.workspaces[0]!.emblem = { name: 'rocket', color: '#dc2626' };
  both();
  both();
  assert.deepEqual([icon(a), icon(b)], [{ name: 'rocket', color: '#dc2626' }, { name: 'rocket', color: '#dc2626' }]);
  b.state.profiles[0]!.workspaces[0]!.emblem = null;
  both();
  assert.equal(icon(a), null, 'and so does taking it away');
});

test('a computer that was too old to know identities doesn’t undo them when it is updated', () => {
  const { a, b, both } = pair();
  both();
  // What the old one had written down of itself, without a word about them
  for (const [key, f] of Object.entries(b.r.kept.base)) { if (key.startsWith('workspace:')) delete f.identity; if (key.startsWith('profile:')) delete f.art; }
  const p = a.state.profiles[0]!;
  const work = addIdentity(p, 'Work');
  p.workspaces[0]!.identity = work.id;
  both();
  both();
  for (const c of [a, b]) assert.deepEqual([c.state.profiles[0]!.identities.map((x) => x.name), c.state.profiles[0]!.workspaces[0]!.identity], [['Work'], work.id]);
});
test('the clock, the mantra and the holidays go along, and an older computer doesn’t undo them', () => {
  const { a, b, both } = pair();
  both();
  assert.ok(!Object.values(a.r.kept.base).some((f) => 'seasons' in f || 'show.count' in f), 'what nobody changed isn’t written');
  // What the old one had written down of itself knows nothing of these
  a.state.me = { ...a.state.me, mantra: 'One thing at a time', clock: { ...a.state.me.clock, kind: 'analogue', dial: 'roman' }, seasons: { on: ['easter'], asked: true } };
  a.state.profiles[0]!.workspaces[0]!.home.show.progress = true;
  both();
  both();
  for (const c of [a, b]) assert.deepEqual([c.state.me.mantra, c.state.me.clock.dial, c.state.me.seasons.on, c.state.profiles[0]!.workspaces[0]!.home.show.progress], ['One thing at a time', 'roman', ['easter'], true]);
  // And back to how it was at first, which is a change too
  b.state.me = { ...b.state.me, mantra: '' };
  b.state.profiles[0]!.workspaces[0]!.home.show.progress = false;
  both();
  both();
  assert.deepEqual([a.state.me.mantra, a.state.profiles[0]!.workspaces[0]!.home.show.progress], ['', false]);
  // It was updated only now: the records hold what its own notes don't
  a.state.me = { ...a.state.me, mantra: 'Again' };
  both();
  for (const f of Object.values(b.r.kept.base)) delete f.mantra;
  b.state.me = { ...b.state.me, mantra: '' };
  both();
  both();
  assert.deepEqual([a.state.me.mantra, b.state.me.mantra], ['Again', 'Again']);
});
