// Who makes Dockyard, and what it is made with

export const MLABS = {
  name: 'MLabs Technologies Ltd',
  rc: 'RC9939212',
  url: 'https://mlabs.ng',
  email: 'hello@mlabs.ng',
  about: 'MLabs is a Nigerian technology group. We design, build and run software, and when people come to depend on a product, we give it a team, a brand and a company of its own.',
} as const;

export const YEAR = 2026;
export const COPYRIGHT = `Copyright © ${YEAR} ${MLABS.name}`;

export const FEEDBACK = ['problem', 'app', 'set', 'review'] as const;
export type Feedback = (typeof FEEDBACK)[number];
/** The page where people tell us something, with a form or on GitHub. It fills in the version and the system, and nothing else goes along. */
export const feedback = (at: Feedback, version: string, platform: string) =>
  `${LINKS.site}/feedback?${new URLSearchParams({ v: version, on: platform === 'darwin' ? 'macOS' : platform === 'win32' ? 'Windows' : 'Linux' })}#${at}`;

export const LINKS = {
  site: 'https://dockyard.mlabs.ng',
  code: 'https://github.com/MayR-Labs/dockyard-go',
  issues: 'https://github.com/MayR-Labs/dockyard-go/issues',
  news: 'https://github.com/MayR-Labs/dockyard-go/releases/latest',
  licence: 'https://github.com/MayR-Labs/dockyard-go/blob/main/LICENSE',
  parts: 'https://github.com/MayR-Labs/dockyard-go/blob/main/docs/third-party.md',
} as const;

/** What others made that is inside. docs/third-party.md has the same list, and a test compares them. */
export const PARTS: readonly (readonly [name: string, licence: string, url: string])[] = [
  ['Electron', 'MIT', 'https://www.electronjs.org'],
  ['Chromium', 'BSD and others', 'https://www.chromium.org'],
  ['Preact', 'MIT', 'https://preactjs.com'],
  ['Hanken Grotesk', 'SIL Open Font License 1.1', 'https://github.com/marcologous/hanken-grotesk'],
  ['Lucide', 'ISC', 'https://lucide.dev'],
  ['PDF.js', 'Apache 2.0', 'https://mozilla.github.io/pdf.js/'],
  ['pdf-lib', 'MIT', 'https://github.com/cantoo-scribe/pdf-lib'],
  ['qr', 'MIT', 'https://github.com/paulmillr/qr'],
  ['node-postgres', 'MIT', 'https://node-postgres.com'],
  ['MySQL2', 'MIT', 'https://github.com/sidorares/node-mysql2'],
  ['MongoDB driver', 'Apache 2.0', 'https://github.com/mongodb/node-mongodb-native'],
  ['Nunito', 'SIL Open Font License 1.1', 'https://github.com/googlefonts/nunito'],
  ['Caveat', 'SIL Open Font License 1.1', 'https://github.com/googlefonts/caveat'],
  ['Faker', 'MIT', 'https://github.com/faker-js/faker'],
  ['Mediabunny', 'MPL-2.0', 'https://github.com/Vanilagy/mediabunny'],
  ['Ghostery Adblocker', 'MPL-2.0', 'https://github.com/ghostery/adblocker'],
  ['yaml', 'ISC', 'https://github.com/eemeli/yaml'],
  ['smol-toml', 'BSD-3-Clause', 'https://github.com/squirrelchat/smol-toml'],
  ['@cfworker/json-schema', 'MIT', 'https://github.com/cfworker/cfworker/tree/main/packages/json-schema'],
  ['unified, remark and rehype', 'MIT', 'https://unifiedjs.com'],
  ['KaTeX', 'MIT', 'https://katex.org'],
  ['Mermaid', 'MIT', 'https://mermaid.js.org'],
  ['Milkdown', 'MIT', 'https://milkdown.dev'],
  ['CodeMirror', 'MIT', 'https://codemirror.net'],
  ['highlight.js', 'BSD-3-Clause', 'https://highlightjs.org'],
  ['Source Serif, EB Garamond, Inter, Atkinson Hyperlegible Next and JetBrains Mono', 'SIL Open Font License 1.1', 'https://fontsource.org'],
  ['Open-Meteo', 'CC BY 4.0', 'https://open-meteo.com'],
  ['Exchange Rate API', 'Free with its name shown', 'https://www.exchangerate-api.com'],
  ['Twelve photos by twelve photographers', 'CC0', 'https://commons.wikimedia.org/wiki/Category:Unsplash'],
  ['Keyboards, recorded by grcekh, zrrion, el_boss, lichtningbolt and kemp84', 'CC0', 'https://freesound.org'],
  ['ENABLE word list', 'Public domain', 'https://github.com/dolph/dictionary'],
  ['Tesseract', 'Apache 2.0', 'https://github.com/tesseract-ocr/tesseract'],
  ['tesseract.js', 'Apache 2.0', 'https://github.com/naptha/tesseract.js'],
  ['tessdata_fast', 'Apache 2.0', 'https://github.com/tesseract-ocr/tessdata_fast'],
  ['Cobra', 'Apache 2.0', 'https://github.com/spf13/cobra'],
  ['winres', '0BSD', 'https://github.com/tc-hib/winres'],
  ['Go', 'BSD', 'https://go.dev'],
];
