import { icon } from './src/icons.mjs';
import { presets, forecast } from './src/model.mjs';
import { locations, getForecast, searchLocations, groupDays, evaluateHour, weatherLabel, rankWindows, explainWindow, mainObstacle, localNow } from './src/weather.mjs';
import { renderBoard, renderCharts } from './views.mjs';
import { createDelivery } from './delivery-view.mjs';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const defaults = { minTemp: 15, maxTemp: 32, maxRain: 30, maxWind: 25 };
const FRESH = 10 * 60_000;

/* Armazenamento: as chaves e os formatos anteriores continuam valendo. */
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
const isPlace = p => p && typeof p.name === 'string' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);
const keyOf = p => `${p.latitude},${p.longitude}`;

const prefs = store.get('atlas-preferences-v1', {});
const savedFavorites = store.get('atlas-v2-favorites', []);
const state = {
  mode: prefs.mode === 'entrega' ? 'entrega' : 'atividade',
  activity: Object.hasOwn(presets, prefs.activity) ? prefs.activity : 'caminhada',
  duration: [1, 2, 3, 4].includes(prefs.duration) ? prefs.duration : 2,
  daylight: prefs.daylight !== false,
  limits: { ...defaults },
  favorites: Array.isArray(savedFavorites) ? savedFavorites.filter(isPlace) : [],
  place: locations[0],
  day: 0,
  window: 0,
  data: null,
  source: '',
};
const lastPlace = store.get('atlas-place-v1', null);
if (isPlace(lastPlace)) state.place = lastPlace;
else if (state.favorites[0]) state.place = state.favorites[0];
if (prefs.limits && validLimits(prefs.limits)) state.limits = pickLimits(prefs.limits);

function pickLimits(l) { return Object.fromEntries(Object.keys(defaults).map(k => [k, l[k]])); }
function validLimits(l) {
  return Object.keys(defaults).every(k => Number.isFinite(l[k])) && l.minTemp >= -40 && l.maxTemp <= 60 && l.minTemp <= l.maxTemp
    && l.maxRain >= 0 && l.maxRain <= 100 && l.maxWind >= 0 && l.maxWind <= 150;
}
const savePrefs = () => store.set('atlas-preferences-v1', { mode: state.mode, activity: state.activity, duration: state.duration, daylight: state.daylight, limits: state.limits });
const criteria = () => ({ ...state.limits, daylight: state.daylight });

/* Textos */
const dateText = (date, options) => new Intl.DateTimeFormat('pt-BR', options).format(new Date(`${date}T12:00:00`));
const hm = time => time.slice(11, 16);
const span = w => `${hm(w.start)} às ${hm(w.end) === '00:00' ? '24:00' : hm(w.end)}`;
const hoursText = n => (n === 1 ? '1 hora' : `${n} horas`);
function dayName(days, i, today) {
  if (days[i].date === today) return 'Hoje';
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return days[i].date === tomorrow.toISOString().slice(0, 10) ? 'Amanhã' : dateText(days[i].date, { weekday: 'long' });
}

