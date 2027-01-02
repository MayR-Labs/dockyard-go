import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Held, heldBy, Holding, type Press } from '../src/shared/held.ts';
import { type KeyId, keyOf, KEYS } from '../src/shared/keys.ts';

const press = (key: string, more: Partial<Press> = {}): Press => ({ type: 'keyDown', key, meta: false, control: false, alt: false, shift: false, ...more });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('⌘ is for apps and ⌥⌘ for workspaces, and what shows says the same as the keys', () => {
  assert.equal(keyOf('appN', true), 'CmdOrCtrl+1…9');
  assert.equal(keyOf('workspaceN', true), 'Cmd+Alt+1…9');
  assert.equal(heldBy(press('Meta'), true), 'apps');
  assert.equal(heldBy(press('Alt', { meta: true }), true), 'workspaces');
  assert.equal(heldBy(press('Meta', { alt: true, type: 'keyUp', meta: true }), true), null);
  assert.equal(heldBy(press('Shift', { meta: true }), true), null);
  assert.equal(heldBy(press('Control', { meta: true }), true), null);
  assert.equal(keyOf('tabN', true), 'Ctrl+1…9', '⇧⌘3, 4 and 5 are screenshots');
  assert.equal(heldBy(press('Control'), true), 'tabs');
  assert.equal(heldBy(press('Shift', { control: true }), true), null);
  assert.equal(heldBy(press('Alt', { control: true }), true), null);
});
test('elsewhere it is Ctrl and Alt, and AltGr is neither', () => {
  assert.equal(keyOf('workspaceN', false), 'Alt+1…9');
  assert.equal(heldBy(press('Control'), false), 'apps');
  assert.equal(heldBy(press('Alt'), false), 'workspaces');
  assert.equal(heldBy(press('Alt', { control: true }), false), null);
  assert.equal(heldBy(press('Meta'), false), null);
  assert.equal(keyOf('tabN', false), 'Ctrl+Shift+1…9');
  assert.equal(heldBy(press('Shift', { control: true }), false), 'tabs');
  assert.equal(heldBy(press('Shift', { control: true, alt: true }), false), null);
  assert.equal(heldBy(press('Shift'), false), null);
});
test('no two shortcuts have the same keys, on any system', () => {
  for (const mac of [true, false]) {
    const all = (Object.keys(KEYS) as KeyId[]).flatMap((id) => { const k = keyOf(id, mac).replace('CmdOrCtrl', mac ? 'Cmd' : 'Ctrl').split('+').sort().join('+'); return k.includes('1…9') ? Array.from({ length: 9 }, (_, i) => k.replace('1…9', String(i + 1))) : [k]; });
    assert.equal(new Set(all).size, all.length);
  }
});
test('they come after a moment, stay for another number, and go with the key', async () => {
  const seen: (Held | null)[] = [];
  const h = new Holding((x) => seen.push(x), true, 20);
  h.press(press('Meta'));
  assert.deepEqual(seen, []);
  await wait(50);
  assert.deepEqual(seen, ['apps']);
  h.press(press('2', { meta: true }));
  assert.deepEqual(seen, ['apps']);
  h.press(press('Alt', { meta: true }));
  assert.deepEqual(seen, ['apps', 'workspaces']);
  h.press(press('Alt', { meta: true, type: 'keyUp' }));
  h.press(press('Meta', { type: 'keyUp' }));
  assert.deepEqual(seen, ['apps', 'workspaces', 'apps', null]);
});
test('a quick shortcut shows nothing, nor does a key that goes on being held after it', async () => {
  const seen: (Held | null)[] = [];
  const h = new Holding((x) => seen.push(x), true, 20);
  h.press(press('Meta'));
  h.press(press('c', { meta: true }));
  await wait(50);
  h.press(press('Meta', { type: 'keyUp' }));
  assert.deepEqual(seen, []);
  h.press(press('Meta'));
  h.end();
  await wait(50);
  assert.deepEqual(seen, []);
});
