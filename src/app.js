import { simulate, fromOpenMeteo, HOURLY, MODELS, windows, STATES } from './model.js';
import { unpack, outlook, verdict, nowLine, strip, sizeLine, SIZES, KIT, clock, dayName, span } from './view.js';

const $ = (s) => document.querySelector(s);
const el = $('#data');
const D = el ? JSON.parse(el.textContent) : null;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } } };
export const seoulNow = (d = new Date()) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 13) + ':00';

if (D) start();
kinds();
lastPlace();

function start() {
  let place = D.place;
  let hours = unpack(D.hours, D.start);
  let size = 90;
  let nowTime = D.sample ? D.now : seoulNow();
  if (!hours.some((h) => h.time === nowTime)) nowTime = D.now;
  const asked = new URLSearchParams(location.search).get('t');
  let picked = asked && hours.some((h) => h.time === `${asked}:00`) ? `${asked}:00` : null;
  const today = () => nowTime.slice(0, 10);
  const cur = () => hours.find((h) => h.time === (picked ?? nowTime)) ?? hours[0];
  const roll = setupRoll(cur);

  function draw() {
    const o = outlook(hours, nowTime), v = verdict(o, today());
    $('#name').textContent = place.name; $('#head').textContent = v.head;
    $('#sub').textContent = v.sub;
    $('#strip').innerHTML = strip(hours, today(), picked ?? nowTime);
    const h = cur();
    $('#when').textContent = `${dayName(h.time.slice(0, 10), today())} ${clock(Number(h.time.slice(11, 13)))}의 눈: ${STATES[h.state].label}. ${nowLine(h)}`;
    $('#kit').replaceChildren(...KIT[h.state].map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('#size').textContent = sizeLine(size, h);
    const w = target();
    $('#ics').hidden = !w;
    if (w) $('#ics').textContent = `${dayName(w.day, today())} ${clock(w.start)} 캘린더에 넣기`;
    const n = outlook(hours, nowTime), best = n.next ?? n.press;
    $('#best').hidden = !best || h.state === 'good' || h.state === 'press';
    if (best) { $('#best').textContent = `${dayName(best.day, today())} ${clock(best.start)} 눈으로 굴리기`; $('#best').value = `${best.day}T${String(best.start).padStart(2, '0')}:00`; }
    roll.reset();
  }
  $('#best').addEventListener('click', () => { picked = $('#best').value; draw(); $('#push').focus(); });
  function target() {
    if (picked) {
      const w = windows(hours, { from: picked, states: ['good', 'press'] })[0];
      if (w && w.day === picked.slice(0, 10) && w.start === Number(picked.slice(11, 13))) return w;
    }
    const o = outlook(hours, nowTime);
    return o.next ?? o.press;
  }

  $('#strip').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; picked = b.dataset.t; draw(); $(`[data-t="${picked}"]`)?.focus(); });
  $('#sizes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; size = Number(b.value); for (const x of $('#sizes').children) x.setAttribute('aria-pressed', x === b); $('#size').textContent = sizeLine(size, cur()); });
  $('#ics').addEventListener('click', () => {
    const w = target(); if (!w) return;
    const f = (h) => `${w.day.replaceAll('-', '')}T${String(h).padStart(2, '0')}0000`;
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nunmungchi//KR', 'BEGIN:VEVENT', `UID:${w.day}-${w.start}-${place.slug}@nunmungchi`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART;TZID=Asia/Seoul:${f(w.start)}`, `DTEND;TZID=Asia/Seoul:${f(w.end)}`, `SUMMARY:눈사람 만들기 (${place.name})`, `LOCATION:${place.addr}`, `DESCRIPTION:이 시간에 눈이 뭉쳐져요. 떠나기 전에 다시 확인하세요.`,
      'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:눈사람 만들러 갈 준비', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([body], { type: 'text/calendar' })), download: '눈사람.ics' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('#share').addEventListener('click', async () => {
    const w = target();
    const text = w ? `${dayName(w.day, today()).replace(/^오늘$/, `${Number(w.day.slice(8))}일`).replace(/^내일$/, `${Number(w.day.slice(8))}일`)} ${span(w)} ${place.name} 눈이 뭉쳐진대. 눈사람 만들러 가자.` : `${place.name} 눈은 이번 주엔 안 뭉쳐진대.`;
    const url = w && place.slug !== 'here' ? `${location.origin}${D.base}p/${place.slug}/?t=${w.day}T${String(w.start).padStart(2, '0')}` : location.origin + D.base;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); $('#live').textContent = '초대 글을 복사했어요. 채팅창에 붙여 넣으세요.'; }
    } catch (e) { if (e.name !== 'AbortError') $('#live').textContent = `복사가 막혀 있어요. 이 글을 보내세요: ${text} ${url}`; }
  });
  $('#here')?.addEventListener('click', () => {
    if (!navigator.geolocation) { $('#live').textContent = '이 브라우저는 위치를 알려 주지 않아요. 아래에서 장소를 골라 주세요.'; return; }
    $('#live').textContent = '위치를 묻는 중이에요.';
    navigator.geolocation.getCurrentPosition(async (g) => {
      const p = { slug: 'here', name: '지금 있는 곳', addr: '', lat: Math.round(g.coords.latitude * 100) / 100, lon: Math.round(g.coords.longitude * 100) / 100 };
      if (await load(p)) { place = p; picked = null; $('#map')?.setAttribute('hidden', ''); $('#why')?.setAttribute('hidden', ''); draw(); scrollTo(0, 0); }
    }, () => { $('#live').textContent = '위치를 쓰지 않을게요. 아래에서 장소를 골라 주세요.'; }, { timeout: 10000 });
  });

  async function load(p) {
    $('#live').textContent = `${p.name} 날씨를 새로 받는 중이에요.`;
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({ latitude: p.lat, longitude: p.lon, hourly: HOURLY, wind_speed_unit: 'ms', timezone: 'Asia/Seoul', past_days: '3', forecast_days: '7', models: MODELS });
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
      if (!res.ok) throw new Error(res.status);
      const h = simulate(fromOpenMeteo(await res.json())).slice(72).map((r) => ({ ...r, depth: Math.floor(r.depth), lo: Math.round(r.lo), hi: Math.round(r.hi) }));
      if (h.length < 24) throw new Error('short');
      hours = h; nowTime = seoulNow();
      $('#live').textContent = `방금 받은 예보로 계산했어요.`;
      return true;
    } catch {
      $('#live').textContent = p.slug === 'here' ? '날씨를 받지 못했어요. 잠시 뒤에 다시 눌러 주세요.' : `새 예보를 받지 못해 ${D.madeAt} 예보로 보여 드려요.`;
      return false;
    }
  }

  // 다른 장소로 바꿔 끼울 때 쓴다(미리보기).
  document.addEventListener('nunmungchi:show', (e) => { place = e.detail.place; hours = unpack(e.detail.hours, D.start); picked = null; draw(); scrollTo(0, 0); });

  draw();
  if (D.page === 'place') store.set('last', { slug: place.slug, name: place.name });
  if (!D.sample) load(place).then((ok) => ok && draw());
}

