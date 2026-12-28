// GenRank.com 새 주가 나왔을 때만 답변을 받아 data/genrank.json에 저장한다.
import { read, write, getJson } from './lib.mjs';
import { digest } from '../src/genrank.js';

const key = process.env.GENRANK_API_KEY;
if (!key) { console.error('GENRANK_API_KEY 환경변수가 없습니다.'); process.exit(1); }
const api = (path) => getJson(`https://www.genrank.com/api/v2${path}`, { headers: { authorization: `Bearer ${key}` } });

const old = await read('data/genrank.json', null);
const { runs } = await api('/runs?language=ko&scope=national&weeks=4');
const latest = runs.filter((r) => r.status === 'completed').map((r) => r.week_start).sort().at(-1);
if (old && !old.sample && latest && old.week >= latest && !process.argv.includes('--force')) {
  console.log(`이미 ${old.week} 주 자료가 있어 다시 받지 않습니다.`);
  process.exit(0);
}
const { questions } = await read('data/questions.json');
const payload = await api(`/questions/results?language=ko&slugs=${questions.map((q) => q.slug).join(',')}`);
if (payload.missing?.length) console.warn('없는 질문:', payload.missing.join(', '));
const out = digest(payload, await read('data/places.json'));
if (!Object.keys(out.places).length) throw new Error('답변에서 장소를 하나도 찾지 못해 저장하지 않습니다.');
await write('data/genrank.json', out);
console.log(`${out.week} 주, 답변 ${out.answers}개, 장소 ${Object.keys(out.places).length}곳, 자리를 모르는 이름 ${out.unmatched.length}개`);
