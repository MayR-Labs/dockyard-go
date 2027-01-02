import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Carried, Carrier } from '../src/main/sync/carried.ts';
import { firstState, type Saved } from '../src/shared/model.ts';
import { newEv } from '../src/shared/events.ts';
import { type Group, GROUP_IDS, GROUPS, groupOf } from '../src/shared/sync/groups.ts';
import type { Rec } from '../src/shared/sync/records.ts';
import { newKept, readKept, Replica } from '../src/shared/sync/replica.ts';

let t = 1_800_000_000_000;
class Shelf {
  seq = 0;
  rows = new Map<string, { rec: Rec; rev: number; seq: number }>();
  put(all: { key: string; rec: Rec; rev: number }[]) { this.seq++; for (const x of all) { assert.equal(this.rows.get(x.key)?.rev ?? 0, x.rev); this.rows.set(x.key, { rec: structuredClone(x.rec), rev: x.rev + 1, seq: this.seq }); } }
}
/** A computer with accounts in a file of its own, as the calendar has them */
class Computer {
  state: Saved = firstState();
  r: Replica;
  key = Buffer.alloc(32, 1);
  own: Record<string, object> = {};
  took: string[] = [];
  constructor(name: string) { this.r = new Replica(newKept(name), () => ++t); }
  get carrier() { const c: Carried = { kind: 'diary', group: 'accounts', all: () => this.own, take: (id, x) => { this.took.push(`${x === null ? '-' : '+'}${id}`); if (x === null) delete this.own[id]; else this.own = { ...this.own, [id]: x as object }; } }; return new Carrier(this.r, [c], this.key, 'vault', this.r.kept.device); }
  forget(id: string) { delete this.own[id]; this.r.kept.dropped.push(`diary:${id}`); }
  sync(s: Shelf) {
    this.r.collect(this.state);
    this.carrier.out(false);
    for (const [key, x] of [...s.rows].filter(([, r]) => r.seq > this.r.kept.cursor)) this.r.receive(key, structuredClone(x.rec), x.rev);
    this.r.kept.cursor = s.seq;
    this.carrier.in();
    this.carrier.out(true);
    this.state = this.r.apply(this.state);
    const out = this.r.outgoing();
    if (out.length) { s.put(out); this.r.sent(out); this.r.kept.cursor = s.seq; }
  }
  skip(...g: Group[]) { this.state = this.r.choose(this.state, g); }
  get home() { return this.state.profiles[0]!.workspaces[0]!; }
}
const pair = () => {
  const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
  a.home.jots = [{ id: 'notenote1', title: 'Plan', text: 'one', at: 1 }];
  a.home.home.tasks = [{ id: 'tasktask1', text: 'Buy rope', done: false }];
  a.state.events = [newEv({ id: 'eventevent1', title: 'Lunch', from: '2030-01-01T12:00', to: '2030-01-01T13:00' })];
  a.sync(s);
  for (const [key, x] of s.rows) b.r.receive(key, structuredClone(x.rec), x.rev);
  b.r.kept.cursor = s.seq;
  b.state = b.r.replaced(b.state);
  b.sync(s);
  return { s, a, b, both: () => { a.sync(s); b.sync(s); a.sync(s); } };
};
const titles = (c: Computer) => c.state.events.map((e) => e.title).sort();

test('each kind is in one group', () => {
  const all = GROUP_IDS.flatMap((g) => GROUPS[g].kinds as readonly string[]);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([groupOf('task:abc'), groupOf('app:abc'), groupOf('storage:main'), groupOf('file:abc')], ['tasks', null, null, null]);
});

test('what is turned off neither goes nor comes, and the rest does', () => {
  const { a, b, both } = pair();
  b.skip('calendar', 'notes');
  a.state.events = [...a.state.events, newEv({ id: 'eventofdesk', title: 'Of the desk', from: '2030-01-02T12:00', to: '2030-01-02T13:00' })];
  b.state.events = [...b.state.events.map((e) => ({ ...e, title: 'Late lunch' })), newEv({ id: 'eventoflap1', title: 'Of the laptop', from: '2030-01-02T12:00', to: '2030-01-02T13:00' })];
  a.home.home.tasks[0]!.done = true;
  a.home.jots[0]!.text = 'one, and more';
  both();
  assert.deepEqual([titles(a), titles(b)], [['Lunch', 'Of the desk'], ['Late lunch', 'Of the laptop']]);
  assert.equal(b.home.home.tasks[0]!.done, true);
  assert.equal(b.home.jots[0]!.text, 'one');
  // It is still so after a start
  b.r = new Replica(readKept(JSON.parse(JSON.stringify(b.r.kept))), () => ++t);
  both();
  assert.deepEqual([titles(a), titles(b)], [['Lunch', 'Of the desk'], ['Late lunch', 'Of the laptop']]);
  b.skip();
  both();
  for (const c of [a, b]) assert.deepEqual([titles(c), c.home.jots[0]!.text], [['Late lunch', 'Of the desk', 'Of the laptop'], 'one, and more'], 'both are put together');
});

