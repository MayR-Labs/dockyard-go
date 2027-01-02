import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { bring, takeOut } from '../src/main/passwords/bring.ts';
import { characters, sentence } from '../src/main/passwords/make.ts';
import { words } from '../src/main/faker.ts';
import { Vault, VaultError } from '../src/main/passwords/vault.ts';
import { newRecovery } from '../src/main/sync/crypto.ts';
import { changed, isShort, offered, readSecret, siteOf, strengthOf } from '../src/shared/secrets.ts';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-passwords-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const folder = () => fs.mkdtempSync(path.join(root, 'x'));
const fileOf = (dir: string) => path.join(dir, 'passwords.json');
const says = (code: VaultError['code']) => (e: unknown) => e instanceof VaultError && e.code === code;
const [WORD, OTHER, CODE] = ['correct horse battery', 'staple in the rain', newRecovery()];
const git = { site: 'https://github.com/login?x=1', login: 'work', user: 'ada@example.com', password: 'Tr0ub4dor&3 long', note: 'first school: Ikeja' };

test('a password belongs to one exact site', () => {
  assert.equal(siteOf('https://github.com/login?next=/a#b'), 'https://github.com');
  assert.equal(siteOf('https://ada:secret@github.com/'), 'https://github.com');
  assert.notEqual(siteOf('https://github.com.example.net/'), siteOf('https://github.com/'));
  assert.notEqual(siteOf('http://github.com/'), siteOf('https://github.com/'));
  assert.notEqual(siteOf('https://github.com:8443/'), siteOf('https://github.com/'));
  assert.notEqual(siteOf('https://gіthub.com/'), siteOf('https://github.com/'), 'a letter of another alphabet');
  for (const x of ['', 'github.com', 'file:///etc/passwd', 'javascript:1', 'data:text/html,x', 'about:blank', 'blob:https://github.com/1']) assert.equal(siteOf(x), null, x);
});
test('what is offered is of that site, with the same login first', () => {
  const x = (id: string, site: string, login: string, used = 0) => ({ id, site, login, user: id, used, at: 1 });
  const all = [x('a', 'https://a.example', 'home', 9), x('b', 'https://a.example', 'work'), x('c', 'https://b.example', 'work'), x('d', 'http://a.example', 'work'), x('e', 'https://a.example', 'home', 20)];
  assert.deepEqual(offered(all, 'https://a.example', 'work').map((y) => y.id), ['b', 'e', 'a']);
  assert.deepEqual(offered(all, 'https://c.example', 'work'), []);
  assert.deepEqual(offered(all, null, 'work'), []);
});
test('the last five passwords stay, and rubbish isn’t an entry', () => {
  let s = readSecret({ ...git, at: 1 })!;
  for (let i = 0; i < 8; i++) s = changed(s, { password: `new ${i}` }, 10 + i);
  assert.deepEqual(s.before.map((b) => b.password), ['new 6', 'new 5', 'new 4', 'new 3', 'new 2']);
  assert.equal(changed(s, { note: 'x' }, 99).before.length, 5);
  assert.deepEqual(changed(s, { password: 'new 5' }, 99).before.map((b) => b.password), ['new 7', 'new 6', 'new 4', 'new 3', 'new 2']);
  for (const x of [null, 5, {}, { site: 'https://a.example' }, { site: 'file:///x', password: 'x' }]) assert.equal(readSecret(x), null);
  assert.deepEqual([isShort('abc'), isShort('aaaaaaaaaaaaaaaaaaaaa'), isShort('onlysmallones'), isShort('correct horse battery staple'), isShort('xK9#mQ2$vL')], [true, true, true, false, false]);
});

