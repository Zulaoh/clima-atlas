import test from 'node:test';
import assert from 'node:assert/strict';
import { bestDeparture, describeAlerts, planDepartures, validPlan } from '../src/delivery.mjs';

const limits = { maxRain: 30, maxWind: 25 };
const plan = { trip: 4, load: 1, unload: 2, from: 8, to: 18 };
/** Dois dias de tempo bom; `changes` altera horas pelo horário local. */
const city = (offset, changes = {}, now = '2026-12-25T00:00') => ({
  now, offset, hours: Array.from({ length: 48 }, (_, i) => {
    const time = new Date(Date.parse('2026-12-25T00:00Z') + i * 3600000).toISOString().slice(0, 16);
    return { time, temp: 25, rain: 0, wind: 10, code: 1, ...changes[time] };
  }),
});
const BR = -3 * 3600;

test('só oferece saídas cuja descarga cabe no horário de recebimento', () => {
  const options = planDepartures(city(BR), city(BR), plan, limits).filter(o => o.departure < '2026-12-26');
  assert.equal(options[0].departure, '2026-12-25T04:00');
  assert.deepEqual([options[0].loading, options[0].arrival, options[0].finish], ['2026-12-25T03:00', '2026-12-25T08:00', '2026-12-25T10:00']);
  assert.equal(options.at(-1).departure, '2026-12-25T12:00');
});

test('cada cidade usa o próprio fuso', () => {
  // São Paulo (UTC-3) para Manaus (UTC-4): 4 horas de viagem saindo às 9h chegam às 12h locais.
  const option = planDepartures(city(BR), city(-4 * 3600), plan, limits).find(o => o.departure === '2026-12-25T09:00');
  assert.equal(option.arrival, '2026-12-25T12:00');
  assert.deepEqual(option.destination.map(h => h.time.slice(11)), ['12:00', '13:00']);
});

test('chuva na descarga gera alerta com hora e valor, e a melhor saída desvia dela', () => {
  const rainy = Object.fromEntries(['08', '09', '10', '11'].map(h => [`2026-12-25T${h}:00`, { rain: 80 }]));
  const options = planDepartures(city(BR), city(BR, rainy), plan, limits);
  const early = options.find(o => o.departure === '2026-12-25T04:00');
  assert.equal(early.alertHours, 2);
  assert.deepEqual(describeAlerts(early.destination), ['Chuva acima do limite: 08h (80%), 09h (80%).']);
  assert.deepEqual(describeAlerts(early.origin), []);
  assert.equal(bestDeparture(options).departure, '2026-12-25T08:00');
});

test('chuva na carga, na origem, também conta', () => {
  const [option] = planDepartures(city(BR, { '2026-12-25T03:00': { code: 95 } }), city(BR), plan, limits);
  assert.deepEqual(describeAlerts(option.origin), ['Possibilidade de trovoadas: 03h.']);
});

test('não oferece carga no passado nem inventa horas fora da previsão', () => {
  const options = planDepartures(city(BR, {}, '2026-12-25T10:20'), city(BR), plan, limits);
  assert.equal(options[0].departure, '2026-12-25T11:00');
  assert.deepEqual(planDepartures(city(BR), city(BR), { ...plan, trip: 72 }, limits), []);
  assert.equal(bestDeparture([]), null);
});

test('viagem com meia hora cobre todas as horas tocadas pela descarga', () => {
  const option = planDepartures(city(BR), city(BR), { ...plan, trip: 4.5 }, limits).find(o => o.departure === '2026-12-25T06:00');
  assert.equal(option.arrival, '2026-12-25T10:30');
  assert.deepEqual(option.destination.map(h => h.time.slice(11, 13)), ['10', '11', '12']);
});

test('recusa plano impossível e previsão sem fuso', () => {
  for (const wrong of [{ trip: 0 }, { trip: NaN }, { from: 17 }, { load: 0 }, { to: 25 }]) assert.equal(validPlan({ ...plan, ...wrong }), false);
  assert.throws(() => planDepartures(city(undefined), city(BR), plan, limits), TypeError);
});
