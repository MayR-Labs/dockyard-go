// Where a search goes: the engines that Dockyard knows, those that somebody added, and the word that picks one: "bing: red shoes"

import { cleanName, isId, list, newId, rec, str } from './read.ts';

/** Its name, its address with the words at the end, and what else picks it */
export const ENGINES = {
  google: ['Google', 'https://www.google.com/search?q=', 'g'],
  duckduckgo: ['DuckDuckGo', 'https://duckduckgo.com/?q=', 'ddg'],
  bing: ['Bing', 'https://www.bing.com/search?q=', 'b'],
  brave: ['Brave Search', 'https://search.brave.com/search?q=', ''],
  ecosia: ['Ecosia', 'https://www.ecosia.org/search?q=', ''],
  startpage: ['Startpage', 'https://www.startpage.com/sp/search?query=', ''],
} as const satisfies Record<string, readonly [string, string, string]>;
export type Known = keyof typeof ENGINES;
/** One of those, or the id of one that somebody added */
export type Engine = Known | `own-${string}`;
export const KNOWN = Object.keys(ENGINES) as Known[];

/** One that somebody added. `%s` in its address is where the words go */
export interface OwnEngine { id: string; name: string; word: string; url: string }
export const MOST_ENGINES = 30;
export const isOwn = (x: unknown): x is `own-${string}` => typeof x === 'string' && x.startsWith('own-') && isId(x.slice(4));

// What is the beginning of an address already, or of a command of ⌘K
const TAKEN = new Set(['http', 'https', 'file', 'ftp', 'mailto', 'tel', 'sms', 'data', 'blob', 'about', 'javascript', 'view-source', 'chrome', 'localhost', 'www', 'ask', 'ai', 'note', 'alarm', 'event', 'task', 'remind']);
const tidyWord = (x: string): string => x.normalize('NFKC').toLowerCase().replace(/[:\s]+/g, '').slice(0, 20);
const isWord = (x: string): boolean => /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(x) && !/^\d+$/.test(x) && !TAKEN.has(x);
/** As somebody may have copied it: without "https://", or with the sign that another browser uses */
export function addressOf(text: string): string | null {
  const t = text.trim().replace(/\{searchTerms\}/gi, '%s').replace(/%S/g, '%s');
  const all = /^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  if (all.length > 500 || /\s/.test(all) || !all.includes('%s')) return null;
  // The words may be anything, so they never decide which site it is
  const u = URL.parse(all.replaceAll('%s', 'x'));
  const rest = /^https?:\/\/[^/?#]+/i.exec(all);
  return u && (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && rest && !rest[0].includes('%s') ? all : null;
}
/** What is missing, in words, or nothing. `all` are the others */
export function lacksEngine(x: Pick<OwnEngine, 'name' | 'word' | 'url'>, all: readonly OwnEngine[]): string {
  const word = tidyWord(x.word);
  if (!x.name.trim()) return 'Give it a name.';
  if (!isWord(word)) return TAKEN.has(word) ? `“${word}” means something else already. Choose another word.` : 'The word can have letters and numbers, without spaces.';
  const other = waysOf(all).find((w) => w.words.includes(word));
  if (other) return `“${word}:” is ${other.name} already. Choose another word.`;
  if (!x.url.includes('%s') && !/\{searchTerms\}/i.test(x.url)) return 'The address needs %s in it, where the words go.';
  return addressOf(x.url) ? '' : 'That isn’t an address that Dockyard can search with.';
}
export function readEngines(raw: unknown): OwnEngine[] {
  const out: OwnEngine[] = [];
  for (const x of list(raw).map(rec)) {
    const [word, url] = [tidyWord(str(x.word, '')), addressOf(str(x.url, ''))];
    if (!url || lacksEngine({ name: 'x', word, url }, out) || out.length >= MOST_ENGINES) continue;
    const id = str(x.id, '');
    out.push({ id: isOwn(id) && !out.some((y) => y.id === id) ? id : `own-${newId()}`, name: cleanName(str(x.name, ''), word, 40), word, url });
  }
  return out;
}

export interface Way { id: Engine; name: string; words: string[]; to: (text: string) => string }
const plain = (name: string) => tidyWord(name);
/** All of them, those of one's own first */
export const waysOf = (own: readonly OwnEngine[]): Way[] => [
  ...own.map((x): Way => ({ id: x.id as Engine, name: x.name, words: [x.word], to: (t) => x.url.replaceAll('%s', () => encodeURIComponent(t.trim())) })),
  ...KNOWN.map((id): Way => { const [name, start, short] = ENGINES[id]; return { id, name, words: [...new Set([id, plain(name), short].filter(Boolean))], to: (t) => start + encodeURIComponent(t.trim()) }; }),
];
/** Google, if the one that was chosen isn't there any more */
export const wayOf = (id: Engine, own: readonly OwnEngine[]): Way => { const all = waysOf(own); return all.find((w) => w.id === id) ?? all.find((w) => w.id === 'google')!; };

/** "bing: red shoes". The text may still be empty. Null if it doesn't begin with the word of an engine */
export function askedOf(text: string, own: readonly OwnEngine[]): { way: Way; text: string } | null {
  const m = /^\s*([^\s:]{1,20})\s*:(?!\/\/)\s*([\s\S]*)$/.exec(text);
  const word = m && tidyWord(m[1]!);
  const way = word && waysOf(own).find((w) => w.words.includes(word));
  return way ? { way, text: m![2]!.trim() } : null;
}
/** Those whose word begins like that, while somebody types it */
export const waysFor = (text: string, own: readonly OwnEngine[]): Way[] => { const t = text.trim().toLowerCase(); return t && !/[\s:.]/.test(t) ? waysOf(own).filter((w) => w.words.some((x) => x.length > 1 && x.startsWith(t))) : []; };
