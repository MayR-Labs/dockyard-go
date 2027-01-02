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

test('the apps of a profile share the login of its main identity', () => {
  const { p, add } = start();
  assert.deepEqual([add('a').login, add('b').login], [m.mainLogin(p.id), m.mainLogin(p.id)]);
});

test('an app or a workspace can have another identity, and only one of its profile', () => {
  const { s, p, w, add } = start();
  const work = m.addIdentity(p, ' Work ');
  assert.equal(work.name, 'Work');
  assert.notEqual(work.color, m.addIdentity(p, 'Client').color);
  const a = add('a', work.id);
  assert.equal(a.login, work.id);
  assert.equal(add('b').login, m.mainLogin(p.id));
  w.identity = work.id;
  assert.equal(add('c').login, work.id);
  const other = m.newProfile('Work');
  s.profiles.push(other);
  assert.equal(m.addApp(other, other.workspaces[0]!, { ...gmail, login: a.login }).login, m.mainLogin(other.id));
});

test('an identity that goes leaves its apps to the main one', () => {
  const { s, p, w, add } = start();
  const work = m.addIdentity(p, 'Work');
  const a = add('a', work.id);
  const b = add('b');
  w.identity = work.id;
  assert.deepEqual(m.removeIdentity(p, work.id), [a.id]);
  assert.deepEqual([a.login, b.login, w.identity, p.identities], [m.mainLogin(p.id), m.mainLogin(p.id), null, []]);
  assert.ok(!m.loginsOf(s).has(work.id));
});

test('logins from before: a second account becomes an identity, and the rest can go together', () => {
  const { p, w } = start();
  const old = (name: string, url: string, login: string) => { const a = m.addApp(p, w, { name, url, color: '#112233' }); a.login = login; return a; };
  const gmail1 = old('Gmail', 'https://mail.google.com', 'aaaaaa');
  const docs = old('Docs', 'https://docs.google.com/document', 'bbbbbb');
  const gmail2 = old('Gmail', 'https://mail.google.com/', 'cccccc');
  assert.deepEqual(m.sorted(p), { move: [gmail1, docs], name: [gmail2] });
  assert.equal(m.addIdentity(p, 'Work', gmail2.login).id, 'cccccc');
  assert.deepEqual(m.ownLogins(p), [gmail1, docs]);
});

test('who doesn’t want the logins from before sorted out is asked once in each profile, also after a restart', () => {
  const { s, p } = start();
  m.asked(s, p.id);
  const back = m.readState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([m.wasAsked(back, p.id), m.wasAsked(back, 'another1')], [true, false]);
});

test('identities come back from a file, and what is wrong with them doesn’t', () => {
  const { s, p, w } = start();
  const work = m.addIdentity(p, 'Work');
  w.identity = work.id;
  assert.deepEqual(m.readState(JSON.parse(JSON.stringify(s))), s);
  const other = m.newProfile('Other');
  const bad = JSON.parse(JSON.stringify({ ...s, profiles: [{ ...p, identities: [work, work, { id: '../x', name: 'A' }, { id: m.mainLogin(p.id), name: 'B' }, { id: 'zzzzzz', color: 'red', art: 'https://x.example/a.png' }] }, { ...other, identities: [work], workspaces: [{ ...other.workspaces[0], identity: work.id }] }] }));
  const back = m.readState(bad);
  assert.deepEqual(back.profiles[0]!.identities, [work, { id: 'zzzzzz', name: 'Another me', color: '#26323a', art: null }]);
  assert.deepEqual([back.profiles[1]!.identities, back.profiles[1]!.workspaces[0]!.identity], [[], null]);
  assert.deepEqual(m.readState({ ...s, trash: [work.id, m.mainLogin(p.id)] }).trash, [], 'neither is ever deleted from the disk');
});

test('email never sleeps by itself, and the rest does', () => {
  const { p, w, add } = start();
  assert.equal(add('a').sleep, 0);
  assert.equal(m.addApp(p, w, { ...gmail, category: 'Design' }).sleep, 15);
});

