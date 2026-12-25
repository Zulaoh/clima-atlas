import { cities, presets, forecast, rating, bestHour } from '/src/model.mjs';
const $ = id => document.getElementById(id);
const dateFmt = (date, opts) => new Intl.DateTimeFormat('pt-BR', opts).format(new Date(date + 'T12:00:00'));
let city = cities[0].id, activity = 'caminhada', selected = 0, view = 'overview';
let favorites = [];
try { const raw = JSON.parse(localStorage.getItem('clima-atlas-favorites') || '[]'); if (Array.isArray(raw)) favorites = raw.filter(id => cities.some(c => c.id === id)); } catch {}
$('city').innerHTML = cities.map(c => '<option value="'+c.id+'">'+c.name+' · '+c.region+'</option>').join('');
$('activity').innerHTML = Object.entries(presets).map(([id,p]) => '<option value="'+id+'">'+p.label+'</option>').join('');
function notify(message) { $('notice').textContent = message; }
function render() {
  const c = cities.find(c => c.id === city);
  const days = forecast(city, activity);
  const day = days[selected];
  $('city').value = city; $('activity').value = activity;
  $('heroCity').textContent = c.name + ' · ' + c.region;
  $('heroDate').textContent = dateFmt(day.date, { weekday:'long', day:'numeric', month:'long' });
  $('temp').textContent = day.temp;
  $('condition').textContent = day.rain >= 35 ? 'Chuva possível' : 'Parcialmente nublado';
  $('score').textContent = day.score + '/100'; $('rating').textContent = rating(day.score);
  $('rain').textContent = day.rain + '%'; $('wind').textContent = day.wind + ' km/h';
  $('save').textContent = favorites.includes(city) ? '★ Cidade favorita' : '☆ Favoritar cidade';
  $('save').setAttribute('aria-pressed', String(favorites.includes(city)));
  $('week').innerHTML = days.map((d,i) => '<button class="day '+(i===selected?'chosen':'')+'" data-day="'+i+'" aria-pressed="'+(i===selected)+'"><span>'+ (i===0?'Hoje':dateFmt(d.date,{weekday:'short'})) +'</span><b>'+d.temp+'°</b><span class="bar"><i style="height:'+d.score+'%"></i></span><small>'+d.score+'</small></button>').join('');
  $('hours').innerHTML = day.hours.map(h => '<div class="hour"><span>'+h.hour+'h</span><strong>'+h.temp+'°</strong><small>'+h.score+' pts</small></div>').join('');
  const best = bestHour(day);
  $('best').textContent = 'Melhor janela · '+best.hour+'h';
  $('detailTitle').textContent = selected === 0 ? 'Janelas de hoje' : 'Janelas de '+dateFmt(day.date,{day:'numeric',month:'short'});
}
function switchView(next) {
  view = next;
  const labels = {overview:'Visão geral', cities:'Cidades', saved:'Favoritos'};
  document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('active',b.dataset.view===view); if(b.dataset.view===view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
  $('title').textContent = labels[view]; $('crumb').textContent = labels[view];
  $('subtitle').textContent = view==='overview' ? 'Encontre a melhor janela para suas atividades ao ar livre.' : view==='cities' ? 'Explore as cidades disponíveis no painel.' : 'Acompanhe suas cidades favoritas neste navegador.';
  $('overview').hidden = view!=='overview'; $('collection').hidden = view==='overview'; $('save').hidden = view!=='overview';
  notify('');
  if(view!=='overview') {
    const list = view==='cities' ? cities : cities.filter(c=>favorites.includes(c.id));
    $('cards').innerHTML = list.length ? list.map(c=>'<article class="panel citycard"><div class="eyebrow">'+c.region+'</div><h2>'+c.name+'</h2><p>Conforto hoje · '+forecast(c.id,activity)[0].score+'/100</p><button class="outline" data-city="'+c.id+'">Abrir painel →</button></article>').join('') : '<div class="panel"><h2>Nenhuma cidade favorita</h2><p>Abra uma cidade na visão geral e marque como favorita.</p><button class="outline" data-view="cities">Explorar cidades</button></div>';
  } else render();
}
$('city').addEventListener('change', e=>{city=e.target.value; selected=0; render();});
$('activity').addEventListener('change', e=>{activity=e.target.value; render();});
$('save').addEventListener('click', ()=>{
  favorites = favorites.includes(city) ? favorites.filter(id=>id!==city) : [...favorites,city];
  try { localStorage.setItem('clima-atlas-favorites',JSON.stringify(favorites)); notify(favorites.includes(city)?'Cidade adicionada aos favoritos.':'Cidade removida dos favoritos.'); }
  catch { notify('Não foi possível salvar neste navegador.'); }
  render();
});
document.addEventListener('click', e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.view) switchView(b.dataset.view);
  if(b.dataset.day!==undefined) { selected=Number(b.dataset.day); render(); $('week').querySelector('[data-day="'+selected+'"]').focus(); }
  if(b.dataset.city) { city=b.dataset.city; selected=0; switchView('overview'); }
});
render();

