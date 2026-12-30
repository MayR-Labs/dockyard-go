import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as m from '../src/shared/model.ts';

const gmail = { name: 'Gmail', url: 'https://mail.google.com', color: '#c0392b', category: 'Email' };
function start() {
  const s = m.firstState();
  const p = s.profiles[0]!;
  const w = p.workspaces[0]!;
  const add = (label: string, login?: string) => m.addApp(p, w, { ...gmail, label, ...(login ? { login } : {}) });
  return { s, p, w, add };
}

test('two apps of one site have their own logins', () => {
  const { add } = start();
  assert.notEqual(add('a').login, add('b').login);
});

test('a login is shared when asked, and only inside the profile', () => {
  const { s, add } = start();
  const a = add('a');
  assert.equal(add('b', a.login).login, a.login);
  const other = m.newProfile('Work');
  s.profiles.push(other);
  assert.notEqual(m.addApp(other, other.workspaces[0]!, { ...gmail, login: a.login }).login, a.login);
});

test('email never sleeps by itself, and the rest does', () => {
  const { p, w, add } = start();
  assert.equal(add('a').sleep, 0);
  assert.equal(m.addApp(p, w, { ...gmail, category: 'Design' }).sleep, 15);
});

test('a login is only given up with the last app that uses it', () => {
  const { s, add } = start();
  const a = add('a');
  const b = add('b', a.login);
  assert.equal(m.removeApp(s, a.id), null);
  assert.equal(m.removeApp(s, b.id), a.login);
});

test('the list opens apps in the pane with the focus', () => {
  const { w, add } = start();
  const [a, b, c] = [add('a'), add('b'), add('c')];
  m.openApp(w, a.id);
  m.splitWith(w, b.id);
  assert.deepEqual([w.open, w.second, w.side], [a.id, b.id, 1]);
  m.openApp(w, c.id);
  assert.deepEqual([w.open, w.second], [a.id, c.id]);
  m.openApp(w, a.id); // it is on screen already, so only the focus moves
  assert.deepEqual([w.open, w.second, w.side], [a.id, c.id, 0]);
  m.closeSide(w, 0);
  assert.deepEqual([w.open, w.second, w.side], [c.id, null, 0]);
});

test('an app is never beside itself', () => {
  const { w, add } = start();
  const a = add('a');
  m.openApp(w, a.id);
  m.splitWith(w, a.id);
  assert.equal(w.second, null);
});

test('removing an app shows its neighbour', () => {
  const { s, w, add } = start();
  const [a, b] = [add('a'), add('b')];
  m.openApp(w, b.id);
  m.removeApp(s, b.id);
  assert.equal(w.open, a.id);
  m.removeApp(s, a.id);
  assert.equal(w.open, null);
});

test('an app keeps its login when it moves', () => {
  const { p, w, add } = start();
  const a = add('a');
  const b = add('b');
  m.openApp(w, a.id);
  const to = m.newWorkspace('Talk');
  p.workspaces.push(to);
  m.moveApp(p, a.id, to.id);
  assert.deepEqual([w.apps.map((x) => x.id), w.open, to.apps[0]!.login, to.open], [[b.id], b.id, a.login, a.id]);
});

test('an app can change places in its list without closing', () => {
  const { p, w, add } = start();
  const [a, b, c] = [add('a'), add('b'), add('c')];
  m.openApp(w, a.id);
  m.moveApp(p, a.id, w.id, 2);
  assert.deepEqual([w.apps.map((x) => x.id), w.open], [[b.id, c.id, a.id], a.id]);
});

test('the last workspace and the last profile stay', () => {
  const { s, p, w } = start();
  assert.deepEqual(m.removeWorkspace(s, p, w.id), []);
  assert.deepEqual(m.removeProfile(s, p.id), []);
  assert.equal(s.profiles[0]!.workspaces.length, 1);
});

test('deleting a workspace gives up the logins of its apps, and not of others', () => {
  const { s, p, w, add } = start();
  const a = add('a');
  const to = m.newWorkspace('Talk');
  p.workspaces.push(to);
  m.addApp(p, to, { ...gmail, login: a.login });
  const own = m.addApp(p, to, gmail);
  p.open = to.id;
  assert.deepEqual(m.removeWorkspace(s, p, to.id), [own.login]);
  assert.equal(p.open, w.id);
});

test('the divider stays inside its limits', () => {
  const { w } = start();
  m.setRatio(w, 3);
  assert.equal(w.ratio, 25);
  m.setRatio(w, 99);
  assert.equal(w.ratio, 75);
  m.setRatio(w, Number.NaN);
  assert.equal(w.ratio, 75);
});

test('a saved state comes back the same', () => {
  const { s, w, add } = start();
  m.openApp(w, add('a').id);
  m.splitWith(w, add('b').id);
  s.profiles[0]!.bounds = { x: 1, y: 2, width: 900, height: 700 };
  s.allowed['x'] = true;
  assert.deepEqual(m.readState(JSON.parse(JSON.stringify(s))), s);
});

