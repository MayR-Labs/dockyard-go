import fs from 'node:fs';
import path from 'node:path';
import { isMail, lacks, type Letter, letterLacks, type MailView, MOST_MAIL, readLetter, readSender, readSenders, type Sender, senderFor, troubleOf, viewOfSender } from '../shared/mail.ts';
import { rec, str } from '../shared/read.ts';
import type { Saved } from '../shared/model.ts';
import { writeSafely } from './store.ts';

export interface Attached { name: string; data: Uint8Array }
export class MailTrouble extends Error {}
/** What locks a text with the account of Windows */
export interface Safe { isEncryptionAvailable(): boolean; encryptString(x: string): Buffer; decryptString(x: Buffer): string }
/** This computer itself, where nobody is in between. It is for tests, and for a server that somebody runs here */
const isHere = (host: string) => /^(localhost|127\.0\.0\.1)$/.test(host);

/**
 * Email through an account of the person. Nothing goes through MLabs, and nothing goes without a click on Send.
 *
 * The passwords are in a file of this computer that only its user can read, as the address of the database for the
 * sync is, and aren't in a backup. With the sync they go along, locked, unless somebody turned that off.
 */
export class Mail {
  readonly #file: string;
  readonly #state: () => Saved;
  readonly #safe: Safe | null;
  #senders: Sender[] = [];
  /** One was added, changed or taken away by the person here */
  readonly #kept: (gone?: string) => void;

