import test from 'node:test';
import assert from 'node:assert/strict';
import { digest, matchPlace } from '../src/genrank.js';
const places = [{ slug: 'a', aliases: ['화천 산천어축제', '산천어축제'] }, { slug: 'b', aliases: ['덕유산'] }];
test('띄어쓰기가 달라도 같은 장소로 본다', () => { assert.equal(matchPlace('화천산천어축제', places), 'a'); assert.equal(matchPlace('오사카', places), null); });
test('답변에서 장소와 낱말을 센다', () => {
  const d = digest({ results: [{ question: { slug: 'q', text: '겨울 축제' }, week_start: '2026-12-27', models: [{ model_id: 'm', name: 'M' }],
    entities: [{ id: '1', name: '화천 산천어축제' }], cells_4w: { cells: [{ entity_id: '1', model_id: 'm', mentions: 3, trials: 4 }] },
    responses: [{ model_id: 'm', status: 'ok', response_text: '적설이 많아요', entities: [{ id: '1', name: '화천 산천어축제' }, { id: '9', name: '어딘가' }] }] }] }, places);
  assert.deepEqual(d.places.a, [{ q: 'q', models: ['m'], mentions4w: 3 }]);
  assert.equal(d.words.적설, 1); assert.equal(d.words.눈사람, 0); assert.deepEqual(d.unmatched, [['어딘가', 1]]);
  assert.ok(!JSON.stringify(d).includes('많아요'));
});
