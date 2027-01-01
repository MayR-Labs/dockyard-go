// Contacts from files: cards, and the tables that Google, Outlook and others save

import { type Card, type Contact, fullName, readBorn, readCard, type Spot, type Way } from './contacts.ts';
import { readCsv } from './data.ts';
import { cardsIn, fromCard } from './vcard.ts';

export interface Got { card: Card; star: boolean }
const split = (x: string) => x.split(/\s*:::\s*/).filter((y) => y.trim());
const said = (x: string) => x.replace(/^\*\s*/, '').trim(); // Google marks the first one with a star
const KNOWN: [RegExp, (typeof SINGLE)[number]][] = [[/^(first|given)[ _-]?name$|^vorname$|^prénom$/i, 'first'], [/^(middle|additional)[ _-]?name$/i, 'middle'], [/^(last|family|sur)[ _-]?name$|^surname$|^nachname$|^nom$/i, 'last'], [/^(name prefix|prefix|title before)$/i, 'prefix'], [/^(name suffix|suffix)$/i, 'suffix'], [/^nick[ _-]?name$/i, 'nick'], [/^(organi[sz]ation( 1 - )?( ?name)?|company( name)?|firma)$/i, 'org'], [/^(organi[sz]ation title|organization 1 - title|job title|position|role)$/i, 'title'], [/^(birthday|date of birth|born|dob)$/i, 'born'], [/^(notes?|comments?)$/i, 'note']];
const SINGLE = ['first', 'middle', 'last', 'prefix', 'suffix', 'nick', 'org', 'title', 'born', 'note'] as const;
/** Days as tables have them. One that could be read in two ways is read as the United States do, as Outlook writes it, unless it can't be */
function bornOf(x: string): string {
  const t = x.trim();
  const iso = /^(\d{4}|-)-(\d\d)-(\d\d)/.exec(t);
  if (iso) return readBorn(iso[0]);
  const m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(t);
  if (!m) return '';
  const [a, b] = t.includes('.') || Number(m[1]) > 12 ? [m[2]!, m[1]!] : [m[1]!, m[2]!];
  return m[3] === '0' || t === '0/0/00' ? '' : readBorn(`${m[3]}-${a.padStart(2, '0')}-${b.padStart(2, '0')}`);
}
function fromTable(text: string): Got[] | string {
  const { rows } = readCsv(text);
  const head = rows[0]?.map((h) => h.trim()) ?? [];
  const at = (re: RegExp) => head.findIndex((h) => re.test(h));
  const single = new Map(SINGLE.map((k) => [k, head.findIndex((h) => KNOWN.find(([re]) => re.test(h))?.[1] === k)]));
  const whole = at(/^(full[ _-]?|display[ _-]?)?name$|^contact$/i);
  const label = (name: string) => head.findIndex((h) => h === `${name} - Label` || h === `${name} - Type`);
  /** The columns of one kind, with what each is called, in the table or in the row */
  const many = (google: RegExp, plain: [RegExp, string][]) => head.flatMap((h, i) => { const g = google.exec(h); if (g) return [{ i, by: label(g[1]!), as: '' }]; const p = plain.find(([re]) => re.test(h)); return p ? [{ i, by: -1, as: p[1] }] : []; });
  const mails = many(/^(E-?mail \d+) - Value$/i, [[/^e-?mail( \d+)?( address)?$/i, ''], [/^(work|business) e-?mail/i, 'Work'], [/^(home|personal) e-?mail/i, 'Home']]);
  const phones = many(/^(Phone \d+) - Value$/i, [[/^(primary |main )?(phone|telephone|tel)( number| \d+)?$/i, ''], [/^(mobile|cell)( phone| number)?$/i, 'Mobile'], [/^home phone( 2)?$/i, 'Home'], [/^(business|work|company main) phone( 2)?$/i, 'Work'], [/^other phone$/i, 'Other'], [/^business fax$/i, 'Work fax'], [/^home fax$/i, 'Home fax'], [/^whatsapp$/i, 'WhatsApp']]);
  const links = many(/^(Website \d+) - Value$/i, [[/^(web ?page|web ?site|url|personal web page)$/i, '']]);
  const spots = [...head.flatMap((h) => { const g = /^(Address \d+) - Street$/i.exec(h); return g ? [{ as: '', by: label(g[1]!), of: (k: string) => head.indexOf(`${g[1]} - ${{ street: 'Street', more: 'Extended Address', city: 'City', region: 'Region', code: 'Postal Code', country: 'Country' }[k]!}`) }] : []; }),
    ...['Home', 'Business', 'Other'].filter((w) => head.includes(`${w} Street`)).map((w) => ({ as: w === 'Business' ? 'Work' : w, by: -1, of: (k: string) => head.indexOf(`${w} ${{ street: 'Street', more: 'Street 2', city: 'City', region: 'State', code: 'Postal Code', country: head.includes(`${w} Country/Region`) ? 'Country/Region' : 'Country' }[k]!}`) })),
    ...(at(/^(address|street)$/i) < 0 ? [] : [{ as: '', by: -1, of: (k: string) => at({ street: /^(address|street)$/i, more: /^address ?2$/i, city: /^(city|town)$/i, region: /^(state|region|province)$/i, code: /^(zip|postal|post)[ _-]?(code)?$/i, country: /^country$/i }[k]!) }])];
  const labels = at(/^(labels|group membership|categories|groups?)$/i);
  if (whole < 0 && (single.get('first') ?? -1) < 0 && (single.get('last') ?? -1) < 0 && (single.get('org') ?? -1) < 0 && !mails.length && !phones.length) return 'Its first line has to say what each column is, such as Name, Email and Phone.';
  return rows.slice(1).flatMap((r): Got[] => {
    const cell = (i: number) => (i < 0 ? '' : (r[i] ?? '').trim());
    const ways = (all: typeof mails): Way[] => all.flatMap((c) => split(cell(c.i)).map((value) => ({ as: nice(c.by < 0 ? c.as : said(cell(c.by))), value })));
    const o = Object.fromEntries(SINGLE.map((k) => [k, k === 'born' ? bornOf(cell(single.get(k)!)) : cell(single.get(k)!)])) as Record<(typeof SINGLE)[number], string>;
    if (!o.first && !o.last && whole >= 0 && cell(whole) !== o.org) { const w = cell(whole).split(/\s+/); o.last = w.length > 1 ? w.pop()! : ''; o.first = w.join(' '); }
    const places = spots.map((s): Spot => ({ as: nice(s.by < 0 ? s.as : said(cell(s.by))), street: [cell(s.of('street')), cell(s.of('more'))].filter(Boolean).join('\n'), city: cell(s.of('city')), region: cell(s.of('region')), code: cell(s.of('code')), country: cell(s.of('country')) }));
    const groups = labels < 0 ? [] : cell(labels).split(/\s*:::\s*|\s*;\s*/).map(said).filter(Boolean);
    const card = readCard({ ...o, emails: ways(mails), phones: ways(phones), links: ways(links), places, labels: groups.filter((g) => !/^(my ?contacts|starred|other contacts)$/i.test(g)) });
    return fullName(card) || card.org || card.nick || card.emails.length || card.phones.length ? [{ card, star: groups.some((g) => /^starred$/i.test(g)) }] : [];
  });
}
const nice = (x: string) => ({ home: 'Home', work: 'Work', mobile: 'Mobile', main: 'Main', other: 'Other', homepage: 'Website', 'work fax': 'Work fax', 'home fax': 'Home fax' })[x.toLowerCase()] ?? x;

