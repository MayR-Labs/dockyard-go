import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FiltersEngine } from '@ghostery/adblocker';
import { open } from '../src/main/adengine.ts';
import { firstState, readState } from '../src/shared/model.ts';

const e = open(FiltersEngine.parse(`! A list
||ads.example^$third-party
||track.example^
/banner/*$image
@@||shop.example/banner/ours.png
##.ad-box
news.example##.promo
##a[href^="https://ads.example/"]
news.example##+js(set-constant, x, 1)
`, { enableHtmlFiltering: false, loadCSPFilters: false, loadExtendedSelectors: false }).serialize());
test('ads are stopped, and the rest isn’t', () => {
  const from = 'https://news.example/story';
  assert.equal(e.stops('https://ads.example/a.js', from, 'script'), true);
  assert.equal(e.stops('https://ads.example/a.js', 'https://ads.example/', 'script'), false, 'at home it is no ad');
  assert.equal(e.stops('https://track.example/x', from, 'xhr'), true);
  assert.equal(e.stops('wss://track.example/x', from, 'webSocket'), true);
  assert.equal(e.stops('https://news.example/banner/1.png', from, 'image'), true);
  assert.equal(e.stops('https://news.example/banner/1.png', from, 'stylesheet'), false);
  assert.equal(e.stops('https://shop.example/banner/ours.png', from, 'image'), false);
  assert.equal(e.stops('https://news.example/app.js', from, 'script'), false);
});
test('holes are hidden, by what is on the page', () => {
  assert.match(e.hides('https://news.example/', null), /\.promo/);
  assert.doesNotMatch(e.hides('https://other.example/', null), /\.promo/);
  const parts = e.hides('https://other.example/', { classes: ['ad-box', 'text'], ids: [], hrefs: ['https://ads.example/1'] });
  assert.match(parts, /\.ad-box/);
  assert.doesNotMatch(e.hides('https://other.example/', { classes: ['text'], ids: [], hrefs: [] }), /\.ad-box/);
});
test('it is off until somebody turns it on', () => {
  assert.deepEqual(firstState().ads, { on: false, trackers: true, except: [] });
  assert.deepEqual(readState({ ...firstState(), ads: { on: 'yes', except: ['appapp01', '../x', 5, 'appapp01'] } }).ads, { on: false, trackers: true, except: ['appapp01'] });
});
