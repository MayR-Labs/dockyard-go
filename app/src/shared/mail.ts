// Email through the person's own provider: what a sender is, and what a message says

import { type Bill, BILL_KINDS, type Brand, dayText, moneyText, totals } from './bills.ts';
import { type Pay, paidUp } from './shop.ts';
import { id, isId, list, oneOf, rec, str, within } from './read.ts';

export const MAIL_KINDS = { gmail: 'Gmail', domain: 'My own domain', resend: 'Resend', smtp: 'Another one' } as const;
export type MailKind = keyof typeof MAIL_KINDS;
/** Where the post of a domain usually is. Each asks for the whole address, and most for a password that is only for programs */
export const HOSTS = {
  google: { name: 'Google Workspace', host: 'smtp.gmail.com', port: 465, note: 'With an app password, as for Gmail. Whoever runs your Workspace has to allow them.' },
  zoho: { name: 'Zoho Mail', host: 'smtp.zoho.com', port: 465, note: 'Paid plans use smtppro.zoho.com. Your data may be in another country, such as smtp.zoho.eu.' },
  private: { name: 'Namecheap Private Email', host: 'mail.privateemail.com', port: 465, note: 'With the password of the mailbox.' },
  hostinger: { name: 'Hostinger', host: 'smtp.hostinger.com', port: 465, note: 'With the password of the mailbox.' },
  fastmail: { name: 'Fastmail', host: 'smtp.fastmail.com', port: 465, note: 'With an app password, from Settings → Privacy & Security.' },
  cpanel: { name: 'My web host (cPanel and the like)', host: '', port: 465, note: 'Most often it is mail. and your domain, with the password of the mailbox. Your host has it under Email Accounts → Connect Devices.' },
} as const;
export type HostName = keyof typeof HOSTS;

/** One address that Dockyard may send from. The password or the key is only in the main process and its file */
export interface Sender { id: string; kind: MailKind; name: string; from: string; host: string; port: number; user: string; secret: string; /** The business that uses it first. Empty is any */ brand: string }
export type SenderView = Omit<Sender, 'secret'>;
export const viewOfSender = ({ secret: _, ...x }: Sender): SenderView => x;
export interface MailView { senders: SenderView[]; brands: { id: string; name: string; email: string }[] }

