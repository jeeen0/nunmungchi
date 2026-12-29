// 빌드와 브라우저가 함께 쓰는 화면 조각
import { STATES, windows, snowman } from './model.js';

export const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const clock = (h) => (h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`);
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const dayName = (d, today) => {
  const diff = Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  return `${Number(d.slice(8))}일(${WD[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
};
export const span = (w) => `${clock(w.start)}부터 ${(w.start < 12) === (w.end < 12) && w.end !== 12 && w.start !== 12 ? clock(w.end).replace(/^\S+ /, '') : clock(w.end)}까지`;

// 저장된 줄([상태, 기온, 물기, 적설, 겉면 온도])을 풀어 시각을 붙인다.
export function unpack(rows, start) {
  const t0 = Date.parse(`${start}:00Z`);
  return rows.map((r, i) => ({ time: new Date(t0 + i * 36e5).toISOString().slice(0, 16), state: r[0], t: r[1], water: r[2], depth: r[3], ts: r[4], lo: r[5] ?? r[3], hi: r[6] ?? r[3] }));
}

export function outlook(hours, nowTime) {
  const now = hours.find((h) => h.time === nowTime) ?? hours[0];
  const good = windows(hours, { from: nowTime, states: ['good'], min: 1 });
  const press = windows(hours, { from: nowTime, states: ['press'], min: 2 });
  const long = good.filter((w) => w.end - w.start >= 2);
  const next = long[0] ?? good[0] ?? null, best = next ?? press[0];
  const then = best && hours.find((h) => h.time === `${best.day}T${String(best.start).padStart(2, '0')}:00`);
  const hi = Math.max(0, ...hours.filter((h) => h.time >= nowTime).map((h) => h.hi));
  return { now, next, press: press[0] ?? null, good, depth: then?.depth ?? now.depth, hi };
}

// 제목 줄에서 '오후'와 '4시'가 갈라지지 않게 붙인다.
const tie = (s) => s.replace(/(오전|오후|낮) (?=\d)/g, '$1\u00a0');

export function verdict(o, today) {
  const isNow = o.next && o.next.day === today && o.now.time.slice(0, 10) === today && Number(o.now.time.slice(11, 13)) >= o.next.start;
  const thin = o.depth < 5 ? ` 눈이 ${o.depth}cm쯤으로 얇아 작은 눈사람이 알맞아요.` : '';
  if (isNow) return { head: '지금 뭉쳐져요', sub: `${clock(o.next.end)}까지 굴릴 수 있어요.${thin}` };
  if (o.next) return { head: tie(`${dayName(o.next.day, today)} ${span(o.next)} 뭉쳐져요`), sub: o.now.state === 'none' ? `눈이 예보대로 더 쌓이면 굴릴 수 있어요.${thin}` : `지금은 ${nowLine(o.now)}${thin}` };
  if (o.press) return { head: tie(`${dayName(o.press.day, today)} ${clock(o.press.start)}쯤 꾹 누르면 뭉쳐져요`), sub: `이번 주에 저절로 붙을 만큼 녹는 시간은 없어요. 지금은 ${nowLine(o.now)}` };
  if (o.now.depth < 2) return { head: '이번 주엔 굴릴 눈이 없어요', sub: o.hi >= 3 ? `눈이 2cm 넘게 쌓여야 굴러가요. ${o.hi}cm까지 쌓인다고 본 예보도 있으니 갈 마음이 있다면 그곳에 물어보세요.` : '눈이 2cm 넘게 쌓여야 굴러가요.' };
  return { head: '이번 주엔 안 뭉쳐져요', sub: nowLine(o.now) };
}

const temp = (t) => (t < -0.5 ? `영하 ${Math.abs(Math.round(t))}도` : `${Math.max(0, Math.round(t))}도`);
export function nowLine(h) {
  if (h.state === 'none') return `쌓인 눈이 ${h.depth}cm라 굴릴 수 없어요.`;
  const why = { good: `눈에 물기가 ${h.water}% 있어 손에 붙어요.`, press: '눈 겉이 녹기 직전이라 꾹 눌러야 붙어요.', dry: '물기가 없는 가루눈이라 손에서 흩어져요.',
    crust: '녹았다가 다시 얼어 껍질이 딱딱해요.', drip: `물기가 ${h.water}%라 쥐면 물이 나와요.` }[h.state];
  return `기온 ${temp(h.t)}, ${why}`;
}

export const KIT = {
  good: ['방수 장갑', '눈·코로 쓸 당근과 단추'],
  press: ['따뜻한 손이 들어갈 방수 장갑', '양동이나 그릇(꾹 눌러 찍어요)'],
  dry: ['물 담은 분무기(뿌리면 가루눈도 붙어요)', '양동이나 그릇'],
  crust: ['모종삽(껍질 아래 가루눈을 파요)', '물 담은 분무기'],
  drip: ['장화와 갈아 신을 양말', '수건'],
  none: ['굴릴 눈이 없어요. 아래에서 다른 곳을 골라 보세요'],
};

// 하루 띠에 쓰는 눈덩이 기호. 색이 아니라 모양으로 구분된다.
export function glyph(state) {
  const g = {
    good: '<circle cx="14" cy="14" r="10" class="g-ball"/><path d="M8 18a8 8 0 0 0 12 0" class="g-line"/>',
    press: '<circle cx="14" cy="16" r="6" class="g-ball"/><path d="M8 7h12" class="g-line"/>',
    dry: '<circle cx="8" cy="10" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="20" cy="13" r="1.5"/><circle cx="11" cy="17" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
    crust: '<path d="M7 19 11 8l7-1 4 8-5 6z" class="g-line"/>',
    drip: '<path d="M14 5c4 6 6 8 6 11a6 6 0 0 1-12 0c0-3 2-5 6-11z" class="g-line"/>',
    none: '<path d="M9 19h10" class="g-line"/>',
  }[state];
  return `<svg viewBox="0 0 28 28" aria-hidden="true">${g}</svg>`;
}

export function strip(hours, today, picked) {
  const by = new Map(hours.map((h) => [h.time, h]));
  const days = [...new Set(hours.map((h) => h.time.slice(0, 10)))].filter((d) => d >= today).slice(0, 7);
  const head = `<div class="row head" aria-hidden="true"><span></span>${HOURS.map((h) => `<span>${h}</span>`).join('')}</div>`;
  return head + days.map((d) => `<div class="row"><span class="d">${dayName(d, today)}</span>${HOURS.map((h) => {
    const t = `${d}T${String(h).padStart(2, '0')}:00`, r = by.get(t);
    if (!r) return '<span></span>';
    return `<button type="button" class="c s-${r.state}" data-t="${t}" aria-pressed="${t === picked}" aria-label="${dayName(d, today)} ${clock(h)}, ${STATES[r.state].label}">${glyph(r.state)}</button>`;
  }).join('')}</div>`).join('');
}

export const SIZES = [{ id: 'kid', cm: 60, label: '어른 무릎 위' }, { id: 'child', cm: 90, label: '두 살 아이 키' }, { id: 'school', cm: 120, label: '일곱 살 아이 키' }];
export function sizeLine(cm, { depth, lo = depth, hi = depth }) {
  if (depth < 2) return '쌓인 눈이 2cm를 넘으면 계산해 드려요.';
  const s = snowman(cm, depth);
  const lot = s.area / 12.5; // 일반형 주차칸 2.5m x 5m
  const where = lot < 0.35 ? '주차칸의 4분의 1' : lot < 0.7 ? '주차칸 절반' : `주차칸 ${Math.max(1, Math.round(lot))}칸`;
  return `몸통 지름 ${s.bodyCm}cm, 머리 ${s.headCm}cm. 쌓인 눈 ${depth}cm면 ${where}쯤 되는 눈밭을 굴리면 돼요.${hi - lo >= 2 ? ` 쌓인 눈은 예보마다 ${lo}~${hi}cm로 달라요.` : ''} 머리는 ${s.headKg}kg이라 ${s.headKg <= 8 ? '아이와 둘이 들 만해요.' : s.headKg <= 20 ? '어른이 들어 올려요.' : '어른 둘이 들어야 해요.'}`;
}
