// The image tools, invoices, the developer kit, the link preview and the converter: node test/e2e-kit.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { at, begin, click, finish, give, home, isUi, Line, saved, small, start, step, targets, text, ui, until, use, usual, wait } from './drive.mjs';

const icon = path.join(import.meta.dirname, '../dist/icon.png');
const downloads = path.join(home, 'Downloads');
const server = http.createServer((q, a) => {
  const base = `http://127.0.0.1:${server.address().port}`;
  if (q.url === '/icon.png') return a.writeHead(200, { 'content-type': 'image/png' }).end(fs.readFileSync(icon));
  if (q.url === '/bare') return a.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Bare page</title><h1>Bare</h1>');
  a.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>For Google</title><meta property="og:title" content="Solar lamps &amp; more"><meta property="og:description" content="Light for homes"><meta property="og:image" content="${base}/icon.png"><meta property="og:site_name" content="Lampery"><meta name="twitter:card" content="summary_large_image"><h1>Lamps</h1>`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
begin(usual({ url: `${base}/` }, { url: `${base}/bare` }));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
const isRoom = at('dockyard-pdf:');
/** Opens one from the tools behind More, and works in its window from then on */
const open = async (name) => {
  const had = new Set((await targets()).filter(isRoom).map((t) => t.id));
  use(main);
  await click('More');
  await click(name);
  use(await Line.to((t) => isRoom(t) && !had.has(t.id)));
  await until(() => ui.run(`Boolean(document.querySelector('.editor'))`), name);
  assert.equal(await ui.run(`typeof window.dockyard + typeof window.require`), 'undefinedundefined');
};
/** Types into the field with that name, in place of what is there */
const fill = async (label, what) => {
  await until(() => ui.run(`(() => {
    const own = [...document.querySelectorAll('input, textarea, select')].find((x) => (x.getAttribute('aria-label') ?? x.closest('label')?.querySelector('span')?.textContent ?? '').trim() === ${JSON.stringify(label)});
    if (!own) return false;
    own.scrollIntoView({ block: 'center' }); own.focus(); own.select?.();
    if (own.tagName === 'SELECT' || own.type === 'date' || own.type === 'color') { own.value = ${JSON.stringify(what)}; own.dispatchEvent(new Event('input', { bubbles: true })); own.dispatchEvent(new Event('change', { bubbles: true })); }
    return true; })()`), `the field ${label}`);
  if (!(await ui.run(`document.activeElement.tagName === 'SELECT' || ['date', 'color'].includes(document.activeElement.type)`))) await ui.type(what);
};
const says = (what) => until(async () => (await text()).includes(what), what);
const wide = () => ui.run(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('aside, nav, main')].every((x) => x.scrollWidth <= x.clientWidth + 1)`);

await step('a picture is made smaller, and the file is what it says', async () => {
  await open('Image tools');
  await ui.shot('kit-image-0');
  await give('#image-file', 'Lamp.png', icon);
  await until(() => ui.run(`Boolean(document.querySelector('[data-made="yes"]'))`), 'the first result');
  await ui.shot('kit-image-1');
  assert.ok(await wide(), 'nothing is cut off');
  await click('Save it');
  const made = await until(async () => fs.readdirSync(downloads).find((f) => !f.endsWith('.part')), 'the file'); // it has that name until all of it is written
  assert.ok(fs.statSync(path.join(downloads, made)).size > 100, made);
  await says('Downloads');
});
await step('an invoice is written, adds up, and is a PDF with words in it', async () => {
  await open('Business');
  await ui.shot('kit-bills-0');
  await fill('What is it called?', 'Lampery Ltd');
  await give('#logo-file', 'logo.png', icon);
  await until(() => ui.run(`Boolean(document.querySelector('.logo_ img'))`), 'the logo');
  await click('Continue');
  await fill('Address', '12 Allen Avenue,\nOff Obafemi Awolowo Way,\nIkeja,\nLagos State,\nNigeria');
  for (const [k, v] of [['Email', 'hello@lampery.example'], ['Phone', '0800 000 0000'], ['Website', 'lampery.example'], ['Tax ID', 'TIN 1234567-0001'], ['Company number', 'RC 123456']]) await fill(k, v);
  await click('Continue');
  await fill('How to pay you', 'First Bank\n0123456789');
  await click('Continue');
  await says('Don’t lose it');
  for (const _ of [1, 2]) await click('Maybe later');
  await click('New invoice');
  await until(() => ui.run(`Boolean(document.querySelector('.sheet_ .logo'))`), 'the logo on the paper');
  await fill('Name', 'Ada Obi');
  await fill('Currency', 'NGN');
  await fill('Description', 'Solar lamps, with fitting');
  await fill('How many', '3');
  await fill('Price of one', '15000.50');
  await click('Add a tax');
  await says('₦48,376.61');
  await ui.shot('kit-bills-1');
  assert.ok(await wide(), 'nothing is cut off');
  await click('Look');
  for (const t of ['Modern', 'Minimal', 'Bold', 'Elegant', 'Sidebar', 'Soft', 'Ledger', 'Classic']) { await click(t); await until(() => ui.run(`document.querySelector('.sheet_ .bill').classList.length === 2`), t); await ui.shot(`kit-bills-${t}`); }
  await click('Modern');
  assert.ok(await wide(), 'nothing is cut off');
  await saved((s) => s.bills.length === 1 && s.brands[0]?.name === 'Lampery Ltd' && s.bills[0].look.template === 'modern' && s.bills[0].to.name === 'Ada Obi', 'it is kept');
  await click('Save as PDF');
  const file = path.join(downloads, 'Invoice INV-0001 Ada Obi.pdf');
  await until(async () => fs.existsSync(file) && fs.statSync(file).size > 0, 'the PDF');
  const d = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const p = await d.getPage(1);
  const words = (await p.getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' ');
  assert.equal(d.numPages, 1, 'one page is enough');
  assert.deepEqual(p.view.slice(2).map(Math.round), [595, 842], 'A4');
  for (const x of ['INV-0001', 'Ada Obi', 'Lampery Ltd', 'Solar lamps', '48,376.61', '0123456789']) assert.ok(words.includes(x), `${x} in ${words}`);
  assert.ok(!/New invoice|Save as PDF/.test(words), 'only the paper');
  if (process.env.SHOTS) fs.copyFileSync(file, path.join(process.env.SHOTS, 'kit-bill.pdf'));
});
await step('the address goes side by side or to the bottom, and the logo behind every page', async () => {
  const high = () => ui.run(`document.querySelector('.sheet_ .bill header').getBoundingClientRect().height`);
  const tick = (name) => ui.run(`([...document.querySelectorAll('.check_')].find((x) => x.textContent.startsWith(${JSON.stringify(name)})).querySelector('input').click(), true)`);
  const looks = async (name) => { for (const t of ['Minimal', 'Bold', 'Elegant', 'Sidebar', 'Soft', 'Ledger', 'Classic', 'Modern']) { await click(t); await wait(60); assert.ok(await ui.run(`(() => { const b = document.querySelector('.sheet_ .bill'), r = b.getBoundingClientRect(); return [...b.querySelectorAll('.who, .what, .reach_, .row_ > span')].every((x) => { const q = x.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; }); })()`), `${name} on ${t} is within the paper`); await ui.shot(`kit-bills-${name}-${t}`); } };
  const before = await high();
  await tick('Side by side');
  await until(async () => (await high()) < before * 0.75, 'a lower head');
  assert.ok((await text()).includes('12 Allen Avenue, Off Obafemi Awolowo Way, Ikeja, Lagos State, Nigeria'));
  await looks('beside');
  await click('At the bottom');
  await until(() => ui.run(`document.querySelector('.sheet_ footer').textContent.includes('RC 123456') && !document.querySelector('.sheet_ header').textContent.includes('RC 123456')`), 'the address at the bottom');
  await tick('The logo as a watermark');
  await until(() => ui.run(`Boolean(document.querySelector('.sheet_ .mark_ img'))`), 'the watermark');
  await looks('bottom');
  await saved((s) => s.bills[0].look.reach === 'bottom' && s.bills[0].look.mark === 8 && s.brands[0].reg === 'RC 123456', 'it is kept');
  // So much that it needs two pages
  await click('What’s on it');
  await fill('Notes', Array.from({ length: 30 }, (_, i) => `Note ${i + 1}`).join('\n'));
  await ui.run(`(document.querySelector('.says [aria-label=Close]')?.click(), true)`);
  const had = new Set(fs.readdirSync(downloads));
  await click('Save as PDF');
  const name = await until(async () => fs.readdirSync(downloads).find((f) => !had.has(f) && f.endsWith('.pdf') && fs.statSync(path.join(downloads, f)).size > 0), 'the second PDF');
  await wait(200);
  const d = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(downloads, name))), verbosity: 0 }).promise;
  assert.equal(d.numPages, 2);
  for (const n of [1, 2]) assert.ok((await (await d.getPage(n)).getOperatorList()).fnArray.includes(pdfjs.OPS.paintImageXObject), `the watermark is on page ${n}`);
  assert.ok((await (await d.getPage(2)).getTextContent()).items.map((x) => x.str).join(' ').includes('RC 123456'), 'the address is at the end');
  if (process.env.SHOTS) fs.copyFileSync(path.join(downloads, name), path.join(process.env.SHOTS, 'kit-bill-two.pdf'));
  await fill('Notes', 'Thank you');
  await click('Look');
});
await step('it is paid, gets a receipt, and the next has the next number', async () => {
  await click('What’s on it');
  await ui.run(`([...document.querySelectorAll('.pick_ button')].find((b) => b.textContent === 'Paid').click(), true)`);
  await until(() => ui.run(`Boolean(document.querySelector('.stamp'))`), 'the stamp');
  await ui.shot('kit-bills-paid');
  // The word about the PDF may lie over the button in a small window
  await ui.run(`(document.querySelector('.says [aria-label=Close]')?.click(), true)`);
  await click('Make a receipt for it');
  await says('REC-0001');
  await click('Invoices');
  await click('New invoice');
  await says('INV-0002');
  await saved((s) => s.bills.length === 3, 'all three');
  await click('Delete it');
  await says('Delete INV-0002?');
  await click('Delete invoice');
  await saved((s) => s.bills.length === 2, 'it is gone');
});
await step('the developer kit reads a token, a pattern and JSON', async () => {
  await open('Developer kit');
  await fill('Paste a token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c');
  await says('John Doe');
  await fill('Its secret, to check the signature (HS256)', 'your-256-bit-secret');
  await says('The signature is right');
  await ui.shot('kit-dev-jwt');
  await click('Patterns');
  await says('2 found');
  await ui.shot('kit-dev-regex');
  await fill('Pattern', '(a+)+$');
  await fill('Text to look in', `${'a'.repeat(40)}!`);
  await says('It takes too long');
  await click('JSON');
  await fill('JSON', '{"a":[1,2,],"b":2}');
  await says('Line 1, column 11');
  await fill('JSON', '{"name":"Ada","tags":["x"]}');
  await click('TypeScript');
  await says('tags: string[];');
  await ui.shot('kit-dev-json');
  for (const [name, what] of [['Base64', 'Into Base64'], ['Web addresses', 'blue lamps'], ['Hashes', 'e3b0c44298fc1c14'], ['IDs and secrets', 'Make others'], ['Times', 'ISO 8601'], ['Cron', 'At 09:00, on Monday to Friday'], ['Text', 'camelCase'], ['Compare', 'Before'], ['Colours', '6.']]) { await click(name); await says(what); assert.ok(await wide(), name); await ui.shot(`kit-dev-${name.split(' ')[0]}`); }
  for (const [name, what] of [['Data formats', '- light'], ['Escaping', '&lt;a href='], ['Characters', 'another alphabet'], ['curl to code', 'await fetch('], ['Status codes', 'I’m a teapot'], ['CSS sizes', 'clamp(1rem'], ['Keyboard keys', 'Press a key'], ['Key pairs', 'Make a pair'], ['Numbers', '0b1111_1111'], ['Networks', '192.168.1.255'], ['File rights', 'rwxr-xr-x']]) { await click(name); await says(what); assert.ok(await wide(), name); await ui.shot(`kit-dev-${name.replaceAll(' ', '-')}`); }
  await click('Key pairs');
  await click('Make a pair');
  await says('BEGIN PRIVATE KEY');
  await click('Escaping');
  await fill('Which way', 'from');
  await fill('Text', 'caf&eacute; &lt;b&gt; &#x1F389;');
  await says('café <b> 🎉');
  await click('Keyboard keys');
  await until(() => ui.run(`document.activeElement.className === 'press_'`), 'the place for it');
  await ui.key('k', 'KeyK', 75, 0, 'k');
  await says('KeyK');
  await fill('Find a tool', 'chmod');
  await until(() => ui.run(`document.querySelectorAll('.kit_ nav li').length === 1`), 'the one for that');
  await ui.key('Enter', 'Enter', 13);
  await says('chmod 755 file');
  await wait(600);
  assert.ok(!/your-256-bit-secret|John Doe/.test(fs.readFileSync(path.join(home, 'dockyard.json'), 'utf8')), 'nothing that was typed is kept');
});
await step('the link preview looks at the page in front, and at another', async () => {
  use(main);
  await click('App 1');
  await until(() => ui.run(`document.querySelector('.list .app.on')?.getAttribute('aria-label').includes('asleep') === false`), 'the app, awake');
  await Line.to((t) => t.url === `${base}/`);
  await open('Link preview');
  await says('Solar lamps & more');
  await until(() => ui.run(`document.querySelectorAll('.pic_').length >= 6 && [...document.querySelectorAll('.pic_')].every((i) => i.naturalWidth > 0)`), 'its picture');
  for (const x of ['Lampery', 'WhatsApp', 'LinkedIn', 'Discord', 'No og:url']) assert.ok((await text()).includes(x), x);
  await ui.shot('kit-link-1');
  assert.ok(await wide(), 'nothing is cut off');
  await fill('Title', 'Better lamps');
  await says('Better lamps');
  await fill('The page’s address', `${base}/bare`);
  await click('Look at it');
  await says('No picture');
  await ui.shot('kit-link-2');
  await fill('The page’s address', 'http://127.0.0.1:9/');
  await click('Look at it');
  await says('doesn’t answer');
});
await step('the converter has units and the hours of the world', async () => {
  use(main);
  await click('More');
  await click('Converter');
  use(await small('convert'));
  await until(async () => /Units and currency/.test(await text()), 'it');
  await wait(500);
  await ui.shot('kit-convert-1');
  await click('Time zones');
  await until(() => ui.run(`document.querySelectorAll('.hours_').length > 0`), 'the hours');
  await fill('Add a place', 'Tokyo');
  await click('Tokyo');
  await until(() => ui.run(`Boolean(document.querySelector('.hours_[aria-label="Hours in Tokyo"]'))`), 'Tokyo');
  await ui.shot('kit-convert-2');
  await saved((s) => JSON.stringify(s.kit.convert ?? '').includes('Asia/Tokyo'), 'it is kept');
});
server.close();
await finish();
