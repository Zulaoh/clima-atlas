import { comfort, penalties, presets } from './model.mjs';

export const locations = [
  { id:'sao-paulo', name:'São Paulo', region:'SP', country:'Brasil', latitude:-23.55, longitude:-46.63 },
  { id:'rio', name:'Rio de Janeiro', region:'RJ', country:'Brasil', latitude:-22.91, longitude:-43.17 },
  { id:'curitiba', name:'Curitiba', region:'PR', country:'Brasil', latitude:-25.43, longitude:-49.27 },
  { id:'florianopolis', name:'Florianópolis', region:'SC', country:'Brasil', latitude:-27.60, longitude:-48.55 }
];
export function weatherLabel(code) {
  if (code === 0) return 'Céu limpo';
  if ([1,2].includes(code)) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if ([45,48].includes(code)) return 'Neblina';
  if (code >= 95) return 'Trovoadas';
  if ([71,73,75,77,85,86].includes(code)) return 'Neve';
  if (code >= 51) return 'Chuva';
  return 'Condições variadas';
}
export function evaluateHour(hour, activity, limits) {
  if (!Object.hasOwn(presets, activity)) throw new RangeError('Atividade inválida');
  const reasons = [];
  if (hour.temp < limits.minTemp || hour.temp > limits.maxTemp) reasons.push('Temperatura fora da faixa');
  if (hour.rain > limits.maxRain) reasons.push('Chuva acima do limite');
  if (hour.wind > limits.maxWind) reasons.push('Vento acima do limite');
  if (hour.code >= 95) reasons.push('Possibilidade de trovoadas');
  if (limits.daylight && hour.day === false) reasons.push('Sem luz do dia');
  const score = comfort(hour.temp, hour.rain, hour.wind, activity);
  return { ...hour, score, reasons, eligible:reasons.length === 0 };
}
export function normalizeForecast(data) {
  const h = data?.hourly;
  if (!h || !Array.isArray(h.time) || !h.time.length) throw new Error('Previsão incompleta.');
  const arrays = ['temperature_2m','precipitation_probability','wind_speed_10m','weather_code'];
  if (arrays.some(k => !Array.isArray(h[k]) || h[k].length !== h.time.length)) throw new Error('Previsão incompleta.');
  const hours = h.time.map((time,i) => ({
    time, temp:h.temperature_2m[i], rain:h.precipitation_probability[i], wind:h.wind_speed_10m[i], code:h.weather_code[i],
    day:Array.isArray(h.is_day) ? h.is_day[i] === 1 : Number(String(time).slice(11,13)) >= 6 && Number(String(time).slice(11,13)) < 18
  })).filter(h => typeof h.time === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(h.time) && [h.temp,h.rain,h.wind,h.code].every(Number.isFinite));
  if (!hours.length) throw new Error('Previsão sem horários válidos.');
  return { hours, now:typeof data.current?.time === 'string' ? data.current.time : hours[0].time, timezone:data.timezone || '', offset:data.utc_offset_seconds };
}
export function groupDays(hours, now) {
  const days = new Map();
  for (const hour of hours) {
    const date = hour.time.slice(0,10);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(hour);
  }
  return [...days].slice(0,7).map(([date, hours]) => ({ date, hours, upcoming:hours.filter(h=>h.time >= now.slice(0,13)+':00') }));
}