/** What is in a file, or why it can't be read */
export function readContactFile(text: string): Got[] | string {
  const cards = cardsIn(text);
  if (cards.length) return cards.filter((c) => !/^(X-ADDRESSBOOKSERVER-)?KIND[^:\r\n]*:\s*group/im.test(c)).map(fromCard).map(({ card, star }) => ({ card, star }));
  if (/^BEGIN:VCARD/im.test(text)) return 'That card is cut off.';
  const got = fromTable(text);
  return typeof got === 'string' || got.length ? got : 'There is nobody in it.';
}
/** A table that Google, Outlook and others read */
export function toTable(all: readonly Contact[]): string {
  const most = (of: (c: Contact) => unknown[]) => Math.max(1, ...all.map((c) => of(c).length));
  const [e, p, a, l] = [most((c) => c.emails), most((c) => c.phones), most((c) => c.places), most((c) => c.links)];
  const each = (n: number, f: (i: number) => string[]) => Array.from({ length: n }, (_, i) => f(i)).flat();
  const head = ['First Name', 'Middle Name', 'Last Name', 'Name Prefix', 'Name Suffix', 'Nickname', 'Organization Name', 'Organization Title', 'Birthday', 'Notes', 'Labels', ...each(e, (i) => [`E-mail ${i + 1} - Label`, `E-mail ${i + 1} - Value`]), ...each(p, (i) => [`Phone ${i + 1} - Label`, `Phone ${i + 1} - Value`]), ...each(a, (i) => ['Label', 'Street', 'City', 'Region', 'Postal Code', 'Country'].map((x) => `Address ${i + 1} - ${x}`)), ...each(l, (i) => [`Website ${i + 1} - Label`, `Website ${i + 1} - Value`])];
  // A sheet would take what begins like this for a sum. A number with a plus isn't one
  const cell = (x: string) => { const t = /^[=@\t]|^[+-](?![\d\s()./-]*$)/.test(x) ? `'${x}` : x; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const way = (w: Way | undefined) => [w?.as ?? '', w?.value ?? ''];
  return `\uFEFF${[head, ...all.map((c) => [c.first, c.middle, c.last, c.prefix, c.suffix, c.nick, c.org, c.title, c.born, c.note, [...c.labels, ...(c.star ? ['* starred'] : [])].join(' ::: '), ...each(e, (i) => way(c.emails[i])), ...each(p, (i) => way(c.phones[i])), ...each(a, (i) => { const s = c.places[i]; return s ? [s.as, s.street, s.city, s.region, s.code, s.country] : ['', '', '', '', '', '']; }), ...each(l, (i) => way(c.links[i]))])].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
