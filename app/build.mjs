// Makes dist: what goes into Electron. It is committed, so that building the
// Go program needs no Node.
import fs from 'node:fs';
import { build } from 'esbuild';

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
const common = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning', external: ['electron'] };
const made = await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: `${out}/main.mjs`, platform: 'node', format: 'esm', target: 'node24' }),
  build({ ...common, entryPoints: { window: 'src/preload/window.ts', page: 'src/preload/page.ts', pdf: 'src/preload/pdf.ts', record: 'src/preload/record.ts' }, outdir: out, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'chrome150', keepNames: false }),
  // One for each kind of database, read only when somebody has that. What they can do without isn't there
  build({ ...common, entryPoints: { postgres: 'src/main/sync/db/postgres.ts', mysql: 'src/main/sync/db/mysql.ts', mongo: 'src/main/sync/db/mongo.ts' }, outdir: `${out}/db`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24', external: ['electron', 'pg-native', 'cloudflare:sockets', 'kerberos', 'snappy', '@mongodb-js/zstd', '@aws-sdk/credential-providers', 'gcp-metadata', 'socks', 'aws4', 'mongodb-client-encryption'] }),
  build({ ...common, entryPoints: { adengine: 'src/main/adengine.ts' }, outdir: `${out}/ads`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24' }),
  build({ ...common, entryPoints: { worker: 'src/view/worker.ts' }, metafile: true, outdir: `${out}/view`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24', loader: { '.css': 'empty' } }),
  build({ ...common, entryPoints: { faker: 'src/main/faker.ts' }, outdir: `${out}/fake`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24' }),
  build({ ...common, entryPoints: { ui: 'src/ui/main.tsx', float: 'src/ui/float.tsx', ring: 'src/ui/ring.ts' }, outdir: out, platform: 'browser', format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]', target: 'chrome150', jsx: 'automatic', jsxImportSource: 'preact' }),
  build({ ...common, entryPoints: { ui: 'src/ui/style.css' }, outdir: out, external: ['./*.woff2'] }),
  build({ ...common, entryPoints: { pdf: 'src/pdf/main.tsx', print: 'src/pdf/print.tsx', draw: 'src/pdf/draw.tsx', docs: 'src/docs/main.tsx', seo: 'src/seo/main.tsx', data: 'src/view/main.tsx', preview: 'src/preview/main.tsx', record: 'src/recorder/main.tsx', image: 'src/image/main.tsx', bills: 'src/bills/main.tsx', money: 'src/money/main.tsx', devkit: 'src/devkit/main.tsx', words: 'src/words/main.tsx', contacts: 'src/contacts/main.tsx', calendar: 'src/calendar/main.tsx', files: 'src/files/main.tsx', api: 'src/api/main.tsx', pattern: 'src/devkit/pattern.ts' }, metafile: true, outdir: `${out}/pdf`, platform: 'browser', format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]', target: 'chrome150', jsx: 'automatic', jsxImportSource: 'preact', external: ['./*.woff2'] }),
  build({ ...common, entryPoints: { docs: 'src/docs/style.css' }, outdir: `${out}/pdf`, external: ['./*.woff2'], loader: { '.woff2': 'file', '.woff': 'empty', '.ttf': 'empty' }, assetNames: 'type/[name]' }),
  build({ ...common, entryPoints: { style: 'src/pdf/style.css', seo: 'src/seo/style.css', preview: 'src/preview/style.css', record: 'src/recorder/style.css', image: 'src/image/style.css', bills: 'src/bills/style.css', money: 'src/money/style.css', devkit: 'src/devkit/style.css', words: 'src/words/style.css', contacts: 'src/contacts/style.css', calendar: 'src/calendar/style.css', files: 'src/files/style.css', api: 'src/api/style.css', data: 'src/view/style.css' }, outdir: `${out}/pdf`, external: ['./*.woff2'] }),
]);
fs.copyFileSync('src/ui/index.html', `${out}/index.html`);
fs.writeFileSync(`${out}/float.html`, fs.readFileSync('src/ui/index.html', 'utf8').replace('src="ui.js"', 'src="float.js"'));
fs.writeFileSync(`${out}/ring.html`, fs.readFileSync('src/ui/index.html', 'utf8').replace('src="ui.js"', 'src="ring.js"').replace('<link rel="stylesheet" href="ui.css">\n', ''));
const fonts = 'node_modules/@fontsource-variable/hanken-grotesk';
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${fonts}/files/hanken-grotesk-${set}-wght-normal.woff2`, `${out}/font-${set}.woff2`);
fs.copyFileSync(`${fonts}/LICENSE`, `${out}/font-LICENSE.txt`);
const round = 'node_modules/@fontsource-variable/nunito'; // the soft one, for the clock and the greetings
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${round}/files/nunito-${set}-wght-normal.woff2`, `${out}/round-${set}.woff2`);
fs.copyFileSync(`${round}/LICENSE`, `${out}/round-LICENSE.txt`);
const hand = 'node_modules/@fontsource-variable/caveat'; // as if by hand, on the drawing board and in PDFs
for (const set of ['latin', 'latin-ext']) fs.copyFileSync(`${hand}/files/caveat-${set}-wght-normal.woff2`, `${out}/hand-${set}.woff2`);
fs.copyFileSync(`${hand}/LICENSE`, `${out}/hand-LICENSE.txt`);
// The typefaces of documents. Names in many languages of Africa and Europe need more than the first set
let typeCss = '';
for (const pack of ['source-serif-4', 'eb-garamond', 'inter', 'jetbrains-mono', 'atkinson-hyperlegible-next']) {
  const from = `node_modules/@fontsource-variable/${pack}`;
  for (const sheet of ['wght.css', 'wght-italic.css']) for (const face of fs.readFileSync(`${from}/${sheet}`, 'utf8').match(/@font-face \{[^}]+\}/g)) {
    const file = /files\/([\w-]+-(?:latin|latin-ext|vietnamese)-wght-(?:normal|italic)\.woff2)/.exec(face)?.[1];
    if (!file || /(greek|cyrillic)/.test(file)) continue;
    fs.mkdirSync(`${out}/pdf/type`, { recursive: true });
    fs.copyFileSync(`${from}/files/${file}`, `${out}/pdf/type/${file}`);
    typeCss += `${face.replace(/\s+/g, ' ').replace(/url\([^)]+\) format\('[^']+'\)/, `url(type/${file}) format('woff2')`)}\n`;
  }
  fs.copyFileSync(`${from}/LICENSE`, `${out}/pdf/type/${pack}-LICENSE.txt`);
}
fs.writeFileSync(`${out}/pdf/type.css`, typeCss);
// The licence of everything that is in the windows of the tools
const packs = [...new Set(made.flatMap((x) => Object.keys(x.metafile?.inputs ?? {})).map((f) => f.replace(/^\(disabled\):/, '')).map((f) => /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]).filter(Boolean))].sort();
const texts = packs.map((dir) => {
  const is = JSON.parse(fs.readFileSync(`${dir}/package.json`, 'utf8'));
  const file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
  return `${is.name} ${is.version}, ${typeof is.license === 'string' ? is.license : 'see below'}\n\n${file ? fs.readFileSync(`${dir}/${file}`, 'utf8').trim() : `By ${typeof is.author === 'string' ? is.author : (is.author?.name ?? is.name)}. Its package has no text of the licence.`}`;
});
fs.writeFileSync(`${out}/pdf/markdown-LICENSES.txt`, `${texts.join(`\n\n${'-'.repeat(80)}\n\n`)}\n`);
// PDF.js, and what it needs for old fonts and rare pictures. Without its engine for scripts: those of a PDF never run
const pdfjs = 'node_modules/pdfjs-dist';
for (const room of ['pdf', 'print', 'draw', 'docs', 'seo', 'data', 'preview', 'image', 'bills', 'money', 'devkit', 'words', 'contacts', 'calendar', 'api', 'record', 'files']) fs.writeFileSync(`${out}/pdf/${room}.html`, fs.readFileSync('src/pdf/room.html', 'utf8').replace('ROOM', room).replace('style.css', ['docs', 'seo', 'preview', 'image', 'bills', 'money', 'devkit', 'words', 'contacts', 'calendar', 'api', 'data', 'record', 'files'].includes(room) ? `${room}.css` : 'style.css').replace('</head>', room === 'docs' || room === 'bills' ? '<link rel="stylesheet" href="type.css">\n</head>' : '</head>'));
fs.copyFileSync('node_modules/@ghostery/adblocker/LICENSE', `${out}/ads/adblocker-LICENSE.txt`);
fs.copyFileSync('node_modules/@faker-js/faker/LICENSE', `${out}/fake/faker-LICENSE.txt`);
fs.copyFileSync(`${pdfjs}/build/pdf.worker.min.mjs`, `${out}/pdf/worker.mjs`);
fs.copyFileSync(`${pdfjs}/LICENSE`, `${out}/pdf/pdfjs-LICENSE.txt`);
// Tesseract reads the text in pictures. English is here, and other languages are fetched when somebody asks for one
fs.mkdirSync(`${out}/pdf/ocr`, { recursive: true });
fs.copyFileSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/pdf/ocr/worker.js`);
for (const end of ['js', 'wasm']) fs.copyFileSync(`node_modules/tesseract.js-core/tesseract-core-simd-lstm.${end}`, `${out}/pdf/ocr/tesseract-core-simd-lstm.${end}`);
fs.copyFileSync('src/words/eng.traineddata', `${out}/pdf/ocr/eng.traineddata`);
fs.copyFileSync('node_modules/tesseract.js-core/LICENSE', `${out}/pdf/ocr/tesseract-LICENSE.txt`);
fs.copyFileSync('node_modules/@cantoo/pdf-lib/LICENSE.md', `${out}/pdf/pdf-lib-LICENSE.txt`);
for (const [name, file] of [['pg', 'LICENSE'], ['mysql2', 'License'], ['mongodb', 'LICENSE.md']]) fs.copyFileSync(`node_modules/${name}/${file}`, `${out}/db/${name}-LICENSE.txt`);
fs.cpSync(`${pdfjs}/cmaps`, `${out}/pdf/cmaps`, { recursive: true });
fs.cpSync(`${pdfjs}/standard_fonts`, `${out}/pdf/fonts`, { recursive: true });
fs.cpSync(`${pdfjs}/iccs`, `${out}/pdf/iccs`, { recursive: true });
fs.cpSync(`${pdfjs}/wasm`, `${out}/pdf/wasm`, { recursive: true, filter: (f) => !/quickjs|nowasm/i.test(f) });
for (const part of ['where', 'fingers']) fs.copyFileSync(`src/native/${part}.node`, `${out}/${part}.node`); // native.mjs makes them
fs.cpSync('assets', out, { recursive: true });
fs.writeFileSync(`${out}/package.json`, `${JSON.stringify({ name: 'dockyard', productName: 'Dockyard', version: '0.0.0', main: 'main.mjs' })}\n`);