test('a login from before is given up with the last app that uses it, and an identity never', () => {
  const { s, p, add } = start();
  const [a, b, c, d] = [add('a'), add('b'), add('c'), add('d', m.addIdentity(p, 'Work').id)];
  a.login = b.login = 'aaaaaa';
  assert.equal(m.removeApp(s, a.id), null);
  assert.equal(m.removeApp(s, b.id), 'aaaaaa');
  assert.deepEqual([m.removeApp(s, c.id), m.removeApp(s, d.id)], [null, null]);
  s.profiles.push(m.newProfile('Other'));
  assert.deepEqual(m.removeProfile(s, p.id), [m.mainLogin(p.id), d.login, m.searchLogin(p.id)]);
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

test('up to four apps are beside each other', () => {
  const { s, w, add } = start();
  const [a, b, c, d, e, f] = [add('a'), add('b'), add('c'), add('d'), add('e'), add('f')].map((x) => x.id) as [string, string, string, string, string, string];
  m.openApp(w, a);
  for (const id of [b, c, d]) m.splitWith(w, id);
  assert.deepEqual([m.shown(w), w.side, m.active(w)], [[a, b, c, d], 3, d]);
  m.splitWith(w, e); // no more fit, so it takes the place of the one that was used last
  assert.deepEqual(m.shown(w), [a, b, c, e]);
  m.openApp(w, b);
  assert.equal(w.side, 1);
  m.openApp(w, f);
  assert.deepEqual(m.shown(w), [a, f, c, e]);
  assert.deepEqual(m.readState(JSON.parse(JSON.stringify(s))), s);
  m.closeSide(w, 0); // the one that was used last stays that
  assert.deepEqual([m.shown(w), m.active(w)], [[f, c, e], f]);
  m.removeApp(s, c);
  assert.deepEqual([w.open, w.second, w.rest], [f, e, []]);
  m.splitWith(w, a);
  m.onlySide(w);
  assert.deepEqual([m.shown(w), w.side], [[a], 0]);
  Object.assign(w, { second: a, rest: [a, 'gone', b, b, d], side: 9, low: 2 }); // a file that somebody changed
  const back = m.readState(JSON.parse(JSON.stringify(s))).profiles[0]!.workspaces[0]!;
  assert.deepEqual([m.shown(back), back.side, back.low], [[a, b, d], 2, 25]);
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
  own.login = 'aaaaaa';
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
  assert.throws(() => m.readState({ version: 7 }), /newer Dockyard/);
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
  const wide = m.defaultLook();
  const bare = { ...wide, names: false };
  const to = (l: typeof wide, px: number) => m.sizedTo(l, 'all', px);
  assert.deepEqual(to(wide, 90), { names: false });
  assert.deepEqual(to(bare, 90), { icon: 50 });
  assert.deepEqual(to(bare, 10), { icon: m.ICON.min });
  assert.deepEqual(to(bare, 150), { names: true, width: m.WIDTH.min });
  assert.deepEqual(to(wide, 300.4), { width: 300 });
  assert.deepEqual(to(wide, 900), { width: m.WIDTH.max });
});

test('tabs have a look of their own, and until then go along with the apps', () => {
  const l = m.defaultLook();
  assert.deepEqual(m.tabLook(l), { at: null, names: true, icon: 22, width: 244 });
  assert.equal(m.tabLook({ ...l, names: false, icon: 60 }).names, false);
  assert.equal(m.tabLook({ ...l, icon: 60 }).icon, 42);
  const mixed = m.readLook({ names: false, tabNames: true, tabIcon: 30 }, l);
  assert.deepEqual(m.tabLook({ ...mixed, icon: 60 }), { at: null, names: true, icon: 30, width: 244 });
  assert.deepEqual(m.sizedTo(mixed, 'all', 300), { width: 300 }, 'a wider list keeps who has names');
  assert.deepEqual(m.sizedTo(mixed, 'all', 90), { names: false, tabNames: false });
  assert.deepEqual(m.sizedTo({ ...mixed, tabNames: false }, 'all', 60), { icon: 20, tabIcon: 20 }, 'larger tabs than apps don’t hold it open');
});

test('tabs can have a side of their own', () => {
  const l = m.readLook({ tabsAt: 'top' }, { ...m.defaultLook(), names: false });
  assert.deepEqual(m.tabLook(l), { at: 'top', names: true, icon: 22, width: 244 }, 'they don’t lose their names with the apps');
  assert.deepEqual(m.sizedTo(l, 'tabs', 54), { tabIcon: 30 });
  assert.deepEqual(m.sizedTo({ ...l, tabsAt: 'right' }, 'tabs', 300), { tabWidth: 300 });
  assert.deepEqual(m.sizedTo({ ...l, tabsAt: 'right' }, 'tabs', 60), { tabNames: false });
  assert.deepEqual(m.sizedTo({ ...l, tabsAt: 'right' }, 'apps', 200), { names: true, width: 200 }, 'and the apps leave them alone');
  assert.equal(m.readLook({ list: 'top' }, l).tabsAt, null, 'on the side of the apps they are with them');
  assert.equal(m.readLook({ tabsAt: null }, l).tabsAt, null);
  assert.equal(m.readLook({ tabsAt: 'middle', tabIcon: 'x', tabNames: 3 }, l).tabsAt, 'top');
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
