// 자료를 읽어 dist/에 장소와 질문마다 따로 열리는 HTML을 만든다.
import { mkdir, writeFile, readFile, cp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { root, read } from './lib.mjs';
import { esc, unpack, outlook, verdict, strip, glyph, sizeLine, SIZES, KIT, nowLine, dayName, clock } from '../src/view.js';
import { STATES } from '../src/model.js';

const SITE = (process.env.SITE_URL ?? 'http://localhost:8080/').replace(/\/?$/, '/');
const BASE = new URL(SITE).pathname;
const REPO = process.env.REPO_URL ?? '';
const all = await read('data/places.json');
const F = await read('data/forecast.json'), G = await read('data/genrank.json'), H = await read('data/history.json', { places: {} });
const sample = Boolean(F.sample || G.sample || H.sample);
if (sample && process.env.REQUIRE_REAL) throw new Error('시험용 자료로는 배포하지 않습니다.');
const made = new Date(Date.parse(F.fetchedAt) + 9 * 36e5).toISOString();
const now = sample ? `${F.start.slice(0, 10)}T09:00` : `${made.slice(0, 13)}:00`;
const today = now.slice(0, 10);
const madeAt = `${Number(made.slice(5, 7))}월 ${Number(made.slice(8, 10))}일 ${clock(Number(made.slice(11, 13)))}`;
const [wy, wm, wd] = G.week.split('-').map(Number);
const week = `${wy}년 ${wm}월 ${wd}일 주 측정`;
const w = G.words;
const qurl = (slug) => `https://www.genrank.com/ko-kr/q/${slug}`;
const qtext = Object.fromEntries(G.questions.map((q) => [q.slug, q.text]));

const places = all.filter((p) => G.places[p.slug] && F.places[p.slug]).map((p) => {
  const hours = unpack(F.places[p.slug].hours, F.start);
  const o = outlook(hours, now);
  const rec = G.places[p.slug].slice().sort((a, b) => b.mentions4w - a.mentions4w);
  return { ...p, rows: F.places[p.slug].hours, hours, o, v: verdict(o, today), rec, score: rec.reduce((s, r) => s + r.mentions4w, 0), hist: H.places[p.slug] };
});
if (!places.length) throw new Error('보여 줄 장소가 없습니다. 자료를 먼저 받으세요.');
// 5cm 이상 쌓인 곳, 그보다 얕은 곳, 이번 주에 안 뭉쳐지는 곳 순서. 앞의 두 묶음은 뭉쳐지는 시각이 이른 순서.
const key = (p) => {
  const w = p.o.next ?? p.o.press;
  const head = w ? `${p.o.depth >= 5 ? 0 : 1}${w.day}${String(w.start).padStart(2, '0')}${p.o.next ? 0 : 1}` : p.o.now.depth >= 2 ? '3' : '4';
  return head + String(9999 - p.score).padStart(4, '0');
};
const sorted = [...places].sort((a, b) => key(a).localeCompare(key(b)));
const lead = sorted.find((p) => p.kind === '축제' && p.o.next) ?? sorted[0];

const LOGO = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="18" r="7" fill="#fff" stroke="#16273a" stroke-width="2"/><circle cx="13" cy="7.5" r="4.7" fill="#fff" stroke="#16273a" stroke-width="2"/><path d="M8 11.5q5 2.4 10 0" stroke="#bd3329" stroke-width="2.6" fill="none"/></svg>';

const scene = (state) => `<div class="scene"><p class="say" id="say" aria-live="polite">손가락으로 눈덩이를 굴려 보세요</p>
<svg id="scene" viewBox="0 56 390 294" role="img" aria-label="눈밭 위의 눈덩이" data-state="${state}">
<rect width="390" height="350" fill="#c9d8e3"/>
<path d="M0 178 64 122l38 30 54-62 58 66 40-32 62 48 74-52v230H0z" fill="#aebfce"/>
<path d="M0 200c60-26 120-30 190-14s140 6 200-14v178H0z" fill="#e4ecf1"/>
<g fill="#2f4d44"><path d="M28 206l13-38 13 38zM33 186l8-26 8 26zM344 198l12-36 12 36zM349 180l7-24 7 24zM322 200l9-26 9 26z"/></g>
<path d="M0 216c90-20 230-22 390-4v138H0z" fill="#fbfcfc"/>
<path d="M0 262c60 8 90-6 150-2s120 16 240 2M0 312c90-10 200 12 390-4" fill="none" stroke="#dbe5ec" stroke-width="3"/>
<path id="trail" d="M92 268" fill="none" stroke="#b59a60" stroke-opacity=".55" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/>
<g id="done"></g>
<g id="ball" transform="translate(92 253)"${state === 'none' ? ' hidden' : ''}><circle id="b0" r="15" fill="#fff" stroke="#16273a" stroke-width="2.5"/><path id="b1" d="M-13.9 3.7A14.7 14.7 0 0 0 13.9 3.7A18.7 16.5 0 0 1 -13.9 3.7" fill="#b4c8d8"/><g id="b2" stroke="#b59a60" stroke-width="1.4" stroke-linecap="round"><path d="M-6-6l3 2M4-9l-1 4M7 0l-4 1M-3 5l2-3"/></g><circle r="30" fill="transparent"/></g>
<g id="bits"></g></svg></div>
<div class="roll"><button type="button" class="btn red" id="push">한 번 굴리기</button><button type="button" class="btn line" id="best" hidden></button></div>`;

const recLine = (p) => p.rec.map((r) => {
  const names = r.models.map((m) => G.models[m]).filter(Boolean);
  return `<p>“${esc(qtext[r.q])}”라고 물었을 때 ${names.length ? `이번 주엔 AI ${names.length}개(${names.map(esc).join(', ')})가 추천했어요.` : '지난 4주 안에 추천된 적이 있어요.'} <a href="${qurl(r.q)}">GenRank.com에서 답변 원문 보기</a> <span class="src">(${week})</span></p>`;
}).join('');
const histLine = (p) => p.hist ? `<p>지난 열 겨울 동안 한 해 평균 ${p.hist.snowDays}일은 낮에 눈이 쌓여 있었고, 그중 뭉쳐지는 날은 ${p.hist.goodDays}일이었어요.</p>` : '';

const panel = (p, head) => `${head}
<p class="sub" id="sub">${esc(p.v.sub)}</p>
${scene(p.o.now.state)}
<div class="acts"><button type="button" class="btn" id="ics"${p.o.next || p.o.press ? '' : ' hidden'}>캘린더에 넣기</button><button type="button" class="btn line" id="share">같이 갈 사람에게 보내기</button><a class="btn line" id="map" href="https://map.kakao.com/link/search/${encodeURIComponent(p.name)}">길찾기</a></div>
<p class="live" id="live" aria-live="polite">${madeAt} 예보로 계산했어요.</p>
<h2>시간마다 눈이 달라요</h2>
<p id="when">${nowLine(p.o.now)}</p>
<div class="strip" id="strip">${strip(p.hours, today, now)}</div>
<ul class="key">${['good', 'press', 'dry', 'crust', 'drip', 'none'].map((s) => `<li>${glyph(s)}${STATES[s].label}</li>`).join('')}</ul>
<h2>눈사람은 얼마나 크게</h2>
<div class="sizes" id="sizes">${SIZES.map((s) => `<button type="button" value="${s.cm}" aria-pressed="${s.cm === 90}">${s.label}</button>`).join('')}</div>
<p id="size">${sizeLine(90, p.o.now)}</p>
<h2>이 눈엔 이걸 챙겨요</h2>
<ul class="kit" id="kit">${KIT[p.o.now.state].map((k) => `<li>${k}</li>`).join('')}</ul>`;

const h1 = (p) => `<h1><span id="name">${esc(p.name)}</span><span id="head">${p.v.head}</span></h1>`;
const item = (p) => {
  const st = p.o.next ? 'good' : p.o.press ? 'press' : p.o.now.state === 'good' ? 'dry' : p.o.now.state;
  return `<li data-kind="${p.kind}"><a href="${BASE}p/${p.slug}/">${glyph(st)}<b>${esc(p.name)}</b><span>${p.v.head}${p.o.next || p.o.press ? ` <i>눈 ${p.o.depth}cm</i>` : ''}</span></a></li>`;
};
const json = (p, page) => `<script type="application/json" id="data">${JSON.stringify({ page, base: BASE, sample, now, madeAt, start: F.start, place: { slug: p.slug, name: p.name, addr: p.addr, lat: p.lat, lon: p.lon }, hours: p.rows }).replace(/</g, '\\u003c')}</script>`;

function html({ path, title, desc, og, body, data = '', ld = null }) {
  const url = SITE + path;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="눈뭉치"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}og/${og}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f3f6f7"><link rel="icon" href="${BASE}icon.svg" type="image/svg+xml"><link rel="stylesheet" href="${BASE}style.css">${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
${sample ? '<div class="note">시험용 자료로 만든 화면이에요. 실제 예보와 추천이 아니에요.</div>' : ''}
<header><a class="mark" href="${BASE}">${LOGO}눈뭉치</a><button type="button" class="plain" id="here"${data ? '' : ' hidden'}>내가 있는 곳은?</button></header>
<main>${body}</main>
<footer><p>AI 추천 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${week}). AI가 추천한 횟수일 뿐, 어디가 더 좋다는 뜻은 아니에요.</p>
<p>날씨 출처: <a href="https://open-meteo.com/">Open-Meteo</a>(CC BY 4.0). 눈 상태는 예보로 계산한 어림값이고, 쌓인 눈은 예보 모형 네 개의 가운데 값이라 좁은 곳에 몰아서 내린 눈은 놓칠 수 있어요. 스키장에 뿌린 인공눈은 셈에 넣지 않았어요. 얼음과 도로 사정은 떠나기 전에 축제장에 확인하세요.</p>
<p><a href="${BASE}why/">왜 어떤 눈은 안 뭉쳐질까</a>${REPO ? ` · <a href="${esc(REPO)}">소스 코드</a>` : ''}</p></footer>
${data}<script type="module" src="${BASE}app.js"></script></body></html>`;
}

const pages = [];
const add = (path, o) => pages.push({ path, html: html({ path, ...o }) });

add('', { title: '눈뭉치 | AI가 추천한 겨울 여행지, 눈사람은 언제 뭉쳐질까', desc: `아이와 눈사람 만들러 갈 곳을 고를 때, 눈이 손에 붙는 시간을 알려 줘요. 이번 주 AI 추천지 ${places.length}곳을 시간마다 계산했어요.`, og: 'index', data: json(lead, 'index'),
  body: `<p class="for">AI가 추천한 겨울 여행지에서 눈사람이 뭉쳐지는 시간을 알려 줘요.${G.sample || w.뭉침 ? '' : ` 이번 주 AI 답변 ${G.texts ?? G.answers}개 가운데 눈이 뭉치는지 말한 답은 하나도 없었어요.`}</p>${panel(lead, h1(lead))}
