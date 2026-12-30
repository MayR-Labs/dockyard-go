import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { Store } from '../src/main/store.ts';

const made: string[] = [];
const dir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-'));
  made.push(d);
  return d;
};
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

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

test('a file that another program holds is saved a little later, and Dockyard goes on', async () => {
  const d = dir();
  const a = new Store(d);
  const real = fs.renameSync;
  let no = 3;
  const held = () => { throw Object.assign(new Error('held'), { code: 'EPERM' }); };
  fs.renameSync = ((...x: Parameters<typeof real>) => (no-- > 0 ? held() : real(...x))) as typeof real;
  try {
    a.state.profiles[0]!.name = 'Studio';
    a.flush();
    assert.equal(new Store(d).state.profiles[0]!.name, 'Studio');
    // And one that is held for long doesn't end it
    let told = 0;
    a.trouble = () => told++;
    no = 1000;
    a.save();
    await new Promise((r) => setTimeout(r, 1000));
    assert.equal(told, 1);
  } finally {
    fs.renameSync = real;
    a.flush();
  }
});
