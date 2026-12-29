// GenRank.com 응답에서 이 서비스에 필요한 것만 뽑는다. 답변 원문은 저장하지 않는다.
const WORDS = {
  눈사람: /눈사람/, 뭉침: /뭉쳐|뭉치|뭉친|습설|가루눈|함박눈/, 적설: /적설|눈이 쌓|쌓인 눈/, 기온: /기온|영하|영상 \d|도까지 떨어/,
};

export function matchPlace(name, places) {
  const n = name.replace(/\s+/g, '');
  let best = null;
  for (const p of places) for (const a of p.aliases) {
    const k = a.replace(/\s+/g, '');
    if (n.includes(k) && (!best || k.length > best.len)) best = { slug: p.slug, len: k.length };
  }
  return best?.slug ?? null;
}

export function digest(payload, places) {
  const week = payload.results.map((r) => r.week_start).sort().at(-1);
  const models = {};
  const byPlace = {};
  const unmatched = new Map();
  const words = Object.fromEntries(Object.keys(WORDS).map((k) => [k, 0]));
  let answers = 0, texts = 0;
  const matched = {};
  const questions = payload.results.map((r) => {
    for (const m of r.models) models[m.model_id] = m.name;
    const names = Object.fromEntries((r.entities ?? []).map((e) => [e.id, e.name]));
    const seen = {};
    for (const a of r.responses.filter((x) => x.status === 'ok')) {
      answers += 1;
      if (a.response_text) texts += 1;
      for (const [k, re] of Object.entries(WORDS)) if (re.test(a.response_text ?? '')) words[k] += 1;
      for (const e of a.entities ?? []) {
        const slug = matchPlace(e.name, places);
        if (slug) { (seen[slug] ??= new Set()).add(a.model_id); (matched[slug] ??= new Set()).add(e.name); }
        else unmatched.set(e.name, (unmatched.get(e.name) ?? 0) + 1);
      }
    }
    // 4주 동안 몇 번 물어 몇 번 나왔는지. 같은 장소의 다른 이름이 섞이면 큰 쪽을 쓴다.
    const four = {};
    for (const c of r.cells_4w?.cells ?? []) {
      const slug = names[c.entity_id] && matchPlace(names[c.entity_id], places);
      if (!slug || !c.mentions) continue;
      const cell = ((four[slug] ??= {})[c.model_id] ??= 0);
      four[slug][c.model_id] = Math.max(cell, c.mentions);
    }
    const slugs = new Set([...Object.keys(seen), ...Object.keys(four)]);
    for (const slug of slugs) {
      const mentions = Object.values(four[slug] ?? {}).reduce((x, y) => x + y, 0);
      (byPlace[slug] ??= []).push({ q: r.question.slug, models: [...(seen[slug] ?? [])], mentions4w: mentions });
    }
    return { slug: r.question.slug, text: r.question.text, week: r.week_start, places: [...slugs] };
  });
  return { week, fetchedAt: new Date().toISOString(), models, questions, places: byPlace, answers, texts, words, matched: Object.fromEntries(Object.entries(matched).map(([k, v]) => [k, [...v]])), unmatched: [...unmatched].sort((a, b) => b[1] - a[1]) };
}
