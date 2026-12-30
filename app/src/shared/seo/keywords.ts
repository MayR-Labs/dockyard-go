// The keywords of a page: what it can be found for, going by how often it says something and where.
// How many people search for them is only known to search engines, so nothing here claims to know it
import { decoded } from '../web.ts';
import { type Facts, wordsOf } from './facts.ts';

/** Where a keyword counts, how much more than in the text alone, and its name at the top of a narrow column */
export const PLACES = { title: ['Title', 1, 'Title'], heading: ['Main heading', 0.8, 'h1'], address: ['Address', 0.6, 'Address'], description: ['Description', 0.5, 'Description'], sub: ['Other headings', 0.4, 'h2 to h6'], start: ['First paragraph', 0.3, 'Start'], picture: ['Pictures', 0.2, 'Pictures'] } as const;
export type Place = keyof typeof PLACES;
export interface Keyword { text: string; n: number; /** Of all words, in percent */ share: number; in: Place[]; /** From 0 to 100, beside the strongest */ weight: number }
/** What a page of a site is strongest in */
export interface Key { text: string; n: number }

const set = (t: string) => new Set(t.split(' '));
const COMMON = set('the and for with that this from your you are was were will have has had not but can all our their they them his her its who what when where how why which into than then also more most other some any each about over under after before between out off own same such only very just too one two new get use may a an of to in on is it as at be by or we us if so do no up my me he she am i these those here there been being could would should while every many much even well like make makes made does did done let lets don doesn isn aren didn won can’t don’t it’s you’re we’re that’s i’m via per yes am pm etc because through during again once both few nor vs click menu skip cookie cookies');
/** The small words of some other languages, for pages that say they are in one */
const OTHERS: Record<string, Set<string>> = {
  fr: set('le la les un une des du de et est en au aux ce cette ces dans pour par sur pas plus que qui quoi dont où nous vous ils elles il elle on ne se sa son ses leur leurs votre vos notre nos avec sans sont être avoir fait tout tous toute toutes mais ou donc comme très aussi'),
  es: set('el la los las un una unos unas de del y en es son que por para con sin su sus se al lo le les más como pero muy también este esta estos estas ese esa eso nos nuestro nuestra tu tus si no ya ha han ser estar todo todos toda todas cuando donde desde hasta sobre entre'),
  pt: set('o a os as um uma uns umas de do da dos das e em no na nos nas é são que por para com sem seu sua seus suas se ao aos mais como mas muito também este esta estes estas esse essa isso nós nosso nossa você ou não já ser estar todo todos toda todas quando onde desde até sobre entre pelo pela'),
  de: set('der die das den dem des ein eine einer einem einen und oder ist sind war in im an am auf für mit von vom zu zum zur bei aus nach über unter durch nicht auch nur noch wie als wenn dass wir sie ihr ihre ihren es er ich du sich uns unser unsere haben hat wird werden kann können mehr sehr alle bis aber so'),
};
const plain = (t: string) => ` ${wordsOf(t.normalize('NFC').toLowerCase()).join(' ')} `;

export function keywords(p: Facts, most = 60): Keyword[] {
  const other = OTHERS[p.lang.slice(0, 2).toLowerCase()];
  const small = (w: string) => COMMON.has(w) || Boolean(other?.has(w));
  const path = decoded(URL.parse(p.url)?.pathname ?? '').replace(/[-_/.+]+/g, ' ');
  const said: Record<Place, string> = {
    title: p.titles[0] ?? '', heading: p.headings.filter(([l]) => l === 1).map(([, t]) => t).join(' . '), address: path, description: p.descriptions[0] ?? '',
    sub: p.headings.filter(([l]) => l > 1).map(([, t]) => t).join(' . '), start: p.first, picture: p.pictures.map((i) => i.alt ?? '').filter(Boolean).join(' . '),
  };
  const count = new Map<string, number>();
  const read = (text: string, by: number) => {
    let left = 40_000;
    // Words of two sentences don't make one keyword
    for (const part of text.normalize('NFC').toLowerCase().split(/[.!?;:,()[\]{}|•·…“”"«»\n]+|\s[-–—/]\s/)) {
      const all = wordsOf(part);
      if ((left -= all.length) < 0) return;
      for (let i = 0; i < all.length; i++) for (let n = 1; n <= 3 && i + n <= all.length; n++) {
        const w = all.slice(i, i + n);
        if (small(w[0]!) || small(w.at(-1)!) || w.some((x) => /^[\d.,%]+$/.test(x)) || (n === 1 && w[0]!.length < 3)) continue;
        const t = w.join(' ');
        const was = count.get(t);
        if (by || was === undefined) count.set(t, (was ?? 0) + by);
      }
    }
  };
  read(p.text, 1);
  // The title may name something that the text hardly does, and that is worth seeing
  for (const k of ['title', 'heading', 'description'] as const) read(said[k], 0);
  const where = Object.fromEntries(Object.entries(said).map(([k, t]) => [k, plain(t)])) as Record<Place, string>;
  const all = [...count].map(([text, n]) => {
    const at = (Object.keys(PLACES) as Place[]).filter((k) => where[k].includes(` ${text} `));
    const long = text.split(' ').length;
    // The tenth time says less than the second, and “safe and cheap” is only two words long
    return { text, n, long, in: at, weight: Math.sqrt(Math.max(n, 0.5)) * text.split(' ').filter((w) => !small(w)).length ** 0.8 * (1 + at.reduce((s, k) => s + PLACES[k][1], 0)) };
  }).filter((x) => x.n > (x.long > 1 ? 1 : 2) || x.in.includes('title') || x.in.includes('heading')).sort((a, b) => b.weight - a.weight || b.long - a.long);
  // Not “new york” and “york” both, unless one is also said by itself
  const out: typeof all = [];
  for (const x of all) {
    if (out.length >= most) break;
    if (!out.some((y) => (` ${y.text} `.includes(` ${x.text} `) && x.n < Math.max(1, y.n) * 1.6) || (` ${x.text} `.includes(` ${y.text} `) && x.n < 2))) out.push(x);
  }
  const top = out[0]?.weight ?? 1;
  return out.map(({ text, n, long, in: at, weight }) => ({ text, n, share: Math.round(((n * long) / Math.max(1, p.words)) * 1000) / 10, in: at, weight: Math.max(1, Math.round((weight / top) * 100)) }));
}

export interface SiteKey { text: string; pages: number; n: number; best: string }
/** The keywords of all pages together, and the page that says each most */
export function siteKeywords(rows: { url: string; keys: Key[] }[], most = 200): SiteKey[] {
  const all = new Map<string, SiteKey & { top: number }>();
  for (const r of rows) for (const k of r.keys) {
    const x = all.get(k.text) ?? { text: k.text, pages: 0, n: 0, best: '', top: -1 };
    x.pages++;
    x.n += k.n;
    if (k.n > x.top) { x.top = k.n; x.best = r.url; }
    all.set(k.text, x);
  }
  return [...all.values()].sort((a, b) => b.pages - a.pages || b.n - a.n).slice(0, most).map(({ top: _, ...x }) => x);
}
