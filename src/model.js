// 눈이 뭉쳐지는지 계산하는 부분. 브라우저와 빌드 스크립트가 같은 파일을 쓴다.
// 맨 위 4cm 눈의 물기(부피 %)를 한 시간씩 따라간다.
// 물기 구분은 국제 계절 적설 분류(건설·습설 5단계)를 따른다.
//   0%      손에 쥐어도 흩어진다
//   0~3%    가볍게 쥐어도 붙는다
//   3~8%    잘 붙고 물은 짜지지 않는다
//   8~15%   쥐면 물이 나온다
//   15% 초과 눈죽

export const LAYER_MM = 40;
const LATENT = 334000;

export const STATES = {
  good:  { label: '잘 뭉쳐져요', short: '뭉침' },
  press: { label: '꾹 눌러야 뭉쳐져요', short: '꾹' },
  dry:   { label: '안 뭉쳐져요', short: '가루' },
  crust: { label: '얼어서 안 뭉쳐져요', short: '얼음' },
  drip:  { label: '뭉치면 물이 나와요', short: '질척' },
  none:  { label: '굴릴 눈이 없어요', short: '없음' },
};

export const vaporPressure = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));

// Stull(2011) 근사식
export function wetBulb(t, rh) {
  return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh)
    - Math.atan(rh - 1.676331) + 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035;
}

// 눈 겉면이 ts도일 때 들어오는 열(W/m²). 양수면 녹고 음수면 언다.
export function heatFlux(ts, h, albedo) {
  const wind = Math.max(0.3, h.wind * 0.7);
  const k = 6 + 4 * wind;
  const ea = vaporPressure(h.t) * h.rh / 100;
  const sun = (1 - albedo) * h.sun;
  const sky = 85 * (1 - 0.9 * h.cloud / 100) + 4.5 * ts;
  return k * (h.t - ts) + 1.7 * k * (ea - vaporPressure(ts)) + sun - sky;
}

function surfaceTemp(h, albedo) {
  if (heatFlux(0, h, albedo) >= 0) return 0;
  let lo = -45, hi = 0;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (heatFlux(mid, h, albedo) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function classify({ depth, water, ts, icy }) {
  if (depth < 2) return 'none';
  if (water > 8) return 'drip';
  if (water >= 0.2) return 'good';
  if (icy) return 'crust';
  if (ts >= -1.5) return 'press';
  return 'dry';
}

// hours: [{ time, t, rh, wind(m/s), cloud(%), sun(W/m²), snow(cm), rain(mm), depth(cm) }]
export function simulate(hours) {
  let water = 0;      // mm
  let age = 72;       // 마지막으로 눈이 온 뒤 지난 시간
  let peak = 0;       // 지난 눈 이후 가장 젖었던 정도(부피 %)
  return hours.map((h) => {
    if (h.snow > 0.05) {
      const freshPct = Math.min(8, Math.max(0, (wetBulb(h.t, h.rh) + 0.5) * 4));
      const share = Math.min(1, h.snow / 4);
      water = water * (1 - share) + (freshPct / 100) * LAYER_MM * share;
      if (h.snow >= 0.3) { age = 0; peak *= 1 - share; }
    } else age += 1;
    const albedo = Math.max(0.62, 0.85 - 0.04 * (age / 24));
    const q = heatFlux(0, h, albedo);
    if (water > 0 || q > 0) water += (q * 3600) / LATENT;
    water += Math.max(0, h.rain || 0);
    water = Math.max(0, water);
    const cap = 0.08 * LAYER_MM;
    if (water > cap) water -= (water - cap) * 0.4;
    if (h.depth < 0.5) { water = 0; peak = 0; }
    const pct = (water / LAYER_MM) * 100;
    peak = Math.max(peak, pct);
    const ts = pct > 0.05 ? 0 : surfaceTemp(h, albedo);
    const icy = pct < 0.2 && peak > 3;
    const s = { time: h.time, t: h.t, depth: h.depth, water: Math.round(pct * 10) / 10, ts: Math.round(ts * 10) / 10, icy };
    return { ...s, lo: h.lo ?? h.depth, hi: h.hi ?? h.depth, state: classify({ ...s, depth: Math.round(h.depth) }) };
  });
}

const hourOf = (time) => Number(time.slice(11, 13));

// 낮(8~18시)에 이어서 뭉쳐지는 시간대를 찾는다.
export function windows(result, { from = '', states = ['good'], min = 1 } = {}) {
  const out = [];
  let cur = null;
  for (const r of result) {
    const h = hourOf(r.time);
    const ok = r.time >= from && h >= 8 && h <= 17 && states.includes(r.state);
    if (ok && cur && cur.day === r.time.slice(0, 10)) cur.end = h + 1;
    else if (ok) { cur = { day: r.time.slice(0, 10), start: h, end: h + 1 }; out.push(cur); }
    else cur = null;
  }
  return out.filter((w) => w.end - w.start >= min);
}

// 키 H(cm)인 두 덩이 눈사람에 드는 눈. 쌓인 눈 150kg/m³, 다져 굴린 눈 400kg/m³로 본다.
export function snowman(heightCm, depthCm) {
  const H = heightCm / 100;
  const r1 = 0.3 * H, r2 = 0.2 * H;
  const volume = (4 / 3) * Math.PI * (r1 ** 3 + r2 ** 3);
  const kg = volume * 400;
  const area = depthCm > 0 ? kg / (150 * depthCm / 100) : Infinity;
  return { kg: Math.round(kg), headKg: Math.round((4 / 3) * Math.PI * r2 ** 3 * 400), area: Math.round(area * 10) / 10, bodyCm: Math.round(r1 * 200), headCm: Math.round(r2 * 200) };
}

// Open-Meteo 응답을 위 형식으로 바꾼다. 풍속은 m/s로 요청한다.
// 쌓인 눈은 예보 모형마다 크게 달라서 네 모형의 가운데 값을 쓰고, 가장 적은 값과 많은 값을 함께 남긴다.
export const MODELS = 'best_match,ecmwf_ifs025,icon_seamless,gem_seamless';
export function middle(list) {
  const v = list.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return { mid: 0, lo: 0, hi: 0 };
  const m = v.length >> 1;
  return { mid: v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2, lo: v[0], hi: v.at(-1) };
}
export function fromOpenMeteo(json) {
  const h = json.hourly;
  const get = (k) => h[`${k}_best_match`] ?? h[k] ?? [];
  const [t, rh, wind, cloud, sun, snow, rain] = ['temperature_2m', 'relative_humidity_2m', 'wind_speed_10m', 'cloud_cover', 'shortwave_radiation', 'snowfall', 'rain'].map(get);
  const depths = Object.keys(h).filter((k) => k.startsWith('snow_depth')).map((k) => h[k]);
  return h.time.map((time, i) => {
    const d = middle(depths.map((x) => x[i]));
    return { time, t: t[i], rh: rh[i], wind: wind[i], cloud: cloud[i], sun: sun[i], snow: snow[i], rain: rain[i], depth: d.mid * 100, lo: d.lo * 100, hi: d.hi * 100 };
  }).filter((x) => x.t !== null && x.t !== undefined && x.sun !== null);
}
export const HOURLY = 'temperature_2m,relative_humidity_2m,wind_speed_10m,cloud_cover,shortwave_radiation,snowfall,rain,snow_depth';
