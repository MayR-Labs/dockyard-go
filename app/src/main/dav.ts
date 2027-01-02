import type { Answer } from '../shared/api.ts';
import { atHome, decoded, sameSite } from '../shared/web.ts';
import { one } from './api.ts';

/** What went wrong, in words for the person */
export class DavTrouble extends Error { readonly status: number; constructor(text: string, status = 0) { super(text); this.status = status; } }
export interface Book { url: string; name: string; /** Of a calendar */ color?: string; /** It can only be looked at */ still?: true; /** It is connected already, with the name and colour that it has here */ known?: true }
export interface Node { name: string; kids: Node[]; text: string; /** What is in its tag besides its name */ tag?: string }
export type What = 'contacts' | 'events';
/** Contacts and events speak the same language, in other words */
const WORDS = {
  contacts: { ns: 'carddav', home: 'addressbook-home-set', is: 'addressbook', ask: 'addressbook-multiget', data: 'address-data', type: 'text/vcard', other: /(calendar|html|xml|json)/i, all: 'contacts', speaks: 'CardDAV', one: 'Contacts' },
  events: { ns: 'caldav', home: 'calendar-home-set', is: 'calendar', ask: 'calendar-multiget', data: 'calendar-data', type: 'text/calendar', other: /(vcard|html|xml|json|vtodo|vjournal)/i, all: 'calendars', speaks: 'CalDAV', one: 'Calendar' },
} as const;

