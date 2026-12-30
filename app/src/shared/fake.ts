// What a field of a form asks for, and something believable to put in it. All fields of a form are about the same person

import type { Faker } from '@faker-js/faker';

/** A field as the page describes it. What stands in it isn't sent */
export interface Field {
  /** Its place in the list */
  i: number;
  tag: 'input' | 'textarea' | 'select' | 'rich';
  type: string;
  name: string;
  id: string;
  label: string;
  hint: string;
  auto: string;
  mode: string;
  min: string;
  max: string;
  step: string;
  least: number;
  most: number;
  pattern: string;
  required: boolean;
  multiple: boolean;
  accept: string;
  /** Of a select, or the value of a radio button */
  options: { value: string; text: string }[];
}
export interface Answer { i: number; value?: string; checked?: boolean; chosen?: string[]; file?: { name: string; kind: 'image' | 'pdf' | 'text' } }

export const REGIONS = { NG: 'Nigeria', GH: 'Ghana', ZA: 'South Africa', IN: 'India', US: 'United States', GB: 'United Kingdom', DE: 'Germany', FR: 'France', ES: 'Spain', BR: 'Brazil', JP: 'Japan' } as const;
export type Region = keyof typeof REGIONS;
export const regionOf = (v: unknown, or: unknown): Region => (typeof v === 'string' && Object.hasOwn(REGIONS, v) ? (v as Region) : typeof or === 'string' && Object.hasOwn(REGIONS, or) ? (or as Region) : 'US');

/** Only here is it offered as soon as a field is clicked: on the site that somebody is making */
export const isOwnSite = (host: string): boolean => /^(localhost|.+\.localhost|.+\.test|127(\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])$/i.test(host);

export interface Persona { sex: 'female' | 'male'; first: string; middle: string; last: string; email: string; user: string; password: string; phone: string; birth: Date; company: string; job: string; street: string; city: string; state: string; zip: string; country: string; region: Region; site: string }
const plain = (t: string) => t.normalize('NFD').replace(/[^\w ]/g, '').toLowerCase().replace(/ +/g, '.');
export function persona(f: Faker, region: Region): Persona {
  const sex = f.datatype.boolean() ? 'female' : 'male';
  const [first, last] = [f.person.firstName(sex), f.person.lastName(sex)];
  const user = `${plain(first) || 'user'}.${plain(last) || 'name'}`.slice(0, 24) + f.number.int({ min: 10, max: 99 });
  const company = f.company.name();
  const digits = (n: number) => f.string.numeric({ length: n, allowLeadingZeros: true });
  // A number that rings nobody where there are such numbers, and otherwise the form that is right for the country
  const phone = { NG: () => `080${digits(8)}`, GH: () => `024${digits(7)}`, ZA: () => `082${digits(7)}`, IN: () => `98${digits(8)}`, US: () => `(${f.number.int({ min: 201, max: 989 })}) 555-01${digits(2)}`, GB: () => `07700 900${digits(3)}`, DE: () => `0171 39200${digits(2)}`, FR: () => `06 39 98 ${digits(2)} ${digits(2)}`, ES: () => `612 ${digits(3)} ${digits(3)}`, BR: () => `(11) 9${digits(4)}-${digits(4)}`, JP: () => `090-${digits(4)}-${digits(4)}` }[region]();
  const zip = { NG: () => `${f.number.int({ min: 1, max: 9 })}0${digits(4)}`, GH: () => `GA-${digits(3)}-${digits(4)}`, IN: () => `${f.number.int({ min: 1, max: 8 })}${digits(5)}` } as Partial<Record<Region, () => string>>;
  const safely = (make: () => string, or: string) => { try { return make() || or; } catch { return or; } };
  return {
    sex, first, last, middle: f.person.firstName(sex), user, email: `${user}@example.com`, password: `Dock-${f.string.alpha({ length: 4, casing: 'mixed' })}${digits(4)}!`, phone, birth: f.date.birthdate({ min: 19, max: 68, mode: 'age' }), company, job: f.person.jobTitle(),
    street: safely(() => f.location.streetAddress(), '12 Marina Road'), city: safely(() => f.location.city(), 'Lagos'), state: safely(() => f.location.state(), 'Lagos'), zip: zip[region]?.() ?? safely(() => f.location.zipCode(), '100001'), country: REGIONS[region], region,
    site: `https://www.${(company.normalize('NFD').toLowerCase().match(/[a-z0-9]+/g) ?? ['shop']).slice(0, 2).join('-')}.example.com`,
  };
}

