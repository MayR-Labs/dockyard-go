// Contacts as files and as an account has them: vCard 2.1, 3 and 4. What isn't known here stays in a card as it was

import { type Card, type Contact, nameOf, PARTS, readBorn, readCard, type Spot, type Way } from './contacts.ts';

interface Line { raw: string; /** Lines that belong together have the same one, such as item1 */ group: string; name: string; on: [string, string][]; value: string }

/** The words of Apple, and those of a card, as somebody would say them */
const SAID: Record<string, string> = { home: 'Home', work: 'Work', cell: 'Mobile', mobile: 'Mobile', iphone: 'Mobile', main: 'Main', fax: 'Fax', pager: 'Pager', other: 'Other', homepage: 'Website', school: 'School', homefax: 'Home fax', workfax: 'Work fax' };
const CARD: Record<string, string> = { home: 'HOME', work: 'WORK', mobile: 'CELL', main: 'MAIN', fax: 'FAX', pager: 'PAGER' };
const open = (s: string) => s.replace(/\\([nN,;:\\])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));
const shut = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Cuts at a sign that isn't written as part of the text */
const cut = (s: string, at: ';' | ','): string[] => { const out = ['']; for (let i = 0; i < s.length; i++) { if (s[i] === '\\') { out[out.length - 1] += s.slice(i, i + 2); i++; } else if (s[i] === at) out.push(''); else out[out.length - 1] += s[i]!; } return out; };

