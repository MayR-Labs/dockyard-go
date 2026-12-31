import assert from 'node:assert/strict';
import test from 'node:test';
import { newer, programOf, sumOf } from '../src/shared/newer.ts';

test('a newer version is one that counts higher, and nothing else', () => {
  for (const [a, b] of [['v0.4.1', '0.4.0'], ['0.10.0', '0.9.9'], ['v1.0.0', '0.99.99'], ['0.4.0', '0.4.0-dev']]) assert.ok(newer(a!, b!), `${a} after ${b}`);
  for (const [a, b] of [['v0.4.0', '0.4.0'], ['0.3.9', '0.4.0'], ['v0.4.1', '0.0.0'], ['0.5.0-rc1', '0.4.0'], ['latest', '0.4.0'], ['<b>9.9.9</b>', '0.4.0'], ['', '0.4.0']]) assert.ok(!newer(a!, b!), `${a} not after ${b}`);
});
test('the file of this computer, and its sum in the list of a release', () => {
  assert.equal(programOf('win32', 'x64'), 'dockyard-windows-amd64.exe');
  assert.equal(programOf('darwin', 'arm64'), 'dockyard-darwin-arm64');
  assert.equal(programOf('freebsd', 'x64'), null);
  assert.equal(programOf('linux', 'ia32'), null);
  const [a, b] = ['a'.repeat(64), 'b'.repeat(64)];
  const list = `${a}  dockyard-linux-amd64\n${b} *dockyard-windows-amd64.exe\nshort  dockyard-darwin-arm64\n`;
  assert.equal(sumOf(list, 'dockyard-linux-amd64'), a);
  assert.equal(sumOf(list, 'dockyard-windows-amd64.exe'), b);
  assert.equal(sumOf(list, 'dockyard-darwin-arm64'), null);
  assert.equal(sumOf(list, 'dockyard-linux'), null);
});
