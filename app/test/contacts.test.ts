import assert from 'node:assert/strict';
import { test } from 'node:test';
import { birthdays, type Card, cardOf, type Contact, findIn, fullName, idFrom, join, mailsFor, nameOf, newContact, readBorn, readCard, readContact, sameNumber, samePerson, sorted, twins, weave } from '../src/shared/contacts.ts';
import { cardsIn, fromCard, patchCard, toCard } from '../src/shared/vcard.ts';

const ada = () => newContact({ id: 'adaadaada01', first: 'Ada', last: 'Obi', org: 'Sun; Lamps, Ltd', emails: [{ as: 'Work', value: 'ada@sun.co' }, { as: 'Her boat', value: 'boat@sun.co' }], phones: [{ as: 'Mobile', value: '+234 803 000 1111' }], places: [{ as: 'Home', street: '1, Marina\nFlat 2', city: 'Lagos', region: 'LA', code: '100001', country: 'Nigeria' }], born: '--02-29', note: 'Likes tea;\nand, maps \\o/', labels: ['Friends'] });

test('a contact goes into a card and comes out the same', () => {
  const c = ada();
  const text = toCard(c);
  assert.ok(text.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 76));
  const back = fromCard(text);
  assert.deepEqual(back.card, cardOf(c));
  assert.equal(back.uid, 'dockyard-adaadaada01');
  const long = newContact({ first: 'É'.repeat(100), note: '日本'.repeat(300) });
  assert.deepEqual(fromCard(toCard(long)).card, cardOf(long));
});
test('cards of others are read: Apple, Google, Android and old ones', () => {
  const apple = fromCard('BEGIN:VCARD\r\nVERSION:3.0\r\nN:Bello;Tunde;;Dr.;\r\nFN:Dr. Tunde Bello\r\nORG:Clinic;Heart\r\nitem1.EMAIL;type=INTERNET;type=pref:t@b.co\r\nitem1.X-ABLabel:_$!<Work>!$_\r\nitem2.TEL:+1 (555) 010-9999\r\nitem2.X-ABLabel:Boat\r\nTEL;type=CELL;type=VOICE;type=pref:+15550101111\r\nBDAY;X-APPLE-OMIT-YEAR=1604:1604-03-09\r\nEND:VCARD');
  assert.deepEqual([apple.card.first, apple.card.prefix, apple.card.org, apple.card.born], ['Tunde', 'Dr.', 'Clinic', '--03-09']);
  assert.deepEqual(apple.card.emails, [{ as: 'Work', value: 't@b.co' }]);
  assert.deepEqual(apple.card.phones.map((p) => p.as), ['Boat', 'Mobile']);
  const old = fromCard(cardsIn('BEGIN:VCARD\nVERSION:2.1\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=C3=81lvarez;Jos=C3=A9;;;\nTEL;CELL:0803\nNOTE;ENCODING=QUOTED-PRINTABLE:one=0D=0Atwo and =\nthree\nEND:VCARD\n')[0]!);
  assert.deepEqual([old.card.last, old.card.first, old.card.note, old.card.phones[0]!.as], ['Álvarez', 'José', 'one\ntwo and three', 'Mobile']);
  const four = fromCard('BEGIN:VCARD\nVERSION:4.0\nFN:Mary Ann Smith\nTEL;VALUE=uri;TYPE="voice,home":tel:+1-555-0100\nBDAY:19850412\nCATEGORIES:myContacts,Team\nEND:VCARD');
  assert.deepEqual([four.card.first, four.card.last, four.card.phones[0], four.card.born, four.card.labels], ['Mary Ann', 'Smith', { as: 'Home', value: '+1-555-0100' }, '1985-04-12', ['Team']]);
  const shop = fromCard('BEGIN:VCARD\nVERSION:3.0\nN:;;;;\nFN:Sun Lamps\nORG:Sun Lamps\nEND:VCARD').card;
  assert.deepEqual([shop.first, nameOf(shop)], ['', 'Sun Lamps']);
  assert.equal(cardsIn('BEGIN:VCARD\nFN:A\nEND:VCARD\nrubbish\nBEGIN:VCARD\nFN:B\nEND:VCARD').length, 2);
  assert.equal(cardsIn('hello').length, 0);
});
test('a card of an account keeps what Dockyard doesn’t know', () => {
  const text = 'BEGIN:VCARD\r\nVERSION:3.0\r\nUID:x1\r\nN:Obi;Ada;;;\r\nFN:Ada Obi\r\nORG:Sun;Sales\r\nPHOTO;ENCODING=b;TYPE=JPEG:AAAA\r\nitem1.EMAIL;type=INTERNET;type=pref:ada@sun.co\r\nitem1.X-ABLabel:_$!<Work>!$_\r\nitem2.X-ABRELATEDNAMES:Ngozi\r\nitem2.X-ABLabel:_$!<Mother>!$_\r\nX-MINE:yes\r\nEND:VCARD\r\n';
  const { card } = fromCard(text);
  const now = { ...card, org: 'Moon', emails: [...card.emails, { as: 'Boat', value: 'b@sun.co' }], phones: [{ as: 'Mobile', value: '0803' }] };
  const out = patchCard(text, now);
  for (const x of ['PHOTO;ENCODING=b;TYPE=JPEG:AAAA', 'X-MINE:yes', 'ORG:Moon;Sales', 'item1.EMAIL;type=INTERNET;type=pref:ada@sun.co', 'item2.X-ABLabel:_$!<Mother>!$_', 'UID:x1', 'FN:Ada Obi', 'TEL;TYPE=CELL:0803']) assert.ok(out.includes(x), `${x}\n${out}`);
  assert.deepEqual(fromCard(out).card, readCard(now));
  const less = patchCard(out, { ...readCard(now), emails: [] });
  assert.ok(!/EMAIL|item1/.test(less) && less.includes('Mother') && less.includes('PHOTO'), less);
  assert.equal(patchCard(text, card), text);
});
test('changes on both sides come together', () => {
  const was = cardOf(ada());
  const mine: Card = { ...was, title: 'Boss', phones: [...was.phones, { as: 'Home', value: '01 222' }] };
  const theirs: Card = { ...was, org: 'Moon', phones: [{ as: 'Work', value: '01 333' }] };
  const both = weave(mine, was, theirs, was);
  assert.deepEqual([both.card.title, both.card.org, both.news], ['Boss', 'Moon', true]);
  assert.deepEqual(both.card.phones.map((p) => p.value), ['01 222', '01 333'], 'one was added on each side, and one taken out there');
  assert.equal(weave(was, was, theirs, was).news, false, 'what they did is no news to them');
  assert.equal(weave(theirs, was, theirs, was).news, false);
  // The account doesn't keep labels. That isn't a change, neither here nor there
  const lossy = { ...was, labels: [] };
  const again = weave(was, was, { ...lossy, org: 'Moon' }, lossy);
  assert.deepEqual([again.card.labels, again.card.org, again.news], [['Friends'], 'Moon', false]);
});
test('they are found, and put in order', () => {
  const all = [ada(), newContact({ first: 'Émile', last: 'Zola', emails: [{ as: '', value: 'e@zola.fr' }], star: true }), newContact({ org: 'Bakery', phones: [{ as: '', value: '(01) 234-5678' }] })];
  const who = (q: string) => findIn(all, q).map(nameOf);
  assert.deepEqual([who('emile'), who('lagos ada'), who('01234'), who('0803'), who('nobody')], [['Émile Zola'], ['Ada Obi'], ['Bakery'], ['Ada Obi'], []]);
  assert.deepEqual(sorted(all, 'last').map(nameOf), ['Bakery', 'Ada Obi', 'Émile Zola']);
  assert.deepEqual(mailsFor(all, 'zo'), [{ name: 'Émile Zola', mail: 'e@zola.fr' }]);
  assert.equal(fullName(newContact({ prefix: 'Dr.', first: 'A', last: 'B', suffix: 'PhD' })), 'Dr. A B, PhD');
});
test('birthdays, also on a leap day', () => {
  const on = (born: string, today: string) => birthdays([newContact({ born })], new Date(`${today}T10:00:00`), 400).map((x) => [x.days, x.age])[0];
  assert.deepEqual(on('1990-01-03', '2027-01-01'), [2, 37]);
  assert.deepEqual(on('--01-01', '2027-01-01'), [0, null]);
  assert.deepEqual(on('2000-02-29', '2027-02-27'), [1, 27]);
  assert.deepEqual(on('1990-12-31', '2027-01-01'), [364, 37]);
  assert.deepEqual([readBorn('1985-02-30'), readBorn('--02-29'), readBorn('x')], ['', '--02-29', '']);
});
test('two of the same are found, and become one', () => {
  const c = (id: string, x: Partial<Contact>) => newContact({ id, ...x });
  const a = c('aaaaaaaa', { first: 'Ada', last: 'Obi', emails: [{ as: 'Work', value: 'Ada@Sun.co' }], note: 'Tea' });
  const b = c('bbbbbbbb', { first: 'Ada', emails: [{ as: '', value: 'ada@sun.co' }], phones: [{ as: '', value: '08030001111' }], note: 'Maps', home: 'homehome1', uid: 'u' });
  const wife = c('cccccccc', { first: 'Ngozi', last: 'Eze', phones: [{ as: '', value: '+234 803 000 1111' }] });
  const d = c('dddddddd', { phones: [{ as: '', value: '+2348030002222' }] }), e = c('eeeeeeee', { first: 'Sam', phones: [{ as: '', value: '0803 000 2222' }] });
  assert.deepEqual(twins([a, b, wife, d, e]).map((g) => g.map((x) => x.id)), [['aaaaaaaa', 'bbbbbbbb'], ['dddddddd', 'eeeeeeee']], 'a shared telephone isn’t enough');
  assert.equal(twins([a, b], new Set(['aaaaaaaa bbbbbbbb'])).length, 0);
  const one = join([a, b]);
  assert.deepEqual([one.id, one.home, nameOf(one), one.emails.length, one.phones.length, one.note], ['bbbbbbbb', 'homehome1', 'Ada Obi', 1, 1, 'Maps\n\nTea']);
  assert.ok(sameNumber('0803 000 1111', '+2348030001111') && !sameNumber('123', '4123'));
  assert.ok(samePerson(a, { ...a, emails: [] }) && !samePerson(a, wife));
  assert.ok(/^[a-z0-9]{21}$/.test(idFrom('x')) && idFrom('x') !== idFrom('y') && idFrom('x') === idFrom('x'));
});
test('what is odd is mended', () => {
  const c = readContact({ id: '../x', first: 5, emails: [{ value: ' a@b.co ' }, { value: 'a@b.co' }, null], labels: ['a', 'a', ''], star: 'yes', home: 'x y' });
  assert.deepEqual([c.first, c.emails.length, c.labels, c.star, c.home], ['', 1, ['a'], false, '']);
});

