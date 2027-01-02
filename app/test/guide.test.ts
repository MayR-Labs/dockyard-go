import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timerFrom } from '../src/shared/count.ts';
import { askedOf, type OwnEngine } from '../src/shared/engines.ts';
import { guideFor, helpFrom } from '../src/shared/guide.ts';
import { quickFrom } from '../src/shared/quick.ts';
import { remindFrom } from '../src/shared/remind.ts';
import { goalOf } from '../src/shared/tabs.ts';

const now = new Date(2027, 0, 6, 10, 15);
const own: OwnEngine = { id: 'own-abcdefgh', name: 'YouTube', word: 'yt', url: 'https://www.youtube.com/results?search_query=%s' };

test('each example of the help does what the help says', () => {
  for (const p of guideFor([], [own])) for (const x of p.all) {
    const quick = quickFrom(x.say, now);
    const asked = askedOf(x.say, [own]);
    if (x.is === 'engine') assert.ok(asked, x.say);
    else if (x.is === 'timer') { assert.ok(timerFrom(x.say), x.say); assert.equal(quick, null, x.say); }
    else if (x.is === 'remind') { assert.ok(remindFrom(x.say, now), x.say); assert.equal(quick, null, x.say); assert.equal(timerFrom(x.say), null, x.say); }
    else if (x.is === 'page') assert.match(goalOf(x.say, 'google') ?? '', /^https:\/\/example\.org/);
    else if (x.is === 'words') assert.deepEqual([quick, asked, timerFrom(x.say), remindFrom(x.say, now)], [null, null, null, null], x.say);
    else assert.equal(quick?.is, x.is, x.say);
  }
});
test('it leaves out what was put away, and has the engines of one’s own', () => {
  const says = (...a: Parameters<typeof guideFor>) => guideFor(...a).flatMap((p) => p.all.map((x) => x.say));
  assert.ok(says([], [own]).includes('@yt '));
  assert.ok(!says(['calc', 'convert'], []).includes('15% of 240'));
  assert.ok(!guideFor(['calc', 'convert'], []).some((p) => p.name === 'Work something out'), 'nor a heading with nothing under it');
  assert.ok(!says(['tabs'], [own]).some((x) => x.startsWith('@')));
});
test('help is a word of its own, in any case', () => {
  assert.deepEqual(['help', 'HELP', ' Help ', '?', 'help alarms', 'Help with money'].map(helpFrom), ['', '', '', '', 'alarms', 'money']);
  assert.deepEqual(['helpful', 'helpdesk', 'call for help', 'what?', ''].map(helpFrom), [null, null, null, null, null]);
});
