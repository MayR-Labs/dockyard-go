import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSettings, PREFS, SETTINGS } from '../src/shared/prefs.ts';

const names = (text: string, off?: Parameters<typeof findSettings>[1]) => findSettings(text, off).map((x) => x.id);

test('its name finds a setting before all others', () => {
  for (const [id, x] of Object.entries(SETTINGS)) { assert.equal(names(x.name)[0], id, x.name); assert.ok(x.page in PREFS); }
});

test('people search with words of their own', () => {
  for (const [text, id] of [['dark', 'mode'], ['night', 'mode'], ['mute', 'dnd'], ['adblock', 'ads'], ['google', 'engine'], ['PIN', 'padlock'], ['camera', 'allowed'], ['color', 'color'], ['my name', 'name'], ['sidebar', 'list'], ['upgrade', 'news'], ['restore', 'backup']] as const) assert.ok(names(text).includes(id), text);
  assert.deepEqual(names(''), []);
  assert.deepEqual(names('zzz'), []);
  assert.ok(names('browser').length > 5, 'the name of a page finds what is on it');
});

test('a tool that was put away takes its settings along', () => {
  assert.ok(!names('ads', ['ads']).includes('ads'));
  assert.ok(!names('default browser', ['tabs']).includes('default'));
  assert.ok(names('site permissions', ['tabs', 'ads', 'pass', 'bills']).includes('allowed'));
});
