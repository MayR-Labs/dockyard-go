// Text from pictures: the languages that can be read, and how lines become paragraphs

import { list } from './read.ts';

/** From here the languages come. It is one fixed state of them, and each has its sum, so nobody can slip in something else */
export const FROM = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/88169441a5a6de8aa40939d709b3db1ab4270774/';
/** Its name, its bytes, and the SHA-256 of its file */
export const LANGS = {
  eng: ['English', 4_113_088, '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2'],
  ara: ['Arabic', 1_432_056, 'e3206d3dc87fd50c24a0fb9f01838615911d25168f4e64415244b67d2bb3e729'],
  chi_sim: ['Chinese, simplified', 2_469_156, 'a5fcb6f0db1e1d6d8522f39db4e848f05984669172e584e8d76b6b3141e1f730'],
  nld: ['Dutch', 6_050_296, 'ced0e5e046a84c908a6aa7accbef9a232c4a5d9a8276691b81c6ee64d02963f6'],
  fra: ['French', 1_130_365, 'ced037562e8c80c13122dece28dd477d399af80911a28791a66a63ac1e3445ca'],
  deu: ['German', 1_525_436, '19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d'],
  hin: ['Hindi', 1_122_751, '4c73ffc59d497c186b19d1e90f5d721d678ea6b2e277b719bee4e2af12271825'],
  ita: ['Italian', 2_701_314, 'b8f89e1e785118dac4d51ae042c029a64edb5c3ee42ef73027a6d412748d8827'],
  por: ['Portuguese', 1_982_756, 'c4932b937207a9514b7514d518b931a99938c02a28a5a5a553f8599ed58b7deb'],
  rus: ['Russian', 3_861_738, 'e16e5e036cce1d9ec2b00063cf8b54472625b9e14d893a169e2b0dedeb4df225'],
  spa: ['Spanish', 2_294_433, '6f2e04d02774a18f01bed44b1111f2cd7f3ba7ac9dc4373cd3f898a40ea6b464'],
  swa: ['Swahili', 2_167_651, '395439d1ec308535066cbaea9b15e0e4cc81f8609170af76ab7e7e8d3ec42f3e'],
  yor: ['Yoruba', 963_400, '17ab3855f1ba9056183759a84e4c11cebf417a7d3c8c2cdcc37537d7fbffba3d'],
} as const;
export type Lang = keyof typeof LANGS;
export const isLang = (x: unknown): x is Lang => typeof x === 'string' && Object.hasOwn(LANGS, x);
/** At most three: each one makes it slower, and the more there are, the more it guesses */
export const MOST_LANGS = 3;
export function readLangs(raw: unknown, has: readonly Lang[]): Lang[] { const all = [...new Set(list(raw).filter(isLang))].filter((x) => has.includes(x)).slice(0, MOST_LANGS); return all.length ? all : ['eng']; }

/** A line as it stands in the picture. `box` is left, top, right and bottom, from 0 to 1 */
export interface Row { text: string; box: [number, number, number, number]; /** From 0 to 100 */ sure: number }
/** Lines that belong together */
export type Para = Row[];

/** Each line as in the picture, with an empty one between what stands apart */
export const asLines = (all: readonly Para[]): string => all.map((p) => p.map((r) => r.text).join('\n')).join('\n\n');
/** Flowing text: a word that was cut at the end of a line is whole again */
export function asText(all: readonly Para[]): string {
  const one = (p: Para) => p.reduce((out, { text }, i) => {
    if (!i) return text;
    const before = p[i - 1]!;
    if (/\p{Ll}[-\u00ad]$/u.test(out) && /^\p{Ll}/u.test(text)) return out.slice(0, -1) + text;
    // A point of a list, or after a line that ended early, is a line of its own
    if (/^([•●▪◦*–-]|\(?\d{1,2}[.)])\s/.test(text) || (before.box[2] < Math.max(...p.map((r) => r.box[2])) - 0.18 && p.length > 1)) return `${out}\n${text}`;
    return /[\u3000-\u9fff]$/.test(out) && /^[\u3000-\u9fff]/.test(text) ? out + text : `${out} ${text}`;
  }, '');
  return all.map(one).join('\n\n');
}
export const sureOf = (all: readonly Para[]): number => { const rows = all.flat(); const n = rows.reduce((x, r) => x + r.text.length, 0); return n ? Math.round(rows.reduce((x, r) => x + r.sure * r.text.length, 0) / n) : 0; };
