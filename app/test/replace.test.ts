import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { replace } from '../src/main/store.ts';

const held = (code: string) => Object.assign(new Error(code), { code });

test('a file that something reads is replaced a moment later, and any other trouble is told at once', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-replace-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const [part, file] = [path.join(dir, 'a.part'), path.join(dir, 'a')];
  fs.writeFileSync(part, 'new');
  fs.writeFileSync(file, 'old');
  const real = fs.promises.rename;
  let n = 0;
  const way = t.mock.method(fs.promises, 'rename', async (a: string, b: string) => { if (n++ < 2) throw held('EPERM'); return real(a, b); });
  await replace(part, file);
  assert.equal(fs.readFileSync(file, 'utf8'), 'new');
  assert.equal(n, 3);
  way.mock.mockImplementation(async () => { n++; throw held('ENOSPC'); });
  n = 0;
  await assert.rejects(replace(part, file), /ENOSPC/);
  assert.equal(n, 1);
});