<h2>눈이 넉넉한 곳부터</h2><p hidden><a id="last" href="${BASE}">지난번에 본 곳</a></p>
<p class="src">이번 주 AI가 추천한 곳 중 자리를 아는 <span id="count">${places.length}곳</span>이에요. 5cm 이상 쌓인 곳을 앞에, 그 안에서는 먼저 뭉쳐지는 순서로 놓았어요. (${week}) <a href="${qurl(G.questions[0].slug)}">GenRank.com에서 원문 보기</a></p>
<div class="kinds" id="kinds"><button type="button" value="" aria-pressed="true">전부</button>${[...new Set(all.map((p) => p.kind))].map((k) => `<button type="button" value="${k}" aria-pressed="false">${k}</button>`).join('')}</div>
<ul class="places" id="places">${sorted.map(item).join('')}</ul>` });

for (const p of places) {
  const near = sorted.filter((x) => x.slug !== p.slug && x.o.next).slice(0, 5);
  add(`p/${p.slug}/`, { title: `${p.name} 눈사람, 언제 뭉쳐질까 | 눈뭉치`, desc: `${p.name}: ${p.v.head}. ${p.v.sub} (${madeAt} 예보)`, og: p.slug, data: json(p, 'place'),
    ld: { '@context': 'https://schema.org', '@type': 'Place', name: p.name, address: p.addr },
    body: `${panel(p, h1(p))}<div id="why"><h2>AI는 왜 여기를 꺼냈나</h2>${recLine(p)}${histLine(p)}</div>${near.length ? `<h2>먼저 뭉쳐지는 다른 곳</h2><ul class="places">${near.map(item).join('')}</ul>` : ''}` });
}
for (const q of G.questions) {
  const list = sorted.filter((p) => p.rec.some((r) => r.q === q.slug));
  if (!list.length) continue;
  add(`q/${q.slug}/`, { title: `“${q.text}” AI 추천지의 눈 상태 | 눈뭉치`, desc: `AI에게 “${q.text}”라고 물어 나온 ${list.length}곳에서 눈사람이 뭉쳐지는 시간을 모았어요.`, og: 'index',
    body: `<h1>“${esc(q.text)}”라고 물으면 나오는 곳의 눈</h1><p class="sub">${list.length}곳이에요. 5cm 이상 쌓인 곳을 앞에, 그 안에서는 먼저 뭉쳐지는 순서로 놓았어요.</p><p class="src">${week}. <a href="${qurl(q.slug)}">GenRank.com에서 답변 원문 보기</a></p><ul class="places">${list.map(item).join('')}</ul>` });
}

const hist = places.filter((p) => p.hist && p.hist.snowDays >= 5).map((p) => ({ ...p, share: Math.round((p.hist.goodDays / p.hist.snowDays) * 100) }));
const most = [...hist].sort((a, b) => b.hist.snowDays - a.hist.snowDays).slice(0, 8);
const said = `이번 주 AI 답변 ${G.texts ?? G.answers}개를 읽어 보니 눈사람을 꺼낸 답은 ${w.눈사람}개, 눈이 뭉치는지 말한 답은 ${w.뭉침}개였어요.`;
add('why/', { title: '왜 어떤 눈은 안 뭉쳐질까 | 눈뭉치', desc: '눈이 많이 쌓인 곳일수록 눈사람이 잘 만들어질까? 물기 0%면 산더미처럼 쌓여도 안 뭉쳐져요.', og: 'why',
  body: `<h1>눈이 많아도 눈사람이 안 되는 날</h1><p class="sub">눈알갱이는 물기가 있어야 서로 붙어요. 너무 추우면 물기가 0%라 산더미처럼 쌓여도 손에서 흩어져요.</p>
