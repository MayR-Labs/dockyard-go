import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addApp, addIdentity, firstState } from '../src/shared/model.ts';
import { readShared, share } from '../src/shared/share.ts';
import { NotABackup, seal, unseal, WrongPassword } from '../src/main/backup.ts';

const made = () => {
  const p = firstState().profiles[0]!;
  const w = p.workspaces[0]!;
  w.name = 'Build';
  const a = addApp(p, w, { name: 'Mail', label: 'work', url: 'https://ada:secret@mail.example/in', color: '#112233' });
  addApp(p, w, { name: 'Files', url: 'https://files.example/', color: '#112233', login: a.login });
  addApp(p, w, { name: 'Other', url: 'https://other.example/', color: '#112233', login: addIdentity(p, 'Client').id });
  w.jots.push({ id: 'jot000001', text: 'a private note', at: 1 } as never);
  w.home.tasks.push({ id: 'task00001', text: 'a private task', done: false });
  return w;
};

test('a shared workspace has its apps, and nothing of the person', () => {
  const w = made();
  Object.assign(w.apps[0]!, { css: 'body { background: url(https://private.example/) }' });
  const text = share(w);
  assert.doesNotMatch(text, /private|secret|ada/);
  for (const a of w.apps) assert.ok(!text.includes(a.login) && !text.includes(a.id));
  const back = readShared(text)!;
  assert.equal(back.name, 'Build');
  assert.deepEqual(back.apps.map((a) => a.url), ['https://mail.example/in', 'https://files.example/', 'https://other.example/']);
  assert.equal(back.apps[0]!.login, back.apps[1]!.login);
  assert.notEqual(back.apps[0]!.login, back.apps[2]!.login);
  assert.equal(readShared(share(w, [w.apps[0]!.id]))!.apps.length, 2);
});

test('a shared workspace brings its icon, and none that isn’t one', () => {
  const w = made();
  assert.equal(readShared(share(w))!.emblem, null);
  w.emblem = { name: 'rocket', color: '#dc2626' };
  assert.deepEqual(readShared(share(w))!.emblem, w.emblem);
  const file = (emblem: unknown) => JSON.stringify({ dockyard: 'workspace', version: 1, name: 'X', emblem, apps: [{ name: 'A', url: 'https://a.example' }] });
  for (const bad of [5, 'rocket', {}, { name: '"><script>' }, { name: 'x'.repeat(99) }]) assert.equal(readShared(file(bad))!.emblem, null);
  assert.deepEqual(readShared(file({ name: 'rocket', color: 'url(https://track.example)' }))!.emblem, { name: 'rocket', color: '#26323a' });
});

test('a file from a stranger can’t bring what isn’t an app', () => {
  const file = (apps: unknown) => JSON.stringify({ dockyard: 'workspace', version: 1, name: 'X', apps });
  assert.equal(readShared('{'), null);
  assert.equal(readShared('{}'), null);
  assert.equal(readShared(file([{ name: 'A', url: 'javascript:alert(1)' }, { url: 'file:///etc/passwd' }, 5])), null);
  const [a] = readShared(file([{ name: 'A'.repeat(500), url: 'https://a.example', art: 'https://track.example/x.png', color: 'red;', login: 'x', sleep: -4 }]))!.apps;
  assert.equal(a!.name.length, 40);
  assert.equal(a!.art, null);
  assert.equal(a!.color, '#26323a');
  assert.equal(readShared(file(Array(500).fill({ name: 'A', url: 'https://a.example' })))!.apps.length, 60);
});

test('a backup opens with its password, and with nothing else', async () => {
  const what = { state: { name: 'Ada’s apps' }, photos: ['x'.repeat(5000)] };
  const file = await seal(what, 'a made up password');
  assert.ok(!file.includes('Ada') && file.length < 2000);
  assert.deepEqual(await unseal(file, 'a made up password'), what);
  await assert.rejects(unseal(file, 'a made up passwore'), WrongPassword);
  const bad = Buffer.from(file);
  bad[bad.length - 3]! ^= 1;
  await assert.rejects(unseal(bad, 'a made up password'), WrongPassword);
  await assert.rejects(unseal(Buffer.from('{}'), 'a made up password'), NotABackup);
  assert.notDeepEqual(await seal(what, 'a made up password'), file);
});