// Rank complete, consecutive windows within one day. Return distinct options.
export function rankWindows(hours, activity, limits, duration = 2, count = 3) {
  if (!Number.isInteger(duration) || duration < 1 || duration > 6 || !Number.isInteger(count) || count < 1) {
    throw new RangeError('Duração ou quantidade inválida.');
  }
  const candidates = [];
  for (let i = 0; i + duration <= hours.length; i++) {
    const segment = hours.slice(i, i + duration);
    const start = Date.parse(segment[0].time + 'Z');
    if (!Number.isFinite(start) || segment.some((h, j) =>
      Date.parse(h.time + 'Z') !== start + j * 3600000 || h.time.slice(0, 10) !== segment[0].time.slice(0, 10))) continue;
    const evaluated = segment.map(h => evaluateHour(h, activity, limits));
    if (evaluated.some(h => !h.eligible)) continue;
    candidates.push({ start:segment[0].time, end:new Date(start + duration * 3600000).toISOString().slice(0,16),
      score:Math.round(evaluated.reduce((sum, h) => sum + h.score, 0) / duration), hours:evaluated });
  }
  candidates.sort((a,b) => b.score - a.score || a.start.localeCompare(b.start));
  const chosen = [];
  for (const candidate of candidates) {
    if (chosen.some(other => candidate.start < other.end && candidate.end > other.start)) continue;
    chosen.push(candidate);
    if (chosen.length === count) break;
  }
  return chosen;
}
const range = (values, unit) => {
  const [min, max] = [Math.round(Math.min(...values)), Math.round(Math.max(...values))];
  return min === max ? min + unit : min + ' a ' + max + unit;
};
/** O que pesou na nota de uma janela: faixa de valores e pontos perdidos por condição. */
export function explainWindow(window, activity) {
  const lost = window.hours.map(h => penalties(h.temp, h.rain, h.wind, activity));
  const mean = key => Math.round(lost.reduce((sum, l) => sum + l[key], 0) / lost.length);
  const values = key => window.hours.map(h => h[key]);
  return [
    { label:'Temperatura', value:range(values('temp'), '°'), lost:mean('temp') },
    { label:'Chuva', value:range(values('rain'), '%'), lost:mean('rain') },
    { label:'Vento', value:range(values('wind'), ' km/h'), lost:mean('wind') }
  ];
}
/** Uma frase com o motivo mais frequente para não haver janela. */
export function mainObstacle(hours, activity, limits, duration) {
  const counts = new Map();
  const useful = limits.daylight ? hours.filter(h => h.day !== false) : hours;
  if (!useful.length) return 'As horas com luz do dia já passaram.';
  for (const hour of useful) for (const reason of evaluateHour(hour, activity, limits).reasons) counts.set(reason, (counts.get(reason) || 0) + 1);
  const [top] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!top) return 'Não restam ' + duration + ' horas seguidas neste período.';
  const light = limits.daylight ? ' com luz do dia' : '';
  return useful.length === 1 ? top[0] + ' na única hora' + light + ' que resta.' : top[0] + ' em ' + top[1] + ' de ' + useful.length + ' horas' + light + '.';
}
/** Hora atual no fuso da cidade, no formato da previsão. */
export function localNow(timezone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone:timezone || undefined, dateStyle:'short', timeStyle:'short' }).format(date);
  return parts.replace(' ', 'T').slice(0, 13) + ':00';
}
async function request(url, fetcher = fetch) {
  const response = await fetcher(url, { signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Serviço indisponível. Tente novamente.');
  return response.json();
}
export async function getForecast(location, fetcher = fetch) {
  const params = new URLSearchParams({
    latitude:String(location.latitude), longitude:String(location.longitude),
    hourly:'temperature_2m,precipitation_probability,wind_speed_10m,weather_code,is_day',
    current:'temperature_2m', timezone:'auto', forecast_days:'7'
  });
  return normalizeForecast(await request('https://api.open-meteo.com/v1/forecast?'+params, fetcher));
}
export async function searchLocations(query, fetcher = fetch) {
  if (query.trim().length < 2) return [];
  const params = new URLSearchParams({name:query.trim(),count:'8',language:'pt',format:'json'});
  const data = await request('https://geocoding-api.open-meteo.com/v1/search?'+params, fetcher);
  return (data.results || []).filter(c => Number.isFinite(c.latitude) && Number.isFinite(c.longitude)).map(c => ({
    id:String(c.id), name:c.name, region:c.admin1 || '', country:c.country || '', latitude:c.latitude, longitude:c.longitude
  }));
}
