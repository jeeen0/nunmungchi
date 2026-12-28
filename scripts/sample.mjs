// API 키와 날씨 없이 화면을 확인하기 위한 시험용 자료를 만든다. 실제 값이 아니며 화면에도 그렇게 표시된다.
import { read, write } from './lib.mjs';
import { simulate } from '../src/model.js';
const places = await read('data/places.json');
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const start = '2026-12-28T00:00';
const t0 = Date.parse('2026-12-25T00:00:00Z');
const out = {}, hist = {}, rec = {};
places.forEach((p, i) => {
  const r = rnd(i * 977 + 13);
  const cold = (p.lat - 35) * 1.6 + (p.kind === '스키장' || p.kind === '산' ? 3 : 0) + (p.lon > 128.4 && p.lat > 37.4 ? 3 : 0);
  let depth = Math.max(0, cold * 2.2 + r() * 6 - 4);
  const snowDay = 3 + Math.floor(r() * 5);
  const hours = Array.from({ length: 240 }, (_, k) => {
    const h = k % 24, d = Math.floor(k / 24), sun = h > 7 && h < 18 ? 470 * Math.sin(Math.PI * (h - 7.5) / 10) : 0;
    const snowing = d === snowDay && h > 1 && h < 9;
    if (snowing) depth += 0.9;
    return { time: new Date(t0 + k * 36e5).toISOString().slice(0, 16), t: 2.5 - cold * 1.1 + Math.sin(d * 1.1 + i) * 3 + 4.5 * Math.sin(Math.PI * (h - 9) / 12), rh: 62, wind: 1.4, cloud: snowing ? 100 : 25, sun: snowing ? sun * 0.3 : Math.max(0, sun), snow: snowing ? 0.9 : 0, rain: 0, depth };
  });
  out[p.slug] = { elevation: 0, hours: simulate(hours).slice(72).map((x) => [x.state, Math.round(x.t * 10) / 10, x.water, Math.round(x.depth), x.ts]) };
  const snowDays = Math.round(Math.max(1, cold * 8 + r() * 8) * 10) / 10;
  hist[p.slug] = { snowDays, goodDays: Math.round(snowDays * Math.max(0.1, 0.9 - cold * 0.08) * 10) / 10 };
  const q = { 축제: 'cultural-best-general-5', 스키장: 'sports-best-general-7', 도시: 'places-best-general', 나들이: 'places-best-general', 산: 'mountains-hiking-ko' }[p.kind];
  rec[p.slug] = [{ q, models: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].slice(0, 1 + Math.floor(r() * 6)), mentions4w: 1 + Math.floor(r() * 19) }];
});
const { questions } = await read('data/questions.json');
await write('data/forecast.json', { sample: true, fetchedAt: '2026-12-27T21:00:00Z', start, places: out });
await write('data/history.json', { sample: true, years: [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], places: hist });
await write('data/genrank.json', { sample: true, week: '2026-12-27', fetchedAt: '2026-12-27T21:00:00Z', models: { m1: 'ChatGPT', m2: '네이버 AI 브리핑', m3: 'Claude', m4: 'Gemini', m5: '구글 AI 개요', m6: '네이버 AI탭' },
  questions: questions.map((q) => ({ ...q, week: '2026-12-27' })), places: rec, answers: 0, words: { 눈사람: 0, 뭉침: 0, 적설: 0, 기온: 0 }, unmatched: [] });
console.log('시험용 자료를 만들었습니다.');
