// Makes the list of dangerous sites that Dockyard fetches once a day: node danger.mjs <file>
// GitHub runs it every night, see .github/workflows/danger.yml. The people who keep the lists ask that an app
// gets them once and hands them on itself, and doesn't send every one of its users to them.
import fs from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { choose, openList, pack } from './src/main/dangerlist.ts';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Which file?');
/** https://github.com/Phishing-Database/Phishing.Database, MIT. They want ten seconds between two files */
const FROM = 'https://phish.co.za/latest/';
/** Majestic Million, CC BY 3.0: the sites that most others link to */
const POPULAR = 'https://downloads.majestic.com/majestic_million.csv';

const get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': 'Dockyard (https://github.com/MayR-Labs/dockyard-go)' }, signal: AbortSignal.timeout(240_000) });
  if (!r.ok) throw new Error(`${url} said ${r.status}`);
  return r;
};
const lines = async (url) => (await (await get(url)).text()).split('\n');

const popular = async () => {
  const all = new Set();
  for await (const line of readline.createInterface({ input: Readable.fromWeb((await get(POPULAR)).body) })) { const name = line.split(',')[2]; if (name) all.add(name.toLowerCase()); }
  return all;
};
const bad = async () => { const hosts = await lines(`${FROM}phishing-domains-ACTIVE.txt`); await new Promise((r) => setTimeout(r, 11_000)); return [hosts, await lines(`${FROM}phishing-links-ACTIVE.txt`)]; };
const [known, [hosts, pages]] = await Promise.all([popular(), bad()]);
const ours = [...fs.readFileSync('src/shared/catalogue.json', 'utf8').matchAll(/https?:\/\/[^"\s]+/g)].map(([u]) => new URL(u).hostname);
const all = choose(hosts, pages, known, [...ours, 'dockyard.mlabs.ng', 'github.com']);
console.log(`${hosts.length} sites and ${pages.length} pages are listed, ${known.size} are popular, ${all.size} are kept`);
// Something is wrong with one of the lists. The one from yesterday is better than that
if (known.size < 900_000 || all.size < 50_000 || all.size > 2_000_000) throw new Error('That can’t be right');
const out = pack(all, Date.now());
const list = openList(out);
for (const h of ['https://www.google.com/', 'https://github.com/MayR-Labs', 'https://sites.google.com/', 'https://dockyard.mlabs.ng/']) if (list.has(h)) throw new Error(`${h} is in it`);
fs.writeFileSync(file, out);
console.log(`${(out.length / 1e6).toFixed(1)} MB`);
