// Planejamento de entrega: compara o tempo na carga, na origem, com o tempo na descarga, no destino.
// O tempo de viagem vem da pessoa. Não há dados de trânsito, rota ou estrada aqui.
const HOUR = 3600000;
/** Horário local da cidade (sem fuso) para instante UTC, e a volta. */
const toUtc = (time, offset) => Date.parse(time + 'Z') - offset * 1000;
const toLocal = (instant, offset) => new Date(instant + offset * 1000).toISOString().slice(0, 16);

/** Limites de chuva e vento passados em uma hora. É aviso para planejar, não previsão de atraso. */
export function hourAlerts(hour, limits) {
  const alerts = [];
  if (hour.rain > limits.maxRain) alerts.push('Chuva acima do limite');
  if (hour.wind > limits.maxWind) alerts.push('Vento acima do limite');
  if (hour.code >= 95) alerts.push('Possibilidade de trovoadas');
  return alerts;
}

/** Previsão das horas cheias tocadas pelo intervalo. Devolve null se faltar alguma. */
function hoursBetween(forecast, from, to, limits) {
  const byTime = forecast.byTime ??= new Map(forecast.hours.map(h => [h.time, h]));
  const found = [];
  for (let at = Math.floor((from + forecast.offset * 1000) / HOUR) * HOUR - forecast.offset * 1000; at < to; at += HOUR) {
    const hour = byTime.get(toLocal(at, forecast.offset));
    if (!hour) return null;
    found.push({ ...hour, alerts: hourAlerts(hour, limits) });
  }
  return found;
}

export function validPlan(plan) {
  const { trip, load, unload, from, to } = plan ?? {};
  return [trip, load, unload, from, to].every(Number.isFinite) && trip >= 0.5 && trip <= 96 && load >= 1 && load <= 6 && unload >= 1 && unload <= 6
    && from >= 0 && to <= 24 && from + unload <= to;
}

/**
 * Todas as saídas em hora cheia cuja descarga cabe no horário de recebimento do destino.
 * Cada cidade usa o próprio fuso. A lista vem em ordem de horário.
 */
export function planDepartures(origin, destination, plan, limits) {
  if (!validPlan(plan)) throw new RangeError('Plano de entrega inválido.');
  if (![origin, destination].every(f => Number.isFinite(f?.offset))) throw new TypeError('A previsão não informa o fuso da cidade.');
  const now = toUtc(origin.now.slice(0, 13) + ':00', origin.offset);
  const options = [];
  for (const { time } of origin.hours) {
    const departure = toUtc(time, origin.offset);
    const loading = departure - plan.load * HOUR;
    if (loading < now) continue;
    const arrival = departure + plan.trip * HOUR;
    const finish = arrival + plan.unload * HOUR;
    const local = toLocal(arrival, destination.offset);
    const minutes = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
    if (minutes < plan.from * 60 || minutes + plan.unload * 60 > plan.to * 60) continue;
    const atOrigin = hoursBetween(origin, loading, departure, limits);
    const atDestination = hoursBetween(destination, arrival, finish, limits);
    if (!atOrigin || !atDestination) continue;
    const all = [...atOrigin, ...atDestination];
    options.push({
      departure: time, loading: toLocal(loading, origin.offset), arrival: local, finish: toLocal(finish, destination.offset),
      origin: atOrigin, destination: atDestination,
      alertHours: all.filter(h => h.alerts.length).length, peakRain: Math.max(...all.map(h => h.rain)),
    });
  }
  return options;
}

/** A primeira saída sem alerta. Se todas têm, a que tem menos horas com alerta e, no empate, o menor pico de chuva. */
export function bestDeparture(options) {
  return [...options].sort((a, b) => a.alertHours - b.alertHours || (a.alertHours && a.peakRain - b.peakRain) || a.departure.localeCompare(b.departure))[0] ?? null;
}

/** Uma frase por tipo de alerta, com as horas e os valores que o causaram. */
export function describeAlerts(hours) {
  const value = { 'Chuva acima do limite': h => ` (${Math.round(h.rain)}%)`, 'Vento acima do limite': h => ` (${Math.round(h.wind)} km/h)` };
  return [...new Set(hours.flatMap(h => h.alerts))].map(alert =>
    `${alert}: ${hours.filter(h => h.alerts.includes(alert)).map(h => `${h.time.slice(11, 13)}h${value[alert]?.(h) ?? ''}`).join(', ')}.`);
}
