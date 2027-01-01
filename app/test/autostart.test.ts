import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autostart } from '../src/shared/autostart.ts';

test('the desktop of Linux starts the right program, whatever its folder is called', () => {
  const exec = (p: string) => /^Exec=(.*)$/m.exec(autostart(p, '--quiet'))![1];
  assert.equal(exec('/home/ada/my apps/dockyard'), '"/home/ada/my apps/dockyard" --quiet');
  assert.equal(exec('/a$b"c%d'), '"/a\\\\$b\\\\"c%%d" --quiet');
  assert.equal(exec('/a\\b'), '"/a\\\\\\\\b" --quiet');
});
