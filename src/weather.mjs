import { comfort, presets } from './model.mjs';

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
  const score = comfort(hour.temp, hour.rain, hour.wind, activity);
  return { ...hour, score, reasons, eligible:reasons.length === 0 };
}
export function normalizeForecast(data) {
  const h = data?.hourly;
  if (!h || !Array.isArray(h.time) || !h.time.length) throw new Error('Previsão incompleta.');
  const arrays = ['temperature_2m','precipitation_probability','wind_speed_10m','weather_code'];
  if (arrays.some(k => !Array.isArray(h[k]) || h[k].length !== h.time.length)) throw new Error('Previsão incompleta.');
  const hours = h.time.map((time,i) => ({
    time, temp:h.temperature_2m[i], rain:h.precipitation_probability[i], wind:h.wind_speed_10m[i], code:h.weather_code[i]
  })).filter(h => typeof h.time === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(h.time) && [h.temp,h.rain,h.wind,h.code].every(Number.isFinite));
  if (!hours.length) throw new Error('Previsão sem horários válidos.');
  return { hours, now:typeof data.current?.time === 'string' ? data.current.time : hours[0].time, timezone:data.timezone || '' };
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
async function request(url, fetcher = fetch) {
  const response = await fetcher(url, { signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Serviço indisponível. Tente novamente.');
  return response.json();
}
export async function getForecast(location, fetcher = fetch) {
  const params = new URLSearchParams({
    latitude:String(location.latitude), longitude:String(location.longitude),
    hourly:'temperature_2m,precipitation_probability,wind_speed_10m,weather_code',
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