test('a stolen file says how many there are, and nothing else', async () => {
  const dir = folder();
  const v = new Vault(dir);
  assert.equal(v.state, 'none');
  await assert.rejects(v.make('short', CODE), says('short'));
  await v.make(WORD, CODE);
  const id = v.add(git);
  v.add({ site: 'https://bank.example', user: '', password: 'x'.repeat(40) });
  v.used(id);
  const text = fs.readFileSync(fileOf(dir), 'utf8');
  for (const x of ['github', 'bank', 'ada', 'Tr0ub', 'Ikeja', 'work', WORD, CODE, CODE.replaceAll('-', '')]) assert.ok((x.length < 5 /* that short, chance can write it */ || !text.includes(x)) && !Buffer.from(text.replace(/[^A-Za-z0-9+/=]/g, ''), 'base64').includes(x), x);
  const all = Object.values(JSON.parse(text).entries as Record<string, { body: string }>);
  assert.equal(all.length, 2);
  assert.equal(all[0]!.body.length, all[1]!.body.length, 'they look equally long');
  if (process.platform !== 'win32') assert.equal(fs.statSync(fileOf(dir)).mode & 0o077, 0, 'nobody else on the computer reads it');
  assert.deepEqual(v.get(id), { ...git, id, site: 'https://github.com', before: [], at: v.get(id).at });
});
test('it opens with the password or the recovery key, and with nothing else', async () => {
  const dir = folder();
  const a = new Vault(dir);
  await a.make(WORD, CODE);
  const id = a.add(git);
  const v = new Vault(dir);
  assert.equal(v.state, 'locked');
  assert.throws(() => v.list(), says('locked'));
  assert.throws(() => v.get(id), says('locked'));
  assert.throws(() => v.add(git), says('locked'));
  assert.throws(() => v.remove(id), says('locked'));
  await assert.rejects(v.unlock('correct horse batterY'), says('wrong'));
  await assert.rejects(v.unlock(newRecovery()), says('wrong'));
  await assert.rejects(v.unlock(''), says('wrong'));
  assert.equal(v.state, 'locked');
  await v.unlock(CODE.toLowerCase().replaceAll('-', ' '));
  assert.equal(v.get(id).password, git.password);
  v.lock();
  await v.unlock(WORD);
  assert.deepEqual([await v.is(WORD), await v.is(OTHER)], [true, false]);
  await v.password(OTHER);
  const code = newRecovery();
  v.recovery(code);
  v.lock();
  await assert.rejects(v.unlock(WORD), says('wrong'));
  await assert.rejects(v.unlock(CODE), says('wrong'));
  await v.unlock(code);
  v.lock();
  await v.unlock(OTHER);
  assert.equal(v.list().length, 1);
});
test('one entry can’t be put in the place of another’s key, and a changed one isn’t opened', async () => {
  const [d1, d2] = [folder(), folder()];
  const [a, b] = [new Vault(d1), new Vault(d2)];
  await a.make(WORD, CODE);
  await b.make(WORD, CODE);
  a.add(git);
  b.add(git);
  const [x, y] = [JSON.parse(fs.readFileSync(fileOf(d1), 'utf8')), JSON.parse(fs.readFileSync(fileOf(d2), 'utf8'))];
  const [id] = Object.keys(x.entries);
  const from = Object.values(y.entries as Record<string, { body: string }>)[0]!;
  x.entries[id!].body = from.body;
  fs.writeFileSync(fileOf(d1), JSON.stringify(x));
  const v = new Vault(d1);
  await v.unlock(WORD);
  assert.deepEqual(v.list(), []);
  assert.equal(v.count, 1, 'it isn’t deleted because it can’t be read');
  // The other lock says that it is this one
  y.locks[0].vault = x.locks[0].vault;
  fs.writeFileSync(fileOf(d2), JSON.stringify(y));
  await assert.rejects(new Vault(d2).unlock(WORD), says('wrong'));
});
test('a damaged file is kept, and the one from before is used', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  v.add(git);
  new Vault(dir); // a start: the good file is copied
  fs.writeFileSync(fileOf(dir), fs.readFileSync(fileOf(dir), 'utf8').slice(0, 200));
  const w = new Vault(dir);
  assert.equal(w.state, 'locked');
  await w.unlock(WORD);
  assert.equal(w.list().length, 1);
  assert.ok(fs.readdirSync(dir).some((f) => f.includes('.broken-')));
  for (const f of ['passwords.json', 'passwords.json.bak']) fs.writeFileSync(path.join(dir, f), '{}');
  const x = new Vault(dir);
  assert.equal(x.state, 'broken');
  await assert.rejects(x.make(WORD, CODE), says('other'), 'nothing is written over it');
  assert.equal(fs.readFileSync(fileOf(dir), 'utf8'), '{}');
  // One of a newer Dockyard isn’t touched at all
  fs.writeFileSync(fileOf(dir), '{"version":2,"locks":[]}');
  const z = new Vault(dir);
  assert.equal(z.state, 'newer');
  z.arrived({}, null);
  assert.equal(fs.readFileSync(fileOf(dir), 'utf8'), '{"version":2,"locks":[]}');
});
test('what can’t be written wasn’t done', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  const id = v.add(git);
  fs.chmodSync(dir, 0o500);
  try {
    assert.throws(() => v.change(id, { password: 'another one' }));
    assert.throws(() => v.add({ ...git, user: 'somebody else' }));
    assert.throws(() => v.remove(id));
    assert.equal(v.get(id).password, git.password);
    assert.equal(v.list().length, 1);
  } finally { fs.chmodSync(dir, 0o700); }
  const w = new Vault(dir);
  await w.unlock(WORD);
  assert.equal(w.get(id).password, git.password);
});
test('it locks itself without use, also when the clock ran while the computer slept', async () => {
  let t = 1_000_000;
  const v = new Vault(folder(), () => {}, () => t);
  await v.make(WORD, CODE);
  v.rest = 60_000;
  const id = v.add(git);
  t += 50_000;
  v.touch();
  t += 50_000;
  assert.equal(v.get(id).user, git.user);
  t += 11_000;
  assert.throws(() => v.get(id), says('locked'), 'no timer had to run for that');
  assert.equal(v.state, 'locked');
  const w = new Vault(folder());
  await w.make(WORD, CODE);
  w.rest = 60;
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(w.state, 'locked');
});
test('looking at the list says what is used twice, and never a password', async () => {
  const v = new Vault(folder());
  await v.make(WORD, CODE);
  v.addAll([git, { ...git, site: 'https://gitlab.com' }, { site: 'https://a.example', user: 'x', password: 'xyz' }, { site: 'nonsense', user: 'x', password: 'xyz' }]);
  const l = v.list();
  // Not letters that an id may have: those are a to f
  assert.deepEqual(l.map((x) => [x.site, x.again, x.short, x.note]), [['https://github.com', 1, false, true], ['https://gitlab.com', 1, false, true], ['https://a.example', 0, true, false]]);
  assert.ok(!JSON.stringify(l).includes(git.password) && !JSON.stringify(l).includes('xyz') && !JSON.stringify(l).includes('Ikeja'));
});
test('a new key locks everything again, and the one from before opens nothing of it', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  v.add(git);
  const stolen = JSON.parse(fs.readFileSync(fileOf(dir), 'utf8'));
  const code = newRecovery();
  await v.renew(OTHER, code, 2);
  const now = JSON.parse(fs.readFileSync(fileOf(dir), 'utf8'));
  assert.equal(now.locks.length, 1);
  assert.equal(now.locks[0].epoch, 2);
  assert.ok(Object.values(now.entries as Record<string, { by: string }>).every((x) => x.by === `${now.locks[0].vault}.2.${now.locks[0].kid}`));
  // Whoever has the old file and the old password, and gets the new entries
  const d2 = folder();
  fs.writeFileSync(fileOf(d2), JSON.stringify({ ...stolen, entries: now.entries }));
  const thief = new Vault(d2);
  await thief.unlock(WORD);
  assert.deepEqual(thief.list(), []);
  const w = new Vault(dir);
  await assert.rejects(w.unlock(WORD), says('wrong'));
  await w.unlock(OTHER);
  assert.equal(w.list().length, 1);
});
test('a backup of it comes back, and stays locked', async () => {
  const [a, b] = [new Vault(folder()), new Vault(folder())];
  await a.make(WORD, CODE);
  const id = a.add(git);
  const copy = JSON.parse(JSON.stringify(a.copy()));
  assert.ok(!JSON.stringify(copy).includes('github'));
  assert.equal(b.copy(), null);
  assert.equal(b.restore(null), false);
  assert.equal(b.restore(copy), true);
  assert.equal(b.state, 'locked');
  await b.unlock(WORD);
  const [there] = b.list();
  assert.notEqual(there!.id, id, 'it has a name of its own, so that it takes nobody’s place');
  assert.equal(b.get(there!.id).password, git.password);
});