<h2>눈 많은 추천지 ${most.length}곳의 지난 열 겨울</h2><table><tr><th>곳</th><th class="n">눈 쌓인 날</th><th class="n">뭉쳐진 날</th></tr>${most.map((p) => `<tr><td><a href="${BASE}p/${p.slug}/">${esc(p.name)}</a></td><td class="n">${p.hist.snowDays}일</td><td class="n">${p.hist.goodDays}일 (${p.share}%)</td></tr>`).join('')}</table>
<p class="src">한 해 평균. 12월부터 2월까지 낮 10시~오후 5시에 눈이 3cm 넘게 쌓인 날과, 그중 두 시간 넘게 뭉쳐진 날이에요. Open-Meteo 과거 날씨로 계산했어요.</p>
<h2>AI는 눈 상태를 말해 줄까</h2><p>${G.sample ? '실제 자료를 받으면 여기에 AI 답변을 센 결과가 나와요.' : said} <a href="${qurl(G.questions[0].slug)}">GenRank.com에서 원문 보기</a> <span class="src">(${week})</span></p>
<h2>뭉쳐지는지 이렇게 계산해요</h2><p>장소마다 기온, 습도, 바람, 구름, 햇빛, 눈과 비 예보를 받아요. 맨 위 4cm 눈이 한 시간에 얼마나 녹고 어는지 셈해서 물기를 따라가요.</p>
<table><tr><th>눈의 물기</th><th>손에 쥐면</th></tr><tr><td>0%</td><td>흩어져요</td></tr><tr><td>3%까지</td><td>가볍게 쥐어도 붙어요</td></tr><tr><td>3~8%</td><td>잘 붙고 물은 안 나와요</td></tr><tr><td>8% 넘게</td><td>쥐면 물이 나와요</td></tr></table>
<p class="src">물기 구분은 국제 계절 적설 분류를 따랐어요. <a href="https://avalanche.org/avalanche-encyclopedia/snowpack/snow-metamorphism/melt/water-content/">손으로 확인하는 법 보기</a></p>` });

const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
for (const p of pages) { const d = new URL(p.path, dist); await mkdir(d, { recursive: true }); await writeFile(new URL('index.html', d), p.html); }
for (const f of ['app.js', 'model.js', 'view.js', 'style.css']) await cp(new URL(`src/${f}`, root), new URL(f, dist));
for (const d of ['fonts', 'og']) if (existsSync(new URL(`assets/${d}`, root))) await cp(new URL(`assets/${d}`, root), new URL(d, dist), { recursive: true });
await writeFile(new URL('icon.svg', dist), LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
await writeFile(new URL('404.html', dist), html({ path: '404.html', title: '없는 주소예요 | 눈뭉치', desc: '주소가 바뀌었거나 이번 주 추천에서 빠진 곳이에요.', og: 'index', body: `<h1>이 주소엔 눈이 안 내렸어요</h1><p class="sub">이번 주 AI 추천에서 빠진 곳일 수 있어요.</p><p><a class="btn" href="${BASE}">추천지 전부 보기</a></p>` }));
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${SITE}${p.path}</loc><lastmod>${made.slice(0, 10)}</lastmod></url>`).join('')}</urlset>`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
await writeFile(new URL('.nojekyll', dist), '');
console.log(`${pages.length}쪽을 만들었습니다${sample ? ' (시험용 자료)' : ''}.`);