/* Previsão: rede, depois a última resposta salva, depois a simulação das cidades iniciais. */
async function readForecast(place, force = false) {
  const key = keyOf(place);
  const cached = store.get('atlas-forecasts-v1', {})[key];
  // Previsões salvas antes do modo entrega não têm o fuso: busca de novo.
  if (!force && cached && Number.isFinite(cached.data.offset) && Date.now() - cached.at < FRESH) return { data: cached.data, source: 'live', at: cached.at };
  try {
    const data = await getForecast(place);
    // Lido de novo: a outra cidade pode ter salvado a dela enquanto esta esperava a rede.
    const recent = Object.entries({ ...store.get('atlas-forecasts-v1', {}), [key]: { at: Date.now(), data } }).sort((a, b) => b[1].at - a[1].at).slice(0, 6);
    store.set('atlas-forecasts-v1', Object.fromEntries(recent));
    return { data, source: 'live', at: Date.now() };
  } catch {
    const now = cached && localNow(cached.data.timezone);
    return cached?.data.hours.some(h => h.time >= now) ? { data: { ...cached.data, now }, source: 'saved', at: cached.at } : null;
  }
}
let request = 0;
async function load(force = false) {
  const mine = ++request;
  const { place } = state;
  store.set('atlas-place-v1', place);
  renderPlaces();
  $('answer').setAttribute('aria-busy', 'true');
  $('refresh').disabled = true;
  if (force && state.mode === 'entrega') delivery.open(true);
  const result = await readForecast(place, force);
  if (mine !== request) return;
  const known = locations.some(p => keyOf(p) === keyOf(place));
  const { data, source, at } = result ?? (known ? { data: simulate(place), source: 'demo' } : { data: null, source: 'error' });
  Object.assign(state, { data, source, savedAt: at, day: 0, window: 0, followBest: true });
  $('refresh').disabled = false;
  $('answer').setAttribute('aria-busy', 'false');
  render();
}
function simulate(place) {
  const { id } = locations.find(p => keyOf(p) === keyOf(place));
  const days = forecast(id, state.activity);
  const hours = days.flatMap(d => Array.from({ length: 24 }, (_, h) => ({
    time: `${d.date}T${String(h).padStart(2, '0')}:00`, temp: d.temp + Math.round(4 * Math.sin(((h - 9) * Math.PI) / 12)),
    rain: d.rain, wind: d.wind, code: d.rain > 35 ? 61 : 2, day: h >= 6 && h < 18,
  })));
  return { hours, now: `${days[0].date}T${String(new Date().getHours()).padStart(2, '0')}:00`, timezone: '' };
}

/* Tela */
function render() {
  const outdoor = state.mode === 'atividade';
  document.querySelector('.week').hidden = document.querySelector('.day').hidden = !state.data || !outdoor;
  $('answer').hidden = !outdoor;
  $('route').hidden = $('delivery').hidden = outdoor;
  document.querySelectorAll('.outdoor').forEach(node => { node.hidden = !outdoor; });
  renderNotice();
  if (!outdoor) return delivery.setOrigin({ place: state.place, data: state.data, source: state.source });
  if (!state.data) {
    $('headline').textContent = 'Sem previsão agora';
    $('subline').textContent = `Não foi possível consultar ${state.place.name}. Verifique a conexão e toque em Atualizar.`;
    $('reasons').replaceChildren();
    $('nowTemp').textContent = '--°'; $('nowText').textContent = ''; $('nowVerdict').textContent = '';
    return;
  }
  const limits = criteria();
  const today = state.data.now.slice(0, 10);
  const days = groupDays(state.data.hours.filter(h => h.time >= today), state.data.now).map((day, i, all) => ({
    ...day, name: dayName(all, i, today), short: dateText(day.date, { day: 'numeric', month: 'short' }).replace(' de ', ' ').replace('.', ''),
    scored: day.hours.map(h => ({ ...evaluateHour(h, state.activity, limits), past: h.time < `${state.data.now.slice(0, 13)}:00` })),
    windows: rankWindows(day.upcoming, state.activity, limits, state.duration),
  }));
  const ranked = days.map((day, i) => ({ day, i, best: day.windows[0] })).filter(d => d.best).sort((a, b) => b.best.score - a.best.score || a.i - b.i);
  if (state.followBest) { state.day = ranked[0]?.i ?? 0; state.window = 0; state.followBest = false; }
  state.day = Math.min(state.day, days.length - 1);

  renderAnswer(days, ranked[0], limits);
  renderBoard($('board'), days, state.day, ranked[0]?.i, i => { state.day = i; state.window = 0; render(); $('board').querySelectorAll('button')[i].focus({ preventScroll: true }); });
  renderDay(days[state.day], limits);
}

