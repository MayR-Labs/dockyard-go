import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitting, share } from '../src/shared/topbar.ts';

test('both sides get half, and one that needs more takes what the other leaves', () => {
  assert.deepEqual(share(800, 200, 300), { left: 400, right: 400 }, 'the search is in the middle');
  assert.deepEqual(share(800, 900, 900), { left: 400, right: 400 }, 'both are too long');
  assert.deepEqual(share(800, 900, 300), { left: 500, right: 300 });
  assert.deepEqual(share(800, 200, 900), { left: 200, right: 600 });
  assert.deepEqual(share(800, 450, 300), { left: 450, right: 350 }, 'no more than it needs');
  assert.deepEqual(share(800, 300, 450), { left: 350, right: 450 });
  assert.deepEqual(share(-5, 10, 10), { left: 0, right: 0 });
  for (let l = 0; l < 1000; l += 70) for (let r = 0; r < 1000; r += 70) {
    const x = share(700, l, r);
    assert.equal(x.left + x.right, 700);
    assert.ok(l + r > 700 || (x.left >= l && x.right >= r), `${l} and ${r} both fit`);
  }
});
test('the workspace one is in is always there', () => {
  assert.deepEqual(fitting([100, 100, 100], 300, 50, 0), [0, 1, 2]);
  assert.deepEqual(fitting([100, 100, 100, 100], 300, 50, 0), [0, 1]);
  assert.deepEqual(fitting([100, 100, 100, 100], 300, 50, 3), [0, 3]);
  assert.deepEqual(fitting([100, 200, 50], 200, 50, 0), [0], 'none is jumped over');
  assert.deepEqual(fitting([500, 50], 100, 50, 0), [0], 'however long its name is');
  assert.deepEqual(fitting([50, 50], 40, 50, -1), []);
  assert.deepEqual(fitting([], 40, 50, -1), []);
});
