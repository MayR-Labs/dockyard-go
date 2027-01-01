import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { net } from 'electron';
import { FROM, isLang, type Lang, LANGS } from '../shared/ocr.ts';

/** The languages that pictures are read in. English comes along, and the others are fetched once, when somebody picks one */
export class Langs {
  readonly #own: string;
  readonly #dir: string;
  constructor(own: string, dir: string) { this.#own = own; this.#dir = dir; }
  fileOf(lang: string): string { return path.join(lang === 'eng' ? this.#own : this.#dir, `${isLang(lang) ? lang : 'none'}.traineddata`); }
  has(): Lang[] { return (Object.keys(LANGS) as Lang[]).filter((l) => fs.existsSync(this.fileOf(l))); }
  async get(lang: unknown): Promise<Lang[]> {
    if (!isLang(lang)) throw new Error('There is no such language.');
    const file = this.fileOf(lang);
    if (!fs.existsSync(file)) {
      const a = await net.fetch(`${FROM}${lang}.traineddata`, { credentials: 'omit', signal: AbortSignal.timeout(120_000) }).catch(() => null);
      if (!a?.ok) throw new Error('It couldn’t be fetched. Is there internet?');
      const data = Buffer.from(await a.arrayBuffer());
      if (createHash('sha256').update(data).digest('hex') !== LANGS[lang][2]) throw new Error('What came isn’t that language, so it was thrown away.');
      await fs.promises.mkdir(this.#dir, { recursive: true });
      await fs.promises.writeFile(`${file}.part`, data);
      await fs.promises.rename(`${file}.part`, file);
    }
    return this.has();
  }
}
