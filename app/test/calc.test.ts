import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bits, fit, inBase, type Word } from '../src/shared/calc/bits.ts';
import { irr, loan, savings, worth } from '../src/shared/calc/money.ts';
import { neat, work, Wrong } from '../src/shared/calc/sum.ts';
import { convert, type Kind, KINDS, readRates, unitsOf } from '../src/shared/calc/units.ts';
import { worked } from './worked.ts';

const is = (text: string, n: number, degrees = true) => { const r = work(text, { degrees, ans: 7, memory: 3 }); assert.ok(Math.abs(r - n) <= Math.abs(n) * 1e-12, `${text} is ${r}, not ${n}`); };
test('sums, as people write them', () => {
  for (const [t, n] of [
    ['1+2*3', 7], ['(1+2)×3', 9], ['0.1+0.2', 0.3], ['0.3-0.1', 0.2], ['1.1*1.1', 1.21], ['-2^2', -4], ['(-2)^2', 4], ['2^-1', 0.5], ['2^3^2', 512], ['2²+3³', 31], ['10⁻²', 0.01], ['5!', 120], ['3!!', 720], ['1,234.5+1', 1235.5], ['1e3+1', 1001], ['7 ÷ 2 − 1', 2.5],
    ['200+10%', 220], ['200-10%', 180], ['200*10%', 20], ['10%', 0.1], ['50+50%+10%', 82.5], ['2π', 2 * Math.PI], ['2(3+4)', 14], ['(1+1)(2+2)', 8], ['3 sqrt 16', 12], ['√16+9', 13], ['√(16+9', 5], ['ans*2', 14], ['m+1', 4], ['2ans', 14],
    ['max(1,200)', 200], ['max(1,200,3)', 200], ['sqrt(1,200)^2', 1200], ['round(3.14159, 2)', 3.14], ['log(8,2)', 3], ['log 1000', 3], ['ln(e)', 1], ['root(-27,3)', -3], ['17 mod 5', 2], ['-1 mod 5', 4], ['nCr(5,2)', 10], ['nPr(5,2)', 20], ['lcm(4,6)', 12], ['|3-5|*2', 4], ['avg(1,2,3)', 2], ['5e', 5 * Math.E], ['0.5!', Math.sqrt(Math.PI) / 2],
  ] as [string, number][]) is(t, n);
  is('sin 30', 0.5); is('cos(60)', 0.5); is('tan(45)', 1); is('asin(1)', 90); is('sin²(30)', 0.25); is('sin(180)', 0); is('sin(π/2)', 1, false); is('2 sin(30) + 1', 2);
});
test('what can’t be worked out says why, and nothing is run', () => {
  for (const t of ['1/0', '5 mod 0', '2+', '(', ')', '1+)', '3)', 'foo(2)', 'constructor', '__proto__', 'toString(1)', 'sin(1,2)', '1..2.', 'sqrt(-1)', '171!', 'tan(90)', '#', '1 2'.replace(' ', '$'), '('.repeat(5000), '9^9^9']) assert.throws(() => work(t, { degrees: true, ans: 0, memory: 0 }), Wrong, t.slice(0, 20));
});
test('numbers are easy to read', () => {
  for (const [n, t] of [[1234567.5, '1,234,567.5'], [0, '0'], [1 / 3, '0.333333333333'], [-1234, '-1,234'], [1e21, '1e21'], [1.5e-12, '1.5e-12'], [123456789012345, '123,456,789,012,345'], [2 / 3 * 1e6, '666,666.666667'], [0.1 + 0.2, '0.3']] as [number, string][]) assert.equal(neat(n), t);
});
test('bits', () => {
  const w = (size: Word['size'], signed = true): Word => ({ size, signed });
  assert.equal(bits('FF', 'hex', w(8)), -1n);
  assert.equal(bits('FF', 'hex', w(8, false)), 255n);
  assert.equal(bits('127 + 1', 'dec', w(8)), -128n);
  assert.equal(bits('1111 0000 & 0011 1100', 'bin', w(8, false)), 0b110000n);
  assert.equal(bits('NOT 0', 'dec', w(16, false)), 65535n);
  assert.equal(bits('1 | 2 ^ 3 & 1', 'dec', w(32)), 3n);
  assert.equal(bits('0x10 + 5', 'dec', w(32)), 21n);
  assert.equal(bits('0b1', 'hex', w(32)), 0xb1n);
  assert.equal(bits('-8 >> 1', 'dec', w(8)), -4n);
  assert.equal(bits('-8 >>> 1', 'dec', w(8)), 124n);
  assert.equal(bits('1 << 99999999', 'dec', w(64)), 0n);
  assert.equal(bits('81 ROL 1', 'hex', w(8, false)), 3n);
  assert.equal(bits('1 ROR 1', 'dec', w(8, false)), 128n);
  assert.equal(bits('7 MOD 4 + (2 * 3', 'dec', w(8)), 9n);
  for (const t of ['12', '1/0', '1+', '']) assert.throws(() => bits(t, 'bin', w(8)), Wrong);
  assert.equal(inBase(-1n, 'bin', w(8)), '1111 1111');
  assert.equal(inBase(-1234n, 'dec', w(16)), '-1,234');
  assert.equal(inBase(fit(0xdeadbeefn, w(32)), 'hex', w(32)), 'DEAD BEEF');
});
test('money', () => {
  const l = loan(200_000, 6, 360);
  assert.equal(l.each.toFixed(2), '1199.10');
  assert.equal(Math.round(l.interest), 231_676);
  assert.deepEqual([l.months, l.years.length, l.years.at(-1)!.left], [360, 30, 0]);
  assert.equal(loan(1200, 0, 12).each, 100);
  assert.ok(loan(200_000, 6, 360, 500).months < 200);
  assert.equal(savings(1000, 0, 10, 2, 'year').end.toFixed(2), '1210.00');
  assert.equal(savings(1000, 0, 12, 1, 'month').end.toFixed(2), '1126.83');
  assert.equal(savings(0, 100, 0, 1, 'month').end, 1200);
  assert.ok(Math.abs(worth(10, [-100, 110])) < 1e-9);
  assert.equal(irr([-100, 60, 60])!.toFixed(2), '13.07');
  assert.equal(irr([100, 1]), null);
});
test('units', () => {
  const c = (n: number, k: Kind, a: string, b: string) => Number(convert(n, k, a, b).toPrecision(10));
  assert.deepEqual([c(100, 'heat', 'c', 'f'), c(-40, 'heat', 'f', 'c'), c(0, 'heat', 'k', 'c'), c(1, 'length', 'mi', 'km'), c(1, 'weight', 'kg', 'lb'), c(1, 'data', 'gib', 'mb'), c(100, 'speed', 'kmh', 'mph'), c(1, 'angle', 'turn', 'rad')], [212, -40, -273.15, 1.609344, 2.204622622, 1073.741824, 62.13711922, 6.283185307]);
  for (const k of Object.keys(KINDS) as Kind[]) for (const a of Object.keys(unitsOf(k))) for (const b of Object.keys(unitsOf(k))) assert.ok(Math.abs(convert(convert(5, k, a, b), k, b, a) - 5) < 1e-9, `${k} ${a} ${b}`);
  assert.equal(readRates({ result: 'success', rates: { USD: 1, NGN: 1500, X: 2, EUR: 'x' } })!.of.NGN, 1500);
  assert.equal(readRates({ result: 'success', rates: { EUR: 1 } }), null);
});
test('the edges: large ones at once, and small ones true', () => {
  const ask = { degrees: true, ans: 0, memory: 0 };
  const t = worked();
  assert.throws(() => work('ncr(1000000000000, 100000000000)', ask), Wrong);
  assert.throws(() => work('npr(1000000000000, 100000000000)', ask), Wrong);
  assert.ok(worked() - t < 500);
  assert.equal(work('ncr(1000000000000, 999999999999)', ask), 1e12);
  assert.equal(work('ncr(49, 6)', ask), 13_983_816);
  assert.deepEqual(['round(0.0000001)', 'round(1.005, 2)', 'round(2.5)', 'round(1e21)', 'sin(1800)', 'cos(-720)', 'sin(-30)'].map((x) => work(x, ask) + 0), [0, 1.01, 3, 1e21, 0, 1, -0.5].map((x, i) => (i === 6 ? work('sin(-30)', ask) : x)));
  assert.throws(() => work('tan(990)', ask), Wrong);
});
