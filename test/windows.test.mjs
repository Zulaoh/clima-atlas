import test from 'node:test';
import assert from 'node:assert/strict';
import { rankWindows } from '../src/weather.mjs';

const limits = { minTemp:15, maxTemp:32, maxRain:30, maxWind:25 };
const hour = (h, overrides={}) => ({
  time:'2026-12-25T'+String(h).padStart(2,'0')+':00',
  temp:23, rain:0, wind:10, code:0, ...overrides
});

test('ranks complete windows and returns non-overlapping alternatives', () => {
  const windows = rankWindows([0,1,2,3,4,5].map(h=>hour(h)), 'caminhada', limits, 2);
  assert.equal(windows.length, 3);
  assert.equal(windows[0].start, '2026-12-25T00:00');
  assert.equal(windows[0].end, '2026-12-25T02:00');
  assert.equal(windows[0].score, 100);
  assert.equal(windows[1].start, windows[0].end);
});

test('rejects gaps, storms, and windows crossing a day boundary', () => {
  assert.deepEqual(rankWindows([hour(1),hour(3)], 'caminhada', limits, 2), []);
  assert.deepEqual(rankWindows([hour(1),hour(2,{code:95})], 'caminhada', limits, 2), []);
  assert.deepEqual(rankWindows([hour(23), {...hour(0),time:'2026-12-26T00:00'}], 'caminhada', limits, 2), []);
  assert.throws(()=>rankWindows([], 'caminhada', limits, 0), RangeError);
});

test('prefers the higher-scoring eligible window', () => {
  const windows = rankWindows([hour(8,{rain:25}),hour(9,{rain:25}),hour(10),hour(11)], 'caminhada', limits, 2);
  assert.equal(windows[0].start, hour(10).time);
});
