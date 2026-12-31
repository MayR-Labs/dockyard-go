import { randomInt } from 'node:crypto';

// Letters that look like others are left out, because a password is sometimes typed from a screen. The signs are those that sites take
const SMALL = 'abcdefghijkmnopqrstuvwxyz';
const LARGE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SIGNS = '!#%+-=?@_.';
const ALL = SMALL + LARGE + DIGITS + SIGNS;

/** Characters by chance, with one of each kind, because most sites ask for that. `most` is what the field takes */
export function characters(length = 20, most = 0): string {
  const n = Math.max(8, Math.min(length, most > 0 ? most : 64, 64));
  for (;;) {
    const all = Array.from({ length: n }, () => ALL[randomInt(ALL.length)]).join('');
    // Drawn anew as a whole. To put a missing one in would make some places easier to guess
    if ([SMALL, LARGE, DIGITS, SIGNS].every((k) => [...k].some((c) => all.includes(c)))) return all;
  }
}

/** Five words and a number, for one that has to be typed or remembered. With 2,400 words that is 62 bits */
export function sentence(words: readonly string[], most = 0): string | null {
  const good = [...new Set(words.filter((w) => /^[a-z]{3,8}$/.test(w)))];
  if (good.length < 2000) throw new Error('Too few words');
  // Where there is room for 28, one in fifty fits. So it is tried often, or it would sometimes say that there is no room
  for (let i = 0; i < 5000; i++) {
    const all = Array.from({ length: 5 }, () => { const w = good[randomInt(good.length)]!; return w[0]!.toUpperCase() + w.slice(1); });
    const at = randomInt(5);
    all[at] += String(randomInt(10, 100));
    const text = all.join('-');
    if (!most || text.length <= most) return text;
  }
  return null; // the field is too short for words
}
