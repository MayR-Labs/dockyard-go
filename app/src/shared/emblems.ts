import data from './emblems.json' with { type: 'json' };

/** The icons that a workspace can have. scripts/emblems.mjs makes the list */
export interface Drawn { id: string; name: string; group: string; words: string; d: string }
export const EMBLEMS: readonly Drawn[] = Object.entries(data).map(([id, x]) => ({ id, ...x }));
export const EMBLEM_GROUPS: readonly string[] = [...new Set(EMBLEMS.map((x) => x.group))];
const byId = new Map(EMBLEMS.map((x) => [x.id, x]));
export const emblemOf = (id: string): Drawn | undefined => byId.get(id);

/** White can be read on all of these but the yellow one, which gets a dark drawing */
export const EMBLEM_COLORS = [
  ['Blue', '#2563eb'], ['Sky', '#0284c7'], ['Teal', '#0f766e'], ['Green', '#15803d'], ['Yellow', '#f5b301'], ['Orange', '#d9480f'],
  ['Red', '#dc2626'], ['Pink', '#db2777'], ['Purple', '#7c3aed'], ['Brown', '#8a5a2b'], ['Grey', '#52606d'],
] as const;

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Each word that was typed has to begin a word of the icon. Those that are called that come first */
export function findEmblems(text: string): readonly Drawn[] {
  const asked = wordsOf(text);
  if (!asked.length) return EMBLEMS;
  const rank = (x: Drawn): number => {
    const has = (all: string[]) => asked.every((q) => all.some((y) => y.startsWith(q)));
    const name = wordsOf(x.name);
    return asked.every((q) => name.includes(q)) ? 0 : has(name) ? 1 : has([...name, ...wordsOf(x.words), ...wordsOf(x.id)]) ? 2 : has([...name, ...wordsOf(x.words), ...wordsOf(x.group)]) ? 3 : 4;
  };
  return EMBLEMS.map((x) => [rank(x), x] as const).filter(([r]) => r < 4).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}
