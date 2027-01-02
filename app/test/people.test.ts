import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { readXml } from '../src/main/dav.ts';
import { People } from '../src/main/people.ts';
import { type Contact, nameOf, newContact } from '../src/shared/contacts.ts';
import { fromCard } from '../src/shared/vcard.ts';
// @ts-expect-error: it is plain JavaScript, which the tests of the app use too
import { davServer } from './dav.mjs';

const dirs: string[] = [];
const servers: { close(): void }[] = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); for (const s of servers) s.close(); });
const card = (uid: string, first: string, more = '') => `BEGIN:VCARD\r\nVERSION:3.0\r\nUID:${uid}\r\nN:;${first};;;\r\nFN:${first}\r\n${more}END:VCARD\r\n`;
function computer(start: Contact[] = [], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-people-'))) {
  dirs.push(dir);
  const x = { all: start, dir, people: null as unknown as People, names: () => x.all.map(nameOf).sort(), at: (n: string) => x.all.find((c) => nameOf(c) === n)!, set: (n: string, y: Partial<Contact>) => { x.all = x.all.map((c) => (nameOf(c) === n ? { ...c, ...y } : c)); }, drop: (...n: string[]) => { x.all = x.all.filter((c) => !n.includes(nameOf(c))); } };
  x.people = new People(dir, { all: () => x.all, set: (all) => { x.all = all; }, told: () => {} });
  return x;
}
async function pair(how: object = {}, start: Contact[] = [], more: object = {}) {
  const s = await davServer(how);
  servers.push(s);
  s.put('ada', card('u-ada', 'Ada', 'TEL;TYPE=CELL:0803\r\nPHOTO;ENCODING=b:AAAA\r\n'));
  s.put('ben', card('u-ben', 'Ben'));
  const c = computer(start);
  const login = { kind: 'other', url: s.url, user: 'ada', secret: 'pass' };
  const [book] = await c.people.look(login);
  const id = c.people.add({ ...login, book: book!.url, ...more });
  await c.people.sync(id);
  return { s, c, id, login, book: book!, view: () => c.people.view()[0]!, names: () => [...s.cards.values()].map((x: { text: string }) => nameOf(fromCard(x.text).card)).sort(), text: (n: string) => [...s.cards.values()].map((x: { text: string }) => x.text).find((t: string) => nameOf(fromCard(t).card) === n) ?? '' };
}

