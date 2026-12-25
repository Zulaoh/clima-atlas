import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForecast, groupDays, evaluateHour, getForecast, searchLocations, weatherLabel } from '../src/weather.mjs';
const payload = {
  timezone:'America/Sao_Paulo', current:{time:'2026-12-25T10:15'},
  hourly:{time:['2026-12-25T09:00','2026-12-25T10:00','2026-12-25T11:00','2026-12-26T08:00'],
    temperature_2m:[21,23,25,24],precipitation_probability:[10,20,30,40],wind_speed_10m:[8,10,12,15],weather_code:[0,2,61,95]}
};
test('normaliza previsão e separa horários futuros por dia',()=>{
  const data=normalizeForecast(payload), days=groupDays(data.hours,data.now);
  assert.equal(days.length,2);
  assert.equal(days[0].upcoming.length,2);
  assert.equal(days[1].upcoming.length,1);
  assert.equal(data.timezone,'America/Sao_Paulo');
  assert.throws(()=>normalizeForecast({hourly:{time:[]}}));
  assert.throws(()=>normalizeForecast({hourly:{...payload.hourly,weather_code:[]}}));
});
test('critérios explicam rejeições e excluem trovoadas',()=>{
  const limits={minTemp:15,maxTemp:30,maxRain:30,maxWind:25};
  const hour={temp:23,rain:10,wind:12,code:0};
  assert.equal(evaluateHour(hour,'caminhada',limits).eligible,true);
  const bad=evaluateHour({...hour,temp:35,rain:80,wind:40,code:95},'caminhada',limits);
  assert.equal(bad.eligible,false); assert.equal(bad.reasons.length,4);
  assert.throws(()=>evaluateHour(hour,'unknown',limits));
  assert.equal(weatherLabel(61),'Chuva');
});
test('consultas usam coordenadas e tratam erros do serviço',async()=>{
  let url;
  const result=await getForecast({latitude:-23.55,longitude:-46.63},async u=>{url=u;return {ok:true,json:async()=>payload};});
  assert.equal(result.hours.length,4);
  assert.equal(new URL(url).searchParams.get('timezone'),'auto');
  await assert.rejects(()=>getForecast({latitude:0,longitude:0},async()=>({ok:false})));
  assert.deepEqual(await searchLocations('a'),[]);
  const cities=await searchLocations('Curitiba',async()=>({ok:true,json:async()=>({results:[{id:1,name:'Curitiba',latitude:-25.4,longitude:-49.2,country:'Brasil'}]})}));
  assert.equal(cities[0].name,'Curitiba');
});