test('a broken file still gives something that works', () => {
  for (const bad of [null, 1, 'x', [], {}, { profiles: 'no' }, { profiles: [{}] }, { profiles: [{ workspaces: [{ apps: [{ url: 'file:///etc/passwd' }, { url: 'https://a.com', login: '../../x', sleep: 7 }], open: 'gone' }] }] }]) {
    const s = m.readState(bad);
    assert.ok(s.profiles[0]!.workspaces[0], JSON.stringify(bad));
    assert.equal(s.windows.length, 1);
    for (const a of s.profiles.flatMap(m.appsOf)) {
      assert.match(a.login, /^[a-z0-9]+$/);
      assert.equal(a.url, 'https://a.com');
      assert.equal(a.sleep, 15);
    }
  }
});

test('the file of a newer Dockyard is refused, not overwritten', () => {
  assert.throws(() => m.readState({ version: 2 }), /newer Dockyard/);
});

test('a login that is still used is never deleted from the disk', () => {
  const { s, add } = start();
  const a = add('a');
  const back = m.readState({ ...s, trash: [a.login, '../up', 'gone12345678'] });
  assert.deepEqual(back.trash, ['gone12345678']);
});

test('a layout keeps what is good of a change, and an older file gets the usual one', () => {
  const was = m.defaultLook('kelp');
  assert.deepEqual(m.readLook({ list: 'top', icon: 500, width: 9999, bar: 'no', color: 'pink' }, was), { ...was, list: 'top', icon: m.ICON.max, width: m.WIDTH.max });
  assert.deepEqual(m.readLook({ hidden: true, count: false }, was), { ...was, hidden: true, count: false });
  const old = m.readState({ version: 1, profiles: [{ name: 'A', look: { mode: 'dark', color: 'plum', tint: false, names: false } }] });
  assert.deepEqual(old.profiles[0]!.look, { ...m.defaultLook('plum'), mode: 'dark', tint: false, names: false });
});

test('dragging the edge of the list', () => {
  assert.deepEqual(m.widthFor(90, true), { names: false });
  assert.deepEqual(m.widthFor(90, false), { icon: 50 });
  assert.deepEqual(m.widthFor(10, false), { icon: m.ICON.min });
  assert.deepEqual(m.widthFor(150, false), { names: true, width: m.WIDTH.min });
  assert.deepEqual(m.widthFor(300.4, true), { names: true, width: 300 });
  assert.deepEqual(m.widthFor(900, true), { names: true, width: m.WIDTH.max });
});

test('a window remembers that it filled the screen', () => {
  const s = m.firstState();
  s.profiles[0]!.bounds = { x: 1, y: 2, width: 900, height: 700, max: true };
  assert.deepEqual(m.readState(JSON.parse(JSON.stringify(s))).profiles[0]!.bounds, { x: 1, y: 2, width: 900, height: 700, max: true });
});

test('own apps are read with care, and their icon goes along', () => {
  const art = 'data:image/webp;base64,AAAA';
  const mine = m.readMine([{ id: 'abcdef12', name: ' Shop  admin ', url: 'https://x.example.com/', category: 'Shops', color: '#123456', art }, { name: 'x', url: 'javascript:alert(1)' }, { url: 'https://y.example.com/', art: 'data:image/svg+xml;base64,AAAA' }]);
  assert.deepEqual(mine.map((x) => [x.name, x.art]), [['Shop admin', art], ['App', null]]);
  const s = m.firstState();
  const a = m.addApp(s.profiles[0]!, s.profiles[0]!.workspaces[0]!, mine[0]!);
  assert.equal(a.art, art);
  s.mine = mine;
  const again = m.readState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(again.mine, mine);
  assert.equal(again.profiles[0]!.workspaces[0]!.apps[0]!.art, art);
});

test('the bar at the top has only what there is, and once', () => {
  const was = m.defaultLook();
  assert.deepEqual(m.readLook({ pins: ['games', 'games', 'spy', 7, 'toString', 'jots'] }, was).pins, ['games', 'jots']);
  assert.deepEqual(m.readLook({ pins: [] }, was).pins, []);
  assert.deepEqual(m.readLook({ pins: 'x' }, was).pins, [...m.USUAL_PINS]);
});

test('a tool that is put away stays so, and only somebody new gets the first steps', () => {
  const s = m.firstState();
  assert.equal(s.welcomed, false);
  assert.equal(m.readState({ ...s, off: ['games', 'nothing', 'games', 3] }).off.join(), 'games');
  const { welcomed: _, ...older } = s;
  assert.equal(m.readState(older).welcomed, true);
  assert.deepEqual(['focus', 'games', 'theme'].map(m.toolOf), ['timer', 'games', null]);
});