test('the same one isn’t kept twice, and sites that aren’t asked about are no list of what somebody visits', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  assert.equal(v.add(git), v.add({ ...git, site: 'https://github.com' }));
  assert.equal(v.addAll([git, git, { ...git, user: 'b' }, { ...git, user: 'b' }]), 1);
  v.never('https://secret.example', true);
  v.minutesTo(60);
  assert.ok(!fs.readFileSync(fileOf(dir), 'utf8').includes('secret.example'));
  const w = new Vault(dir);
  assert.deepEqual([w.isNever('https://secret.example'), w.isNever('https://github.com'), w.minutes, w.nevers], [true, false, 60, 1]);
  w.minutesTo(1);
  assert.equal(w.minutes, 5);
  w.minutesTo(9999);
  assert.equal(w.minutes, 240);
  w.never('https://secret.example', false);
  assert.equal(new Vault(dir).nevers, 0);
});

// ---------- making them ----------

test('a new password has every kind of character, and fits the field', () => {
  const all = Array.from({ length: 500 }, () => characters());
  assert.equal(new Set(all).size, 500);
  for (const p of all) assert.ok(p.length === 20 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z\d]/.test(p) && !/[lIO01]/.test(p), p);
  assert.equal(characters(20, 12).length, 12);
  assert.equal(characters(20, 4).length, 8);
  assert.equal(characters(20, 999).length, 20);
  const count = new Map<string, number>();
  for (const c of all.join('')) count.set(c, (count.get(c) ?? 0) + 1);
  const each = 10_000 / 66;
  for (const [c, n] of count) assert.ok(n > each * 0.6 && n < each * 1.5, `${c} comes ${n} times, and about ${Math.round(each)} is fair`);
});
test('five words and a number', () => {
  const list = words();
  for (let i = 0; i < 200; i++) assert.match(sentence(list)!, /^(?=[^\d]*\d\d(?!.*\d))([A-Z][a-z]{2,7}(\d\d)?-){4}[A-Z][a-z]{2,7}(\d\d)?$/);
  for (let i = 0; i < 100; i++) assert.ok(sentence(list, 28)!.length <= 28);
  assert.equal(sentence(list, 8), null);
  assert.throws(() => sentence(['one', 'two']));
});

