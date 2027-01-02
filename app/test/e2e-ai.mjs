// The AI with somebody's own key, against a server that only acts like one: node test/e2e-ai.mjs <Electron itself> dist
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { at, begin, click, deep, finish, home, isUi, leave, Line, prefs, saved, small, start, state, step, sunk, text, ui, until, use, usual, wait } from './drive.mjs';

// ---------- what acts like a provider ----------

/** Every question that arrived */
const asked = [];
let slow = false;
const KEY = 'made-up-key';
const today = new Date().toLocaleDateString('sv-SE');
const answers = [
  [/You translate/, 'Bonjour **le monde**'],
  [/answer a question that somebody typed/, (q) => (/second/.test(q) ? 'And this is the second.' : 'Light is **scattered** by the air.')],
  [/answer questions about a page/, 'The needle is *two*.'],
  [/help somebody to read/, '**It is about boats.**\n\n- They float\n- They need a dock\n\n![x](https://evil.invalid/a.png)'],
  [/You write for somebody/, 'Dear Ada, thank you for the quote.'],
  [/one command of a program/, (q) => (/dark/.test(q) ? '{"do":"dark","on":true}' : /delete/.test(q) ? '{"do":"delete","text":"all"}' : '{"do":"task","text":"Call Ada"}')],
  [/find what has to be done/, '{"tasks":[{"text":"Buy rope"},{"text":"Paint the deck","when":"2099-05-04T09:00"}]}'],
  [/You read a receipt/, `{"to":"Harbour Shop","what":"Rope and paint","much":42.5,"currency":"USD","day":"${today}","kind":"Food"}`],
  [/where their money went/, 'You spent $42.50 this month. Last year it was $999.'],
  [/have their page found/, 'Boats that float: a guide to docks\nHow to dock a boat in a small harbour\nDocks and boats, explained'],
];
const ai = http.createServer(async (q, r) => {
  let body = '';
  for await (const x of q) body += x;
  if (q.headers.authorization !== `Bearer ${KEY}`) return r.writeHead(401, { 'content-type': 'application/json' }).end('{"error":{"message":"Invalid API key","code":"invalid_api_key"}}');
  if (q.url === '/v1/models') return r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: [{ id: 'small-one' }, { id: 'large-one' }, { id: 'nomic-embed' }] }));
  const x = JSON.parse(body);
  asked.push(x);
  const last = x.messages.at(-1).content;
  const said = typeof last === 'string' ? last : last[0].text;
  const a = answers.find(([what]) => what.test(x.messages[0].content))?.[1] ?? 'Yes';
  const all = (typeof a === 'string' ? a : a(said)).match(/[\s\S]{1,9}/g);
  r.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const t of all) { r.write(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`); if (slow) { await new Promise((d) => setTimeout(d, 400)); if (r.destroyed) return; } }
  r.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 20 } })}\n\ndata: [DONE]\n\n`);
});
await new Promise((d) => ai.listen(0, '127.0.0.1', d));
const place = `http://127.0.0.1:${ai.address().port}/v1`;

const web = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><html lang="en"><title>Boats</title><body style="font:18px system-ui;padding:24px"><nav>Menu Home Contact</nav><main><h1>Boats</h1><p id="p">needle one, needle two</p>${'<p>A boat floats, and it needs a dock. Nobody should forget the rope.</p>'.repeat(12)}</main>
<textarea id="t" rows="3" cols="50">thank u for teh quote</textarea><div id="c" contenteditable style="border:1px solid;min-height:40px">hello there</div><input id="n" size="40" placeholder="A few words"><input id="w" type="password" value="hunter2"><input id="card" autocomplete="cc-number" value="4111"><form onsubmit="window.sent=1;return false"><input id="f"></form></body></html>`));
await new Promise((d) => web.listen(0, '127.0.0.1', d));
const site = { url: `http://127.0.0.1:${web.address().port}/` };

