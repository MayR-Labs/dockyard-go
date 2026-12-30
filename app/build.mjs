// Makes dist: what goes into Electron. It is committed, so that building the
// Go program needs no Node.
import fs from 'node:fs';
import { build } from 'esbuild';

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
const common = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning', external: ['electron'] };
await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: `${out}/main.mjs`, platform: 'node', format: 'esm', target: 'node24' }),
  build({ ...common, entryPoints: { window: 'src/preload/window.ts', page: 'src/preload/page.ts', pdf: 'src/preload/pdf.ts' }, outdir: out, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'chrome150', keepNames: false }),
  // One for each kind of database, read only when somebody has that. What they can do without isn't there
  build({ ...common, entryPoints: { postgres: 'src/main/sync/db/postgres.ts', mysql: 'src/main/sync/db/mysql.ts', mongo: 'src/main/sync/db/mongo.ts' }, outdir: `${out}/db`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24', external: ['electron', 'pg-native', 'cloudflare:sockets', 'kerberos', 'snappy', '@mongodb-js/zstd', '@aws-sdk/credential-providers', 'gcp-metadata', 'socks', 'aws4', 'mongodb-client-encryption'] }),
  build({ ...common, entryPoints: { faker: 'src/main/faker.ts' }, outdir: `${out}/fake`, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24' }),
  build({ ...common, entryPoints: { ui: 'src/ui/main.tsx' }, outdir: out, platform: 'browser', format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]', target: 'chrome150', jsx: 'automatic', jsxImportSource: 'preact' }),
  build({ ...common, entryPoints: { ui: 'src/ui/style.css' }, outdir: out, external: ['./*.woff2'] }),
  build({ ...common, entryPoints: { pdf: 'src/pdf/main.tsx', print: 'src/pdf/print.tsx', draw: 'src/pdf/draw.tsx' }, outdir: `${out}/pdf`, platform: 'browser', format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]', target: 'chrome150', jsx: 'automatic', jsxImportSource: 'preact', external: ['./*.woff2'] }),
  build({ ...common, entryPoints: { style: 'src/pdf/style.css' }, outdir: `${out}/pdf`, external: ['./*.woff2'] }),
]);
fs.copyFileSync('src/ui/index.html', `${out}/index.html`);
const fonts = 'node_modules/@fontsource-variable/hanken-grotesk';
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${fonts}/files/hanken-grotesk-${set}-wght-normal.woff2`, `${out}/font-${set}.woff2`);
fs.copyFileSync(`${fonts}/LICENSE`, `${out}/font-LICENSE.txt`);
const round = 'node_modules/@fontsource-variable/nunito'; // the soft one, for the clock and the greetings
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${round}/files/nunito-${set}-wght-normal.woff2`, `${out}/round-${set}.woff2`);
fs.copyFileSync(`${round}/LICENSE`, `${out}/round-LICENSE.txt`);
const hand = 'node_modules/@fontsource-variable/caveat'; // as if by hand, on the drawing board and in PDFs
for (const set of ['latin', 'latin-ext']) fs.copyFileSync(`${hand}/files/caveat-${set}-wght-normal.woff2`, `${out}/hand-${set}.woff2`);
fs.copyFileSync(`${hand}/LICENSE`, `${out}/hand-LICENSE.txt`);
// PDF.js, and what it needs for old fonts and rare pictures. Without its engine for scripts: those of a PDF never run
const pdfjs = 'node_modules/pdfjs-dist';
for (const room of ['pdf', 'print', 'draw']) fs.writeFileSync(`${out}/pdf/${room}.html`, fs.readFileSync('src/pdf/room.html', 'utf8').replace('ROOM', room));
fs.copyFileSync('node_modules/@faker-js/faker/LICENSE', `${out}/fake/faker-LICENSE.txt`);
fs.copyFileSync(`${pdfjs}/build/pdf.worker.min.mjs`, `${out}/pdf/worker.mjs`);
fs.copyFileSync(`${pdfjs}/LICENSE`, `${out}/pdf/pdfjs-LICENSE.txt`);
fs.copyFileSync('node_modules/@cantoo/pdf-lib/LICENSE.md', `${out}/pdf/pdf-lib-LICENSE.txt`);
for (const [name, file] of [['pg', 'LICENSE'], ['mysql2', 'License'], ['mongodb', 'LICENSE.md']]) fs.copyFileSync(`node_modules/${name}/${file}`, `${out}/db/${name}-LICENSE.txt`);
fs.cpSync(`${pdfjs}/cmaps`, `${out}/pdf/cmaps`, { recursive: true });
fs.cpSync(`${pdfjs}/standard_fonts`, `${out}/pdf/fonts`, { recursive: true });
fs.cpSync(`${pdfjs}/iccs`, `${out}/pdf/iccs`, { recursive: true });
fs.cpSync(`${pdfjs}/wasm`, `${out}/pdf/wasm`, { recursive: true, filter: (f) => !/quickjs|nowasm/i.test(f) });
fs.cpSync('assets', out, { recursive: true });
fs.writeFileSync(`${out}/package.json`, `${JSON.stringify({ name: 'dockyard', productName: 'Dockyard', version: '0.0.0', main: 'main.mjs' })}\n`);
