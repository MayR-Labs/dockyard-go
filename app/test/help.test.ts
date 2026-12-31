import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ASKED, FEATURES, finds, FIRST_KEYS, HOWTOS } from '../src/shared/help.ts';
import { KEYS } from '../src/shared/keys.ts';
import { TOOLS } from '../src/shared/model.ts';

test('the page about Dockyard speaks only of what is there', () => {
  const art = readFileSync(new URL('../src/ui/art.tsx', import.meta.url), 'utf8');
  for (const f of FEATURES.flatMap((x) => x[2])) {
    assert.ok(f.art ? new RegExp(`^  ${f.art}: `, 'm').test(art) : new RegExp(`[ {]${f.sign}: '`).test(art), `a drawing for ${f.name}`);
    if (f.tool) assert.ok(f.tool in TOOLS, f.name);
  }
  for (const tool of Object.keys(TOOLS)) assert.ok(['print', 'typing'].includes(tool) || FEATURES.some((x) => x[2].some((f) => f.tool === tool)), `${tool} is told of`);
  for (const [, k] of HOWTOS.flatMap((h) => [...h.steps.join(' ').matchAll(/\{(\w+)\}/g)])) assert.ok(k! in KEYS, k);
  for (const k of FIRST_KEYS) assert.ok(k in KEYS, k);
  for (const all of [HOWTOS, ASKED]) assert.equal(new Set(all.map((x) => x.q)).size, all.length);
});
test('a question is found by its words, in any order', () => {
  assert.ok(finds('GOOGLE sign', 'Can I sign in to Google?'));
  assert.ok(finds('', 'anything') && !finds('tea', 'Can I sign in to Google?'));
});
