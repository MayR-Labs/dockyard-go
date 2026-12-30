// Makes dist: what goes into Electron. It is committed, so that building the
// Go program needs no Node.
import fs from 'node:fs';
import { build } from 'esbuild';

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
const common = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning', external: ['electron'] };
await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: `${out}/main.mjs`, platform: 'node', format: 'esm', target: 'node24' }),
  build({ ...common, entryPoints: { window: 'src/preload/window.ts', page: 'src/preload/page.ts' }, outdir: out, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'chrome150', keepNames: false }),
  build({ ...common, entryPoints: { ui: 'src/ui/main.tsx' }, outdir: out, platform: 'browser', format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]', target: 'chrome150', jsx: 'automatic', jsxImportSource: 'preact' }),
  build({ ...common, entryPoints: { ui: 'src/ui/style.css' }, outdir: out, external: ['./*.woff2'] }),
]);
fs.copyFileSync('src/ui/index.html', `${out}/index.html`);
const fonts = 'node_modules/@fontsource-variable/hanken-grotesk';
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${fonts}/files/hanken-grotesk-${set}-wght-normal.woff2`, `${out}/font-${set}.woff2`);
fs.copyFileSync(`${fonts}/LICENSE`, `${out}/font-LICENSE.txt`);
const round = 'node_modules/@fontsource-variable/nunito'; // the soft one, for the clock and the greetings
for (const set of ['latin', 'latin-ext', 'vietnamese']) fs.copyFileSync(`${round}/files/nunito-${set}-wght-normal.woff2`, `${out}/round-${set}.woff2`);
fs.copyFileSync(`${round}/LICENSE`, `${out}/round-LICENSE.txt`);
fs.cpSync('assets', out, { recursive: true });
fs.writeFileSync(`${out}/package.json`, `${JSON.stringify({ name: 'dockyard', productName: 'Dockyard', version: '0.0.0', main: 'main.mjs' })}\n`);