const words = (x: unknown, most: number) => str(x, '').replace(/[\r\n\0]+/g, ' ').trim().slice(0, most);
export const isMail = (x: unknown): x is string => typeof x === 'string' && x.length <= 254 && /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\.]{2,}$/.test(x);
export const domainOf = (mail: string): string => mail.slice(mail.lastIndexOf('@') + 1).toLowerCase();
/** What was typed as a server: without https:// and what comes after it */
const hostOf = (x: unknown) => words(x, 253).replace(/^[a-z]+:\/\//i, '').replace(/[/:].*$/, '').toLowerCase();
export function readSender(raw: unknown): Sender {
  const s = rec(raw);
  const kind = oneOf(s.kind, Object.keys(MAIL_KINDS) as MailKind[], 'smtp');
  const from = words(s.from, 254);
  const gmail = kind === 'gmail' || /^smtp\.gmail\.com$/i.test(str(s.host, ''));
  // Google shows an app password in four groups, and people copy it that way
  const secret = str(s.secret, '').trim().slice(0, 500);
  return {
    id: id(s.id), kind, name: words(s.name, 120), from, host: kind === 'gmail' ? 'smtp.gmail.com' : kind === 'resend' ? '' : hostOf(s.host), port: kind === 'gmail' ? 465 : Math.round(within(s.port, 1, 65_535, 465)),
    user: kind === 'resend' ? '' : words(s.user, 254) || from, secret: gmail && /^([a-z]{4}\s){3}[a-z]{4}$/i.test(secret) ? secret.replace(/\s/g, '') : secret, brand: isId(s.brand) ? s.brand : '',
  };
}
export const readSenders = (raw: unknown): Sender[] => list(raw).map(readSender).filter((s) => isMail(s.from) && s.secret).slice(0, 20);
/** What is missing, in words, or nothing */
export function lacks(s: Sender): string {
  if (!isMail(s.from)) return 'That isn’t an email address.';
  if (!s.secret) return s.kind === 'resend' ? 'The key is missing.' : 'The password is missing.';
  if (s.kind === 'resend') return /^re_\w+/.test(s.secret) ? '' : 'A key of Resend begins with re_.';
  return /^([a-z0-9-]+\.)*[a-z0-9-]+$/.test(s.host) ? '' : 'Which server sends it? It looks like mail.example.com.';
}
/** Its own first, then one that belongs to no business, then any */
export const senderFor = <T extends { brand: string }>(all: T[], brand: string): T | undefined => all.find((s) => brand && s.brand === brand) ?? all.find((s) => !s.brand) ?? all[0];

// ---------- a message ----------

export const MOST_MAIL = { to: 5, bytes: 18_000_000, files: 10 } as const;
export interface Letter { to: string[]; subject: string; text: string }
/** Several with a comma between them. It is for a customer and maybe their bookkeeper, not for a mailing list */
export const readTo = (x: string): string[] => [...new Set(x.split(/[,;\s]+/).filter(Boolean))];
export function readLetter(raw: unknown): Letter { const l = rec(raw); return { to: list(l.to).filter(isMail).slice(0, MOST_MAIL.to + 1), subject: words(l.subject, 300), text: str(l.text, '').slice(0, 20_000) }; }
export function letterLacks(l: Letter): string {
  if (!l.to.length) return 'To whom? Type an email address.';
  if (l.to.length > MOST_MAIL.to) return `Dockyard sends to ${MOST_MAIL.to} at once at most. For more, use a service for newsletters.`;
  return l.subject ? '' : 'It has no subject yet.';
}
/** The words that go with an invoice. They can be changed before it is sent */
export function billLetter(b: Bill, brand: Brand, pays: Pay[] = []): Letter {
  const t = totals(paidUp(b, pays));
  const kind = (b.look.title.trim() || BILL_KINDS[b.kind]).toLowerCase();
  const name = [kind, b.number].filter(Boolean).join(' ');
  const m = (n: number) => moneyText(n, b.currency);
  const first = b.kind === 'receipt' ? `Thank you for your payment of ${m(t.total)}. Your ${name} is attached.`
    : b.kind === 'quote' ? `Here is our ${name}, for ${m(t.total)}.${b.due ? ` It is good until ${dayText(b.due)}.` : ''}`
    : b.kind === 'credit' ? `Here is our ${name}, for ${m(t.total)}.`
    : t.due > 0 ? `Here is ${name}. ${t.due < t.total ? `${m(t.due)} of ${m(t.total)} is still due` : `The total is ${m(t.total)}`}${b.due ? `, ${t.due < t.total ? '' : 'due '}by ${dayText(b.due)}` : ''}.` : `Here is ${name}, for ${m(t.total)}. It is paid, thank you.`;
  const pay = (b.kind === 'invoice' || b.kind === 'proforma') && t.due > 0 && brand.pay.trim() ? `How to pay:\n${brand.pay.trim()}` : '';
  const mail = b.to.email.trim();
  return { to: isMail(mail) ? [mail] : [], subject: `${name[0]!.toUpperCase()}${name.slice(1)}${brand.name ? ` from ${brand.name}` : ''}`, text: [`Hello${b.to.name ? ` ${b.to.name}` : ''},`, first, pay, [b.kind === 'receipt' ? 'Best wishes' : 'Thank you', brand.name].filter(Boolean).join(',\n')].filter(Boolean).join('\n\n') };
}

/** What went wrong, for somebody who doesn't know what SMTP is. The words of the server come behind it */
export function troubleOf(s: Pick<Sender, 'kind' | 'host' | 'port'>, x: { code?: string; status?: number; said?: string }): string {
  const said = str(x.said, '').replace(/\s+/g, ' ').replace(/re_\w+/g, 're_…').trim().slice(0, 200);
  const its = said ? ` It said: “${said}”` : '';
  if (s.kind === 'resend') {
    if (x.status === 401 || (x.status === 400 && /key/i.test(said))) return 'Resend doesn’t know that key. Make a new one there, with permission to send.';
    if (x.status === 403) return `Resend doesn’t let you send from that address yet. Your domain has to be verified there first.${its}`;
    if (x.status === 429) return 'That is as much as your plan of Resend sends for now. Try it later.';
    return x.status ? `Resend didn’t take it.${its}` : 'Resend can’t be reached. Is there internet?';
  }
  const google = /gmail/.test(s.host);
  if (x.code === 'EAUTH') return `${google ? 'Google doesn’t take that password. It wants an app password with 16 letters, not the one that you sign in with.' : 'The server doesn’t take that address and password. It may want a password that is only for programs.'}${its}`;
  if (x.code === 'ENOPLAIN') return 'That server offers no safe connection, so your password wasn’t sent.';
  if (x.code === 'EENVELOPE' || x.code === 'EMESSAGE') return `The server didn’t take the message.${its}`;
  if (x.code === 'EDNS') return `There is no server ${s.host}. Look at its name again.`;
  if (x.code === 'ETLS' || x.code === 'ESOCKET') return `There was no safe connection to ${s.host}.${s.port === 465 ? ' Try port 587.' : ' Try port 465.'}${its}`;
  if (x.code === 'ETIMEDOUT' || x.code === 'ECONNECTION') return `${s.host} didn’t answer on port ${s.port}. Try ${s.port === 465 ? 587 : 465}, or look whether there is internet.`;
  return `It didn’t work.${its}`;
}