// ---------- from other places ----------

const FILES: Record<string, string> = {
  'Chrome or Edge': 'name,url,username,password,note\ngithub.com,https://github.com/login,ada,"a,b""c\nd",school\napp,android://abc@com.x/,ada,x,\n',
  Firefox: '"url","username","password","httpRealm","formActionOrigin","guid","timeCreated","timeLastUsed","timePasswordChanged"\r\n"https://github.com","ada","a,b""c\nd","","https://github.com","{1}","1700000000000","1700000000001","1700000000002"\r\n"chrome://FirefoxAccounts","x","y",,,"{2}","1","1","1"\r\n',
  Safari: 'Title,URL,Username,Password,Notes,OTPAuth\nGitHub (ada),https://github.com/,ada,"a,b""c\nd",school,otpauth://totp/x\nWi-Fi,,ada,x,,\n',
  Bitwarden: 'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,,login,GitHub,school,,0,"https://github.com/login,https://gist.github.com",ada,"a,b""c\nd",ABC\n,,note,Diary,Dear diary,,0,,,,\n',
  '1Password': 'Title,Url,Username,Password,OTPAuth,Favorite,Archived,Tags,Notes\nGitHub,github.com,ada,"a,b""c\nd",,false,false,,school\nRouter,,admin,x,,false,false,,\n',
};
for (const [from, text] of Object.entries(FILES)) test(`a file of ${from}`, () => {
  const x = bring(`\uFEFF${text}`)!;
  assert.equal(x.from, from);
  assert.deepEqual({ ...x.found[0], at: 0 }, { site: 'https://github.com', user: 'ada', password: 'a,b"c\nd', note: from === 'Firefox' ? '' : 'school', at: 0 });
  assert.equal(x.found.length, from === 'Bitwarden' ? 2 : 1);
  assert.equal(x.left.length, 1);
  assert.equal(x.codes, from === 'Safari' || from === 'Bitwarden' ? 1 : 0);
  if (from === 'Firefox') assert.equal(x.found[0]!.at, 1700000000002);
});
test('another file isn’t one of passwords, and what is taken out can be brought in', () => {
  assert.equal(bring('name,amount\nAda,5\n'), null);
  assert.equal(bring(''), null);
  assert.equal(bring('{"a":1}'), null);
  const all = [{ site: 'https://github.com', user: 'ada', password: ' =1+1,"x"\n', note: 'two\nlines' }, { site: 'http://10.0.0.1:8080', user: '', password: '’ünï', note: '' }];
  assert.deepEqual(bring(takeOut(all))!.found, all);
});