const s = usual(site, site);
for (const a of s.profiles[0].workspaces[0].apps) a.sleep = 0;
// An address of its own: the others are awake too, and one of them could be taken for it
s.profiles[0].workspaces[0].apps[0].url = `${site.url}first?token=secret-in-address`;
begin(s);
let wide = 0;
const inside = Boolean(process.argv[3]);
await start({}, inside ? ['--inspect=0'] : []);
const main = await Line.to(isUi);
use(main);
await ui.ready();
const page = await Line.to(at(`${site.url}first`));
const says = (what) => until(async () => (await text()).includes(what), what);
/** The AI is in a small window, until somebody puts it at the side */
const into_ = async () => use(await small('ai'));
const gone = async () => { use(main); await sunk('ai'); };
const fill = async (id, what) => { await until(() => ui.run(`(() => { const x = document.getElementById(${JSON.stringify(id)}); x?.focus(); x?.select?.(); return Boolean(x); })()`), id); await ui.type(what); };
const kept = () => JSON.parse(fs.readFileSync(path.join(home, 'ai.json'), 'utf8'));
const all = () => JSON.stringify(asked);
/** The text that went along with the last question */
const went = () => asked.at(-1).messages.map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content))).join('\n');

/** The mark in the fields of a page is where nothing of the page can see it, so it is looked for from outside */
const mark = async () => {
  const { root } = (await page.send('DOM.getDocument', { depth: -1, pierce: true })).result;
  const look = (n) => (n.localName === 'dockyard-pen' ? n : [...(n.children ?? []), ...(n.shadowRoots ?? [])].map(look).find(Boolean));
  const host = look(root);
  const b = host && (function f(n) { return n.localName === 'button' ? n : [...(n.children ?? []), ...(n.shadowRoots ?? [])].map(f).find(Boolean); })(host);
  if (!b) return null;
  const model = (await page.send('DOM.getBoxModel', { backendNodeId: b.backendNodeId })).result?.model;
  return model ? [(model.border[0] + model.border[4]) / 2, (model.border[1] + model.border[5]) / 2] : null;
};
/** A click of a person, which is the only kind that counts there */
const press = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
const into = (id) => until(async () => { // the page may still be changing its size
  const [x, y] = await page.run(`(() => { const e = document.getElementById('${id}'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + 20, r.y + 12]; })()`);
  await press(x, y);
  return page.run(`document.activeElement?.id === '${id}'`);
}, id);