const words = (x: Field) => ` ${[x.auto, x.name, x.id, x.label, x.hint].join(' ').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[^\p{L}\d]+/gu, ' ').toLowerCase()} `;
const pad = (n: number, by = 2) => String(n).padStart(by, '0');
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const week = (d: Date) => { const t = new Date(d); t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7)); const first = new Date(t.getFullYear(), 0, 4); return `${t.getFullYear()}-W${pad(1 + Math.round(((t.getTime() - first.getTime()) / 86_400_000 - 3 + ((first.getDay() + 6) % 7)) / 7))}`; };

/** The words that name a field, from the exact to the general. The first one that fits is taken */
type Rule = [RegExp, (f: Faker, p: Persona, x: Field) => string];
const RULES: Rule[] = [
  [/ (confirm|repeat|retype|again|new|current|old)? ?(password|passwd|passcode|passphrase|pwd) /, (_, p) => p.password],
  [/ (e ?mail|mail address) /, (_, p) => p.email],
  [/ (cc name|name on (the )?card|card ?holder( name)?|card name) /, (_, p) => `${p.first} ${p.last}`],
  [/ (cc (number|num)|card ?(number|num|no)|credit ?card|debit ?card|pan number) /, () => '4242424242424242'],
  [/ (cc csc|cvc2?|cvv2?|csc|security code) /, () => '123'],
  [/ (cc exp month|exp(iry|iration)? month) /, () => '12'],
  [/ (cc exp year|exp(iry|iration)? year) /, (_, __, x) => { const y = String(new Date().getFullYear() + 3); return x.most > 0 && x.most < 4 ? y.slice(2) : y; }],
  [/ (cc exp|exp(iry|iration|ires)?( date)?|valid (thru|until)|mm yy) /, (_, __, x) => (/yyyy/.test(words(x)) ? `12/${new Date().getFullYear() + 3}` : `12/${pad((new Date().getFullYear() + 3) % 100)}`)],
  [/ (one time code|otp|verification code|auth(entication)? code|2fa|two factor|pin( code)?) /, (f, _, x) => f.string.numeric({ length: x.most > 0 && x.most < 9 ? x.most : /pin/.test(words(x)) ? 4 : 6 })],
  [/ (bvn|nin|bank verification number|national identification number) /, (f) => `22${f.string.numeric(9)}`],
  [/ (iban) /, (f) => f.finance.iban()],
  [/ (swift|bic) /, (f) => f.finance.bic()],
  [/ (sort code) /, () => '20-00-00'],
  [/ (routing) /, () => '110000000'],
  [/ (account|acct|nuban) (number|num|no) /, (f) => f.string.numeric({ length: 10, allowLeadingZeros: false })],
  [/ (ssn|social security) /, () => '000-12-3456'],
  [/ (vat|tax|tin|rc) ?(id|number|num|no|reg)? /, (f) => f.string.numeric({ length: 10, allowLeadingZeros: false })],
  [/ (given name|first name|firstname|fname|forename|prenom|vorname|nombre|other names?) /, (_, p) => p.first],
  [/ (additional name|middle name|middlename|mname|middle initial) /, (_, p) => p.middle],
  [/ (family name|last name|lastname|lname|surname|nachname|apellidos?) /, (_, p) => p.last],
  [/ (user ?name|user ?id|login|handle|nick ?name|screen name) /, (_, p) => p.user.replace(/\./g, '_')],
  [/ (honorific prefix|salutation|name title) /, (_, p) => (p.sex === 'female' ? 'Ms' : 'Mr')],
  [/ (organization title|job ?title|position|occupation|profession|role|designation) /, (_, p) => p.job],
  [/ (department|dept|team) /, (f) => f.helpers.arrayElement(['Engineering', 'Marketing', 'Finance', 'Operations', 'Sales'])],
  [/ (organi[sz]ation|company|employer|business|firma|empresa|vendor|brand)( name)? /, (_, p) => p.company],
  [/ (tel|telephone|phone|mobile|cell|whatsapp|fax|msisdn|contact number)( (number|no|num|national))? /, (_, p) => p.phone],
  [/ (dob|bday|birth ?(day|date)?|date of birth) /, (_, p, x) => (x.type === 'text' && /mm dd/.test(words(x)) ? `${pad(p.birth.getMonth() + 1)}/${pad(p.birth.getDate())}/${p.birth.getFullYear()}` : /dd mm/.test(words(x)) ? `${pad(p.birth.getDate())}/${pad(p.birth.getMonth() + 1)}/${p.birth.getFullYear()}` : day(p.birth))],
  [/ (address (line )?2|address2|apartment|apt|suite|unit|flat|floor) /, (f) => `Flat ${f.number.int({ min: 1, max: 24 })}`],
  [/ (postal code|zip( code)?|zipcode|post ?code|plz|cep|pin ?code) /, (_, p) => p.zip],
  [/ (address level2|city|town|locality|ville|stadt|ciudad) /, (_, p) => p.city],
  [/ (address level1|state|province|region|county|lga) /, (_, p) => p.state],
  [/ (country code) /, (_, p) => p.region],
  [/ (country( name)?|nationality|pais|land) /, (_, p) => p.country],
  [/ (ip|ip address) /, (f) => `192.0.2.${f.number.int({ min: 1, max: 254 })}`],
  [/ (street( address)?|address( (line )?1)?|address1|addr|location|adresse|strasse) /, (_, p) => p.street],
  [/ (web ?site|url|homepage|link|web address|domain) /, (_, p, x) => (/domain/.test(words(x)) ? p.site.slice(12) : p.site)],
  [/ (lat|latitude) /, (f) => String(f.location.latitude())],
  [/ (lng|lon|long|longitude) /, (f) => String(f.location.longitude())],
  [/ (sku|barcode|serial( number)?|reference|ref|invoice( number| no)?|order( number| no| id)|tracking) /, (f) => f.string.alphanumeric({ length: 8, casing: 'upper' })],
  [/ (coupon|promo|voucher|discount code|referral( code)?) /, (f) => `SAVE${f.number.int({ min: 5, max: 50 })}`],
  [/ (slug|permalink) /, (f) => f.lorem.slug(3)],
  [/ (uuid|guid) /, (f) => f.string.uuid()],
  [/ (colou?r) /, (f) => f.color.human()],
  [/ (currency) /, (_, p) => ({ NG: 'NGN', GH: 'GHS', ZA: 'ZAR', IN: 'INR', US: 'USD', GB: 'GBP', DE: 'EUR', FR: 'EUR', ES: 'EUR', BR: 'BRL', JP: 'JPY' })[p.region]],
  [/ (language|locale) /, () => 'English'],
  [/ (time ?zone) /, () => 'UTC'],
  [/ (gender|sex) /, (_, p) => (p.sex === 'female' ? 'Female' : 'Male')],
  [/ (tags?|keywords?|skills?|interests?|hobbies) /, (f) => f.helpers.uniqueArray(() => f.word.noun(), 3).join(', ')],
  [/ (product|item)( name)? /, (f) => f.commerce.productName()],
  [/ (category) /, (f) => f.commerce.department()],
  [/ (search|query|q) /, (f) => f.word.noun()],
  [/ (subject|title|headline|heading|topic) /, (f) => { const t = f.lorem.words({ min: 3, max: 5 }); return t[0]!.toUpperCase() + t.slice(1); }],
  [/ (message|comments?|description|desc|bio|about|notes?|feedback|review|details|summary|body|content|reason|question|remarks?|instructions?) /, (f, _, x) => (x.tag === 'input' ? f.lorem.sentence({ min: 4, max: 8 }) : f.lorem.sentences({ min: 2, max: 3 }))],
  [/ (age) /, (_, p) => String(new Date().getFullYear() - p.birth.getFullYear() - 1)],
  [/ (year) /, () => String(new Date().getFullYear())],
  [/ (price|amount|cost|salary|budget|total|income|fee|rate|balance|donation) /, (f) => String(f.number.int({ min: 10, max: 900 }) * 10)],
  [/ (quantity|qty|count|number of|guests?|people|seats?|rooms?|children|adults) /, (f) => String(f.number.int({ min: 1, max: 5 }))],
  [/ (full ?name|your name|contact name|display name|name) /, (_, p) => `${p.first} ${p.last}`],
];
const guess = (f: Faker, p: Persona, x: Field): string | null => {
  // What the maker says for the browser counts more than any name
  for (const text of x.auto && !/^(on|off)$/i.test(x.auto) ? [` ${x.auto.toLowerCase().replace(/[^a-z\d]+/g, ' ')} `, words(x)] : [words(x)]) for (const [r, make] of RULES) if (r.test(text)) return make(f, p, x);
  return null;
};
const num = (t: string) => (t.trim() && Number.isFinite(Number(t)) ? Number(t) : null);
function number(f: Faker, p: Persona, x: Field): string {
  const step = num(x.step);
  const by = step && step > 0 ? step : 1;
  const [low, high] = [num(x.min), num(x.max)];
  const known = num(guess(f, p, x) ?? '');
  const fits = (n: number) => (low === null || n >= low) && (high === null || n <= high);
  let n = known !== null && fits(known) ? known : null;
  if (n === null) { const a = low ?? (high !== null && high < 1 ? high - 100 * by : 1); const b = high ?? a + 100 * by; n = f.number.float({ min: a, max: Math.max(a, b) }); }
  const from = low ?? 0;
  let r = from + Math.round((n - from) / by) * by;
  if (high !== null && r > high) r -= by;
  if (low !== null && r < low) r = low;
  const places = (String(by).split('.')[1] ?? '').length;
  return r.toFixed(Math.max(places, (String(from).split('.')[1] ?? '').length));
}
/** A date in what the field allows. A birthday is long ago, an end is after now */
function date(f: Faker, p: Persona, x: Field): string {
  const t = words(x);
  const now = Date.now();
  const at = (s: string) => { const m = /^(\d{4})-W(\d\d)$/.exec(s); const d = m ? new Date(Number(m[1]), 0, 4 + (Number(m[2]) - 1) * 7) : new Date(s.length === 7 ? `${s}-01T00:00` : s.length === 10 ? `${s}T00:00` : s); return s && !Number.isNaN(d.getTime()) ? d.getTime() : null; };
  const [low, high] = [at(x.min), at(x.max)];
  const DAY = 86_400_000;
  let d = / (dob|bday|birth|birthday|birthdate) /.test(t) ? p.birth.getTime() : now + f.number.int(/ (end|to|until|expiry|expires|due|deadline|checkout|check out|return|departure) /.test(t) ? { min: 20, max: 40 } : / (issued?|joined|graduated?|past|since|hired) /.test(t) ? { min: -900, max: -30 } : { min: 2, max: 18 }) * DAY;
  if ((low !== null && d < low) || (high !== null && d > high)) { const [a, b] = [low ?? high! - 30 * DAY, high ?? low! + 30 * DAY]; d = a + (b - a) * f.number.float({ min: 0.1, max: 0.9 }); }
  const w = new Date(d);
  const min = Math.floor(w.getMinutes() / 15) * 15;
  return x.type === 'month' ? day(w).slice(0, 7) : x.type === 'week' ? week(w) : x.type === 'datetime-local' ? `${day(w)}T${pad(w.getHours())}:${pad(min)}` : day(w);
}
/** Cut or made longer, so that the form takes it */
function sized(f: Faker, text: string, x: Field): string {
  let t = text;
  while (x.least > 0 && t.length < x.least) t += /^\d+$/.test(t) ? f.string.numeric(1) : x.tag === 'textarea' || t.includes(' ') ? ` ${f.lorem.word()}` : f.string.alpha({ length: 1, casing: 'lower' });
  if (x.most > 0 && t.length > x.most) t = x.type === 'email' ? `${f.string.alpha({ length: Math.max(1, x.most - 8), casing: 'lower' })}@ex.com`.slice(-x.most) : t.slice(0, x.most).trimEnd();
  return t;
}
function allowed(f: Faker, text: string, x: Field): string {
  if (!x.pattern) return text;
  let r: RegExp;
  try { r = new RegExp(`^(?:${x.pattern})$`, 'v'); } catch { try { r = new RegExp(`^(?:${x.pattern})$`); } catch { return text; } }
  const digits = text.replace(/\D/g, '');
  for (const t of [text, digits, `+${digits}`, text.replace(/\s+/g, ''), text.toUpperCase(), text.toLowerCase(), text.replace(/[^a-z\d]/gi, '')]) if (t && r.test(t)) return t;
  for (let i = 0; i < 20; i++) { try { const t = f.helpers.fromRegExp(x.pattern.replace(/^\^|\$$/g, '').replace(/\\d/g, '[0-9]').replace(/\\w/g, '[A-Za-z0-9]').replace(/\(\?:/g, '(').replace(/\\([-./])/g, '$1')); if (r.test(t)) return t; } catch { break; } }
  return text;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export function answers(f: Faker, p: Persona, all: Field[]): Answer[] {
  const done: Answer[] = [];
  const groups = new Set<string>();
  for (const x of all) {
    const t = words(x);
    if (x.tag === 'select') {
      const may = x.options.filter((o) => o.value !== '' && !/^(-+|—|select|choose|please|pick)/i.test(o.text.trim()));
      if (!may.length) continue;
      const meant = guess(f, p, x);
      const known = meant ? (may.find((o) => same(o.text, meant) || same(o.value, meant)) ?? (/ (country|nationality) /.test(t) ? may.find((o) => same(o.value, p.region) || same(o.text, p.country)) : undefined) ?? may.find((o) => o.text.trim().length > 3 && same(o.text.slice(0, meant.length), meant))) : undefined;
      done.push({ i: x.i, chosen: x.multiple ? f.helpers.arrayElements(may, { min: 1, max: Math.min(3, may.length) }).map((o) => o.value) : [(known ?? f.helpers.arrayElement(may)).value] });
    } else if (x.type === 'radio') {
      const group = x.name || `#${x.i}`;
      if (groups.has(group)) continue;
      groups.add(group);
      const some = all.filter((y) => y.type === 'radio' && (y.name || `#${y.i}`) === group);
      const sex = some.find((y) => [y.options[0]?.value, y.label].some((v) => v && same(v, p.sex)));
      done.push({ i: (sex ?? f.helpers.arrayElement(some)).i, checked: true });
    } else if (x.type === 'checkbox') done.push({ i: x.i, checked: x.required || / (agree|accept|terms|consent|policy|confirm|conditions) /.test(t) || f.datatype.boolean() });
    else if (x.type === 'file') {
      const kind = !x.accept || /image|\.(png|jpe?g|webp|gif)/i.test(x.accept) ? 'image' : /pdf/i.test(x.accept) ? 'pdf' : /text|\.(txt|csv|md)/i.test(x.accept) ? 'text' : null;
      if (kind) done.push({ i: x.i, file: { kind, name: { image: 'picture.png', pdf: 'document.pdf', text: /csv/i.test(x.accept) ? 'data.csv' : 'notes.txt' }[kind] } });
    } else if (x.type === 'color') done.push({ i: x.i, value: f.color.rgb({ format: 'hex', casing: 'lower' }) });
    else if (x.type === 'number' || x.type === 'range') done.push({ i: x.i, value: number(f, p, x) });
    else if (['date', 'month', 'week', 'datetime-local'].includes(x.type)) done.push({ i: x.i, value: date(f, p, x) });
    else if (x.type === 'time') { const [a, b] = [x.min || '08:00', x.max || '18:00']; const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)); const m = Math.ceil(f.number.int({ min: mins(a), max: Math.max(mins(a), mins(b)) }) / 15) * 15; const n = m > mins(b) ? mins(a) : m; done.push({ i: x.i, value: `${pad(Math.floor(n / 60))}:${pad(n % 60)}` }); }
    else {
      const meant = x.type === 'email' ? p.email : x.type === 'password' && !/ (pin|cvc|cvv|csc|otp|security code) /.test(t) ? p.password : x.type === 'url' ? p.site : x.type === 'tel' ? (guess(f, p, x) ?? p.phone) : guess(f, p, x);
      const other = x.tag === 'textarea' || x.tag === 'rich' ? f.lorem.sentences({ min: 2, max: 3 }) : x.mode === 'numeric' || x.mode === 'decimal' ? f.string.numeric({ length: 4, allowLeadingZeros: false }) : (() => { const w = f.lorem.words({ min: 2, max: 3 }); return w[0]!.toUpperCase() + w.slice(1); })();
      done.push({ i: x.i, value: allowed(f, sized(f, meant ?? other, x), x) });
    }
  }
  return done;
}

