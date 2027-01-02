// Changing data: node test/e2e-editor.mjs <the program>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at, begin, click, finish, give, home, isUi, Line, press, site, start, step, targets, text, ui, until, use, usual } from './drive.mjs';

const [one, two] = await Promise.all([site('One'), site('Two')]);
begin(usual(one, two));
await start();
const main = await Line.to(isUi);
use(main);
await ui.ready();
await ui.run(`dockyard.act('data')`);
const room = await Line.to(at('dockyard-pdf://app/data.html'));
use(room);
await ui.ready();
await ui.send('Emulation.setDeviceMetricsOverride', { width: Number(process.env.W) || 1180, height: 800, deviceScaleFactor: 1, mobile: false });

const nodes = async () => {
  const { result } = await ui.send('DOM.getDocument', { depth: -1, pierce: true });
  const all = [];
  const walk = (n) => { all.push(n); for (const k of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) walk(k); };
  walk(result.root);
  return all;
};
const words = (n) => (n.nodeType === 3 ? n.nodeValue : (n.children ?? []).map(words).join(''));
const attr = (n, name) => { const i = (n.attributes ?? []).indexOf(name); return i < 0 || i % 2 ? null : n.attributes[i + 1]; };
const tag = (n) => n.nodeName.toLowerCase();
const push = async (what, test, clicks = 1) => {
  // It may be drawn again just then, such as after the window got another size, and is another one afterwards. So a hand
  // waits until it is the same one, at the same place, twice
  let was = '';
  const result = await until(async () => {
    const n = (await nodes()).find(test);
    const r = n && (await ui.send('DOM.getBoxModel', { nodeId: n.nodeId })).result;
    const is = r ? `${n.backendNodeId} ${r.model.content}` : '';
    const rests = is !== '' && is === was;
    was = is;
    return rests && r;
  }, what);
  const q = result.model.content;
  const [x, y] = [(q[0] + q[4]) / 2, (q[1] + q[5]) / 2];
  for (let i = 1; i <= clicks; i++) { await ui.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: i }); await ui.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: i }); }
};
const button = (name) => push(`the button ${name}`, (n) => tag(n) === 'button' && attr(n, 'disabled') === null && (words(n) === name || attr(n, 'aria-label') === name || (attr(n, 'role') === 'menuitem' && words(n.children[0]) === name)));
const line = (name, clicks = 1) => push(`the line ${name}`, (n) => /^line /.test(attr(n, 'class') ?? '') && words(n).startsWith(name), clicks);
const shows = (what, yes = true) => until(async () => (await nodes()).some((n) => n.nodeType === 3 && n.nodeValue.includes(what)) === yes, `${yes ? '' : 'no '}${what}`);
const field = (what) => until(async () => (await nodes()).some((n) => attr(n, 'class') === 'type' && attr(n, 'aria-label') === what), `the field ${what}`);
const CODES = { Enter: 13, Escape: 27, Tab: 9, Delete: 46, F2: 113, ArrowDown: 40, ArrowUp: 38, ArrowRight: 39, ArrowLeft: 37 };
const key = (k, m = 0) => ui.key(k, k.length === 1 ? `Key${k.toUpperCase()}` : k, CODES[k] ?? k.toUpperCase().charCodeAt(0), m);
/** All of a field, as ⌘A does. A key that is sent like this has no menu behind it that would do so */
const every = async () => { for (const type of ['rawKeyDown', 'keyUp']) await ui.send('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: MAIN, ...(type === 'rawKeyDown' ? { commands: ['selectAll'] } : {}) }); };
const SHIFT = 8;
const ALT = 1;
const MAIN = process.platform === 'darwin' ? 4 : 2;
/** All of it, as it is in the text */
const raw = () => ui.run(`(() => { let t = document.querySelector('.cm-content').cmTile; while (t.parent) t = t.parent; return t.view.state.doc.toString(); })()`);
const is = async (want, what) => { let got; await until(async () => { got = await raw(); return got === want; }, what).catch(() => assert.equal(got, want, what)); };
const downloads = path.join(home, 'Downloads');
const files = () => { for (const d of [downloads, path.join(home, 'user', 'Downloads')]) if (fs.existsSync(d)) return fs.readdirSync(d).map((f) => path.join(d, f)); return []; };
const mine = (name, what) => { const f = path.join(home, name); fs.writeFileSync(f, what); return f; };

await step('one begins with nothing, and it grows in the tree', async () => {
  await ui.shot('editor-empty');
  await click('JSON');
  await shows('Everything');
  await button('Add');
  await field('Name');
  await ui.type('town');
  await key('Enter');
  await field('Value');
  await ui.type('Lagos');
  await key('Enter');
  await is('{\n  "town": "Lagos"\n}', 'the first value');
  await key('Enter', SHIFT);
  await field('Name');
  await ui.type('people');
  await key('Enter');
  await field('Value');
  await ui.type('12345678901234567890');
  await key('Enter');
  await is('{\n  "town": "Lagos",\n  "people": 12345678901234567890\n}', 'a number of all its digits');
  await key('ArrowUp', ALT);
  await is('{\n  "people": 12345678901234567890,\n  "town": "Lagos"\n}', 'it moved up');
  await ui.shot('editor-tree');
});
await step('it is renamed, becomes another kind, and is deleted, and all of it can be undone', async () => {
  await line('town');
  await key('F2');
  await field('Name');
  await ui.type('people');
  await key('Enter');
  await shows('There is a “people” here already');
  await every();
  await ui.type('city');
  await key('Enter');
  await is('{\n  "people": 12345678901234567890,\n  "city": "Lagos"\n}', 'the new name');
  await line('city', 2);
  await field('Value');
  await key('Escape');
  const kind = (await nodes()).find((n) => tag(n) === 'select');
  const { result } = await ui.send('DOM.resolveNode', { nodeId: kind.nodeId });
  const turn = (to) => ui.send('Runtime.callFunctionOn', { objectId: result.object.objectId, functionDeclaration: `function () { this.value = ${JSON.stringify(to)}; this.dispatchEvent(new Event('change')); }` });
  await turn('number');
  await shows('“Lagos” isn’t a number');
  const again = (await nodes()).find((n) => tag(n) === 'select');
  const { result: r2 } = await ui.send('DOM.resolveNode', { nodeId: again.nodeId });
  await ui.send('Runtime.callFunctionOn', { objectId: r2.object.objectId, functionDeclaration: `function () { this.value = 'array'; this.dispatchEvent(new Event('change')); }` });
  await is('{\n  "people": 12345678901234567890,\n  "city": [\n    "Lagos"\n  ]\n}', 'a list');
  await button('More');
  await ui.shot('editor-more');
  await button('Delete');
  await is('{\n  "people": 12345678901234567890\n}', 'it is gone');
  await key('z', MAIN);
  await key('z', MAIN);
  await is('{\n  "people": 12345678901234567890,\n  "city": "Lagos"\n}', 'twice undone');
  await key('z', MAIN | SHIFT);
  await is('{\n  "people": 12345678901234567890,\n  "city": [\n    "Lagos"\n  ]\n}', 'and done again');
});
await step('the text and the tree are the same, and a mistake is shown on its line', async () => {
  await button('Text');
  await ui.run(`document.querySelector('.cm-content').focus()`);
  await every();
  await ui.type('{\n"b": 1.10,\n"a": [1, 2,]\n}');
  await until(async () => (await text()).includes('Line 3, column 12: There is a comma too many before this.'), 'the mistake');
  assert.ok(await ui.run(`document.querySelector('.cm-wrong')?.textContent.includes('"a"')`));
  await ui.shot('editor-wrong');
  await button('Tree');
  await shows('This isn’t valid JSON. Line 3');
  await button('Go to line 3');
  await ui.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await until(async () => !(await text()).includes('Line 3'), 'it is mended');
  await button('Tree');
  await until(async () => (await nodes()).some((n) => /^line /.test(attr(n, 'class') ?? '') && words(n).startsWith('a: [')), 'the tree');
  await button('Tidy');
  await button('Sort the names');
  await is('{\n  "a": [\n    1,\n    2\n  ],\n  "b": 1.10\n}', 'sorted');
});
await step('it is checked against a schema', async () => {
  await button('Check');
  await until(async () => (await text()).includes('The schema'), 'the box');
  await ui.run(`document.querySelector('dialog textarea').focus()`);
  await ui.type(JSON.stringify({ type: 'object', required: ['c'], properties: { a: { items: { maximum: 1 } } } }));
  await ui.run(`[...document.querySelectorAll('dialog button')].find((b) => b.textContent === 'Check').click()`);
  await until(async () => /2 things aren’t as the schema says/.test(await text()), 'what is wrong');
  await ui.shot('editor-schema');
  await ui.run(`[...document.querySelectorAll('dialog .faults-e button')].find((b) => b.textContent.includes('1 or less')).click()`);
  await until(async () => (await nodes()).some((n) => tag(n) === 'code' && words(n) === 'a[1]'), 'it is chosen in the tree');
});
await step('it says what is lost, and saves a copy', async () => {
  await button('Save as…');
  await until(async () => (await text()).includes('Just as you see it'), 'the box');
  await ui.run(`[...document.querySelectorAll('.kinds-e label')].find((l) => l.textContent === 'CSV').click()`);
  await until(async () => (await text()).includes('Only a list can be a table'), 'why it can’t');
  await ui.run(`[...document.querySelectorAll('.kinds-e label')].find((l) => l.textContent === 'XML').click()`);
  await until(async () => (await text()).includes('In XML all of it is text'), 'what is lost');
  await ui.shot('editor-save');
  await ui.run(`[...document.querySelectorAll('.kinds-e label')].find((l) => l.textContent === 'YAML').click()`);
  await until(async () => (await text()).includes('Nothing is lost'), 'nothing is');
  await ui.run(`document.querySelector('dialog .main').click()`);
  await until(async () => (await text()).includes('New.yaml is in your Downloads'), 'word of it');
  const file = await until(async () => files().find((f) => f.endsWith('New.yaml')), 'the file');
  assert.equal(fs.readFileSync(file, 'utf8'), 'a:\n  - 1\n  - 2\nb: 1.10\n');
});
await step('a table is changed in its cells, rows and columns', async () => {
  await give('#data-file', 'shop.csv', mine('shop.csv', 'item;price\r\nLamp;007\r\n"Chair; red";45\r\nTable;120\r\n'));
  await shows('3 rows, 2 columns');
  const cell = (t, n = 1) => push(`the cell ${t}`, (x) => tag(x) === 'td' && words(x) === t, n);
  await cell('45');
  await ui.type('5').catch(() => {});
  await key('Enter');
  await field('Cell');
  await every();
  await ui.type('46');
  await key('Tab');
  await key('Escape');
  await is('item;price\nLamp;007\n"Chair; red";46\nTable;120\n', 'the cell');
  await cell('Lamp');
  await button('Row');
  await ui.shot('editor-row');
  await button('Down');
  await is('item;price\n"Chair; red";46\nLamp;007\nTable;120\n', 'the row moved');
  await button('Column');
  await button('Add one to the right');
  await field('Name of the column');
  await ui.type('size');
  await key('Enter');
  await is('item;size;price\n"Chair; red";;46\nLamp;;007\nTable;;120\n', 'a column more');
  await button('price');
  await button('price ↑');
  await button('Keep this order');
  await is('item;size;price\nTable;;120\n"Chair; red";;46\nLamp;;007\n', 'the order is kept');
  await ui.shot('editor-table');
  await key('s', MAIN);
  await until(async () => (await text()).includes('Just as you see it'), 'the box');
  await ui.run(`document.querySelector('dialog .main').click()`);
  const file = await until(async () => files().find((f) => f.endsWith('shop.csv')), 'the file');
  assert.equal(fs.readFileSync(file, 'utf8'), 'item;size;price\r\nTable;;120\r\n"Chair; red";;46\r\nLamp;;007\r\n', 'its lines end as they did');
  await cell('120');
  await key('Delete');
  await key('s', MAIN);
  await until(async () => fs.readFileSync(file, 'utf8').includes('Table;;\r\n'), 'saved there again');
});
await step('it fits in a narrow window', async () => {
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 600, height: 760, deviceScaleFactor: 1, mobile: false });
  for (const to of ['Table', 'Text', 'Tree', 'Table']) { await button(to); assert.ok(await ui.run('document.documentElement.scrollWidth <= innerWidth'), to); await ui.shot(`editor-narrow-${to}`); }
  await ui.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 800, deviceScaleFactor: 1, mobile: false });
});
await step('what was changed isn’t lost without a question', async () => {
  const cell = (await nodes()).find((x) => tag(x) === 'td' && words(x) === '46');
  assert.ok(cell);
  await push('46', (x) => tag(x) === 'td' && words(x) === '46');
  await key('Delete');
  // A busy computer is slower to take the key than to open the next file
  await until(async () => !(await nodes()).some((x) => tag(x) === 'td' && words(x) === '46'), 'the empty cell');
  await give('#data-file', 'ci.yaml', mine('ci.yaml', '# why\na: 1\n'));
  await until(async () => (await text()).includes('Save what you changed in shop.csv?'), 'the question');
  await ui.shot('editor-leave');
  await click('Don’t save');
  await shows('ci.yaml');
  await button('Save as…');
  await until(async () => (await text()).includes('Just as you see it'), 'the box');
  await ui.run(`[...document.querySelectorAll('.kinds-e label')].find((l) => l.textContent === 'JSON').click()`);
  await until(async () => (await text()).includes('The comments'), 'the comments are lost');
  await press('Cancel');
});
await step('the developer kit leads here', async () => {
  use(main);
  await ui.run(`dockyard.act('openTool', 'devkit')`);
  use(await Line.to(at('dockyard-pdf://app/devkit.html')));
  await click('JSON');
  await ui.run(`document.querySelector('main textarea').focus()`);
  await ui.type('{"from":"kit"}');
  await click('Open it in the Data editor');
  await until(async () => (await targets()).filter(at('dockyard-pdf://app/data.html')).length === 2, 'another editor');
});
await finish();
