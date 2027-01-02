import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { Mail } from '../src/main/mail.ts';
import { readBill, readBrand } from '../src/shared/bills.ts';
import { billLetter, isMail, lacks, letterLacks, readLetter, readSender, readSenders, readTo, senderFor, troubleOf } from '../src/shared/mail.ts';
import { firstState } from '../src/shared/model.ts';
import { readPay } from '../src/shared/shop.ts';

const made: string[] = [];
const dir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-')); made.push(d); return d; };
const servers: (net.Server | http.Server)[] = [];
after(() => { for (const s of servers) s.close(); for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

/** Just enough of a mail server */
async function post(how: { no?: string } = {}) {
  const got: { auth: string; from: string; to: string[]; text: string }[] = [];
  let bytes = '';
  const s = net.createServer((c) => {
    let [now, data, buffer] = [{ auth: '', from: '', to: [] as string[], text: '' }, false, ''];
    c.on('error', () => {});
    c.write('220 here\r\n');
    c.on('data', (d) => {
      buffer += d.toString('latin1'); bytes += d.toString('latin1');
      for (;;) {
        const end = buffer.indexOf(data ? '\r\n.\r\n' : '\r\n');
        if (end < 0) return;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + (data ? 5 : 2));
        if (data) { now.text = line; got.push(now); now = { auth: now.auth, from: '', to: [], text: '' }; data = false; c.write('250 taken\r\n'); continue; }
        if (/^EHLO/.test(line)) c.write('250-here\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH PLAIN/.test(line)) { now.auth = Buffer.from(line.slice(11), 'base64').toString(); c.write(now.auth.endsWith('\0right') ? '235 ok\r\n' : '535 5.7.8 Username and Password not accepted\r\n'); }
        else if (/^MAIL FROM/.test(line)) { now.from = line; c.write('250 ok\r\n'); }
        else if (/^RCPT TO/.test(line)) { if (how.no && line.includes(how.no)) c.write('550 no such person\r\n'); else { now.to.push(line); c.write('250 ok\r\n'); } }
        else if (line === 'DATA') { data = true; c.write('354 go\r\n'); }
        else if (line === 'STARTTLS') c.write('502 not here\r\n');
        else if (line === 'QUIT') c.end('221 bye\r\n');
        else c.write('250 ok\r\n');
      }
    });
  });
  servers.push(s);
  await new Promise<void>((r) => s.listen(0, r));
  return { port: (s.address() as AddressInfo).port, got, bytes: () => bytes };
}
const B = 'brandbrand12';
const state = () => ({ ...firstState(), brands: [readBrand({ id: B, name: 'Lampery', email: 'hello@lampery.example' })] });
const sender = (port: number, x: object = {}) => ({ id: 'sendersender', kind: 'smtp', name: 'Lampery', from: 'sales@lampery.example', host: '127.0.0.1', port, user: '', secret: 'right', brand: B, ...x });

test('addresses: what is one, and what could smuggle something in', () => {
  for (const x of ['a@b.co', 'ada.obi+x@mail.example.com', "o'neil@example.org"]) assert.ok(isMail(x), x);
  for (const x of ['', 'a@b', 'a b@c.de', 'a@b.co\nBcc: x@y.zz', '<a@b.co>', 'a@b.co,c@d.ee', 'a@@b.co', null]) assert.ok(!isMail(x), String(x));
  assert.deepEqual(readTo(' a@b.co, c@d.ee;a@b.co '), ['a@b.co', 'c@d.ee']);
  assert.equal(readLetter({ to: ['a@b.co'], subject: 'Hi\r\nBcc: x@y.zz', text: 'x' }).subject, 'Hi Bcc: x@y.zz');
  assert.match(letterLacks({ to: ['1@a.co', '2@a.co', '3@a.co', '4@a.co', '5@a.co', '6@a.co'], subject: 'x', text: '' }), /newsletters/);
});
test('a sender: Gmail knows its server, and an app password is taken as Google shows it', () => {
  const g = readSender({ kind: 'gmail', from: 'ada@gmail.com', secret: 'abcd efgh ijkl mnop', host: 'evil.example' });
  assert.deepEqual([g.host, g.port, g.user, g.secret, lacks(g)], ['smtp.gmail.com', 465, 'ada@gmail.com', 'abcdefghijklmnop', '']);
  assert.equal(readSender({ kind: 'smtp', secret: 'my own words here', host: 'mail.a.co' }).secret, 'my own words here');
  assert.equal(readSender({ host: 'https://Mail.Example.com:465/x' }).host, 'mail.example.com');
  assert.match(lacks(readSender({ kind: 'resend', from: 'a@b.co', secret: 'sk_1' })), /re_/);
  assert.equal(readSenders([{ from: 'a@b.co' }, { from: 'x', secret: 'y' }, 5]).length, 0);
  const all = [{ id: 1, brand: '' }, { id: 2, brand: B }];
  assert.deepEqual([senderFor(all, B)?.id, senderFor(all, 'other')?.id, senderFor(all.slice(1), 'other')?.id], [2, 1, 2]);
});
test('the words that go with an invoice', () => {
  const brand = readBrand({ id: B, name: 'Lampery', pay: 'First Bank\n0123' });
  const b = readBill({ id: 'billbillbill', brand: B, number: 'INV-0007', currency: 'NGN', state: 'sent', due: '2027-03-15', to: { name: 'Ada', email: 'ada@example.com' }, items: [{ qty: 2, price: 5000 }] });
  const l = billLetter(b, brand, [readPay({ id: 'paypaypay001', bill: b.id, much: 4000 })]);
  assert.deepEqual([l.to, l.subject], [['ada@example.com'], 'Invoice INV-0007 from Lampery']);
  assert.match(l.text, /^Hello Ada,\n\nHere is invoice INV-0007\. ₦6,000\.00 of ₦10,000\.00 is still due, by 15 March 2027\.\n\nHow to pay:\nFirst Bank\n0123\n\nThank you,\nLampery$/);
  const r = billLetter({ ...b, kind: 'receipt', state: 'paid', number: 'REC-1' }, brand);
  assert.ok(r.text.includes('Thank you for your payment of ₦10,000.00') && !r.text.includes('How to pay'));
  assert.deepEqual(billLetter({ ...b, to: { ...b.to, email: 'none yet' } }, brand).to, []);
});
test('it goes out as it was shown, with its file, from the right one', async () => {
  const p = await post();
  const d = dir();
  const mail = new Mail(d, state);
  assert.equal(await mail.test(sender(p.port), 'me@example.com'), 'me@example.com');
  assert.equal(mail.view().senders.length, 0, 'a test keeps nothing');
  mail.keep(sender(p.port));
  assert.ok(!JSON.stringify(mail.view()).includes('right'), 'the window never sees the password');
  assert.equal(await mail.send('sendersender', { to: ['ada@example.com', 'bola@example.com'], subject: 'Rechnung für Çelik ₦', text: 'Grüße\n.\nEnde' }, [{ name: 'Invoice "1".pdf', data: new TextEncoder().encode('%PDF-1.7 x') }]), 'ada@example.com, bola@example.com');
  const m = p.got.at(-1)!;
  assert.equal(m.auth, '\0sales@lampery.example\0right');
  assert.equal(m.to.length, 2);
  assert.match(m.text, /^From: Lampery <sales@lampery\.example>/m);
  assert.match(m.text, /^Reply-To: hello@lampery\.example/m);
  assert.match(m.text, /^Subject: =\?UTF-8\?/m);
  assert.ok(m.text.includes(Buffer.from('%PDF-1.7 x').toString('base64')));
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(d, 'mail.json')).mode & 0o777, 0o600);
  const again = new Mail(d, state);
  assert.equal(again.view().senders[0]!.from, 'sales@lampery.example');
  again.forget('sendersender');
  assert.ok(!fs.readFileSync(path.join(d, 'mail.json'), 'utf8').includes('right'));
  await assert.rejects(again.send('sendersender', { to: ['a@b.co'], subject: 'x', text: '' }, []), /isn’t set up/);
});
test('the password from before is only for the server from before', async () => {
  const [p, other] = [await post(), await post()];
  const mail = new Mail(dir(), state);
  mail.keep(sender(p.port));
  mail.keep(sender(p.port, { name: 'New name', secret: '' }));
  assert.equal(mail.view().senders[0]!.name, 'New name');
  await mail.test(sender(p.port, { secret: '' }), 'me@example.com');
  await assert.rejects(mail.test(sender(other.port, { secret: '', host: 'localhost' }), 'me@example.com'), /password is missing/);
  assert.equal(other.got.length, 0);
});
test('what goes wrong is said in words', async () => {
  const p = await post({ no: 'nobody' });
  const mail = new Mail(dir(), state);
  await assert.rejects(mail.test(sender(p.port, { secret: 'wrong' }), 'me@example.com'), /doesn’t take that address and password.*not accepted/s);
  mail.keep(sender(p.port));
  await assert.rejects(mail.send('sendersender', { to: ['nobody@example.com'], subject: 'x', text: '' }, []), /no such person/);
  await assert.rejects(mail.send('sendersender', { to: ['ada@example.com', 'nobody@example.com'], subject: 'x', text: '' }, []), /not for nobody@example.com/);
  await assert.rejects(mail.send('sendersender', { to: ['ada@example.com'], subject: 'x', text: '' }, [{ name: 'a.pdf', data: new Uint8Array(19_000_000) }]), /too large/);
  await assert.rejects(mail.test(sender(1), 'me@example.com'), /didn’t answer on port 1|no safe connection/);
  assert.match(troubleOf({ kind: 'gmail', host: 'smtp.gmail.com', port: 465 }, { code: 'EAUTH' }), /16 letters/);
  assert.ok(!troubleOf({ kind: 'resend', host: '', port: 0 }, { status: 422, said: 'bad re_secret123' }).includes('secret123'));
});
test('without a safe connection the password doesn’t leave', { skip: process.platform === 'win32' }, async () => {
  const p = await post();
  await assert.rejects(new Mail(dir(), state).test(sender(p.port, { host: '0.0.0.0' }), 'me@example.com'), /no safe connection/);
  assert.ok(!/AUTH/.test(p.bytes()) && p.got.length === 0);
});
test('Resend gets the key and the file, and its answers are understood', async () => {
  const got: { key: string; body: { from: string; to: string[]; reply_to?: string; attachments?: { filename: string; content: string }[] } }[] = [];
  let status = 200;
  const s = http.createServer((q, a) => { let all = ''; q.on('data', (d) => { all += d; }); q.on('end', () => { got.push({ key: q.headers.authorization ?? '', body: JSON.parse(all) }); a.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(status === 200 ? { id: 'x' } : { message: 'The lampery.example domain is not verified.' })); }); });
  servers.push(s);
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  Object.assign(process.env, { DOCKYARD_HOME: 'x', DOCKYARD_TEST_RESEND: `http://127.0.0.1:${(s.address() as AddressInfo).port}/` });
  try {
    const mail = new Mail(dir(), state);
    mail.keep(sender(0, { kind: 'resend', secret: 're_abc' }));
    await mail.send('sendersender', { to: ['ada@example.com'], subject: 'x', text: 'y' }, [{ name: 'a.pdf', data: new TextEncoder().encode('%PDF-') }]);
    assert.deepEqual([got[0]!.key, got[0]!.body.from, got[0]!.body.reply_to, got[0]!.body.attachments![0]!.filename], ['Bearer re_abc', '"Lampery" <sales@lampery.example>', 'hello@lampery.example', 'a.pdf']);
    status = 403;
    await assert.rejects(mail.send('sendersender', { to: ['ada@example.com'], subject: 'x', text: 'y' }, []), /has to be verified.*not verified/s);
    status = 401;
    await assert.rejects(mail.send('sendersender', { to: ['ada@example.com'], subject: 'x', text: 'y' }, []), /doesn’t know that key/);
  } finally { delete process.env.DOCKYARD_TEST_RESEND; delete process.env.DOCKYARD_HOME; }
});
test('an address goes to another computer, and the same one that both had is there once', () => {
  const gone: string[][] = [[], []];
  const [a, b] = gone.map((g) => new Mail(dir(), state, null, (x) => { if (x) g.push(x); })) as [Mail, Mail];
  a.keep(sender(1, { id: 'aaaaaaaa' }));
  b.keep(sender(1, { id: 'bbbbbbbb', name: 'The same' }));
  b.take('aaaaaaaa', a.carried().aaaaaaaa);
  a.take('bbbbbbbb', { ...b.carried().aaaaaaaa, name: 'The same' });
  assert.deepEqual([a, b].map((m) => m.view().senders.map((s) => s.id)), [['aaaaaaaa'], ['aaaaaaaa']]);
  assert.deepEqual(gone, [['bbbbbbbb'], ['bbbbbbbb']], 'and both take the same one away');
  b.take('aaaaaaaa', null);
  assert.equal(b.view().senders.length, 0);
});