  constructor(dir: string, state: () => Saved, safe: Safe | null = null, kept: (gone?: string) => void = () => {}) {
    this.#kept = kept;
    this.#file = path.join(dir, 'mail.json');
    this.#state = state;
    this.#safe = safe;
    try {
      const all = rec(JSON.parse(fs.readFileSync(this.#file, 'utf8')));
      this.#senders = readSenders(rec(typeof all.locked === 'string' ? JSON.parse(this.#safe!.decryptString(Buffer.from(all.locked, 'base64'))) : all).senders);
    } catch { /* there are none yet, or they are from another computer */ }
  }
  #write(): void {
    const text = JSON.stringify({ version: 1, senders: this.#senders });
    // As with the sync: on a Mac the keychain would ask again after every update, and on Linux there may be none
    writeSafely(this.#file, process.platform === 'win32' && this.#safe?.isEncryptionAvailable() ? JSON.stringify({ version: 1, locked: this.#safe.encryptString(text).toString('base64') }) : text);
  }
  view(): MailView { return { senders: this.#senders.map(viewOfSender), brands: this.#state().brands.map((b) => ({ id: b.id, name: b.name, email: b.email })) }; }

  /** Without a new password it is the one from before, but only for the same server. Otherwise it could be sent to another one */
  #whole(raw: unknown): Sender {
    const s = readSender(raw);
    const was = this.#senders.find((x) => x.id === s.id);
    if (!s.secret && was && was.kind === s.kind && was.host === s.host && was.user === s.user) s.secret = was.secret;
    const bad = lacks(s);
    if (bad) throw new MailTrouble(bad);
    return s;
  }
  /** A first message, to the person. It is kept only once they say that it arrived */
  async test(raw: unknown, to: unknown): Promise<string> {
    const s = this.#whole(raw);
    if (!isMail(to)) throw new MailTrouble('That isn’t an email address.');
    await this.#send(s, { to: [to], subject: 'It works', text: `Hello,\n\nDockyard can send email from ${s.from} now. You asked for this message, to see that it arrives.\n\nIf it was in your spam, say there that it is none.` }, [], '');
    return to;
  }
  keep(raw: unknown): void {
    const s = this.#whole(raw);
    this.#senders = this.#senders.some((x) => x.id === s.id) ? this.#senders.map((x) => (x.id === s.id ? s : x)) : [...this.#senders, s];
    if (this.#senders.length > 20) { this.#senders.pop(); throw new MailTrouble('There are 20 already.'); }
    this.#write();
    this.#kept();
  }
  forget(id: string): void { if (!this.#senders.some((s) => s.id === id)) return; this.#senders = this.#senders.filter((s) => s.id !== id); this.#write(); this.#kept(id); }
  /** For the other computers */
  carried(): Record<string, object> { return Object.fromEntries(this.#senders.map(({ id, ...s }) => [id, s])); }
  /** One from another computer. Null is that it was taken away there */
  take(id: string, raw: unknown): void {
    if (raw === null) { this.#senders = this.#senders.filter((s) => s.id !== id); this.#write(); return; }
    const [s] = readSenders([{ ...rec(raw), id }]);
    if (!s || s.id !== id || lacks(s)) return;
    // Both computers had set up the same one. Each keeps the same of the two
    const twin = this.#senders.find((x) => x.id !== id && x.kind === s.kind && x.from.toLowerCase() === s.from.toLowerCase() && x.host === s.host && x.user === s.user && x.brand === s.brand);
    if (twin && twin.id < id) return this.#kept(id);
    if (!twin && this.#senders.length >= 20 && !this.#senders.some((x) => x.id === id)) return;
    const rest = this.#senders.filter((x) => x !== twin);
    this.#senders = rest.some((x) => x.id === id) ? rest.map((x) => (x.id === id ? s : x)) : [...rest, s];
    this.#write();
    if (twin) this.#kept(twin.id);
  }

  /** Sends one, as it was shown. `from` is the id of the sender */
  async send(from: unknown, raw: unknown, files: Attached[]): Promise<string> {
    const s = this.#senders.find((x) => x.id === from);
    if (!s) throw new MailTrouble('That address isn’t set up any more.');
    const letter = readLetter(raw);
    const bad = letterLacks(letter);
    if (bad) throw new MailTrouble(bad);
    if (files.length > MOST_MAIL.files) throw new MailTrouble(`${MOST_MAIL.files} files at most go with one email.`);
    if (files.reduce((n, f) => n + f.data.length, 0) > MOST_MAIL.bytes) throw new MailTrouble('That is too large for an email. Most take 18 MB at most.');
    // Answers go to the address of the business, if it isn't this one
    const reply = this.#state().brands.find((b) => b.id === s.brand)?.email.trim() ?? '';
    await this.#send(s, letter, files, isMail(reply) && reply.toLowerCase() !== s.from.toLowerCase() ? reply : '');
    return letter.to.join(', ');
  }

  async #send(s: Sender, l: Letter, files: Attached[], replyTo: string): Promise<void> {
    const data = files.map((f) => ({ filename: f.name.replace(/[\r\n"\\/]/g, ' ').slice(0, 200), content: Buffer.from(f.data) }));
    if (s.kind === 'resend') return this.#resend(s, l, data, replyTo);
    const here = isHere(s.host);
    const { default: nodemailer } = await import('nodemailer'); // only once something is sent
    const out = nodemailer.createTransport({
      host: s.host, port: s.port, secure: s.port === 465, auth: { user: s.user, pass: s.secret }, connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000, disableFileAccess: true, disableUrlAccess: true,
      // The password never goes over a line that others can read
      ...(here ? { ignoreTLS: true } : { requireTLS: true, tls: { minVersion: 'TLSv1.2' as const } }),
    });
    try {
      const done = await out.sendMail({ from: { name: s.name, address: s.from }, to: l.to, ...(replyTo ? { replyTo } : {}), subject: l.subject, text: l.text, attachments: data });
      if (done.rejected.length) throw new MailTrouble(`The server took it, but not for ${done.rejected.join(', ')}.`);
    } catch (e) {
      if (e instanceof MailTrouble) throw e;
      const x = e as Error & { code?: string; response?: string; command?: string };
      throw new MailTrouble(troubleOf(s, { code: /STARTTLS/.test(x.message) && !/ssl|wrong version/i.test(x.message) ? 'ENOPLAIN' : x.code ?? '', said: x.response ?? '' }));
    } finally { out.close(); }
  }
  async #resend(s: Sender, l: Letter, files: { filename: string; content: Buffer }[], replyTo: string): Promise<void> {
    // The tests answer in its place
    const asked = process.env.DOCKYARD_TEST_RESEND;
    const at = asked && process.env.DOCKYARD_HOME && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(asked) ? asked : 'https://api.resend.com/emails';
    const from = s.name ? `"${s.name.replace(/["\\]/g, '')}" <${s.from}>` : s.from;
    const a = await fetch(at, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60_000), headers: { authorization: `Bearer ${s.secret}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: l.to, subject: l.subject, text: l.text, ...(replyTo ? { reply_to: replyTo } : {}), ...(files.length ? { attachments: files.map((f) => ({ filename: f.filename, content: f.content.toString('base64') })) } : {}) }),
    }).catch(() => { throw new MailTrouble(troubleOf(s, {})); });
    if (!a.ok) throw new MailTrouble(troubleOf(s, { status: a.status, said: str(rec(await a.json().catch(() => null)).message, '') }));
  }
  /** For the window: an answer, or what went wrong in words */
  async answer<T>(f: () => Promise<T> | T): Promise<T | { error: string; code: string }> {
    try { return await f(); } catch (e) {
      if (!(e instanceof MailTrouble)) console.error('mail', (e as Error).name); // what it says could have the password in it
      return { error: e instanceof MailTrouble ? e.message : 'That didn’t work. Try it again.', code: 'mail' };
    }
  }
  /** For a tool: who may send, and who does it for that business */
  ready(brand: string): { senders: { id: string; name: string; from: string }[]; first: string } {
    return { senders: this.#senders.map(({ id, name, from }) => ({ id, name, from })), first: senderFor(this.#senders, brand)?.id ?? '' };
  }
}