// 눈덩이 굴리기. 붙는 눈이면 커지고 가루눈이면 부서진다.
function setupRoll(cur) {
  const svg = $('#scene'), ball = $('#ball'), trail = $('#trail'), bits = $('#bits'), done = $('#done'), say = $('#say'), btn = $('#push');
  const NS = 'http://www.w3.org/2000/svg';
  const R0 = 15, HEAD = 34, BODY = 50;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x, y, r, spin, path, part, drag = null, parts = [], timer = 0;
  const grow = { good: 1, press: 0.45, drip: 0.7, dry: 0, crust: 0, none: 0 };
  const words = { good: '손가락으로 눈덩이를 굴려 보세요', press: '꾹꾹 눌러 가며 굴려 보세요', dry: '굴려 보세요. 붙을까요?', crust: '굴려 보세요. 붙을까요?', drip: '굴려 보세요. 손이 젖을 거예요', none: '쌓인 눈이 얕아 풀이 보여요' };

  function paint() {
    ball.setAttribute('transform', `translate(${x} ${y - r})`);
    $('#b0').setAttribute('r', r);
    $('#b1').setAttribute('d', `M${-r * 0.93} ${r * 0.25}A${r * 0.98} ${r * 0.98} 0 0 0 ${r * 0.93} ${r * 0.25}A${r * 1.25} ${r * 1.1} 0 0 1 ${-r * 0.93} ${r * 0.25}`);
    $('#b2').setAttribute('transform', `rotate(${spin}) scale(${r / 15})`);
    trail.setAttribute('d', path);
    trail.setAttribute('stroke-width', Math.min(46, r * 1.1));
  }
  function reset() {
    cancelAnimationFrame(timer); parts = []; bits.replaceChildren(); done.replaceChildren();
    x = 92; y = 268; r = R0; spin = 0; part = 'body'; path = `M${x} ${y}`; ball.removeAttribute('hidden');
    const s = cur().state; say.textContent = words[s]; svg.dataset.state = s; btn.hidden = s === 'none';
    btn.textContent = '한 번 굴리기';
    if (s === 'none') ball.setAttribute('hidden', '');
    paint();
  }
  function puff(n) {
    if (calm) return;
    for (let i = 0; i < n && parts.length < 60; i++) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', 1.5 + Math.random() * 3); c.setAttribute('fill', '#fff'); c.setAttribute('stroke', '#b4c8d8');
      bits.append(c); parts.push({ c, x: x + (Math.random() - 0.5) * r * 2, y: y - r, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3, life: 40 });
    }
    cancelAnimationFrame(timer); timer = requestAnimationFrame(fall);
  }
  function fall() {
    parts = parts.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.c.setAttribute('cx', p.x); p.c.setAttribute('cy', p.y); if (--p.life <= 0) { p.c.remove(); return false; } return true; });
    if (parts.length) timer = requestAnimationFrame(fall);
  }
  function move(nx, ny) {
    const s = cur().state;
    if (s === 'none' || part === 'end') return;
    nx = Math.max(24, Math.min(366, nx)); ny = Math.max(222, Math.min(330, ny));
    const d = Math.hypot(nx - x, ny - y);
    if (d < 1) return;
    spin += (nx - x) * 3; x = nx; y = ny; path += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    if (path.length > 6000) path = `M${path.slice(-3000).split('L').slice(1).join('L')}`;
    if (grow[s]) {
      r = Math.min(part === 'body' ? BODY : HEAD, r + d * grow[s] * 0.028);
      if (s === 'drip' && Math.random() < 0.2) puff(1);
    } else {
      r = Math.max(7, r - d * 0.02); puff(2);
      if (r <= 7.5) say.textContent = s === 'dry' ? `영하의 가루눈이라 부서져요. 다른 시간의 눈으로 바꿔 보세요` : '겉이 얼어 깨져요. 다른 시간의 눈으로 바꿔 보세요';
    }
    paint();
    if (part === 'body' && r >= BODY) { stand(300, 276, BODY); part = 'head'; r = R0; x = 92; y = 268; path = `M${x} ${y}`; say.textContent = '몸통 완성. 이제 머리를 굴려요'; drag = null; navigator.vibrate?.(30); paint(); }
    else if (part === 'head' && r >= HEAD) finish();
  }
  const make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function stand(cx, cy, rad) {
    done.append(make('ellipse', { cx, cy, rx: rad * 1.05, ry: 9, fill: '#b4c8d8' }), make('circle', { cx, cy: cy - rad + 4, r: rad, fill: '#fff', stroke: '#16273a', 'stroke-width': 2.5 }));
  }
  function finish() {
    part = 'end'; drag = null; ball.setAttribute('hidden', ''); trail.setAttribute('d', ''); navigator.vibrate?.([30, 40, 60]);
    const g = make('g', { class: 'pop', style: 'transform-origin:300px 180px' });
    g.append(make('circle', { cx: 300, cy: 152, r: HEAD, fill: '#fff', stroke: '#16273a', 'stroke-width': 2.5 }),
      make('circle', { cx: 288, cy: 146, r: 3.4, fill: '#16273a' }), make('circle', { cx: 308, cy: 146, r: 3.4, fill: '#16273a' }),
      make('path', { d: 'M297 153l-24 7 24 3z', fill: '#d9772b' }), make('path', { d: 'M288 168q9 6 20-1', fill: 'none', stroke: '#16273a', 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
      make('path', { d: 'M318 188l13 34 12-5-13-34z', fill: '#bd3329' }), make('path', { d: 'M272 180q28 14 57 0l3 11q-31 15-63 0z', fill: '#bd3329' }));
    done.append(g);
    say.textContent = '눈사람 완성. 이 시간에 만나자고 보내 보세요'; btn.textContent = '다시 굴리기';
  }
  const at = (e) => { const b = svg.getBoundingClientRect(), k = 390 / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k + 56]; };
  ball.addEventListener('pointerdown', (e) => { drag = e.pointerId; ball.setPointerCapture?.(e.pointerId); e.preventDefault(); });
  ball.addEventListener('pointermove', (e) => { if (drag === e.pointerId) { const [px, py] = at(e); move(px, py + r); } });
  for (const t of ['pointerup', 'pointercancel']) ball.addEventListener(t, () => { drag = null; });
  let dir = 1;
  btn.addEventListener('click', () => {
    if (part === 'end') return reset();
    let n = calm ? 1 : 24; const dist = calm ? 240 : 10;
    const step = () => { if (x > 350) dir = -1; if (x < 40) dir = 1; move(x + dir * dist, y + (Math.sin(x / 40) * 2)); if (--n > 0 && part !== 'end') requestAnimationFrame(step); };
    step();
  });
  return { reset };
}

function kinds() {
  const k = $('#kinds'); if (!k) return;
  k.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of k.children) x.setAttribute('aria-pressed', x === b);
    let n = 0; for (const li of document.querySelectorAll('#places li')) { li.hidden = b.value !== '' && li.dataset.kind !== b.value; if (!li.hidden) n++; } $('#count').textContent = `${n}곳`; });
}
function lastPlace() {
  const a = $('#last'), v = store.get('last');
  if (a && v && D && v.slug !== D.place.slug) { a.href = `${D.base}p/${encodeURIComponent(v.slug)}/`; a.textContent = `지난번에 본 ${v.name} 다시 보기`; a.parentElement.hidden = false; }
}