await step('without one, the button leads to where it is set up', async () => {
  await until(() => page.run(`document.title === 'Boats'`), 'the page');
  assert.equal(await ui.run(`Boolean(document.querySelector('[aria-label="Ask AI about this page"]'))`), false);
  await into('t');
  await wait(300);
  assert.equal(await mark(), null, 'no mark in a field without an AI');
  await click('Set up an AI');
  const box = await small('prefs');
  await until(() => box.run(`/Free to start/.test(document.body.innerText) && /On your own computer/.test(document.body.innerText)`), 'the page of the settings');
  await box.shot('ai-makers');
  await ui.run(`dockyard.act('sink', 'prefs')`);
  await sunk('prefs');
  assert.equal(await page.run(`typeof window.ai`), 'undefined', 'a page can’t ask it anything');
  await click('Go to, find or do anything');
  await ui.type('remind me of something');
  await wait(300);
  assert.ok(!(await text()).includes('Ask AI what to do'));
  await ui.key('Escape', 'Escape', 27);
});
await step('a wrong key is told in words, and with the right one there are models', async () => {
  await prefs('AI');
  if (inside) {
    // What OpenRouter has is made up here
    await deep(`(globalThis.was_ = electron.net.fetch, electron.net.fetch = async (u) => new Response(JSON.stringify(String(u).endsWith('/key') ? { data: {} } : { data: [{ id: 'big/model', name: 'Big: Model', pricing: { prompt: '0.000003', completion: '0.000015' } }, { id: 'openrouter/free', name: 'Free Models Router', pricing: { prompt: '0', completion: '0' } }, { id: 'nice/one:free', name: 'Nice: One (free)', pricing: { prompt: '0', completion: '0' } }] })), true)`);
    await click('OpenRouter');
    await says('50 questions a day');
    await fill('ai-key', 'made-up');
    await click('Check the key');
    await says('Free Models Router');
    assert.ok(!(await text()).includes('Big: Model'), 'the free ones first');
    await until(() => ui.run(`document.querySelector('.ai-models .on')?.title === 'openrouter/free'`), 'a free one is chosen already');
    await ui.shot('ai-free');
    await click('All');
    await says('$3.00 in, $15.00 out');
    await click('To the providers');
    await deep(`(electron.net.fetch = globalThis.was_, true)`);
  }
  await click('LM Studio');
  await fill('ai-at', place);
  await fill('ai-key', 'wrong');
  await click('Look for models');
  await says('asks for a key');
  await fill('ai-key', KEY);
  await click('Look for models');
  await says('large-one');
  assert.ok(!(await text()).includes('nomic-embed'), 'one that can’t talk isn’t shown');
  await click('large-one');
  await ui.shot('ai-model');
  await click('Use this model');
  await says('Used this month');
  await ui.shot('ai-set');
  assert.equal(kept().on, 'lmstudio');
  assert.ok(!(await ui.run(`dockyard.view().then(JSON.stringify)`).catch(() => '')).includes(KEY), 'the window never gets the key');
  await leave();
});
await step('the first time it shows what is sent, and sends nothing until then', async () => {
  wide = await page.run('innerWidth');
  await click('Ask AI about this page');
  await into_();
  await says('Summarise');
  assert.equal(await page.run('innerWidth'), wide, 'it lies over the page, which stays as it is');
  await until(() => ui.run(`document.querySelector('.ai-side .ai-page b')?.textContent === 'Boats'`), 'the page');
  await wait(300);
  await main.shot('ai-float');
  await click('Summarise');
  await says('This goes to LM Studio');
  assert.equal(asked.length, 0);
  const shown = await ui.run(`document.querySelector('.ai-sent').innerText`);
  await ui.shot('ai-first');
  await click('Send it');
  await says('They need a dock');
  await until(() => ui.run(`document.querySelector('.ai-side .ai-box').getAttribute('aria-busy') === 'false'`), 'the end');
  for (const t of asked[0].messages.map((m) => m.content)) assert.ok(shown.replace(/\s+/g, ' ').includes(t.replace(/\s+/g, ' ')), 'what is sent was shown, word by word');
  assert.match(went(), /needle one, needle two/);
  for (const secret of ['secret-in-address', 'hunter2', '4111', 'teh quote', 'Menu Home', KEY]) assert.ok(!all().includes(secret), `${secret} stays here`);
  assert.equal(await ui.run(`document.querySelectorAll('.ai-answer img, .ai-answer a').length`), 0, 'nothing in an answer is fetched or can be clicked');
  assert.equal(await ui.run(`document.querySelectorAll('.ai-answer li').length`), 2);
  await ui.shot('ai-answer');
});
await step('at the side the page makes room for it, and what was said goes along', async () => {
  await click('Put it at the side');
  await gone();
  await until(() => page.run(`innerWidth < ${wide - 300}`), 'the smaller page');
  await says('They need a dock');
  await saved((x) => x.aiSide === true, 'it opens there from now on');
  await ui.shot('ai-side');
  await click('Put it in a small window');
  await into_();
  await says('They need a dock');
  await until(() => page.run(`innerWidth === ${wide}`), 'the whole page');
  assert.equal(asked.length, 1, 'nothing was asked again for it');
});
await step('it can be asked and asked again', async () => {
  await ui.run(`document.querySelector('.ai-ask textarea').focus()`);
  await ui.type('Which needle?');
  await ui.key('Enter', 'Enter', 13);
  await says('The needle is');
  await until(() => ui.run(`document.querySelector('.ai-side .ai-box')?.getAttribute('aria-busy') === 'false'`), 'the end');
  await ui.run(`document.querySelector('.ai-ask textarea').focus()`);
  await ui.type('And the other?');
  await ui.key('Enter', 'Enter', 13);
  await until(async () => asked.length === 3, 'the third question');
  assert.deepEqual(asked[2].messages.slice(-3).map((m) => m.role), ['user', 'assistant', 'user'], 'it knows what was said before');
});
await step('what is selected goes before the whole page', async () => {
  await until(() => ui.run(`document.querySelector('.ai-side .ai-box').getAttribute('aria-busy') === 'false'`), 'the end');
  await page.run(`getSelection().selectAllChildren(document.getElementById('p'))`);
  await ui.run(`document.querySelector('.ai-side select').value = 'fr'; document.querySelector('.ai-side select').dispatchEvent(new Event('change', { bubbles: true }))`);
  await click('Translate');
  await says('Bonjour');
  assert.match(went(), /into French/);
  assert.ok(!went().includes('Nobody should forget the rope'), 'only the selection');
  await says('Only what you selected');
  await page.run(`getSelection().removeAllRanges()`);
});
await step('an answer can be stopped', async () => {
  await until(() => ui.run(`document.querySelector('.ai-side .ai-box').getAttribute('aria-busy') === 'false'`), 'the end');
  slow = true;
  await click('Explain');
  await says('It is a');
  await click('Stop');
  await says('What is there isn’t all');
  slow = false;
});
if (inside) await step('it writes into a field, and never sends or sees a password', async () => {
  await deep(`(electron.Menu.build_ ??= electron.Menu.buildFromTemplate, electron.Menu.buildFromTemplate = (items) => { globalThis.menu_ = items; return { popup() {} }; }, true)`);
  const menu = async (id) => {
    await deep(`(globalThis.menu_ = null, true)`);
    const [x, y] = await page.run(`(() => { const e = document.getElementById('${id}'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + 20, r.y + 12]; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'right', clickCount: 1 });
    await until(() => deep(`Boolean(globalThis.menu_)`), 'the menu');
    return deep(`globalThis.menu_.map((i) => i.label ?? '').join('|')`);
  };
  assert.ok(!(await menu('w')).includes('Write with AI'), 'not for a password');
  assert.ok((await menu('t')).includes('Write with AI'));
  const choose = (name) => deep(`(globalThis.menu_.find((i) => i.label === 'Write with AI').submenu.find((i) => i.label === '${name}').click(), true)`);
  await choose('Mend');
  await says('For all that is in the field');
  await until(() => ui.run(`document.getElementById('ai-made')?.value.startsWith('Dear Ada')`), 'the text');
  await ui.shot('ai-field');
  assert.equal(await page.run(`document.getElementById('t').value`), 'thank u for teh quote', 'nothing is changed before the click');
  await click('Put it in its place');
  await until(() => page.run(`document.getElementById('t').value === 'Dear Ada, thank you for the quote.'`), 'the text in the field');
  await gone();
  assert.equal(await page.run(`window.sent ?? 0`), 0);
  await menu('c');
  const before = asked.length;
  await choose('Shorten');
  await into_();
  // The answer from before has the same button, until this one is asked for
  await until(async () => asked.length > before && (await ui.run(`document.getElementById('ai-made')?.value.startsWith('Dear Ada') && document.querySelector('.ai-side .ai-box')?.getAttribute('aria-busy') !== 'true'`)), 'the shorter text');
  await click('Put it in its place');
  await until(() => page.run(`document.getElementById('c').innerText.trim() === 'Dear Ada, thank you for the quote.'`), 'the text on the page');
  await gone();
  await menu('card');
  await choose('Mend');
  await into_();
  await says('Nothing can be written in that field');
  assert.ok(!all().includes('4111') && !all().includes('hunter2'));
  await click('Close AI');
  await gone();
});
else { await click('Close AI'); await gone(); }
if (inside) await step('a small mark in the field does the same, where somebody wants it', async () => {
  const choose = async (name) => { const [x, y] = await mark(); await deep(`(globalThis.menu_ = null, true)`); await press(x, y); await until(() => deep(`Boolean(globalThis.menu_)`), 'its menu'); await deep(`(globalThis.menu_.find((i) => i.label?.startsWith('${name}')).click(), true)`); };
  await page.run(`(document.getElementById('t').value = 'thank u agian', true)`);
  for (const id of ['w', 'card']) { await into(id); await wait(250); assert.equal(await mark(), null, `not in ${id}`); }
  await into('t');
  await until(mark, 'the mark');
  assert.equal(await page.run(`document.querySelector('dockyard-pen').shadowRoot`), null, 'the page can’t look into it');
  await page.shot('ai-mark');
  const n = asked.length;
  await wait(200);
  assert.equal(asked.length, n, 'nothing goes out before it is clicked');
  await choose('Mend');
  await into_();
  await until(() => ui.run(`document.getElementById('ai-made')?.value.startsWith('Dear Ada')`), 'the text');
  assert.match(went(), /thank u agian/);
  await click('Put it in its place');
  await until(() => page.run(`document.getElementById('t').value === 'Dear Ada, thank you for the quote.'`), 'the text in the field');
  await gone();
  await into('n');
  await until(mark, 'the mark in a field of one line');
  await into('c');
  await until(mark, 'the mark in what can be edited');
  await ui.run(`dockyard.act('aiMark', 'large')`);
  await into('n');
  await until(async () => !(await mark()), 'only in large fields');
  await into('t');
  await until(mark, 'the mark in a large one');
  await choose('Not on');
  await until(async () => !(await mark()), 'not on this site');
  await into('c');
  await wait(250);
  assert.equal(await mark(), null);
  await prefs('AI');
  await says('Without the mark');
  await ui.shot('ai-quiet');
  await click('Show the mark on 127.0.0.1 again');
  await click('All fields');
  await until(() => { const k = kept(); return Promise.resolve(k.mark === 'all' && !k.quiet.length); }, 'both are kept');
  await leave();
});
await step('⌘K understands plain words, shows what it will do, and waits', async () => {
  // What was said last stands over the button for a moment
  const say = async (what) => { await until(() => ui.run(`!document.querySelector('.toast')`), 'the button', 12_000); await click('Go to, find or do anything'); await ui.type(what); await until(() => ui.run(`[...document.querySelectorAll('.hit')].some((h) => h.textContent.startsWith('Ask AI what to do'))`), 'the offer'); await ui.run(`[...document.querySelectorAll('.hit')].find((h) => h.textContent.startsWith('Ask AI what to do')).click()`); };
  await say('ada wants a call some day');
  await says('Add a task');
  await says('Call Ada');
  await ui.shot('ai-order');
  assert.ok(!(state().profiles[0].workspaces[0].home?.tasks ?? []).some((t) => t.text === 'Call Ada'));
  assert.ok(!went().includes('App 1'), 'the names of the apps stay here');
  await until(() => ui.run(`document.activeElement?.textContent === 'Do it'`), 'Enter is enough');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await saved((x) => JSON.stringify(x).includes('Call Ada'), 'the task');
  await say('delete all my notes');
  await says('It found no command that fits');
  await click('Back');
  await ui.key('Escape', 'Escape', 27);
});
await step('a question in ⌘K is answered right there, and the next one knows of it', async () => {
  await click('Go to, find or do anything');
  await ui.type('ask why is the sky blue');
  await until(() => ui.run(`/^Ask AI: “why is the sky blue”/.test(document.querySelector('.palette .hit')?.innerText ?? '')`), 'the way to ask');
  await ui.key('Enter', 'Enter', 13);
  await says('scattered');
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Ask something else'`), 'room for the next one');
  await ui.type('a second one');
  await ui.key('Enter', 'Enter', 13, 0, '\r');
  await says('And this is the second.');
  assert.match(went(), /why is the sky blue[^]*scattered[^]*a second one/);
  await ui.shot('ai-ask');
  await ui.key('Escape', 'Escape', 27);
});
await step('the tasks in a note are a list to choose from', async () => {
  await click('Notes');
  const notes = await small('jots');
  use(notes);
  await ui.run(`[...document.querySelectorAll('button')].find((x) => x.textContent === 'Write the first one').click()`);
  await until(() => ui.run(`document.activeElement?.getAttribute('aria-label') === 'Note'`), 'the note');
  await ui.type('We have to buy rope, and paint the deck on the 4th of May');
  await click('Find the tasks in it');
  await says('Paint the deck');
  await ui.shot('ai-tasks');
  await ui.run(`document.querySelector('.ai-picks input').click()`);
  await click('Add 1 task');
  await saved((x) => JSON.stringify(x).includes('Paint the deck'), 'the task');
  assert.ok(!JSON.stringify(state()).includes('"Buy rope"'), 'the other one isn’t added');
  use(main);
});
await step('a receipt fills in the form, and is read here first', async () => {
  const png = await page.run(`(() => { const c = document.createElement('canvas'); c.width = 700; c.height = 420; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 700, 420); g.fillStyle = '#000'; g.font = '36px sans-serif'; ['HARBOUR SHOP', 'Rope 20.00', 'Paint 22.50', 'TOTAL 42.50 USD'].forEach((t, i) => g.fillText(t, 50, 80 + i * 80)); return c.toDataURL('image/png').split(',')[1]; })()`);
  await ui.run(`dockyard.act('openTool', 'money')`);
  use(await Line.to(at('dockyard-pdf://app/money')));
  await says('Where is your money?');
  await ui.run(`document.querySelector('form input').focus()`);
  await ui.type('My bank');
  await click('Begin');
  await says('First steps');
  await click('Add spending');
  await says('Fill in from a receipt');
  await ui.run(`(() => { const all = new DataTransfer(); all.items.add(new File([Uint8Array.from(atob('${png}'), (c) => c.charCodeAt(0))], 'r.png', { type: 'image/png' })); const x = document.querySelector('.ai-slip input'); x.files = all.files; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(async () => (await text()).includes('It is in the form'), 'the receipt', 60_000);
  await ui.shot('ai-receipt');
  assert.match(went(), /HARBOUR/i, 'the words that were read here');
  assert.ok(!went().includes('image_url'), 'and not the picture');
  assert.equal(state().entries.length, 0, 'nothing is kept yet');
  await click('Save');
  await saved((x) => x.entries[0]?.much === 42.5 && x.entries[0].day === today && /Harbour Shop/.test(x.entries[0].what), 'the spending');
});
await step('the months in words, with a word about numbers that were made up', async () => {
  await ui.run(`[...document.querySelectorAll('nav button, .tabs_ button')].find((b) => /^Overview|^Home|^Your money/.test(b.textContent))?.click()`);
  await says('Explain my months');
  await click('Explain my months');
  await says('You spent $42.50');
  await says('Look at this number again: 999');
  assert.ok(!went().includes('Harbour') && !went().includes('My bank'), 'only sums');
  await ui.run(`document.querySelector('.ai-box').scrollIntoView({ block: 'center' })`);
  await ui.shot('ai-money');
  // A tool may ask only for what belongs to it
  assert.match(await ui.run(`ai.run({ do: 'order', text: 'x', now: '2027-01-01T10:00' }).then(JSON.stringify)`), /error/);
  assert.match(await ui.run(`ai.page('appapp01').then(JSON.stringify)`), /error/);
  use(main);
});
await step('ideas for the title of a page', async () => {
  await ui.run(`dockyard.act('seo', 'appapp01')`);
  use(await Line.to(at('dockyard-pdf://app/seo')));
  await until(async () => /Do this first/.test(await text()), 'the report', 60_000);
  await ui.run(`[...document.querySelectorAll('nav button')].find((b) => /Words/.test(b.textContent)).click()`);
  await until(() => ui.run(`[...document.querySelectorAll('.s-one button')].some((b) => /title is short/i.test(b.textContent))`), 'the finding');
  await ui.run(`(() => { const b = [...document.querySelectorAll('.s-one button')].find((x) => /title is short/i.test(x.textContent)); if (b.getAttribute('aria-expanded') !== 'true') b.click(); })()`);
  await click('Write a title');
  await until(() => ui.run(`document.querySelectorAll('.ai-pick').length === 3`), 'three titles');
  await ui.shot('ai-seo');
  use(main);
});
await step('the use is counted, and it can be taken away', async () => {
  await ui.run(`dockyard.act('sink', 'jots')`);
  const u = Object.values(kept().used)[0][0];
  assert.ok(u.n === asked.length && u.in > 100, `${u.n} answers of ${asked.length}`);
  await prefs('AI');
  await says('Used this month');
  assert.equal(await ui.run(`Boolean(document.getElementById('ai-cap'))`), false, 'what runs at home needs no limit');
  await ui.shot('ai-use');
  await click('Remove LM Studio');
  await says('Dockyard forgets');
  await click('Remove it');
  await until(async () => !fs.readFileSync(path.join(home, 'ai.json'), 'utf8').includes(KEY), 'the key to be gone');
  await says('Free to start');
  await leave();
  assert.equal(await ui.run(`Boolean(document.querySelector('[aria-label="Ask AI about this page"]'))`), false);
});
ai.close();
web.close();
await finish();
