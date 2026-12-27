import test from 'node:test';
import assert from 'node:assert/strict';
import { explainWindow, localNow, mainObstacle, normalizeForecast, rankWindows } from '../src/weather.mjs';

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

test('com luz do dia, a madrugada nunca é recomendada', () => {
  const hours = [3,4,9,10].map(h=>hour(h, h < 6 ? { day:false, rain:0 } : { day:true, rain:20 }));
  assert.equal(rankWindows(hours, 'caminhada', limits, 2)[0].start, hour(3).time);
  assert.equal(rankWindows(hours, 'caminhada', { ...limits, daylight:true }, 2)[0].start, hour(9).time);
});

test('is_day vem da API e, sem ele, das 6h às 18h', () => {
  const hourly = { time:['2026-12-25T05:00','2026-12-25T12:00'], temperature_2m:[20,20], precipitation_probability:[0,0], wind_speed_10m:[5,5], weather_code:[0,0] };
  assert.deepEqual(normalizeForecast({ hourly }).hours.map(h=>h.day), [false,true]);
  assert.deepEqual(normalizeForecast({ hourly:{ ...hourly, is_day:[1,0] } }).hours.map(h=>h.day), [true,false]);
});

test('a explicação soma o que falta para 100', () => {
  const [window] = rankWindows([hour(9,{temp:20,rain:10,wind:17}),hour(10,{temp:20,rain:10,wind:17})], 'caminhada', limits, 2);
  const parts = explainWindow(window, 'caminhada');
  assert.deepEqual(parts.map(p=>p.lost), [9,4,6]);
  assert.equal(parts[2].value, '17 km/h');
  assert.ok(Math.abs(100 - window.score - 19) <= 1);
});

test('sem janela, a frase aponta o obstáculo mais frequente', () => {
  const day = [9,10,11].map(h=>hour(h,{ day:true, rain:80, wind:h === 9 ? 40 : 10 }));
  assert.equal(mainObstacle(day, 'caminhada', limits, 2), 'Chuva acima do limite em 3 de 3 horas.');
  assert.match(mainObstacle([hour(22,{day:false})], 'caminhada', { ...limits, daylight:true }, 2), /já passaram/);
  assert.match(mainObstacle([hour(9)], 'caminhada', limits, 2), /Não restam 2 horas/);
});

test('hora local respeita o fuso da cidade', () => {
  assert.equal(localNow('America/Sao_Paulo', new Date('2026-12-26T01:30:00Z')), '2026-12-25T22:00');
});
