import assert from 'node:assert/strict';
import test from 'node:test';
import { bubble, exactly, extOf, FILMS, fitted, idOf, isId, lasting, named, readHow, SIZES, spotOf, USUAL_HOW, VOICES } from '../src/shared/recorder.ts';

test('the camera is always in the picture, in each size and shape', () => {
  for (const [w, h] of [[1920, 1080], [800, 1200], [300, 300]] as const) for (const [size] of SIZES) for (const x of [0, 0.37, 1]) for (const y of [0, 0.8, 1]) {
    const b = bubble(w, h, { round: true, size, x, y });
    assert.ok(b.x > 0 && b.y > 0 && b.x + b.w < w && b.y + b.h < h, JSON.stringify([w, h, size, x, y, b]));
    assert.equal(b.w, b.h);
  }
  assert.equal(bubble(1000, 1000, { round: true, size: 'medium', x: 0, y: 0 }).r, 150);
  assert.equal(bubble(1000, 1000, { round: false, size: 'medium', x: 0, y: 0 }).r, 36);
});
test('where it was dragged to is where it is', () => {
  const how = { round: true, size: 'medium', x: 0.25, y: 0.6 } as const;
  const b = bubble(1920, 1080, how);
  const s = spotOf(1920, 1080, how, b.x, b.y);
  assert.ok(Math.abs(s.x - 0.25) < 0.01 && Math.abs(s.y - 0.6) < 0.01);
  assert.deepEqual(spotOf(1920, 1080, how, -500, 9000), { x: 0, y: 1 }, 'not out of the picture');
});
test('the picture is no larger than it has to be, and has even sides', () => {
  assert.deepEqual(fitted(5120, 2880, 'full'), { w: 1920, h: 1080 });
  assert.deepEqual(fitted(5120, 2880, 'light'), { w: 1280, h: 720 });
  assert.deepEqual(fitted(801, 603, 'full'), { w: 802, h: 604 });
  assert.deepEqual(fitted(1440, 2560, 'full'), { w: 1080, h: 1920 }, 'a tall one is as large as a wide one');
  assert.deepEqual(fitted(1, 1, 'full'), { w: 2, h: 2 });
});
test('how long it is', () => {
  assert.deepEqual([0, 9.9, 65, 3600, 3725].map(lasting), ['0:00', '0:09', '1:05', '1:00:00', '1:02:05']);
  assert.deepEqual([0, 2.3, 61.25].map(exactly), ['0:00.0', '0:02.3', '1:01.2']);
});
test('a file is named after when it began, and nothing else is one', () => {
  const id = idOf(new Date(2027, 0, 2, 9, 5, 7), 'mp4');
  assert.equal(id, '2027-01-02 09.05.07.mp4');
  assert.ok(isId(id));
  for (const x of ['../a.mp4', 'cut.part', '2027-01-02 09.05.07.exe', `../${id}`, `${id}/`, 5, null]) assert.ok(!isId(x), String(x));
  assert.equal(named(id), 'Recording 2027-01-02 09.05.07.mp4');
  assert.equal(named('2027-01-02 09.05.07.weba'), 'Voice 2027-01-02 09.05.07.webm');
  assert.deepEqual([...FILMS, ...VOICES].map(extOf), ['mp4', 'mp4', 'webm', 'webm', 'm4a', 'weba']);
});
test('what was written down is read with care', () => {
  assert.deepEqual(readHow(null), USUAL_HOW);
  assert.deepEqual(readHow({ camera: true, x: 9, y: -2, size: 'huge', sharp: 'light', count: '10', cam: 5, mic: 'yes' }), { ...USUAL_HOW, camera: true, x: 1, y: 0, sharp: 'light', count: '10' });
});
