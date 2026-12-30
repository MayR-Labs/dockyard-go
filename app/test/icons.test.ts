import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { iconOf } from '../src/shared/icons.ts';

const { apps } = JSON.parse(fs.readFileSync('src/shared/catalogue.json', 'utf8')) as { apps: { name: string; icon?: string }[] };

test('every icon of the catalogue is there, and none is left over', () => {
  const named = apps.flatMap((a) => (a.icon ? [`${a.icon}.webp`] : [])).sort();
  assert.equal(new Set(named).size, named.length);
  assert.deepEqual(fs.readdirSync('assets/icons').sort(), named);
});

test('an app has the icon of its address, or of its site', () => {
  assert.equal(iconOf('GitHub', 'https://github.com'), 'github');
  assert.equal(iconOf('Work', 'https://www.github.com/MayR-Labs/dockyard-go'), 'github');
  assert.equal(iconOf('Google Sheets', 'https://sheets.google.com'), 'google-sheets');
  assert.equal(iconOf('A form', 'https://docs.google.com/spreadsheets/d/1'), undefined);
  assert.equal(iconOf('Mine', 'http://localhost:3000/'), undefined);
  assert.equal(iconOf('Broken', 'nothing'), undefined);
});