test('a note that both changed meanwhile stays twice, and nothing that was worked on is lost', () => {
  const { a, b, both } = pair();
  b.skip('notes', 'tasks', 'calendar');
  a.home.jots[0]!.text = 'the desk wrote this';
  b.home.jots[0]!.text = 'the laptop wrote this';
  b.home.home.tasks[0]!.text = 'Buy a long rope';
  a.home.home.tasks = [];
  a.state.events = [];
  both();
  b.skip();
  both();
  for (const c of [a, b]) {
    assert.deepEqual(c.home.jots.map((j) => j.text).sort(), ['the desk wrote this', 'the laptop wrote this']);
    assert.deepEqual(c.home.home.tasks.map((x) => [x.text, x.done]), [['Buy a long rope', false]], 'it was worked on here, so it is there again, whole');
    assert.deepEqual(c.state.events, [], 'and what nobody touched is deleted here too');
  }
});

test('a workspace that is deleted elsewhere leaves its notes here, also if they aren’t shared', () => {
  const { a, b, both } = pair();
  const w = structuredClone(a.home);
  a.state.profiles[0]!.workspaces.push({ ...w, id: 'otherother1', name: 'Other', jots: [{ id: 'notenote2', title: '', text: 'keep me', at: 1 }], home: { ...w.home, tasks: [] }, apps: [] });
  both();
  b.skip('notes');
  a.state.profiles[0]!.workspaces.pop();
  both();
  assert.ok(b.state.profiles[0]!.workspaces.flatMap((x) => x.jots).some((j) => j.text === 'keep me'));
});

test('accounts go along, locked, and so does a new password or taking one away', () => {
  const { s, a, b, both } = pair();
  a.own = { acct01: { user: 'ada', secret: 'app-pass-1' } };
  both();
  assert.deepEqual(b.own, a.own);
  for (const x of [s.rows.get('diary:acct01')!.rec, b.r.kept, a.r.kept]) assert.ok(!JSON.stringify(x).includes('app-pass'));
  const n = s.seq;
  both();
  assert.equal(s.seq, n, 'and nothing is sent again and again');
  b.own = { acct01: { user: 'ada', secret: 'app-pass-2' } };
  both();
  assert.deepEqual(a.own, b.own);
  // The file was lost. That isn't the same as taking it away
  a.own = {};
  both();
  assert.deepEqual([a.own, b.own], [{ acct01: { user: 'ada', secret: 'app-pass-2' } }, { acct01: { user: 'ada', secret: 'app-pass-2' } }]);
  a.forget('acct01');
  both();
  assert.deepEqual([a.own, b.own, b.took.at(-1)], [{}, {}, '-acct01']);
  a.own = { acct01: { user: 'ada', secret: 'app-pass-3' } };
  both();
  assert.deepEqual(b.own, a.own, 'and it can be connected again');
});

test('one that both had before keeps what is there already', () => {
  const { s, a: c, b: d } = pair();
  c.own = { acct01: { secret: 'of the desk' } };
  c.sync(s);
  d.own = { acct01: { secret: 'of the laptop' }, acct02: { secret: 'only here' } };
  d.sync(s);
  c.sync(s);
  assert.deepEqual([c.own, d.own], [{ acct01: { secret: 'of the desk' }, acct02: { secret: 'only here' } }, { acct01: { secret: 'of the desk' }, acct02: { secret: 'only here' } }]);
});

test('with a new key they are locked again, and whoever has the old one opens nothing', () => {
  const { s, a, b } = pair();
  a.own = { acct01: { secret: 'x' } };
  a.sync(s);
  const all = a.carrier.all();
  const old = b.key;
  a.key = Buffer.alloc(32, 2);
  a.carrier.again(all);
  a.sync(s);
  b.sync(s);
  assert.deepEqual([b.key === old, b.own], [true, {}]);
  b.key = a.key;
  b.sync(s);
  assert.deepEqual(b.own, a.own);
});

test('accounts that are turned off stay where they are', () => {
  const { a, b, both } = pair();
  b.skip('accounts');
  a.own = { acct01: { secret: 'desk' } };
  b.own = { acct02: { secret: 'laptop' } };
  both();
  assert.deepEqual([Object.keys(a.own), Object.keys(b.own)], [['acct01'], ['acct02']]);
  b.skip();
  both();
  assert.deepEqual([Object.keys(a.own).sort(), Object.keys(b.own).sort()], [['acct01', 'acct02'], ['acct01', 'acct02']]);
});
