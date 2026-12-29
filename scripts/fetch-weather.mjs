// 장소별 지난 3일과 앞으로 7일 날씨를 받아 물기를 계산하고 data/forecast.json에 저장한다.
import { read, write, getJson } from './lib.mjs';
import { simulate, fromOpenMeteo, HOURLY, MODELS } from '../src/model.js';

const places = await read('data/places.json');
const url = new URL('https://api.open-meteo.com/v1/forecast');
url.search = new URLSearchParams({ latitude: places.map((p) => p.lat).join(','), longitude: places.map((p) => p.lon).join(','),
  hourly: HOURLY, wind_speed_unit: 'ms', timezone: 'Asia/Seoul', past_days: '3', forecast_days: '7', models: MODELS });
const list = await getJson(url);
const out = {};
list.forEach((j, i) => {
  out[places[i].slug] = { elevation: j.elevation, hours: simulate(fromOpenMeteo(j)).slice(72).map((r) => [r.state, r.t, r.water, Math.round(r.depth), r.ts, Math.round(r.lo), Math.round(r.hi)]) };
});
const start = list[0].hourly.time[72];
await write('data/forecast.json', { fetchedAt: new Date().toISOString(), start, places: out });
console.log(`${start}부터 ${Object.keys(out).length}곳 저장`);
