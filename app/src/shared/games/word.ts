import words from './words.json' with { type: 'json' };

const cut = (s: string) => s.match(/.{5}/g) ?? [];
export const ANSWERS: readonly string[] = cut(words.answers);
const known = new Set([...ANSWERS, ...cut(words.allowed)]);
export const isWord = (w: string) => known.has(w.toLowerCase());

export type Hint = 'right' | 'near' | 'no';
/** A letter that is there once is only shown once, first where it is right */
export function check(guess: string, answer: string): Hint[] {
  const left = [...answer];
  const out: Hint[] = Array<Hint>(5).fill('no');
  [...guess].forEach((c, i) => { if (answer[i] === c) { out[i] = 'right'; left[i] = ''; } });
  [...guess].forEach((c, i) => {
    const at = left.indexOf(c);
    if (out[i] === 'no' && at >= 0) { out[i] = 'near'; left[at] = ''; }
  });
  return out;
}

/** The word of a day, the same for everybody. A step that has nothing in common with the length visits every word. */
export function ofDay(day: string): string {
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const size = ANSWERS.length;
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let by = 389;
  while (gcd(by, size) !== 1) by++;
  return ANSWERS[(n * by) % size]!;
}