test('tables of Google, Outlook and others are read, and one is written', async () => {
  const { readContactFile, toTable } = await import('../src/shared/contactfile.ts');
  const google = readContactFile('First Name,Last Name,Labels,Birthday,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value,Address 1 - Label,Address 1 - Street,Address 1 - City,Organization Name\r\nAda,Obi,Friends ::: * myContacts ::: * starred,1985-04-12,* Work,a@b.co ::: c@b.co,Mobile,+234 1,Home,1 Marina,Lagos,Sun\r\n,,,,,,,,,,,\r\n');
  assert.ok(typeof google !== 'string' && google.length === 1);
  const [a] = google;
  assert.deepEqual([a!.star, a!.card.labels, a!.card.emails, a!.card.phones[0]!.as, a!.card.places[0]!.city, a!.card.born], [true, ['Friends'], [{ as: 'Work', value: 'a@b.co' }, { as: 'Work', value: 'c@b.co' }], 'Mobile', 'Lagos', '1985-04-12']);
  const outlook = readContactFile('"First Name","Last Name","Company","Job Title","E-mail Address","Mobile Phone","Business Phone","Business Street","Business City","Birthday"\n"Ben","Eze","Moon","Boss","b@m.co","0803","01 2","2 Road","Abuja","4/12/1990"');
  assert.ok(typeof outlook !== 'string');
  assert.deepEqual([outlook[0]!.card.org, outlook[0]!.card.title, outlook[0]!.card.phones, outlook[0]!.card.places[0]!.as, outlook[0]!.card.born], ['Moon', 'Boss', [{ as: 'Mobile', value: '0803' }, { as: 'Work', value: '01 2' }], 'Work', '1990-04-12']);
  const plain = readContactFile('name;email;phone\nMary Ann Smith;m@s.co;123');
  assert.ok(typeof plain !== 'string');
  assert.deepEqual([plain[0]!.card.first, plain[0]!.card.last, plain[0]!.card.phones[0]!.value], ['Mary Ann', 'Smith', '123']);
  assert.match(String(readContactFile('a,b\n1,2')), /first line/);
  const c = { ...ada(), star: true, note: '=SUM(A1)' };
  const back = readContactFile(toTable([c]));
  assert.ok(typeof back !== 'string');
  assert.deepEqual([back[0]!.card.places, back[0]!.card.phones, back[0]!.star, back[0]!.card.note], [c.places, c.phones, true, '\'=SUM(A1)']);
});
test('they have a file of their own, and go along with the sync', async () => {
  const [{ Store }, { compose, flatten, worthKeeping }, fs, os, path] = await Promise.all([import('../src/main/store.ts'), import('../src/shared/sync/records.ts'), import('node:fs'), import('node:os'), import('node:path')]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-contacts-'));
  try {
    const s = new Store(d);
    s.flush();
    assert.ok(!fs.existsSync(path.join(d, 'contacts.json')), 'without anybody all is as before');
    s.state.contacts = [ada()];
    s.flush();
    const raw = JSON.parse(fs.readFileSync(path.join(d, 'dockyard.json'), 'utf8'));
    assert.ok(raw.version === 4 && !('contacts' in raw));
    const again = new Store(d).state;
    assert.deepEqual(again.contacts, [ada()].map((c, i) => ({ ...c, at: again.contacts[i]!.at })));
    assert.ok(worthKeeping(again));
    const how = { device: 'd1', ownLayout: false, others: {} };
    const flat = flatten(again, {}, how);
    assert.ok(flat['contact:adaadaada01']);
    const all = Object.fromEntries(Object.entries(flat).map(([k, f]) => [k, { f: Object.fromEntries(Object.entries(f).map(([n, v]) => [n, [v, '1'] as [typeof v, string]])) }]));
    assert.deepEqual(compose(all, { ...again, contacts: [] }, how).contacts, again.contacts);
  } finally { fs.rmSync(d, { recursive: true }); }
});
