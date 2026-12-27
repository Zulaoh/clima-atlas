// As duas visualizações: o quadro da semana e os gráficos de um dia.
const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const shape = (tag, attributes, ...children) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
};
const hourOf = time => Number(time.slice(11, 13));

/** Sete linhas de 24 horas. Cada linha é um botão; as células são decorativas e o rótulo diz o mesmo em texto. */
export function renderBoard(board, days, selected, best, onPick) {
  const scale = el('div', { className: 'scale', ariaHidden: 'true' }, ...[0, 6, 12, 18].map(h => el('span', { textContent: `${h}h` })));
  board.replaceChildren(scale, ...days.map((day, i) => {
    const [w] = day.windows;
    const cells = el('span', { className: 'cells', ariaHidden: 'true' });
    for (const hour of day.scored) {
      const cell = el('i', { className: hour.past ? 'past' : hour.eligible ? '' : 'out' });
      cell.style.gridColumn = hourOf(hour.time) + 1;
      // De 40 a 100 ocupa a rampa inteira: abaixo de 40 quase nada passa pelos limites.
      cell.style.setProperty('--s', `${Math.round(Math.max(0, (hour.score - 40) / 60) * 100)}%`);
      cells.append(cell);
    }
    if (w) {
      const mark = el('b');
      mark.style.gridColumn = `${hourOf(w.start) + 1} / span ${w.hours.length}`;
      cells.append(mark);
    }
    const end = w && (w.end.slice(11, 13) === '00' ? '24' : w.end.slice(11, 13));
    const summary = w ? `${w.start.slice(11, 13)}h às ${end}h` : 'Sem janela';
    const note = w ? `Conforto ${w.score}` : 'Veja o motivo';
    const button = el('button', { type: 'button', className: i === best ? 'top' : '' },
      el('span', { className: 'name' }, el('strong', { textContent: day.name }), ' ', el('small', { textContent: day.short })), ' ',
      cells,
      el('span', { className: 'result' }, el('strong', { textContent: summary }), ' ', el('small', { textContent: note })));
    button.setAttribute('aria-pressed', String(i === selected));
    // O rótulo começa pelo texto visível, para o comando de voz achar o botão pelo que está escrito.
    button.setAttribute('aria-label', `${day.name} ${day.short} ${summary} ${note}${w ? ' de 100' : ''}${i === best ? ', melhor dia da semana' : ''}`);
    button.onclick = () => onPick(i);
    return button;
  }));
}

const SERIES = [
  { key: 'temp', label: 'Temperatura', unit: '°', limits: l => [l.minTemp, l.maxTemp], range: v => [Math.min(...v) - 2, Math.max(...v) + 2] },
  { key: 'rain', label: 'Chance de chuva', unit: '%', bars: true, limits: l => [l.maxRain], range: () => [0, 100] },
  { key: 'wind', label: 'Vento', unit: ' km/h', limits: l => [l.maxWind], range: v => [0, Math.max(30, ...v) + 2] },
];

/** Três gráficos com o mesmo eixo de horas, os limites da pessoa e a janela escolhida atravessando todos. */
export function renderCharts(root, readout, hours, limits, window) {
  const width = Math.max(280, root.clientWidth);
  const [left, right, height, top, bottom] = [40, 8, 104, 10, 84];
  const x = h => left + (h / 24) * (width - left - right);
  const step = x(1) - x(0);
  const cursors = [];
  root.replaceChildren(...SERIES.map(series => {
    const values = hours.map(h => h[series.key]);
    const [min, max] = series.range(values);
    const y = v => bottom - ((v - min) / (max - min)) * (bottom - top);
    const svg = shape('svg', { viewBox: `0 0 ${width} ${height}`, width, height, 'aria-hidden': 'true' });
    if (window) svg.append(shape('rect', { class: 'band', x: x(hourOf(window.start)), y: 0, width: step * window.hours.length, height: bottom }));
    for (const v of [min, max]) svg.append(shape('line', { class: 'grid', x1: left, x2: width - right, y1: y(v), y2: y(v) }), shape('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end' }, `${Math.round(v)}`));
    for (const v of series.limits(limits)) if (v > min && v < max) svg.append(shape('line', { class: 'limit', x1: left, x2: width - right, y1: y(v), y2: y(v) }));
    if (series.bars) hours.forEach(h => svg.append(shape('rect', { class: 'rain', x: x(hourOf(h.time)) + 1, y: y(h[series.key]), width: Math.max(1, step - 2), height: bottom - y(h[series.key]) })));
    else svg.append(shape('polyline', { class: 'curve', points: hours.map(h => `${x(hourOf(h.time) + 0.5).toFixed(1)},${y(h[series.key]).toFixed(1)}`).join(' ') }));
    for (const h of [0, 6, 12, 18]) svg.append(shape('text', { x: x(h), y: height - 4 }, `${h}h`));
    const cursor = shape('line', { class: 'cursor', y1: 0, y2: bottom, visibility: 'hidden' });
    svg.append(cursor);
    cursors.push(cursor);
    const outside = hours.filter(h => !h.past && series.limits(limits).some((v, i, all) => (all.length > 1 && i === 0 ? h[series.key] < v : h[series.key] > v))).length;
    return el('figure', {}, el('figcaption', {}, el('strong', { textContent: series.label }), el('span', { textContent: outside ? `${outside} h fora do limite` : 'Dentro do limite' })), svg);
  }));

  let at = -1;
  const point = index => {
    at = Math.max(0, Math.min(hours.length - 1, index));
    const h = hours[at];
    for (const cursor of cursors) { cursor.setAttribute('visibility', 'visible'); cursor.setAttribute('x1', x(hourOf(h.time) + 0.5)); cursor.setAttribute('x2', x(hourOf(h.time) + 0.5)); }
    readout.textContent = `${h.time.slice(11, 13)}h: ${Math.round(h.temp)}°, chuva ${Math.round(h.rain)}%, vento ${Math.round(h.wind)} km/h. ${h.eligible ? `Conforto ${h.score}` : h.reasons[0]}`;
  };
  const clear = () => { readout.textContent = ''; for (const cursor of cursors) cursor.setAttribute('visibility', 'hidden'); };
  root.onpointermove = event => {
    const box = root.querySelector('svg').getBoundingClientRect();
    const hour = Math.floor(((event.clientX - box.left) * (width / box.width) - left) / step);
    const index = hours.findIndex(h => hourOf(h.time) === hour);
    if (index >= 0) point(index);
  };
  root.onpointerleave = root.onblur = clear;
  root.onfocus = () => { readout.setAttribute('aria-live', 'polite'); };
  root.onkeydown = event => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    point(at < 0 ? hours.findIndex(h => h.time === (window?.start ?? hours[0].time)) : at + move);
  };
  root.redraw ??= new ResizeObserver(() => { if (root.redraw.last !== root.clientWidth) { root.redraw.last = root.clientWidth; requestAnimationFrame(() => root.again()); } });
  root.again = () => renderCharts(root, readout, hours, limits, window);
  if (!root.redraw.last) { root.redraw.last = root.clientWidth; root.redraw.observe(root); }
}