test('an answer in XML is read', () => {
  const x = readXml('<?xml version="1.0"?><!-- a --><D:a xmlns:D="DAV:"><b c="x>y"/>1 &lt; 2 &#233;<![CDATA[<z>]]></D:a>');
  assert.deepEqual([x.kids[0]!.name, x.kids[0]!.kids[0]!.name, x.kids[0]!.text], ['a', 'b', '1 < 2 é<z>']);
});
test('the list is found from the address alone, and its contacts come', async () => {
  const { c, book, view, s, login } = await pair();
  assert.deepEqual([book.name, c.names(), view().count, view().error], ['My & people', ['Ada', 'Ben'], 2, '']);
  assert.ok(view().at > 0 && !JSON.stringify(c.people.view()).includes('pass'), 'the screen never sees the password');
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(c.dir, 'accounts.json')).mode & 0o77, 0);
  await assert.rejects(c.people.look({ ...login, secret: 'wrong' }), /password isn’t right/);
  await assert.rejects(c.people.look({ ...login, url: 'http://example.com' }), /https/);
  const asked = s.asked.length;
  await c.people.all();
  assert.equal(s.asked.length, asked + 1, 'nothing is new, so it only asks for the list');
});
test('what is done on each side is done on the other', async () => {
  const { s, c, id, names, text } = await pair();
  c.set('Ada', { org: 'Sun', labels: ['Friends'] });
  c.all = [...c.all, newContact({ first: 'Cleo', home: id })];
  s.put('ben', card('u-ben', 'Ben', 'TITLE:Boss\r\n'));
  await c.people.sync(id);
  assert.deepEqual([names(), c.names()], [['Ada', 'Ben', 'Cleo'], ['Ada', 'Ben', 'Cleo']]);
  assert.ok(/ORG:Sun/.test(text('Ada')) && /PHOTO;ENCODING=b:AAAA/.test(text('Ada')), 'its picture stays');
  assert.deepEqual([c.at('Ben').title, c.at('Ada').labels], ['Boss', ['Friends']], 'the server leaves labels out. They stay here');
  const asked = s.asked.length;
  await c.people.sync(id);
  assert.equal(s.asked.length, asked + 1, 'and it isn’t sent again and again');
  // Both change the same one
  c.set('Ada', { phones: [...c.at('Ada').phones, { as: 'Work', value: '01' }] });
  s.put('ada', text('Ada').replace('END:', 'EMAIL:a@b.co\r\nEND:'));
  await c.people.sync(id);
  assert.deepEqual([c.at('Ada').phones.length, c.at('Ada').emails.length], [2, 1]);
  assert.ok(/EMAIL:a@b.co/.test(text('Ada')) && /TEL;TYPE=WORK:01|01/.test(text('Ada')));
  // And each deletes one
  c.drop('Cleo');
  s.cards.delete('ben');
  await c.people.sync(id);
  assert.deepEqual([names(), c.names()], [['Ada'], ['Ada']]);
});
test('a server that gives names of its own gets each one once', async () => {
  const { c, id, names } = await pair({ renames: true }, [], {});
  c.all = [...c.all, newContact({ first: 'Cleo', home: id, emails: [{ as: '', value: 'c@b.co' }] }), newContact({ first: 'Dan', home: id })];
  for (let i = 0; i < 2; i++) await c.people.sync(id);
  assert.deepEqual([names(), c.names()], [['Ada', 'Ben', 'Cleo', 'Dan'], ['Ada', 'Ben', 'Cleo', 'Dan']]);
  c.set('Cleo', { org: 'Moon' });
  await c.people.sync(id);
  assert.deepEqual([names().length, c.all.length], [4, 4]);
});
test('those that are only here stay here, or go along if somebody says so', async () => {
  const mine = () => [newContact({ first: 'Ada', phones: [{ as: '', value: '0803' }], note: 'mine' }), newContact({ first: 'Zoe' })];
  const a = await pair({}, mine());
  assert.deepEqual([a.names(), a.c.names()], [['Ada', 'Ben'], ['Ada', 'Ben', 'Zoe']], 'Ada is the same one');
  assert.match(a.text('Ada'), /NOTE:mine/);
  const b = await pair({}, mine(), { all: true });
  assert.deepEqual(b.names(), ['Ada', 'Ben', 'Zoe']);
  const c = await pair({}, [], { way: 'in' });
  c.c.set('Ada', { org: 'Sun' });
  c.c.drop('Ben');
  await c.c.people.sync(c.id);
  assert.deepEqual([c.names(), c.c.names(), /Sun/.test(c.text('Ada'))], [['Ada', 'Ben'], ['Ada'], false], 'only from there to here');
});
test('many that are gone at once are asked about', async () => {
  const many = Array.from({ length: 12 }, (_, i) => `P${i}`);
  const x = await pair();
  for (const n of many) x.s.put(n, card(n, n));
  await x.c.people.sync(x.id);
  assert.equal(x.c.all.length, 14);
  // There: somebody emptied the account
  const was = new Map(x.s.cards);
  x.s.cards.clear();
  await x.c.people.sync(x.id);
  assert.deepEqual([x.c.all.length, x.view().doubt], [14, { where: 'here', n: 14 }]);
  await x.c.people.sync(x.id, 'no');
  assert.deepEqual([x.s.cards.size, x.c.all.length, x.view().doubt], [14, 14, null], 'they are put back');
  assert.ok(was.size === 14);
  // Here
  x.c.drop(...many);
  await x.c.people.sync(x.id);
  assert.deepEqual([x.s.cards.size, x.view().doubt], [14, { where: 'there', n: 12 }]);
  await x.c.people.sync(x.id, 'no');
  assert.deepEqual([x.c.all.length, x.view().doubt], [14, null]);
  x.c.drop(...many);
  await x.c.people.sync(x.id, 'yes');
  assert.deepEqual([x.names(), x.c.names()], [['Ada', 'Ben'], ['Ada', 'Ben']]);
});
test('a second computer, and an account that is added again, make no doubles', async () => {
  const x = await pair();
  // The contacts came along with the sync of Dockyard, but what is tied to what didn't
  const other = computer(x.c.all);
  const id = other.people.add({ ...x.login, book: x.book.url });
  await other.people.sync(id);
  assert.deepEqual([id, other.all.length, x.s.cards.size], [x.id, 2, 2]);
  const fresh = computer();
  fresh.people.add({ ...x.login, book: x.book.url });
  await fresh.people.sync(x.id);
  assert.deepEqual(fresh.all.map((c) => c.id).sort(), x.c.all.map((c) => c.id).sort(), 'both call them the same');
  x.c.people.forget(x.id);
  assert.equal(x.c.people.view().length, 0);
  x.c.people.add({ ...x.login, book: x.book.url });
  await x.c.people.sync(x.id);
  assert.deepEqual([x.c.all.length, x.s.cards.size], [2, 2]);
  // And it is still known after a start
  const again = computer(x.c.all, x.c.dir);
  await again.people.all();
  assert.deepEqual([again.all.length, again.people.view()[0]!.error], [2, '']);
});
test('trouble loses nothing', async () => {
  const x = await pair();
  x.s.busy = true;
  x.c.set('Ada', { org: 'Sun' });
  await x.c.people.sync(x.id);
  assert.match(x.view().error, /busy/);
  assert.equal(x.c.all.length, 2);
  x.s.busy = false;
  x.s.secret = 'new';
  await x.c.people.sync(x.id);
  assert.match(x.view().error, /password/);
  x.c.people.add({ ...x.login, secret: 'new', book: x.book.url });
  await new Promise((r) => setTimeout(r, 10));
  await x.c.people.sync(x.id);
  assert.match(x.text('Ada'), /ORG:Sun/);
  x.s.put('team', 'BEGIN:VCARD\r\nVERSION:3.0\r\nUID:t\r\nFN:Team\r\nX-ADDRESSBOOKSERVER-KIND:group\r\nEND:VCARD\r\n');
  await x.c.people.sync(x.id);
  assert.deepEqual([x.c.names(), x.s.cards.size], [['Ada', 'Ben'], 3], 'a group isn’t a person');
});
test('an account goes to another computer with its name, and is taken away there without touching the server', async () => {
  const x = await pair();
  const kept: (string | undefined)[] = [];
  const other = computer();
  const people = new People(other.dir, { all: () => other.all, set: (all) => { other.all = all; }, told: () => {}, kept: (gone) => kept.push(gone) });
  const all = x.c.people.carried();
  assert.deepEqual(Object.keys(all), [x.id]);
  assert.ok(!('at' in all[x.id]!) && !('error' in all[x.id]!));
  people.take('someothername1', all[x.id]); // its name doesn't fit who and where
  assert.equal(people.view().length, 0);
  people.take(x.id, all[x.id]);
  await people.sync(x.id);
  assert.deepEqual([other.names(), people.view()[0]!.error, x.s.cards.size], [['Ada', 'Ben'], '', 2]);
  people.call(x.id, { name: 'Work', color: '#3b82d6' });
  assert.deepEqual([people.view()[0]!.name, (people.carried()[x.id] as { color: string }).color, kept], ['Work', '#3b82d6', [undefined]]);
  // Everything here makes way for what is elsewhere. That deletes nothing at the server
  people.anew();
  other.all = [];
  await people.sync(x.id);
  assert.deepEqual([other.names(), x.s.cards.size], [['Ada', 'Ben'], 2]);
  people.take(x.id, null);
  assert.deepEqual([people.view().length, kept.length, x.s.cards.size], [0, 1, 2], 'what comes from elsewhere isn’t told again');
});
