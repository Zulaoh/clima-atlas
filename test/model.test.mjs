import test from 'node:test';
import assert from 'node:assert/strict';
import { cities, comfort, forecast, rating, bestHour } from '../src/model.mjs';
test('comfort rewards ideal conditions and bounds scores', () => {
  assert.equal(comfort(23, 0, 0), 100);
  assert.equal(comfort(100, 100, 100), 0);
  assert.ok(comfort(23, 10, 10) > comfort(23, 50, 10));
  assert.throws(() => comfort(NaN, 0, 0), TypeError);
  assert.throws(() => comfort(20, 0, 0, 'invalid'), TypeError);
});
test('forecast spans seven dates and provides hourly scores', () => {
  const days = forecast(cities[0].id, 'caminhada', new Date(2026, 11, 29, 10));
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2026-12-29');
  assert.equal(days[3].date, '2027-01-01');
  assert.equal(new Set(days.map(d => d.date)).size, 7);
  for (const d of days) {
    assert.equal(d.hours.length, 6);
    assert.ok(d.score >= 0 && d.score <= 100);
    assert.equal(bestHour(d).score, Math.max(...d.hours.map(h => h.score)));
  }
});
test('activity changes comfort and invalid inputs fail clearly', () => {
  assert.notEqual(comfort(26, 20, 12, 'ciclismo'), comfort(26, 20, 12, 'piquenique'));
  assert.throws(() => forecast('unknown'), RangeError);
  assert.throws(() => forecast(cities[0].id, 'invalid'), RangeError);
  assert.throws(() => forecast(cities[0].id, 'caminhada', new Date(NaN)), RangeError);
  assert.equal(bestHour(null), null);
  assert.deepEqual([90, 70, 50, 20].map(rating), ['Excelente','Favorável','Moderado','Desfavorável']);
});


