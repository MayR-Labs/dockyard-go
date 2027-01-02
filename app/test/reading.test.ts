import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkIn, linkName, newHome, readHome, withLink } from '../src/shared/home.ts';
import { cutPaper } from '../src/shared/ink.ts';
import { firstState } from '../src/shared/model.ts';
import { compose, flatten, record, changes, Clock, type Records } from '../src/shared/sync/records.ts';
import { isPacked, tidy, tidyHtml } from '../src/shared/tidy.ts';
import { worked } from './worked.ts';

const url = 'https://example.org/a-long-read';

test('a task can have a page to read, and only a good address', () => {
  const read = (u: unknown) => readHome({ tasks: [{ id: 'tasktask1', text: 'x', done: false, url: u }] }, newHome()).tasks[0]!;
  assert.equal(read(url).url, url);
  for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'https://a:b@example.org/', 7, null, `https://example.org/${'a'.repeat(2100)}`]) assert.ok(!('url' in read(bad)), String(bad));
  assert.equal(linkIn('package.json'), null);
  assert.equal(linkIn('Read example.org'), null);
  assert.equal(linkIn(' www.example.org/a '), 'https://www.example.org/a');
  assert.equal(linkName('https://www.example.org/caf%C3%A9/?a=1'), 'example.org/café');
});

test('a page is on the list once, before what is done', () => {
  const task = (id: string, done: boolean, u?: string) => ({ id, text: id, done, ...(u ? { url: u } : {}) });
  const made = { id: 'new', text: 'new', done: false, url };
  assert.deepEqual(withLink([task('a', false), task('b', true)], made)!.map((t) => t.id), ['a', 'new', 'b']);
  assert.equal(withLink([task('a', false, url)], made), null);
  assert.equal(withLink([task('a', true, url)], made)!.length, 2, 'one that was read may be read again');
  assert.equal(withLink(Array.from({ length: 300 }, (_, i) => task(`t${i}`, false)), made), null);
});

test('the page of a task goes to the other computers, and other tasks look as they did', () => {
  const s = firstState();
  s.profiles[0]!.workspaces[0]!.home.tasks = [{ id: 'tasktask1', text: 'Plain', done: false }, { id: 'tasktask2', text: 'Read', done: false, url }];
  const how = { device: 'one', ownLayout: false, others: {} };
  const flat = flatten(s, {}, how);
  assert.ok(!('url' in flat['task:tasktask1']!));
  const all: Records = {};
  record(all, changes({}, flat), new Clock('one'));
  assert.deepEqual(compose(all, firstState(), { ...how, device: 'two' }).profiles[0]!.workspaces[0]!.home.tasks, s.profiles[0]!.workspaces[0]!.home.tasks);
});

test('the source of a page is laid out, and what is written in it stays', () => {
  const packed = `<!doctype html><html><head><meta charset=utf-8><title>Hi</title><script>if(a<b){x("</div>")}</script></head><body class="a > b"><!-- note --><ul><li>One<li><b>Two</b> and more</ul><pre>  a\n   b</pre><img src=x><p>${'word '.repeat(40)}</p></div></body></html>`;
  assert.equal(tidyHtml(packed), `<!doctype html>
<html>
  <head>
    <meta charset=utf-8>
    <title>Hi</title>
    <script>if(a<b){x("</div>")}</script>
  </head>
  <body class="a > b">
    <!-- note -->
    <ul>
      <li>
        One
      <li>
        <b>Two</b>
        and more
    </ul>
    <pre>  a\n   b</pre>
    <img src=x>
    <p>
      ${'word '.repeat(40).trim()}
    </p>
    </div>
  </body>
</html>`);
  const marks = (t: string) => t.replace(/\s+/g, '');
  assert.equal(marks(tidyHtml(packed)), marks(packed), 'nothing but space is different');
  assert.equal(tidy('{"a":[1]}', 'code'), '{\n  "a": [\n    1\n  ]\n}');
  assert.equal(tidy('let a=1', 'code'), 'let a=1');
  assert.ok(isPacked('<a>'.repeat(400)) && !isPacked('<a>\n'.repeat(400)));
  const start = worked();
  tidyHtml('<div>'.repeat(60_000));
  tidyHtml(`<p ${'a="'.repeat(20_000)}`);
  tidyHtml('<!--'.repeat(20_000));
  assert.ok(worked() - start < 4000, 'a page that was made to be slow isn’t');
});

test('paper is taken away from ink, also in a photo with a shadow', () => {
  const [w, h] = [400, 240];
  const data = new Uint8ClampedArray(w * h * 4);
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 12; };
  const isInk = (x: number, y: number) => x > 80 && x < 320 && Math.abs(y - (120 + 40 * Math.sin(x / 18))) < 3;
  const isTable = (x: number) => x < 14;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const light = 0.45 + 0.55 * (x / w); // the left half is in the shadow, and darker than the ink on the right would need to be
    const c = isTable(x) ? [60, 35, 20] : isInk(x, y) ? [30, 50, 140] : [240, 232, 214];
    c.forEach((v, j) => { data[(y * w + x) * 4 + j] = v * light + noise(); });
    data[(y * w + x) * 4 + 3] = 255;
  }
  const cut = cutPaper({ data, width: w, height: h })!;
  const a = (x: number, y: number) => cut.data[(y * w + x) * 4 + 3]!;
  let [kept, ink, dirt, rest] = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isInk(x, y)) { ink++; if (a(x, y) > 200) kept++; } else if (!isInk(x, y - 2) && !isInk(x, y + 2) && !isInk(x - 2, y) && !isInk(x + 2, y)) { rest++; if (a(x, y) > 10) dirt++; }
  assert.ok(kept / ink > 0.95, `${kept} of ${ink}`);
  assert.ok(dirt / rest < 0.002, `${dirt} of ${rest}`);
  const [x, y] = [200, Math.round(120 + 40 * Math.sin(200 / 18))];
  const i = (y * w + x) * 4;
  assert.ok(cut.data[i + 2]! > cut.data[i]! + 30, 'blue ink stays blue');
  assert.ok(cut.box.x > 60 && cut.box.x < 84 && cut.box.x + cut.box.w > 316 && cut.box.x + cut.box.w < 340, JSON.stringify(cut.box));
  assert.equal(cutPaper({ data: new Uint8ClampedArray(w * h * 4).fill(255), width: w, height: h }), null, 'an empty sheet');
  const clear = new Uint8ClampedArray(w * h * 4);
  assert.equal(cutPaper({ data: clear, width: w, height: h }), null, 'it has no paper');
});
