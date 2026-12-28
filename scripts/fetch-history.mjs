// 지난 열 겨울(12~2월)의 낮 시간에 눈이 쌓인 날과 뭉쳐진 날을 센다. 겨울마다 한 번만 받으면 된다.
import { read, write, getJson, sleep } from './lib.mjs';
import { simulate, fromOpenMeteo, HOURLY } from '../src/model.js';

const places = await read('data/places.json');
const now = new Date();
const last = now.getUTCMonth() >= 2 && now.getUTCMonth() < 11 ? now.getUTCFullYear() : now.getUTCFullYear() - (now.getUTCMonth() < 2 ? 1 : 0);
const years = Array.from({ length: 10 }, (_, i) => last - 9 + i); // 겨울이 끝난 해
const old = await read('data/history.json', { places: {} });
const out = old.sample || old.years?.join() !== years.join() ? {} : old.places;
for (const p of places) {
  if (out[p.slug]) continue;
  const seasons = [];
  for (const y of years) {
    const url = new URL('https://archive-api.open-meteo.com/v1/archive');
    url.search = new URLSearchParams({ latitude: p.lat, longitude: p.lon, start_date: `${y - 1}-11-20`, end_date: `${y}-02-28`,
      hourly: HOURLY, wind_speed_unit: 'ms', timezone: 'Asia/Seoul' });
    const res = simulate(fromOpenMeteo(await getJson(url)));
    const days = new Map();
    for (const r of res) {
      const h = Number(r.time.slice(11, 13)), d = r.time.slice(0, 10);
      if (d < `${y - 1}-12-01` || h < 10 || h > 16) continue;
      const v = days.get(d) ?? { snow: 0, good: 0 };
      if (r.depth >= 3) { v.snow += 1; if (r.state === 'good') v.good += 1; }
      days.set(d, v);
    }
    const all = [...days.values()];
    seasons.push([all.filter((v) => v.snow >= 4).length, all.filter((v) => v.snow >= 4 && v.good >= 2).length]);
    await sleep(700);
  }
  out[p.slug] = { snowDays: seasons.reduce((a, s) => a + s[0], 0) / 10, goodDays: seasons.reduce((a, s) => a + s[1], 0) / 10, seasons };
  await write('data/history.json', { years, places: out });
  console.log(p.name, out[p.slug].snowDays, out[p.slug].goodDays);
}
