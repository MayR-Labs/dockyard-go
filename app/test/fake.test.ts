import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fake } from '../src/main/faker.ts';
import { type Answer, type Field, isOwnSite, readFields, type Region, REGIONS } from '../src/shared/fake.ts';

const field = (i: number, x: Partial<Field>): Field => ({ i, tag: 'input', type: 'text', name: '', id: '', label: '', hint: '', auto: '', mode: '', min: '', max: '', step: '', least: 0, most: 0, pattern: '', required: false, multiple: false, accept: '', options: [], ...x });
const fill = (all: Partial<Field>[], region: Region = 'NG') => { const a = fake(all.map((x, i) => field(i, x)), region); return (i: number) => a.find((y) => y.i === i) as Answer; };

test('all fields of a form are about the same person', () => {
  for (const region of Object.keys(REGIONS) as Region[]) {
    const a = fill([{ name: 'firstName' }, { label: 'Last name' }, { id: 'user_email', type: 'email' }, { label: 'Confirm e-mail' }, { name: 'password', type: 'password' }, { name: 'password_confirmation', type: 'password' }, { label: 'Your full name' }, { name: 'phone', type: 'tel' }, { auto: 'postal-code' }, { label: 'City' }, { auto: 'country-name' }, { name: 'company' }], region);
    const v = (i: number) => a(i).value!;
    assert.equal(v(6), `${v(0)} ${v(1)}`);
    assert.equal(v(2), v(3));
    assert.match(v(2), /^[\w.]+@example\.com$/);
    assert.equal(v(4), v(5));
    assert.equal(v(10), REGIONS[region]);
    for (let i = 0; i < 12; i++) assert.ok(v(i).length > (region === 'JP' ? 0 : 1), `${region} ${i}`);
  }
});
test('the second line of an address is not the street again', () => {
  const a = fill([{ auto: 'shipping address-line1' }, { auto: 'shipping address-line2' }, { name: 'address_line_2' }, { name: 'address2' }, { name: 'addressLine1' }, { name: 'address' }]);
  for (const i of [1, 2, 3]) assert.match(a(i).value!, /^Flat \d+$/, String(i));
  for (const i of [4, 5]) assert.equal(a(i).value, a(0).value, String(i));
});
test('what a field allows is kept to', () => {
  for (let n = 0; n < 60; n++) {
    const a = fill([{ type: 'number', min: '3', max: '9', step: '0.5' }, { type: 'range', min: '0', max: '100', step: '25' }, { name: 'bio', tag: 'textarea', most: 30 }, { least: 40 }, { pattern: '[A-Z]{3}-\\d{4}' }, { name: 'phone', pattern: '\\+?\\d{10,15}' }, { type: 'date', min: '2020-01-01', max: '2020-01-31' }, { type: 'email', most: 12 }, { name: 'otp', most: 6 }, { type: 'number', max: '-5' }, { type: 'time', min: '09:00', max: '09:30' }, { type: 'number', name: 'age', min: '18' }]);
    const v = (i: number) => a(i).value!;
    assert.ok(Number(v(0)) >= 3 && Number(v(0)) <= 9 && Number(v(0)) % 0.5 === 0, v(0));
    assert.ok([0, 25, 50, 75, 100].includes(Number(v(1))), v(1));
    assert.ok(v(2).length <= 30 && v(3).length >= 40);
    assert.match(v(4), /^[A-Z]{3}-\d{4}$/);
    assert.match(v(5), /^\+?\d{10,15}$/);
    assert.match(v(6), /^2020-01-\d\d$/);
    assert.ok(v(7).length <= 12 && /^\w+@\w+\.com$/.test(v(7)), v(7));
    assert.match(v(8), /^\d{6}$/);
    assert.ok(Number(v(9)) <= -5, v(9));
    assert.ok(v(10) >= '09:00' && v(10) <= '09:30', v(10));
    assert.ok(Number(v(11)) >= 18 && Number(v(11)) < 70, v(11));
  }
});
test('choices, dates, cards and files', () => {
  const opt = (...all: string[]) => all.map((x) => ({ value: x === '' ? '' : x.toLowerCase().slice(0, 2), text: x || 'Select one' }));
  const a = fill([{ tag: 'select', name: 'country', options: opt('', 'France', 'Nigeria', 'Ghana') }, { type: 'radio', name: 'plan', options: [{ value: 'a', text: '' }] }, { type: 'radio', name: 'plan', options: [{ value: 'b', text: '' }] }, { type: 'checkbox', label: 'I agree to the terms' }, { type: 'date', name: 'dob' }, { type: 'date', name: 'end_date' }, { name: 'card_number' }, { auto: 'cc-exp' }, { type: 'file', accept: '.pdf' }, { type: 'file', accept: 'video/*' }, { tag: 'select', options: opt('') }, { auto: 'cc-csc' }, { type: 'month' }, { type: 'week' }, { type: 'datetime-local' }, { type: 'color' }, { name: 'bvn' }]);
  assert.deepEqual(a(0).chosen, ['ni']);
  assert.equal([a(1), a(2)].filter((x) => x?.checked).length, 1);
  assert.equal(a(3).checked, true);
  assert.ok(new Date(a(4).value!).getFullYear() < new Date().getFullYear() - 17 && new Date(a(5).value!).getTime() > Date.now());
  assert.equal(a(6).value, '4242424242424242');
  assert.match(a(7).value!, /^12\/\d\d$/);
  assert.equal(a(8).file!.kind, 'pdf');
  assert.equal(a(9), undefined);
  assert.equal(a(10), undefined);
  assert.equal(a(11).value, '123');
  assert.match([a(12), a(13), a(14), a(15), a(16)].map((x) => x.value).join(' '), /^\d{4}-\d\d \d{4}-W\d\d \d{4}-\d\d-\d\dT\d\d:\d\d #[0-9a-f]{6} \d{11}$/);
});
test('what a page sends is read with care, and its own sites are known', () => {
  assert.equal(readFields([{ i: 0, tag: 'script' }, null, { i: 'x', tag: 'input' }, { i: 1, tag: 'input', least: 1e9, name: 5 }]).length, 1);
  assert.equal(readFields('x').length, 0);
  for (const h of ['localhost', 'app.localhost', '127.0.0.1', 'shop.test', 'a.b.test', '[::1]']) assert.ok(isOwnSite(h), h);
  for (const h of ['test', 'example.com', 'test.com', 'localhost.com', 'mytest', '192.168.1.4']) assert.ok(!isOwnSite(h), h);
});