const SIGNS: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n: string) => { const c = h ? parseInt(h, 16) : d ? Number(d) : 0; return c ? (c <= 0x10ffff ? String.fromCodePoint(c) : '') : (SIGNS[n] ?? all); });
/** Only what a server answers here: names without what stands before the colon, and text */
export function readXml(text: string): Node {
  const top: Node = { name: '', kids: [], text: '' };
  const on = [top];
  for (const m of text.matchAll(/<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[([^]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/gi)) {
    const now = on.at(-1)!;
    if (m[1] !== undefined) now.text += m[1];
    else if (m[2]) { if (on.length > 1) on.pop(); }
    else if (m[3]) { const n: Node = { name: m[3].replace(/^.*:/, '').toLowerCase(), kids: [], text: '', ...(m[4]?.trim() ? { tag: m[4] } : {}) }; now.kids.push(n); if (!m[5] && on.length < 60) on.push(n); }
    else if (m[6]) now.text += plain(m[6]);
  }
  return top;
}
const all = (n: Node, name: string): Node[] => n.kids.flatMap((k) => (k.name === name ? [k] : all(k, name)));
const first = (n: Node | undefined, ...path: string[]): Node | undefined => path.reduce<Node | undefined>((x, p) => (x ? all(x, p)[0] : undefined), n);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ns = (w: What) => `xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:${WORDS[w].ns}"`;
const find = (w: What) => `<?xml version="1.0" encoding="utf-8"?><d:propfind ${ns(w)}><d:prop><d:current-user-principal/><c:${WORDS[w].home}/><d:resourcetype/><d:displayname/><d:current-user-privilege-set/>${w === 'events' ? '<c:supported-calendar-component-set/><a:calendar-color xmlns:a="http://apple.com/ns/ical/"/>' : ''}</d:prop></d:propfind>`;
const LIST = `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/><d:resourcetype/><d:getcontenttype/></d:prop></d:propfind>`;

/** Talks to one account. Its password only goes to that site, and never over a line that others can read */
export class Dav {
  readonly #url: string;
  readonly #sign: string;
  readonly #what: What;
  constructor(what: What, url: string, user: string, secret: string) { this.#what = what; this.#url = url; this.#sign = `Basic ${Buffer.from(`${user}:${secret}`, 'utf8').toString('base64')}`; }

  async #ask(method: string, url: string, more: [string, string][] = [], body: string | null = null, fine: readonly number[] = []): Promise<Answer> {
    for (let at = url, hops = 0; ; hops++) {
      const u = URL.parse(at);
      if (!u || (u.protocol !== 'https:' && !(u.protocol === 'http:' && atHome(u.href)))) throw new DavTrouble('That address isn’t safe: it has to begin with https.');
      if (at !== url && u.host !== new URL(this.#url).host && !sameSite(at, this.#url)) throw new DavTrouble('It wanted to send your password to another site, so Dockyard stopped.');
      let stop = () => {};
      const late = setTimeout(() => stop(), 60_000);
      const a = await one(u, method, [['Authorization', this.#sign], ...(body === null ? [] : [['Content-Type', method === 'PUT' ? `${WORDS[this.#what].type}; charset=utf-8` : 'application/xml; charset=utf-8'] as [string, string]]), ...more], body === null ? null : Buffer.from(body, 'utf8'), false, (f) => { stop = f; }).finally(() => clearTimeout(late));
      if (typeof a === 'string') throw new DavTrouble(a === 'stopped' ? `${u.host} didn’t answer in time.` : a);
      if (a.error) throw new DavTrouble(`${u.host} didn’t answer whole.`);
      const to = a.headers.find(([n]) => n.toLowerCase() === 'location')?.[1];
      if ([301, 302, 307, 308].includes(a.status) && to && hops < 6) { at = new URL(to, u).href; continue; }
      if ((a.status >= 200 && a.status < 300) || fine.includes(a.status)) return { ...a, chain: [], url: u.href };
      if (a.status === 401) throw new DavTrouble('The name or the password isn’t right. Most want a password that is only for programs, not the one that you sign in with.', 401);
      if (a.status === 403) throw new DavTrouble(`${u.host} doesn’t let Dockyard in. ${this.#what === 'events' ? 'The calendar may be turned off there, or only to look at.' : 'Contacts may be turned off there.'}`, 403);
      if (a.status === 429 || a.status === 503) throw new DavTrouble(`${u.host} is busy. Dockyard tries again later.`, a.status);
      throw new DavTrouble(a.status === 404 ? `There are no ${WORDS[this.#what].all} at ${u.host}${u.pathname}.` : `${u.host} answered with an error, ${a.status}.`, a.status);
    }
  }
  /** Each thing that it tells of, with only what it found */
  #each(a: Answer): { url: string; prop: Node; status: number }[] {
    return all(readXml(new TextDecoder().decode(a.body)), 'response').flatMap((r) => {
      const href = first(r, 'href')?.text.trim();
      const u = href ? URL.parse(href, a.url) : null;
      if (!u) return [];
      const good = r.kids.filter((k) => k.name === 'propstat' && / 2\d\d/.test(first(k, 'status')?.text ?? ' 200'));
      return [{ url: clean(u.href), prop: { name: 'prop', text: '', kids: good.flatMap((p) => first(p, 'prop')?.kids ?? []) }, status: Number(/ (\d{3})/.exec(r.kids.find((k) => k.name === 'status')?.text ?? '')?.[1] ?? 200) }];
    });
  }

  /** The lists of contacts, or the calendars, that this person has */
  async books(): Promise<Book[]> {
    const say = WORDS[this.#what];
    const events = this.#what === 'events';
    const look = async (url: string, depth: '0' | '1') => this.#each(await this.#ask('PROPFIND', url, [['Depth', depth]], find(this.#what)));
    const isBook = (p: Node) => { const holds = first(p, 'supported-calendar-component-set'); return Boolean(first(p, 'resourcetype', say.is)) && (!events || !holds || !all(holds, 'comp').length || all(holds, 'comp').some((c) => /VEVENT/i.test(c.tag ?? ''))); };
    const writes = (p: Node) => { const may = first(p, 'current-user-privilege-set'); return !may || ['write', 'write-content', 'all', 'bind'].some((x) => all(may, x).length); };
    const named = (x: { url: string; prop: Node }): Book => ({ url: x.url, name: first(x.prop, 'displayname')?.text.trim() || say.one, ...(events && !writes(x.prop) ? { still: true as const } : {}), ...(events && /^#[\da-f]{6}/i.test(first(x.prop, 'calendar-color')?.text.trim() ?? '') ? { color: first(x.prop, 'calendar-color')!.text.trim().slice(0, 7) } : {}) });
    let trouble: unknown;
    for (const start of [this.#url, new URL(`/.well-known/${say.ns}`, this.#url).href]) {
      try {
        let [me] = await look(start, '0');
        if (!me) continue;
        if (isBook(me.prop)) return [named(me)];
        let home = first(me.prop, say.home, 'href')?.text.trim();
        let from = me.url;
        const who = first(me.prop, 'current-user-principal', 'href')?.text.trim();
        if (!home && who) { from = new URL(who, me.url).href; [me] = await look(from, '0'); home = me && first(me.prop, say.home, 'href')?.text.trim(); }
        if (!home) continue;
        const found = (await look(new URL(home, from).href, '1')).filter((x) => isBook(x.prop));
        const mine = found.filter((x) => writes(x.prop));
        if (found.length) return (mine.length && !events ? mine : found).map(named);
      } catch (e) { if (e instanceof DavTrouble && (e.status === 401 || !e.status)) throw e; trouble ??= e; }
    }
    throw trouble instanceof DavTrouble && trouble.status !== 404 && trouble.status !== 405 ? trouble : new DavTrouble(`There are no ${say.all} at that address. Look at its help pages for the address of ${say.speaks}.`);
  }
  /** Each of them with a mark that changes whenever it does */
  async list(book: string): Promise<Map<string, string>> {
    const a = await this.#ask('PROPFIND', book, [['Depth', '1']], LIST);
    if (!/multistatus/i.test(new TextDecoder().decode(a.body.subarray(0, 2000)))) throw new DavTrouble('Its answer makes no sense to Dockyard.');
    return new Map(this.#each(a).filter((x) => !same(x.url, book) && !first(x.prop, 'resourcetype', 'collection') && !WORDS[this.#what].other.test(first(x.prop, 'getcontenttype')?.text ?? '') && first(x.prop, 'getetag')).map((x) => [x.url, first(x.prop, 'getetag')!.text.trim()]));
  }
  async cards(book: string, urls: readonly string[]): Promise<Map<string, { etag: string; text: string }>> {
    const out = new Map<string, { etag: string; text: string }>();
    const say = WORDS[this.#what];
    const parts = Array.from({ length: Math.ceil(urls.length / 60) }, (_, i) => urls.slice(i * 60, i * 60 + 60));
    await few(parts, 3, async (some) => {
      const body = `<?xml version="1.0" encoding="utf-8"?><c:${say.ask} ${ns(this.#what)}><d:prop><d:getetag/><c:${say.data}/></d:prop>${some.map((u) => `<d:href>${esc(new URL(u).pathname)}</d:href>`).join('')}</c:${say.ask}>`;
      for (const x of this.#each(await this.#ask('REPORT', book, [['Depth', '1']], body))) { const text = first(x.prop, say.data)?.text; if (text) out.set(x.url, { etag: first(x.prop, 'getetag')?.text.trim() ?? '', text }); }
    });
    return out;
  }
  /** Writes one. False if it was changed there in the meantime. Without a mark it has to be new */
  async put(url: string, text: string, etag: string): Promise<boolean> { const a = await this.#ask('PUT', url, [etag ? ['If-Match', etag] : ['If-None-Match', '*']], text, [412, 409]); return a.status < 300; }
  async drop(url: string, etag: string): Promise<boolean> { const a = await this.#ask('DELETE', url, etag ? [['If-Match', etag]] : [], null, [404, 410, 412]); return a.status !== 412; }
}
/** The same address may be written in two ways, such as with %40 or @ */
export const clean = (url: string): string => url.replace(/%40/g, '@').replace(/:443\//, '/');
const same = (a: string, b: string) => decoded(clean(a)).replace(/\/+$/, '') === decoded(clean(b)).replace(/\/+$/, '');
/** Some at a time. The first that fails ends it */
export async function few<T>(list: readonly T[], most: number, run: (x: T) => Promise<void>): Promise<void> { let i = 0; await Promise.all(Array.from({ length: Math.min(most, list.length) }, async () => { while (i < list.length) await run(list[i++]!); })); }