/** From the page. A page may send anything */
export function readFields(raw: unknown): Field[] {
  const text = (v: unknown, most = 200) => (typeof v === 'string' ? v.slice(0, most) : '');
  const size = (v: unknown) => (typeof v === 'number' && v > 0 && v <= 100_000 ? Math.floor(v) : 0);
  return (Array.isArray(raw) ? raw : []).slice(0, 500).flatMap((v): Field[] => {
    const x = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    if (typeof x.i !== 'number' || !['input', 'textarea', 'select', 'rich'].includes(x.tag as string)) return [];
    const options = (Array.isArray(x.options) ? x.options : []).slice(0, 1000).map((o) => ({ value: text((o as { value?: unknown })?.value), text: text((o as { text?: unknown })?.text) }));
    return [{ i: x.i, tag: x.tag as Field['tag'], type: text(x.type, 20), name: text(x.name), id: text(x.id), label: text(x.label), hint: text(x.hint), auto: text(x.auto, 80), mode: text(x.mode, 20), min: text(x.min, 30), max: text(x.max, 30), step: text(x.step, 30), least: Math.min(size(x.least), 5000), most: size(x.most), pattern: text(x.pattern, 300), required: x.required === true, multiple: x.multiple === true, accept: text(x.accept), options }];
  });
}