test('a hint is seen while it is locked, goes with its password, and never gives it away', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await assert.rejects(v.make(WORD, CODE, 0, '', `it is ${WORD}`), says('other'));
  await v.make(WORD, CODE, 0, '', '  the comic  ');
  v.lock();
  assert.equal(new Vault(dir).hint, 'the comic');
  await v.unlock(WORD);
  const before = v.copy() as { locks?: object[] };
  await v.recovery(newRecovery());
  assert.equal(v.hint, 'the comic');
  await v.password(OTHER, 'weather');
  assert.equal(v.hint, 'weather');
  await v.password(OTHER);
  assert.equal(v.hint, '');
  // A Dockyard from before there were hints leaves it out. The lock is the same one without it
  assert.ok(JSON.stringify(before).includes('the comic'));
  const old = folder();
  fs.writeFileSync(fileOf(old), fs.readFileSync(fileOf(dir), 'utf8').replace(/,"hint":"[^"]*"/g, ''));
  const w = new Vault(old);
  await w.unlock(OTHER);
  assert.equal(w.state, 'open');
});

test('it ends, or locks itself, while the sync gets a new password: one of the two always opens it', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  v.add(git);
  const code = newRecovery();
  await v.ready({ password: 'another long password', code });
  // Dockyard ended before anybody knew whether the database has it
  const again = () => { const copy = folder(); fs.copyFileSync(path.join(dir, 'passwords.json'), path.join(copy, 'passwords.json')); return new Vault(copy); };
  for (const text of [WORD, CODE, 'another long password', code]) {
    const w = again();
    await w.unlock(text);
    assert.equal(w.list().length, 1);
    w.lock();
    // Without a sync, whichever is typed first is the right one
    const old = text === WORD || text === CODE;
    assert.deepEqual([await w.is(WORD), await w.is('another long password')], [old, !old]);
  }
  // With one, it says what it has
  for (const [row, now, not] of [['there', 'another long password', WORD], ['not there', WORD, 'another long password']] as const) {
    (await v.ready({}))();
    await v.ready({ password: 'another long password', code, row: 'there', same: true });
    const w = again();
    await w.unlock('another long password');
    w.lock();
    await w.unlock(WORD);
    w.lock();
    w.decided(row);
    await assert.rejects(w.unlock(not));
    await w.unlock(now);
    assert.equal(w.row, row === 'there' ? 'there' : '');
  }
  // The answer got lost, and it is another key
  const w = again();
  await w.unlock(WORD);
  await w.readyNew('a new long password', CODE, 2, 'new');
  w.decided('new');
  assert.equal(w.state, 'open');
  assert.equal(w.get(w.list()[0]!.id).password, git.password);
  const last = await v.ready({ password: 'another long password', code });
  v.lock();
  last();
  await assert.rejects(v.unlock(WORD));
  await v.unlock('another long password');
  // And another key, locked meanwhile
  const next = await v.readyNew('a third long password', CODE, 2);
  v.lock();
  next();
  assert.equal(v.state, 'locked');
  await v.unlock('a third long password');
  assert.equal(v.get(v.list()[0]!.id).password, git.password);
});
test('a password from before doesn’t open the spare file either', async () => {
  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  v.add(git);
  new Vault(dir);
  await v.password('another long password');
  await v.recovery(newRecovery());
  const copy = folder();
  fs.copyFileSync(path.join(dir, 'passwords.json.bak'), path.join(copy, 'passwords.json'));
  for (const text of [WORD, CODE]) await assert.rejects(new Vault(copy).unlock(text));
});
test('a backup takes the place of nothing, also with another password, and a damaged file doesn’t bring an old password over a new one', async () => {
  const [a, b] = [new Vault(folder()), new Vault(folder())];
  await a.make(WORD, CODE);
  a.add(git);
  await b.make('another long password', newRecovery());
  b.add({ ...git, user: 'here' });
  b.never('https://bank.example', true);
  assert.equal(b.restore(JSON.parse(JSON.stringify(a.copy()))), true);
  assert.deepEqual([b.state, b.count, b.left], ['open', 2, 1]);
  assert.equal(b.isNever('https://bank.example'), true);
  assert.equal(await b.unlockOld(WORD), true);
  assert.deepEqual([b.left, b.list().length], [0, 2]);
  assert.equal(b.restore(JSON.parse(JSON.stringify(b.copy()))), true);
  assert.equal(b.count, 2, 'what is here already isn’t there twice');
  // Also not from a backup of this one, on a computer without any
  const c = new Vault(folder());
  b.lock();
  b.restore(JSON.parse(JSON.stringify(a.copy())));
  c.restore(JSON.parse(JSON.stringify(b.copy())));
  await assert.rejects(c.unlock(WORD), says('wrong'));
  await b.unlock('another long password');
  await b.unlockOld(WORD);
  // The password of the backup alone doesn't count, and doesn't say that something was changed
  b.lock();
  b.restore(JSON.parse(JSON.stringify(a.copy())));
  await assert.rejects(b.unlock(WORD), says('wrong'));
  await b.unlock('another long password');
  assert.equal(await b.unlockOld(WORD), true);
  assert.equal(b.count, 2);

  const dir = folder();
  const v = new Vault(dir);
  await v.make(WORD, CODE);
  const id = v.add(git);
  new Vault(dir); // its spare has it as something new
  fs.writeFileSync(path.join(dir, 'passwords.json'), '{');
  const w = new Vault(dir);
  assert.deepEqual([Object.keys(w.news().secrets).filter((x) => x !== id && w.news().secrets[x]).length, w.news().secrets[id], w.news().lock], [1, undefined, null]);
});
test('no time is left as soon as it is over, without waiting for a timer', async () => {
  let now = 1_800_000_000_000;
  const v = new Vault(folder(), () => {}, () => now);
  await v.make(WORD, CODE);
  now += 16 * 60_000;
  assert.equal(v.state, 'locked');
});

test('how good a password is: words, years and rows of keys count for less', () => {
  const of = (...all: string[]) => all.map(strengthOf);
  assert.deepEqual(of('', 'abc', '12345678', 'aaaaaaaaaaaaaaaa'), [0, 0, 0, 0]);
  assert.ok(of('Password2024!', 'sunshine99', 'qwertyuiop12', 'Dockyard-2026').every((x) => x <= 1));
  assert.ok(of('Kp9!vault-secret-77').every((x) => x >= 2));
  assert.ok(of('correct horse battery staple').every((x) => x >= 3));
  assert.deepEqual(of('Apple-River42-Candle-Onion-Forest', 'xK9#mQ2$vLp7Rt!w'), [4, 4]);
  for (const p of ['short1!A', 'onlysmallones']) assert.ok(isShort(p) && strengthOf(p) < 2, 'what the old rule says stays so');
});