function renderNotice() {
  const text = {
    demo: 'A Open-Meteo não respondeu. Estes números são uma simulação, não a previsão real.',
    saved: `Sem conexão com a Open-Meteo. Esta é a previsão salva em ${new Date(state.savedAt ?? 0).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`,
  }[state.source] ?? '';
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

const sky = code => (code >= 95 ? 'storm' : code >= 71 && code <= 77 ? 'snow' : code >= 51 ? 'rain' : code <= 1 ? 'sun' : 'cloud');
const skyIcon = { storm: 'cloud-lightning', snow: 'snowflake', rain: 'cloud-rain', sun: 'sun', cloud: 'cloud' };

function renderAnswer(days, best, limits) {
  const activity = presets[state.activity];
  const now = days[0].upcoming[0] ?? days[0].hours.at(-1);
  const judged = evaluateHour(now, state.activity, limits);
  $('answer').dataset.weather = sky(now.code);
  $('nowIcon').innerHTML = icon(skyIcon[sky(now.code)]);
  $('nowTemp').textContent = `${Math.round(now.temp)}°`;
  $('nowText').textContent = `agora, ${weatherLabel(now.code).toLowerCase()}`;
  $('nowVerdict').textContent = judged.eligible ? `Dá para sair já: conforto ${judged.score} de 100.` : `Melhor esperar: ${judged.reasons[0].toLowerCase()}.`;
  if (!best) {
    $('headline').textContent = 'Nenhuma janela nesta semana';
    $('subline').textContent = `${mainObstacle(days.flatMap(d => d.upcoming), state.activity, limits, state.duration)} Tente uma duração menor ou ajuste os limites.`;
    $('reasons').replaceChildren();
    return;
  }
  $('headline').textContent = `${best.day.name}, ${span(best.best)}`;
  $('subline').textContent = `A melhor janela da semana para ${activity.verb} por ${hoursText(state.duration)} em ${state.place.name}.`;
  $('reasons').replaceChildren(...explainWindow(best.best, state.activity).map(({ label, value, lost }) =>
    el('div', {}, el('dt', { textContent: label }), el('dd', {}, el('strong', { textContent: value }), el('span', { textContent: lost ? `tira ${lost} ${lost === 1 ? 'ponto' : 'pontos'}` : 'no ponto ideal' })))),
    el('div', {}, el('dt', { textContent: 'Conforto' }), el('dd', {}, el('strong', { textContent: String(best.best.score) }), el('span', { textContent: 'de 100' }))));
}

function renderDay(day, limits) {
  $('dayTitle').textContent = day.name === 'Hoje' || day.name === 'Amanhã' ? `${day.name}, ${dateText(day.date, { day: 'numeric', month: 'long' })}` : dateText(day.date, { weekday: 'long', day: 'numeric', month: 'long' });
  const selected = day.windows[state.window];
  if (!day.windows.length) {
    const hours = day.upcoming.length ? day.upcoming : day.hours;
    $('windows').replaceChildren(el('li', { className: 'none' }, el('strong', { textContent: 'Nenhuma janela neste dia' }), el('p', { textContent: mainObstacle(hours, state.activity, limits, state.duration) })));
  } else {
    $('windows').replaceChildren(...day.windows.map((w, i) => {
      const button = el('button', { type: 'button' }, el('strong', { textContent: span(w) }), el('span', { textContent: `Conforto ${w.score}` }));
      button.setAttribute('aria-pressed', String(i === state.window));
      button.onclick = () => { state.window = i; renderDay(day, limits); $('windows').querySelectorAll('button')[i].focus({ preventScroll: true }); };
      const item = el('li', {}, button);
      if (i === state.window) item.append(el('p', { textContent: `${explainWindow(w, state.activity).map(r => `${r.label} ${r.value}`).join(', ')}.` }));
      return item;
    }));
  }
  renderCharts($('charts'), $('readout'), day.scored, state.limits, selected);
}

/* Controles */
const delivery = createDelivery({ el, store, isPlace, readForecast, limits: () => state.limits, onChange: () => renderPlaces() });
let picking = 'origin';
document.querySelectorAll('[data-pick]').forEach(button => button.addEventListener('click', () => {
  picking = button.dataset.pick;
  $('placeMenu').setAttribute('aria-label', picking === 'destination' ? 'Escolher cidade de destino' : 'Escolher cidade');
  renderPlaces();
}));
function choice(container, name, options, current, onPick) {
  container.replaceChildren(...options.map(([value, label]) => {
    const input = el('input', { type: 'radio', name, value, checked: value === String(current) });
    input.onchange = () => onPick(value);
    return el('label', {}, input, el('span', { textContent: label }));
  }));
}
const replan = () => { state.followBest = true; savePrefs(); render(); };
choice($('mode'), 'modo', [['atividade', 'Atividade ao ar livre'], ['entrega', 'Entrega entre cidades']], state.mode, value => { state.mode = value; replan(); if (value === 'entrega') delivery.open(); });
choice($('activity'), 'atividade', Object.entries(presets).map(([id, p]) => [id, p.label]), state.activity, value => { state.activity = value; replan(); });
choice($('duration'), 'duracao', [1, 2, 3, 4].map(n => [String(n), `${n} h`]), state.duration, value => { state.duration = Number(value); replan(); });
$('daylight').checked = state.daylight;
$('daylight').onchange = () => { state.daylight = $('daylight').checked; replan(); };

const writeLimits = () => Object.entries(state.limits).forEach(([k, v]) => { $(k).value = v; });
writeLimits();
for (const k of Object.keys(defaults)) $(k).oninput = () => {
  const next = Object.fromEntries(Object.keys(defaults).map(id => [id, $(id).valueAsNumber]));
  const valid = validLimits(next);
  $('limitError').textContent = valid ? '' : 'Use números dentro da faixa, com a mínima menor ou igual à máxima.';
  if (valid) { state.limits = next; replan(); }
};
$('reset').onclick = () => { state.limits = { ...defaults }; writeLimits(); $('limitError').textContent = ''; replan(); };

function placeButton(place) {
  const button = el('button', { type: 'button' }, el('strong', { textContent: place.name }), el('span', { textContent: [place.region, place.country].filter(Boolean).join(', ') }));
  const current = picking === 'destination' ? delivery.destination() : state.place;
  if (current && keyOf(place) === keyOf(current)) button.setAttribute('aria-current', 'true');
  button.onclick = () => { const goal = picking; $('placeMenu').hidePopover(); $('results').replaceChildren(); $('searchMessage').textContent = ''; if (goal === 'destination') return delivery.setDestination(place); state.place = place; load(); };
  return el('li', {}, button);
}
function renderPlaces() {
  $('place').textContent = state.place.name;
  const saved = state.favorites.some(p => keyOf(p) === keyOf(state.place));
  $('favorite').setAttribute('aria-pressed', String(saved));
  $('favorite').setAttribute('aria-label', saved ? `Remover ${state.place.name} dos favoritos` : `Salvar ${state.place.name} nos favoritos`);
  const all = [...state.favorites, ...locations].filter((p, i, list) => list.findIndex(x => keyOf(x) === keyOf(p)) === i);
  $('places').replaceChildren(...all.map(placeButton));
}
$('favorite').onclick = () => {
  const key = keyOf(state.place);
  state.favorites = state.favorites.some(p => keyOf(p) === key) ? state.favorites.filter(p => keyOf(p) !== key) : [...state.favorites, state.place];
  if (!store.set('atlas-v2-favorites', state.favorites)) { $('notice').textContent = 'Este navegador não permite salvar favoritos.'; $('notice').hidden = false; }
  renderPlaces();
};
let search = 0;
$('searchForm').onsubmit = async event => {
  event.preventDefault();
  const mine = ++search;
  $('searchMessage').textContent = 'Buscando…';
  $('results').replaceChildren();
  try {
    const found = await searchLocations($('query').value);
    if (mine !== search) return;
    $('searchMessage').textContent = found.length ? '' : 'Nenhuma cidade com esse nome. Confira a grafia.';
    $('results').replaceChildren(...found.map(placeButton));
  } catch { if (mine === search) $('searchMessage').textContent = 'A busca não respondeu. Tente de novo em instantes.'; }
};
$('refresh').onclick = () => load(true);

const root = document.documentElement;
const savedTheme = store.get('atlas-theme', null);
if (savedTheme) root.dataset.theme = savedTheme;
$('theme').onclick = () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  store.set('atlas-theme', root.dataset.theme);
};
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
if (state.mode === 'entrega') { render(); delivery.open(); }
load();
