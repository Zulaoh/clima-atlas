import { presets, forecast, rating } from '/src/model.mjs';
import { locations, getForecast, searchLocations, groupDays, evaluateHour, weatherLabel } from '/src/weather.mjs';
const $ = id => document.getElementById(id);
const defaults = {minTemp:15,maxTemp:32,maxRain:30,maxWind:25};
const cache = new Map();
let places = [...locations], selectedPlace = places[0], activity = 'caminhada', selectedDay = 0;
let data = null, source = '', requestId = 0, searchId = 0, favorites = [];
try {
  const saved = JSON.parse(localStorage.getItem('atlas-v2-favorites') || '[]');
  if (Array.isArray(saved)) favorites = saved.filter(p => p && typeof p.name === 'string' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
} catch {}
function key(p) { return p.latitude + ',' + p.longitude; }
function text(id, value) { $(id).textContent = value; }
function limits() {
  const l = Object.fromEntries(Object.keys(defaults).map(k => [k, $(k).valueAsNumber]));
  if (!Object.values(l).every(Number.isFinite) || l.minTemp < -40 || l.maxTemp > 60 || l.minTemp > l.maxTemp || l.maxRain < 0 || l.maxRain > 100 || l.maxWind < 0 || l.maxWind > 150) return null;
  return l;
}
function dateLabel(date, options) {
  return new Intl.DateTimeFormat('pt-BR',options).format(new Date(date+'T12:00:00'));
}
function populatePlaces() {
  const all = [...places, ...favorites].filter((p,i,a)=>a.findIndex(x=>key(x)===key(p))===i);
  if (!all.some(p=>key(p)===key(selectedPlace))) all.push(selectedPlace);
  $('city').replaceChildren(...all.map(p=>new Option(p.name+' · '+(p.region || p.country),key(p))));
  $('city').value = key(selectedPlace);
  $('city').onchange = () => { selectedPlace = all.find(p=>key(p)===$('city').value); load(); };
  const saved = favorites.some(p=>key(p)===key(selectedPlace));
  text('favorite', saved ? '★ Favorita' : '☆ Favoritar');
  $('favorite').setAttribute('aria-pressed',String(saved));
}
function demoData(place) {
  const local = locations.find(p=>key(p)===key(place)) || locations[0];
  const days = forecast(local.id, activity);
  const hours = days.flatMap(d=>Array.from({length:24},(_,h)=>{
    const temp = d.temp + Math.round(4*Math.sin((h-9)*Math.PI/12));
    return {time:d.date+'T'+String(h).padStart(2,'0')+':00',temp,rain:d.rain,wind:d.wind,code:d.rain>35?61:2};
  }));
  const now = new Date();
  const today = days[0].date;
  return {hours,now:today+'T'+String(now.getHours()).padStart(2,'0')+':00',timezone:'local'};
}
async function load(force=false) {
  const id = ++requestId, place = selectedPlace, k = key(place);
  selectedDay = 0; data = null; populatePlaces();
  text('source','Carregando previsão'); text('message',''); $('refresh').disabled = true;
  text('place',place.name); text('date','Consultando condições…'); text('temp','—');
  try {
    const cached = cache.get(k);
    const forecastData = !force && cached && Date.now()-cached.at < 600000 ? cached.data : await getForecast(place);
    if (id !== requestId) return;
    cache.set(k,{data:forecastData,at:Date.now()});
    data = forecastData; source = 'live';
  } catch {
    if (id !== requestId) return;
    const match = locations.some(p=>key(p)===k);
    if (match) {
      data = demoData(place); source = 'demo';
      text('message','Previsão indisponível. Exibindo uma simulação para esta cidade.');
    } else {
      source = 'error'; text('source','Sem previsão');
      text('message','Não foi possível consultar esta cidade. Tente novamente.');
      clearDashboard();
    }
  } finally { if (id === requestId) $('refresh').disabled = false; }
  if (id === requestId && data) render();
}
function clearDashboard() {
  for (const id of ['score','rain','wind','rating','condition','window','explanation','chart','week']) text(id,'—');
}
function drawChart(hours) {
  const points = hours.filter((h,i)=>i%3===0);
  if (!points.length) { text('chart','Sem dados horários.'); return; }
  const values = points.map(h=>h.temp), min = Math.floor(Math.min(...values)-2), max = Math.ceil(Math.max(...values)+2);
  const x = i=>38+i*442/Math.max(1,points.length-1), y = v=>134-(v-min)/(max-min)*112;
  const path = points.map((h,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(h.temp).toFixed(1)).join(' ');
  const grid = [0,1,2,3].map(i=>{const v=min+(max-min)*i/3;return '<line x1="38" x2="480" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#dfe6da" stroke-dasharray="3 4"/><text x="30" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(v)+'°</text>';}).join('');
  const labels = points.map((h,i)=>'<text x="'+x(i)+'" y="160" text-anchor="middle">'+h.time.slice(11,13)+'h</text>').join('');
  const dots = points.map((h,i)=>'<circle cx="'+x(i)+'" cy="'+y(h.temp)+'" r="3.5" fill="#fff" stroke="#26745c" stroke-width="2"><title>'+h.time.slice(11,16)+' · '+Math.round(h.temp)+'°C</title></circle>').join('');
  $('chart').innerHTML = '<svg viewBox="0 0 500 170" role="img" aria-label="Temperatura por hora, de '+Math.round(Math.min(...values))+' a '+Math.round(Math.max(...values))+' graus"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9acb9e" stop-opacity=".55"/><stop offset="1" stop-color="#9acb9e" stop-opacity=".03"/></linearGradient></defs>'+grid+'<path d="'+path+' L'+x(points.length-1)+' 134 L38 134 Z" fill="url(#area)"/><path d="'+path+'" fill="none" stroke="#26745c" stroke-width="3" stroke-linejoin="round"/>'+dots+labels+'</svg>';
}
function render() {
  if (!data) return;
  const l = limits();
  text('limitError',l ? '' : 'Informe limites válidos e uma temperatura mínima menor ou igual à máxima.');
  const days = groupDays(data.hours,data.now), day = days[selectedDay];
  if (!day) return;
  const current = day.upcoming[0] || day.hours[day.hours.length-1];
  const evaluated = day.upcoming.map(h=>evaluateHour(h,activity,l || defaults));
  const currentEval = evaluateHour(current,activity,l || defaults);
  text('source',source==='live' ? '● Open-Meteo · Previsão real' : '● Demonstração · Dados simulados');
  text('place',selectedPlace.name); text('date',dateLabel(day.date,{weekday:'long',day:'numeric',month:'long'})+' · '+(data.timezone || 'horário local'));
  text('temp',Math.round(current.temp)); text('condition',weatherLabel(current.code));
  text('score',currentEval.score+'/100'); text('rating',rating(currentEval.score));
  text('rain',Math.round(current.rain)+'%'); text('wind',Math.round(current.wind)+' km/h');
  drawChart(day.hours);
  const best = l ? evaluated.filter(h=>h.eligible).sort((a,b)=>b.score-a.score)[0] : null;
  text('window',best ? best.time.slice(11,16) : 'Sem janela');
  text('explanation',best ? 'Conforto de '+best.score+'/100 para '+presets[activity].label.toLowerCase()+'. Temperatura de '+Math.round(best.temp)+'°C, chuva de '+Math.round(best.rain)+'% e vento de '+Math.round(best.wind)+' km/h dentro dos seus limites.' : !l ? 'Ajuste os critérios para receber recomendações.' : 'Nenhum horário futuro atende aos limites atuais. Ajuste os critérios ou selecione outro dia.');
  $('week').replaceChildren(...days.map((d,i)=>{
    const sample = d.hours.find(h=>h.time.endsWith('T12:00')) || d.hours[0];
    const b = document.createElement('button'); b.className='day'+(i===selectedDay?' selected':'');
    b.setAttribute('aria-pressed',String(i===selectedDay));
    const label=document.createElement('span'), temp=document.createElement('strong'), rain=document.createElement('small');
    label.textContent=i===0?'Hoje':dateLabel(d.date,{weekday:'short'});
    temp.textContent=Math.round(sample.temp)+'°'; rain.textContent='☂ '+Math.round(sample.rain)+'%';
    b.append(label,temp,rain); b.onclick=()=>{selectedDay=i;render();$('week').children[i].focus();}; return b;
  }));
}
$('activity').replaceChildren(...Object.entries(presets).map(([id,p])=>new Option(p.label,id)));
$('activity').onchange=()=>{activity=$('activity').value; if(source==='demo') load(); else render();};
$('favorite').onclick=()=>{
  const k=key(selectedPlace);
  favorites=favorites.some(p=>key(p)===k)?favorites.filter(p=>key(p)!==k):[...favorites,selectedPlace];
  try {localStorage.setItem('atlas-v2-favorites',JSON.stringify(favorites));text('message','Favoritos atualizados.');}
  catch {text('message','Não foi possível salvar neste navegador.');}
  populatePlaces();
};
$('refresh').onclick=()=>load(true);
Object.keys(defaults).forEach(k=>$(k).addEventListener('input',render));
$('reset').onclick=()=>{Object.entries(defaults).forEach(([k,v])=>$(k).value=v);render();};
$('searchForm').onsubmit=async e=>{
  e.preventDefault(); const id=++searchId; text('message','Buscando cidades…'); $('results').replaceChildren();
  try {
    const found=await searchLocations($('query').value);
    if(id!==searchId)return;
    text('message',found.length?'Selecione uma cidade nos resultados.':'Nenhuma cidade encontrada.');
    $('results').replaceChildren(...found.map(p=>{
      const b=document.createElement('button');b.className='result';b.textContent=[p.name,p.region,p.country].filter(Boolean).join(' · ');
      b.onclick=()=>{places=[...places.filter(x=>key(x)!==key(p)),p];selectedPlace=p;$('results').replaceChildren();text('message','');load();};return b;
    }));
  } catch {if(id===searchId)text('message','Busca indisponível. Tente novamente.');}
};
load();
