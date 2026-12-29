import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, windows, snowman, wetBulb, classify, fromOpenMeteo } from '../src/model.js';

const day = (f) => Array.from({ length: 48 }, (_, i) => {
  const h = i % 24;
  const sun = Math.max(0, 480 * Math.sin(Math.PI * (h - 7.5) / 10));
  return { time: `2027-01-0${1 + Math.floor(i / 24)}T${String(h).padStart(2, '0')}:00`, rh: 60, wind: 1.5, cloud: 20, snow: 0, rain: 0, depth: 12, sun: h < 7.5 || h > 17.5 ? 0 : sun, ...f(h, i) };
});
const at = (r, i) => r[i].state;

test('영하 9도 눈은 가루라 안 뭉쳐진다', () => assert.equal(at(simulate(day(() => ({ t: -9 }))), 37), 'dry'));
test('낮에 영상 3도면 뭉쳐진다', () => assert.equal(at(simulate(day((h) => ({ t: -4 + 7 * Math.max(0, Math.sin(Math.PI * (h - 7) / 12)) }))), 14), 'good'));
test('녹았다가 밤에 얼면 딱딱해진다', () => {
  const r = simulate(day((h, i) => ({ t: i < 18 ? 5 : -8 })));
  assert.equal(at(r, 40), 'crust');
});
test('비가 오면 물이 나온다', () => assert.equal(at(simulate(day(() => ({ t: 4, rain: 2, sun: 0, cloud: 100 }))), 20), 'drip'));
test('눈이 2cm보다 얕으면 굴릴 수 없다', () => assert.equal(classify({ depth: 1, water: 2, ts: 0 }), 'none'));
test('0도 언저리에 내리는 함박눈은 바로 뭉쳐진다', () => assert.equal(at(simulate(day(() => ({ t: 0.6, rh: 95, sun: 0, cloud: 100, snow: 1 }))), 6), 'good'));
test('시간대는 낮만, 날짜마다 끊어 센다', () => {
  const r = Array.from({ length: 48 }, (_, i) => ({ time: `2027-01-0${1 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`, state: 'good' }));
  assert.deepEqual(windows(r), [{ day: '2027-01-01', start: 8, end: 17 }, { day: '2027-01-02', start: 8, end: 17 }]);
});
test('눈사람 무게와 눈 넓이', () => {
  const s = snowman(100, 10);
  assert.equal(s.kg, 59); assert.equal(s.area, 3.9);
});
test('습구온도 근사', () => assert.ok(Math.abs(wetBulb(20, 50) - 13.7) < 0.2));
test('모형마다 다른 적설은 가운데 값을 쓴다', () => {
  const h = fromOpenMeteo({ hourly: { time: ['a'], temperature_2m_best_match: [-1], shortwave_radiation_best_match: [0], snow_depth_best_match: [0.01], snow_depth_x: [0.31], snow_depth_y: [0.03], snow_depth_z: [0.09] } });
  assert.deepEqual([h[0].t, Math.round(h[0].depth), h[0].lo, h[0].hi], [-1, 6, 1, 31]);
  assert.equal(fromOpenMeteo({ hourly: { time: ['a'], temperature_2m: [-1], shortwave_radiation: [0], snow_depth: [0.02] } })[0].depth, 2);
});
