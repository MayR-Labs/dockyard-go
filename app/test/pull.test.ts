import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dressOf, LOOK_IDS, Pulling, readPull, USUAL_PULL } from '../src/shared/pull.ts';

const run = (s: Pulling, seconds: number): number[] => Array.from({ length: Math.round(seconds * 60) }, () => { s.step(1 / 60); return s.draw().x; });
test('it follows the fingers, and comes to rest where they are', () => {
  const s = new Pulling();
  s.pull(1);
  const way = run(s, 1);
  assert.ok(s.still && Math.abs(way.at(-1)! - 45) < 0.5, String(way.at(-1)));
  assert.ok(Math.max(...way) < 52, 'held, it doesn’t fly past them');
});
test('let go, it snaps back, trembles at the edge, and is still within a second', () => {
  const s = new Pulling();
  s.pull(1);
  run(s, 1);
  s.free();
  const way = run(s, 0.95);
  const low = way.indexOf(Math.min(...way));
  assert.ok(low * (1000 / 60) < 320, 'it is fast');
  assert.ok(Math.max(...way.slice(low)) > -19, 'and looks out once more');
  assert.ok(Math.abs(way.at(-1)! + 22) < 1.5, String(way.at(-1)));
});
test('whatever happens to it, every look has a shape', () => {
  for (const look of LOOK_IDS) {
    const s = new Pulling(look);
    for (let i = 0; i < 2000; i++) {
      if (i % 7 === 0) s.pull(Math.random() * 1.6 - 0.1);
      if (i % 11 === 0) s.fill(Math.random() > 0.5);
      if (i === 1500) s.free(true);
      if (i === 1510) s.back();
      s.step(Math.random() * 0.3);
      const d = s.draw();
      assert.ok(!/NaN|Infinity/.test(d.path + d.line), `${look}: ${d.path} ${d.line}`);
      const all = [...`${d.path}`.matchAll(/[MLC]([^MLCAaZ]+)/g)].flatMap((x) => x[1]!.trim().split(' ').map(Number));
      // Behind the edge nobody sees it, and a band swings far there
      assert.ok(all.every((n) => n > (look === 'band' ? -130 : -60) && n < 231), `${look} stays in its box: ${d.path}`);
      if (look === 'slime') assert.ok(Number(/C0 [-\d.]+ [-\d.]+ ([-\d.]+)/.exec(d.path)![1]) <= 115, 'the neck doesn’t cross itself');
      assert.ok(d.size > 0 && d.wide > 0 && d.high > 0 && d.thick >= 0);
    }
  }
});
test('every look comes to rest in time, held and let go, and is out of sight then', () => {
  for (const look of LOOK_IDS) {
    const s = new Pulling(look);
    s.pull(1); s.fill(true);
    run(s, 1.2);
    assert.ok(s.still, `${look} is still under fingers that rest`);
    s.fill(false); s.free();
    const way = run(s, 0.95);
    assert.ok(way.at(-1)! < -17, `${look} is away: ${way.at(-1)}`);
    if (look === 'ring') assert.ok(Math.max(...way.slice(way.indexOf(Math.min(...way)))) < -20, 'the calm one doesn’t look out again');
  }
});
test('what somebody chose is read, and what nobody can choose isn’t', () => {
  assert.deepEqual(readPull({ look: 'band', ink: 'pink', size: 'large' }, USUAL_PULL), { look: 'band', ink: 'pink', size: 'large' });
  assert.deepEqual(readPull({ look: 'toString', ink: 'url(x)', size: 9 }, USUAL_PULL), USUAL_PULL);
  assert.deepEqual(readPull({ ink: 'theme' }, { look: 'wave', ink: 'red', size: 'small' }), { look: 'wave', ink: 'theme', size: 'small' });
  assert.deepEqual(dressOf({ look: 'ring', ink: 'theme', size: 'usual' }, '#123456'), { look: 'ring', fill: '#123456', scale: 1 });
  assert.equal(dressOf(USUAL_PULL, '#123456').fill, null);
});