function decode(value: string, charset: string): string {
  const bytes: number[] = [];
  const t = value.replace(/=\r?\n/g, '');
  for (let i = 0; i < t.length; i++) { const hex = t[i] === '=' ? /^[\da-f]{2}/i.exec(t.slice(i + 1, i + 3))?.[0] : undefined; if (hex) { bytes.push(parseInt(hex, 16)); i += 2; } else bytes.push(...new TextEncoder().encode(t[i]!)); }
  try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes)); } catch { return new TextDecoder().decode(new Uint8Array(bytes)); }
}
function read(raw: string): Line | null {
  // The first colon that isn't in quotes
  let at = -1;
  for (let i = 0, q = false; i < raw.length; i++) { if (raw[i] === '"') q = !q; else if (raw[i] === ':' && !q) { at = i; break; } }
  if (at < 1) return null;
  const [head, ...rest] = raw.slice(0, at).match(/(?:[^;"]|"[^"]*")+/g) ?? [];
  if (!head) return null;
  const dot = head.lastIndexOf('.');
  const on = rest.flatMap((p): [string, string][] => { const e = p.indexOf('='); const key = e < 0 ? 'TYPE' : p.slice(0, e).toUpperCase(); return (e < 0 ? p : p.slice(e + 1)).replace(/"/g, '').split(',').map((v) => [e < 0 && /^(QUOTED-PRINTABLE|BASE64)$/i.test(v) ? 'ENCODING' : key, v]); });
  const get = (k: string) => on.find(([n]) => n === k)?.[1] ?? '';
  const value = raw.slice(at + 1);
  return { raw, group: dot < 0 ? '' : head.slice(0, dot).toLowerCase(), name: head.slice(dot + 1).toUpperCase(), on, value: /^(quoted-printable|q)$/i.test(get('ENCODING')) ? decode(value, get('CHARSET')).replace(/\r\n/g, '\n').replace(/\n/g, '\\n') : value };
}
/** One line for each thing. In an old card a line goes on after a = at its end */
function linesOf(text: string): string[] {
  const out: string[] = [];
  let soft = false;
  for (const l of text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    if (soft) out[out.length - 1] = out.at(-1)!.slice(0, -1) + l; else if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1); else if (l) out.push(l); else continue;
    soft = /ENCODING=QUOTED-PRINTABLE|;QUOTED-PRINTABLE/i.test(out.at(-1)!.split(':')[0]!) && out.at(-1)!.endsWith('=');
  }
  return out;
}
/** Each card of a file, as it stands there */
export function cardsIn(text: string): string[] {
  const out: string[] = [];
  let now: string[] | null = null;
  for (const l of linesOf(text)) { if (/^BEGIN:VCARD\s*$/i.test(l)) now = [l]; else if (now) { now.push(l); if (/^END:VCARD\s*$/i.test(l)) { out.push(now.join('\r\n')); now = null; } } }
  return out;
}
const parse = (text: string): Line[] => linesOf(text).map(read).filter((x) => x !== null);

// ---------- from a card ----------

const labelOf = (l: Line, all: Line[]): string => {
  const own = l.group ? all.find((x) => x.group === l.group && x.name === 'X-ABLABEL') : undefined;
  if (own) { const t = open(own.value).replace(/^_\$!<(.*)>!\$_$/, '$1').trim(); return SAID[t.toLowerCase()] ?? t; }
  const types = l.on.filter(([k]) => k === 'TYPE').map(([, v]) => v.toLowerCase()).filter((t) => !['internet', 'pref', 'voice', 'x400', 'msg', 'text', 'postal', 'parcel', 'dom', 'intl'].includes(t));
  if (types.includes('fax')) return types.includes('home') ? 'Home fax' : types.includes('work') ? 'Work fax' : 'Fax';
  const t = ['cell', 'iphone', 'main', 'pager', 'work', 'home'].find((x) => types.includes(x)) ?? types[0];
  return t ? (SAID[t] ?? t.replace(/^x-/, '').replace(/^./, (c) => c.toUpperCase())) : '';
};
function wayOf(l: Line, all: Line[]): Way {
  let v = open(l.value).trim();
  if (l.name === 'TEL') v = v.replace(/^tel:/i, '').replace(/;ext=(\d+)$/i, ' ext. $1');
  if (l.name === 'EMAIL') v = v.replace(/^mailto:/i, '');
  return { as: labelOf(l, all), value: v.replace(/\s+/g, ' ').slice(0, 500) };
}
function spotOf(l: Line, all: Line[]): Spot {
  const [box = '', more = '', street = '', city = '', region = '', code = '', country = ''] = cut(l.value, ';').map((x) => cut(x, ',').map(open).join(', ').trim());
  return readCard({ places: [{ as: labelOf(l, all), street: [street, more, box].filter(Boolean).join('\n'), city, region, code, country }] }).places[0] ?? { as: '', street: '', city: '', region: '', code: '', country: '' };
}
function bornOf(l: Line): string {
  const v = l.value.trim();
  const m = /^(\d{4})-?(\d\d)-?(\d\d)(?:$|T)/.exec(v) ?? /^(--)-?(\d\d)-?(\d\d)(?:$|T)/.exec(v);
  if (!m) return '';
  // Apple writes a year that isn't one where nobody gave any
  const none = m[1] === '--' || m[1] === '1604' || l.on.some(([k, y]) => k === 'X-APPLE-OMIT-YEAR' && y === m[1]);
  return readBorn(`${none ? '-' : m[1]}-${m[2]}-${m[3]}`);
}
export function fromCard(text: string): { card: Card; uid: string; star: boolean } {
  const all = parse(text);
  const one = (n: string) => all.find((l) => l.name === n);
  const many = (n: string) => all.filter((l) => l.name === n);
  const names = cut(one('N')?.value ?? '', ';').map((x) => cut(x, ',').map(open).join(' '));
  const said = open(one('FN')?.value ?? '').trim();
  const org = open(cut(one('ORG')?.value ?? '', ';')[0] ?? '').trim();
  let [last = '', first = '', middle = '', prefix = '', suffix = ''] = names;
  // Some write only the whole name
  if (![last, first, middle].some((x) => x.trim()) && said && said !== org && !many('EMAIL').some((l) => open(l.value).trim() === said) && !many('TEL').some((l) => l.value.trim() === said)) { const w = said.split(/\s+/); last = w.length > 1 ? w.pop()! : ''; first = w.join(' '); }
  const card = readCard({
    first, middle, last, prefix, suffix, nick: open(cut(one('NICKNAME')?.value ?? '', ',')[0] ?? ''), org, title: open(one('TITLE')?.value ?? ''),
    emails: many('EMAIL').map((l) => wayOf(l, all)), phones: many('TEL').map((l) => wayOf(l, all)), links: many('URL').map((l) => wayOf(l, all)), places: many('ADR').map((l) => spotOf(l, all)),
    born: one('BDAY') ? bornOf(one('BDAY')!) : '', note: many('NOTE').map((l) => open(l.value)).join('\n\n'), labels: many('CATEGORIES').flatMap((l) => cut(l.value, ',').map(open)).filter((x) => !/^(mycontacts|starred)$/i.test(x.trim())),
  });
  return { card, uid: open(one('UID')?.value ?? '').trim(), star: many('CATEGORIES').some((l) => /(^|,)\s*starred\s*(,|$)/i.test(l.value)) };
}

// ---------- to a card ----------

/** A line is 75 bytes at most, and goes on with a space */
function fold(l: string): string {
  const e = new TextEncoder();
  if (e.encode(l).length <= 75) return l;
  const out: string[] = [];
  let now = '', size = 0;
  for (const c of l) { const n = e.encode(c).length; if (size + n > 75) { out.push(now); now = ' '; size = 1; } now += c; size += n; }
  return [...out, now].join('\r\n');
}
/** A label that a card has a word for, or one of somebody's own on a line beside it */
function labelled(name: string, as: string, value: string, free: () => string): string[] {
  const k = as.toLowerCase();
  const fax = /^(home |work )?fax$/.exec(k);
  const type = name === 'TEL' && fax ? [fax[1]?.trim().toUpperCase(), 'FAX'].filter(Boolean).join(',') : name === 'TEL' ? CARD[k] : k === 'home' || k === 'work' ? CARD[k] : undefined;
  if (!as || type) return [`${name}${type ? `;TYPE=${type}` : ''}:${value}`];
  const g = free();
  return [`${g}.${name}:${value}`, `${g}.X-ABLabel:${shut(as)}`];
}
const spotLine = (p: Spot) => `;;${[p.street, p.city, p.region, p.code, p.country].map(shut).join(';')}`;
const bornLine = (b: string) => (b.startsWith('-') ? `BDAY;X-APPLE-OMIT-YEAR=1604:1604-${b.slice(2)}` : `BDAY:${b}`);
const PROPS: Record<(typeof PARTS)[number], string> = { first: 'N', middle: 'N', last: 'N', prefix: 'N', suffix: 'N', nick: 'NICKNAME', org: 'ORG', title: 'TITLE', emails: 'EMAIL', phones: 'TEL', places: 'ADR', links: 'URL', born: 'BDAY', note: 'NOTE', labels: 'CATEGORIES' };

/** The lines of one kind, as they are now. A line that says the same as before stays as it is, with all that it has beside it */
function linesFor(prop: string, c: Card, old: Line[], free: () => string): string[] {
  const keep = (n: Way[], of: (l: Line) => unknown) => n.flatMap((w) => { const l = old.find((x) => x.name === prop && JSON.stringify(of(x)) === JSON.stringify(w)); return l ? [l.raw, ...(l.group ? old.filter((x) => x.group === l.group && x !== l && x.name.startsWith('X-')).map((x) => x.raw) : [])] : labelled(prop, w.as, prop === 'URL' ? w.value : shut(w.value), free); });
  const sub = (x: string, was: Line | undefined) => { const rest = cut(was?.value ?? '', ';').slice(1); return [shut(x), ...rest].join(';'); };
  switch (prop) {
    case 'N': return [`N:${[c.last, c.first, c.middle, c.prefix, c.suffix].map(shut).join(';')}`, `FN:${shut(nameOf(c))}`];
    case 'NICKNAME': return c.nick ? [`NICKNAME:${shut(c.nick)}`] : [];
    case 'ORG': return c.org ? [`ORG:${sub(c.org, old.find((l) => l.name === 'ORG'))}`] : [];
    case 'TITLE': return c.title ? [`TITLE:${shut(c.title)}`] : [];
    case 'EMAIL': return keep(c.emails, (l) => wayOf(l, old));
    case 'TEL': return keep(c.phones, (l) => wayOf(l, old));
    case 'URL': return keep(c.links, (l) => wayOf(l, old));
    case 'ADR': return c.places.flatMap((p) => { const l = old.find((x) => x.name === 'ADR' && JSON.stringify(spotOf(x, old)) === JSON.stringify(p)); return l ? [l.raw, ...(l.group ? old.filter((x) => x.group === l.group && x !== l && x.name.startsWith('X-')).map((x) => x.raw) : [])] : labelled('ADR', p.as, spotLine(p), free); });
    case 'BDAY': return c.born ? [bornLine(c.born)] : [];
    case 'NOTE': return c.note ? [`NOTE:${shut(c.note)}`] : [];
    default: return c.labels.length ? [`CATEGORIES:${c.labels.map(shut).join(',')}`] : [];
  }
}
const stamp = (at: number) => new Date(at).toISOString().replace(/[-:]|\.\d+/g, '');
const group = (taken: Line[]) => { let n = 0; const has = new Set(taken.map((l) => l.group)); return () => { do n++; while (has.has(`item${n}`)); return `item${n}`; }; };
/** A whole new one */
export function toCard(c: Contact, uid = c.uid || `dockyard-${c.id}`): string {
  const free = group([]);
  const labels = c.star ? { ...c, labels: [...c.labels, 'starred'] } : c;
  return ['BEGIN:VCARD', 'VERSION:3.0', 'PRODID:-//MLabs//Dockyard//EN', `UID:${shut(uid)}`, ...['N', 'NICKNAME', 'ORG', 'TITLE', 'EMAIL', 'TEL', 'ADR', 'URL', 'BDAY', 'NOTE', 'CATEGORIES'].flatMap((p) => linesFor(p, p === 'CATEGORIES' ? labels : c, [], free)), `REV:${stamp(c.at || Date.now())}`, 'END:VCARD'].map(fold).join('\r\n') + '\r\n';
}
export const toFile = (all: readonly Contact[]): string => all.map((c) => toCard(c)).join('');
/** The card of an account with what changed. A picture, and whatever else isn't known here, stays as it is */
export function patchCard(text: string, now: Card): string {
  const all = parse(text);
  const was = fromCard(text).card;
  const changed = new Set(PARTS.filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k])).map((k) => PROPS[k]));
  if (!changed.size) return text;
  const old = all.filter((l) => changed.has(l.name));
  const groups = new Set(old.map((l) => l.group).filter(Boolean));
  const gone = (l: Line) => changed.has(l.name) || (l.name === 'FN' && changed.has('N')) || l.name === 'REV' || (groups.has(l.group) && l.name.startsWith('X-AB') && !all.some((x) => x.group === l.group && !x.name.startsWith('X-AB') && !changed.has(x.name)));
  const rest = all.filter((l) => !gone(l) && !(l.name === 'END' && l.value.trim().toUpperCase() === 'VCARD'));
  const free = group(all);
  return [...rest.map((l) => l.raw), ...[...changed].flatMap((p) => linesFor(p, now, all, free)), `REV:${stamp(Date.now())}`, 'END:VCARD'].map(fold).join('\r\n') + '\r\n';
}
