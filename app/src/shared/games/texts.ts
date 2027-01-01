import { shuffled } from './index.ts';
import { FACTS, HARD, MORE_CODE, MORE_PASSAGES, MORE_SIGNS, PROVERBS, STORIES } from './pages.ts';

const WORDS = 'the of and to in is you that it he was for on are with as his they be at one have this from or had by but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard open example begin life always those both paper together got group often run important until children side feet car mile night walk white sea began grow took river four carry state once book hear stop without second later miss idea enough eat face watch far really almost let above girl sometimes mountain cut young talk soon list song being leave family'.split(' ');

export const PASSAGES: readonly string[] = [
  'A harbour is never quiet. Before the sun is up the first boats have left, and the ones that fished all night are coming in. Ropes creak, gulls argue, and somebody is always painting something that will need paint again next year.',
  'The best tools disappear while you use them. You think about the letter and not the pen, about the wall and not the hammer. When a tool asks for attention, it takes that attention from the work you wanted to do.',
  'My grandmother kept a notebook of every meal she cooked for guests. She wrote down who came, what they ate, and what they laughed about. The recipes are all in there too, but nobody in the family opens it for those.',
  'Rain on a tin roof is loud enough to stop a conversation. In the town where I grew up the teachers knew it, and when the first big drops fell they put down the chalk and told us to put our heads on the desk and listen.',
  'To learn a city, walk it without a map. You will get lost twice and hungry once. By the evening you will know a baker, a short cut through a courtyard, and a bench with a view that no guide has ever mentioned.',
  'An honest estimate is hard to give. The part of the work that you can see takes half of the time, and the part that you can not see takes the other half, and then there is a third half that nobody talks about at all.',
  'The night bus has its own rules. Nobody plays music without headphones, the driver knows every hole in the road, and at the long stop at two in the morning strangers share fried plantain as if they had known each other for years.',
  'A good question is worth more than a quick answer. It slows the room down. People look at the ceiling, somebody says that they never thought about it that way, and the meeting that should have been an email becomes useful after all.',
  'Bread needs four things and one of them is patience. Flour, water and salt you can buy. The waiting you have to do yourself, and there is no way to make an hour of rising fit into twenty minutes, however hot the kitchen is.',
  'When the power went out the whole street came outside. Chairs appeared, then a radio with batteries, then a pot of rice that had to be eaten anyway. For three hours nobody looked at a screen, and the children learned the names of two stars.',
  'Everything on a small boat has a place. The knife hangs left of the door, the torch lies under the third step, and the spare rope is where your hand finds it in the dark. It looks like tidiness, but it is really a way to stay alive.',
  'Writing gets better when you cut it. The first version says everything, the second says what matters, and the third says it so that a tired person on a train understands it. Most of us stop after the first and call it finished.',
  'Our football pitch had a tree in the middle. Visitors complained, but we had learned to play around it, and a pass off the trunk was a legal move. When the tree finally fell in a storm, the home team lost four games in a row.',
  'The market opens at six and the good tomatoes are gone by seven. You learn to greet before you ask for a price, to walk away slowly, and to come back smiling. The same woman has sold me peppers for ten years and still wins every time.',
  'Repairing a watch is mostly looking. You open the back, breathe out, and wait until your eyes find the one wheel that does not turn. The repair itself takes a minute. Knowing which minute it is can take the rest of the afternoon.',
  'There is a word for the feeling that you have forgotten something, but I can not remember it. I went back into the kitchen to look for it, stood in front of the open fridge for a while, and came out again with a piece of cheese.',
  ...MORE_PASSAGES,
];

