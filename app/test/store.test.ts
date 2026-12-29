import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Store } from '../src/main/store.ts';

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-'));

test('what is saved comes back', () => {
  const d = dir();
  const a = new Store(d);
  a.state.profiles[0]!.name = 'Studio';
  a.flush();
  assert.equal(new Store(d).state.profiles[0]!.name, 'Studio');
});

test('a damaged file is kept, and the one from before is used', () => {
  const d = dir();
  const a = new Store(d);
  a.state.profiles[0]!.name = 'Studio';
  a.flush();
  new Store(d); // makes the spare
  fs.writeFileSync(path.join(d, 'dockyard.json'), '{"profiles": [');
  const b = new Store(d);
  assert.equal(b.state.profiles[0]!.name, 'Studio');
  assert.ok(b.broken && fs.readFileSync(b.broken, 'utf8') === '{"profiles": [');
});

test('the file of a newer Dockyard is left alone', () => {
  const d = dir();
  fs.writeFileSync(path.join(d, 'dockyard.json'), '{"version": 9}');
  assert.throws(() => new Store(d), /newer/);
  assert.equal(fs.readFileSync(path.join(d, 'dockyard.json'), 'utf8'), '{"version": 9}');
});
