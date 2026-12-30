import assert from 'node:assert/strict';
import test from 'node:test';
import { newer } from '../src/shared/newer.ts';

test('a newer version is one that counts higher, and nothing else', () => {
  for (const [a, b] of [['v0.4.1', '0.4.0'], ['0.10.0', '0.9.9'], ['v1.0.0', '0.99.99'], ['0.4.0', '0.4.0-dev']]) assert.ok(newer(a!, b!), `${a} after ${b}`);
  for (const [a, b] of [['v0.4.0', '0.4.0'], ['0.3.9', '0.4.0'], ['v0.4.1', '0.0.0'], ['0.5.0-rc1', '0.4.0'], ['latest', '0.4.0'], ['<b>9.9.9</b>', '0.4.0'], ['', '0.4.0']]) assert.ok(!newer(a!, b!), `${a} not after ${b}`);
});
