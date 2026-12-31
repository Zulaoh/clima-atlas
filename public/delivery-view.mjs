// Tela "Entrega entre cidades". As regras estão em src/delivery.mjs.
import { bestDeparture, describeAlerts, planDepartures, validPlan } from './src/delivery.mjs';

const KEY = 'atlas-delivery-v1';
const defaults = { trip: 6, load: 1, unload: 2, from: 8, to: 18 };
const $ = id => document.getElementById(id);
const hm = time => time.slice(11, 16);
const dateText = (date, options) => new Intl.DateTimeFormat('pt-BR', options).format(new Date(`${date}T12:00:00`));
const when = (time, base) => (time.slice(0, 10) === base.slice(0, 10) ? hm(time) : `${hm(time)} de ${dateText(time.slice(0, 10), { weekday: 'long' })}`);
const alertCount = n => (n ? `${n} h com alerta` : 'Sem alerta');

export function createDelivery({ el, store, isPlace, readForecast, limits, onChange }) {
  const saved = store.get(KEY, {});
  const plan = Object.fromEntries(Object.keys(defaults).map(k => [k, Number.isFinite(saved[k]) ? saved[k] : defaults[k]]));
  if (!validPlan(plan)) Object.assign(plan, defaults);
  let destination = isPlace(saved.destination) ? saved.destination : null;
  let origin = null, target = null, chosen = null, request = 0;
  const save = () => store.set(KEY, { ...plan, destination });

  for (const id of ['load', 'unload']) $(id).replaceChildren(...[1, 2, 3, 4, 5, 6].map(n => el('option', { value: String(n), textContent: `${n} h` })));
  for (const id of ['from', 'to']) $(id).replaceChildren(...Array.from({ length: 25 }, (_, h) => el('option', { value: String(h), textContent: `${String(h).padStart(2, '0')}:00` })));
  for (const id of Object.keys(defaults)) {
    $(id).value = plan[id];
    $(id).oninput = () => {
      const next = { ...plan, [id]: $(id).value === '' ? NaN : Number($(id).value) };
      const valid = validPlan(next);
      $('planError').textContent = valid ? '' : 'Confira a viagem (de 0,5 a 96 h) e se a descarga cabe no horário de recebimento.';
      Object.assign(plan, next);
      chosen = null;
      if (valid) save();
      render();
    };
  }

  async function loadDestination(force = false) {
    const mine = ++request;
    target = null;
    render();
    if (!destination) return;
    const result = await readForecast(destination, force);
    if (mine !== request) return;
    target = result ?? { failed: true };
    render();
  }

  const say = (headline, text) => { $('deliveryHeadline').textContent = headline; $('deliverySub').textContent = text; $('stops').replaceChildren(); $('deliveryMore').hidden = true; };

  function render() {
    $('destination').textContent = destination?.name ?? 'Escolher cidade';
    $('origin').textContent = origin?.place.name ?? '';
    $('deliveryNotice').hidden = target?.source !== 'saved';
    if (target?.source === 'saved') $('deliveryNotice').textContent = `Sem conexão. A previsão de ${destination.name} foi salva em ${new Date(target.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`;
    if (!destination) return say('Para onde vai a carga?', 'Escolha a cidade de destino para comparar o tempo na carga e na descarga.');
    if (!validPlan(plan)) return say('Confira o plano', 'Com estes horários, nenhuma descarga cabe no recebimento.');
    if (!origin || !target) return say('Consultando a previsão', `Comparando ${origin?.place.name ?? 'a origem'} e ${destination.name}.`);
    if (origin.source === 'demo' || !origin.data || !target.data) {
      return say('Sem previsão real agora', `Não vou planejar com números simulados. A previsão de ${origin.source === 'demo' || !origin.data ? origin.place.name : destination.name} não respondeu. Toque em Atualizar.`);
    }
    let options;
    try { options = planDepartures(origin.data, target.data, plan, limits()); } catch { return say('Atualize a previsão', 'A previsão salva é de uma versão anterior e não informa o fuso da cidade.'); }
    const best = bestDeparture(options);
    if (!best) return say('Nenhuma saída possível', `Nos próximos dias, com ${plan.trip} h de viagem, nenhuma saída chega a tempo de descarregar entre ${$('from').selectedOptions[0].textContent} e ${$('to').selectedOptions[0].textContent}.`);
    const current = options.find(o => o.departure === chosen) ?? best;
    const today = origin.data.now.slice(0, 10);
    const dayOf = time => (time.slice(0, 10) === today ? 'Hoje' : dateText(time.slice(0, 10), { weekday: 'long' }));

    $('deliveryHeadline').textContent = `${current === best ? 'Saia' : 'Saindo'} ${dayOf(current.departure).toLowerCase()}, ${hm(current.departure)}`;
    $('deliverySub').textContent = `${current.alertHours ? `${current.alertHours} de ${current.origin.length + current.destination.length} horas de carga e descarga têm alerta.` : 'Pela previsão, nenhuma hora de carga ou descarga passa dos seus limites.'}${current === best ? (current.alertHours ? ' Ainda assim, é a saída com menos alertas.' : '') : ` A saída com menos alertas é ${dayOf(best.departure).toLowerCase()}, ${hm(best.departure)}.`}`;
    $('stops').replaceChildren(
      stop(`Carga em ${origin.place.name}`, `${when(current.loading, current.departure)} às ${hm(current.departure)}`, current.origin),
      stop(`Descarga em ${destination.name}`, `${when(current.arrival, current.departure)} às ${hm(current.finish)}, se a viagem levar ${String(plan.trip).replace('.', ',')} h`, current.destination));

    $('deliveryMore').hidden = false;
    const days = [...new Set(options.map(o => o.departure.slice(0, 10)))];
    const day = current.departure.slice(0, 10);
    $('departureDay').replaceChildren(...days.map(date => el('option', { value: date, textContent: `${dayOf(date)}, ${dateText(date, { day: 'numeric', month: 'short' }).replace('.', '')}`, selected: date === day })));
    $('departureDay').onchange = event => pick(bestDeparture(options.filter(o => o.departure.startsWith(event.target.value))).departure, '#departureDay');
    $('departures').replaceChildren(...options.filter(o => o.departure.startsWith(day)).map(option => {
      const button = el('button', { type: 'button' }, el('strong', { textContent: hm(option.departure) }), el('span', { textContent: `${alertCount(option.alertHours)}, chuva até ${Math.round(option.peakRain)}%` }));
      button.setAttribute('aria-pressed', String(option === current));
      button.onclick = () => pick(option.departure, '#departures [aria-pressed="true"]');
      return el('li', {}, button);
    }));
    $('rainRows').replaceChildren(
      rainRow(origin.place.name, origin.data, current.departure.slice(0, 10), current.origin),
      rainRow(destination.name, target.data, current.arrival.slice(0, 10), current.destination));
  }
  function pick(departure, focus) {
    chosen = departure;
    render();
    document.querySelector(focus)?.focus({ preventScroll: true });
  }

  function stop(title, time, hours) {
    const alerts = describeAlerts(hours);
    const rain = hours.map(h => h.rain);
    return el('div', {}, el('h2', { textContent: title }), el('p', { textContent: time }),
      ...(alerts.length ? alerts.map(text => el('p', { className: 'alert', textContent: text })) : [el('p', { textContent: `Sem alerta. Chance de chuva até ${Math.round(Math.max(...rain))}%.` })]));
  }
  /** As 24 horas do dia: altura é a chance de chuva, e as horas de carga ou descarga ficam marcadas. */
  function rainRow(name, forecast, date, used) {
    const hours = forecast.hours.filter(h => h.time.startsWith(date));
    const marked = new Set(used.map(h => h.time));
    const limit = limits().maxRain;
    const bars = el('div', { className: 'rain-bars', role: 'img', ariaLabel: `Chance de chuva em ${name}: ${hours.filter((_, i) => i % 3 === 0).map(h => `${h.time.slice(11, 13)}h ${Math.round(h.rain)}%`).join(', ')}` },
      ...hours.map(h => {
        const bar = el('i', { className: `${marked.has(h.time) ? 'used' : ''}${h.rain > limit ? ' over' : ''}` });
        bar.style.gridColumn = Number(h.time.slice(11, 13)) + 1;
        bar.style.setProperty('--h', `${h.rain}%`);
        return bar;
      }));
    bars.style.setProperty('--limit', `${limit}%`);
    return el('figure', {}, el('figcaption', {}, el('strong', { textContent: name }), el('span', { textContent: `${dateText(date, { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')}, pico de ${Math.round(Math.max(...hours.map(h => h.rain)))}%` })), bars,
      el('div', { className: 'rain-scale', ariaHidden: 'true' }, ...[0, 6, 12, 18].map(h => el('span', { textContent: `${h}h` }))));
  }

  return {
    destination: () => destination,
    setDestination(place) { destination = place; chosen = null; save(); onChange(); loadDestination(); },
    setOrigin(next) { if (next.changed) chosen = null; origin = next; render(); },
    open(force) { loadDestination(force); },
    render,
  };
}
