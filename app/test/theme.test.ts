import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { PARTS } from '../src/shared/about.ts';
import { keyCaps, KEYS, type KeyId, keyOf } from '../src/shared/keys.ts';
import { BLENDS, COLOR_IDS, defaultLook, readLook } from '../src/shared/model.ts';
import { blendOf, colorAt, contrast, mix, palette } from '../src/shared/theme.ts';

const own = ['#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#808080', '#777777', '#ff00ff'];
const blends = [...BLENDS.map(([, from, to, angle]) => ({ from, to, angle })), ...own.flatMap((from) => own.map((to) => ({ from, to, angle: 40 })))];

test('the text on the frame can be read on every gradient, light and dark', () => {
  for (const blend of blends) {
    for (const dark of [false, true]) {
      const look = { ...defaultLook(), blend };
      const b = blendOf(look, dark)!;
      for (let k = 0; k <= 1; k += 0.05) assert.ok(contrast(mix(b.from, b.to, k), b.on) >= 4.5, `${JSON.stringify(blend)} at ${k}, ${dark}`);
      assert.ok(contrast(palette(look, dark).fill, '#ffffff') >= 4.5, 'buttons');
    }
  }
});

test('the ready gradients are shown as they are', () => {
  for (const [name, from, to, angle] of BLENDS) {
    const b = blendOf({ ...defaultLook(), blend: { from, to, angle } }, false)!;
    assert.ok(contrast(b.from, from) < 1.35 && contrast(b.to, to) < 1.35, name);
  }
});

test('a gradient is where CSS paints it', () => {
  const b = { from: '#000000', to: '#ffffff', angle: 90 };
  assert.equal(colorAt(b, 0, 50, 200, 100), '#000000');
  assert.equal(colorAt(b, 200, 10, 200, 100), '#ffffff');
  assert.equal(colorAt({ ...b, angle: 180 }, 5, 0, 200, 100), '#000000');
  assert.equal(colorAt({ ...b, angle: 0 }, 5, 0, 200, 100), '#ffffff');
});

test('a look from a file is checked', () => {
  const was = defaultLook();
  assert.equal(readLook({ blend: { from: 'red;}', to: '#ffffff' } }, was).blend, null);
  const ok = readLook({ blend: { from: '#112233', to: '#ffffff', angle: 9999 } }, was);
  assert.deepEqual(ok.blend, { from: '#112233', to: '#ffffff', angle: 360 });
  assert.equal(readLook({}, ok).blend, ok.blend);
  assert.equal(readLook({ blend: null }, ok).blend, null);
  assert.ok(COLOR_IDS.length > 0);
});

test('no two shortcuts are the same, on any system', () => {
  for (const mac of [true, false]) {
    const all = (Object.keys(KEYS) as KeyId[]).map((id) => keyOf(id, mac).replace('CmdOrCtrl', mac ? 'Cmd' : 'Ctrl').split('+').sort().join('+'));
    assert.equal(new Set(all).size, all.length, String(all.filter((k, i) => all.indexOf(k) !== i)));
    // AltGr is both together, and writes letters
    if (!mac) for (const k of all) assert.ok(!(k.includes('Ctrl') && k.includes('Alt')), k);
  }
  assert.deepEqual(keyCaps('profiles', true), ['⇧', '⌘', 'P']);
  assert.deepEqual(keyCaps('profiles', false), ['Ctrl', 'Shift', 'P']);
});

test('the list of what others made is the same in the app and in the docs', () => {
  const docs = fs.readFileSync(new URL('../../docs/third-party.md', import.meta.url), 'utf8');
  for (const [name, licence, url] of PARTS) assert.ok(docs.includes(`[${name}](${url})`) && docs.includes(licence), name);
});