const SIGNED = ['Call 0803 555 0142 before 9:30.', 'It costs $1,249.99, or 12% less in June.', '"Really?" she asked. "All 48 of them?"', 'Room 7B (second floor) is free at 16:45.', 'Mix 250 g of flour with 3 eggs & 1/2 cup of milk.', 'Her address: 21 Allen Avenue, Ikeja.', 'We need #4, #17 and #203 by Friday!', 'The score was 3-2; nobody expected that.', 'Send it to orders@example.com, please.', 'Pi is 3.14159, more or less.', 'Version 2.0.1 fixes 36 bugs; 5 are left.', 'Is 7 * 8 = 56? Yes, it is.', ...MORE_SIGNS];
const CODE = ['const total = items.reduce((sum, x) => sum + x.price, 0);', 'if (user && user.age >= 18) { return true; }', 'for (let i = 0; i < rows.length; i++) { print(rows[i]); }', 'SELECT name, email FROM users WHERE id = 42;', 'export default function App({ title }) {', 'git commit -m "Fix the header on small screens"', 'def area(w, h): return w * h', '<a href="/about" class="link">About us</a>', 'body { margin: 0; color: #333; }', 'func main() { fmt.Println("ready") }', 'npm run build && npm test', 'let { x, y } = point ?? { x: 0, y: 0 };', ...MORE_CODE];

export const KINDS = [['Passages', 'passages'], ['Short stories', 'stories'], ['True facts', 'facts'], ['Proverbs', 'proverbs'], ['Everyday words', 'words'], ['Hard words', 'hard'], ['Numbers and signs', 'signs'], ['Code', 'code'], ['My text', 'own']] as const;
export type Kind = (typeof KINDS)[number][1];

/** Those that are made of whole pieces, and how many of them are enough to type for a while */
const PIECES = { passages: [PASSAGES, 10], stories: [STORIES, 3], facts: [FACTS, 20], proverbs: [PROVERBS, 50], signs: [SIGNED, 200], code: [CODE, 200] } as const satisfies Partial<Record<Kind, readonly [readonly string[], number]>>;
export type Pieces = keyof typeof PIECES;
export const isPieces = (k: Kind): k is Pieces => Object.hasOwn(PIECES, k);
export const howMany = (k: Pieces): number => PIECES[k][0].length;
/** Which pieces somebody got to, from a text that `textFor` made and how far they came */
export function reached(kind: Kind, text: string, typed: number): number[] {
  if (!isPieces(kind)) return [];
  const all: readonly string[] = PIECES[kind][0], out: number[] = [];
  for (let at = 0; at < typed;) {
    const n = all.findIndex((x) => text.startsWith(x, at) && (text.length === at + x.length || text[at + x.length] === ' '));
    if (n < 0) break;
    out.push(n);
    at += all[n]!.length + 1;
  }
  return out;
}
/** Those come last that were typed last */
export const typedNow = (before: readonly number[], now: readonly number[]): number[] => [...before.filter((n) => !now.includes(n)), ...new Set(now)];

/** Enough to type for a while. With some letters given, words that have them come first. What was `seen` comes again only after all the others */
export function textFor(kind: Kind, own: string, letters = '', random = Math.random, seen: readonly number[] = []): string {
  const some = (all: readonly string[], n: number) => { let was = ''; return Array.from({ length: n }, () => { let w = was; while (w === was) w = all[Math.floor(random() * all.length)]!; return (was = w); }).join(' '); };
  if (letters) {
    const has = [...WORDS, ...HARD].filter((w) => [...letters].some((c) => w.includes(c)));
    return some(has.length > 5 ? has : WORDS, 220);
  }
  const own_ = tidy(own);
  if (kind === 'own' && own_) return own_;
  if (kind === 'words') return some(WORDS, 420);
  if (kind === 'hard') return some(HARD, 300);
  const [all, n] = PIECES[isPieces(kind) ? kind : 'passages'];
  const fresh = shuffled(all.map((_, i) => i).filter((i) => !seen.includes(i)), random);
  return [...fresh, ...seen.filter((i) => i < all.length)].slice(0, n).map((i) => all[i]!).join(' ');
}

/** Only what a keyboard has: other dashes, quotes and spaces become the plain ones */
export const tidy = (text: string) => text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\s+/g, ' ').trim().slice(0, 12_000);
