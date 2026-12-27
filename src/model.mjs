// Synthetic, deterministic data for a reproducible product demo.
export const cities = [
  { id: 'sao-paulo', name: 'São Paulo', region: 'SP', base: 25, rain: 22 },
  { id: 'rio', name: 'Rio de Janeiro', region: 'RJ', base: 30, rain: 15 },
  { id: 'curitiba', name: 'Curitiba', region: 'PR', base: 21, rain: 32 },
  { id: 'florianopolis', name: 'Florianópolis', region: 'SC', base: 26, rain: 25 }
];
export const presets = {
  caminhada: { label: 'Caminhada', ideal: 23, rainWeight: 0.8 },  corrida: { label: 'Corrida / treino', ideal: 19, rainWeight: 1.4 },
  ciclismo: { label: 'Ciclismo', ideal: 21, rainWeight: 1.2 },
  piquenique: { label: 'Piquenique', ideal: 26, rainWeight: 1 }
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export function comfort(temp, rain, wind, activity = 'caminhada') {
  if (![temp, rain, wind].every(Number.isFinite) || !Object.hasOwn(presets, activity)) throw new TypeError('Parâmetros inválidos');
  const p = presets[activity];
  return Math.round(clamp(100 - Math.abs(temp - p.ideal) * 3 - rain * p.rainWeight * .55 - Math.max(0, wind - 12) * 1.2, 0, 100));
}
export function forecast(cityId, activity = 'caminhada', start = new Date()) {
  const city = cities.find(c => c.id === cityId);
  if (!city || !Object.hasOwn(presets, activity) || !Number.isFinite(start.getTime())) throw new RangeError('Cidade, atividade ou data inválida');
  const offsets = [0, 2, -1, 1, -2, 0, 2];
  return offsets.map((offset, i) => {
    const date = new Date(start);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + i);
    const temp = city.base + offset;
    const rain = clamp(city.rain + [0, 18, -12, 8, 30, -8, 4][i], 0, 100);
    const wind = [12, 16, 9, 13, 19, 11, 14][i];
    const hours = [8, 10, 12, 14, 16, 18].map((hour, j) => {
      const temperature = temp + [-4, -2, 0, 1, 0, -3][j];
      const precipitation = clamp(rain + [-5, 0, 5, 8, 2, -3][j], 0, 100);
      return { hour, temp: temperature, rain: precipitation, score: comfort(temperature, precipitation, wind, activity) };
    });
    return { date: [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-'), temp, rain, wind, score: comfort(temp, rain, wind, activity), hours };
  });
}
export function rating(score) {
  return score >= 80 ? 'Excelente' : score >= 65 ? 'Favorável' : score >= 45 ? 'Moderado' : 'Desfavorável';
}
export function bestHour(day) {
  if (!day?.hours?.length) return null;
  return day.hours.reduce((best, hour) => hour.score > best.score ? hour : best);
}


