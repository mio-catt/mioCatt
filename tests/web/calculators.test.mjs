// 화면에서 떼어 낸 계산 로직(growth/calculator.js, skills/calculator.js)의 자동 시험 — DOM 없이 입력→출력만 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../../apps/web/src/features/' + p, import.meta.url), 'utf8');
const strip = s => s.replace(/\/\/.*$/gm, '');
const load = (src, names) => { const c = {}; vm.runInNewContext(src + '\nthis.api={' + names.join(',') + '}', c); return c.api; };
const plain = x => JSON.parse(JSON.stringify(x));
const G = load(read('growth/calculator.js'), ['gwNum', 'gwClamp', 'gwSum', 'gwRuns']), K = load(read('skills/calculator.js'), ['skVal']);

test('계산 파일은 DOM·화면 상태·저장소·네트워크를 쓰지 않는다', () => {
  for (const f of ['growth/calculator.js', 'skills/calculator.js', 'parties/matcher.js'])
    assert.ok(!/\b(document|window|localStorage|fetch|GW|PT|CM|\$|esc|safeUrl)\b/.test(strip(read(f))), f);
});

test('gwClamp: 범위 안으로 맞추고 입력을 바꾸지 않는다', () => {
  const g = { min: 1, max: 80, rec: 60 }, st = { cur: 10 }, before = JSON.stringify(st);
  assert.deepEqual(plain(G.gwClamp(g, st)), { known: true, min: 1, max: 80, cur: 10, tgt: 60 });   // 목표 미정 → 추천 레벨
  assert.equal(JSON.stringify(st), before);
  assert.deepEqual(plain(G.gwClamp(g, { cur: 999, tgt: 5 })), { known: true, min: 1, max: 80, cur: 80, tgt: 80 });   // 현재는 최대로, 목표는 현재 이상
  assert.deepEqual(plain(G.gwClamp(g, { cur: -4, tgt: 200 })), { known: true, min: 1, max: 80, cur: 1, tgt: 80 });
  assert.deepEqual(plain(G.gwClamp({ min: 1 }, {})), { known: false, min: 1, max: null, cur: 1, tgt: null });   // 최대 레벨을 모르면 계산하지 않음
  assert.equal(G.gwClamp({ min: 1, max: 'abc' }, {}).known, false);
});

const S = (cur, tgt, min = 1) => ({ known: true, min, max: 99, cur, tgt });

test('gwSum: 같은 재료는 id 로 합치고, 줄(row)별로 묶고, 숫자는 한국식 천 단위로', () => {
  const cost = [[{ id: 'g', name: '골드', count: 1000 }, { id: 'x', name: '경험치', count: 5, row: 1 }], [{ id: 'g', name: '골드', count: 2500 }]];
  const r = G.gwSum(cost, S(1, 3));
  assert.deepEqual(plain(r.rows), [[{ name: '골드', img: undefined, count: '3,500' }], [{ name: '경험치', img: undefined, count: '5' }]].map(row => row.map(x => { const o = { ...x }; delete o.img; return o; })));
  assert.deepEqual(plain(r.missing), []); assert.equal(r.invalid, 0);
});

test('gwSum: 수량 0 인 구간 / 재료가 안 드는 구간([]) / 자료 없음은 서로 다른 상태다', () => {
  const cost = [[], [{ id: 'g', name: '골드', count: 0 }], null, [{ id: 'g', name: '골드', count: 7 }]];
  const r = G.gwSum(cost, S(1, 5));
  assert.deepEqual(plain(r.missing), [3]);                      // 3→4 구간만 '자료 없음'
  assert.equal(r.invalid, 0);                                   // [] 와 0 은 오류가 아님
  assert.equal(r.rows[0][0].count, '7');
  assert.deepEqual(plain(G.gwSum([[], []], S(1, 3)).rows), []); // 전부 무료 구간이면 비어 있지만 '없음'이 아님
  assert.deepEqual(plain(G.gwSum([[], []], S(1, 3)).missing), []);
});

test('gwSum: 잘못된 수량·형식은 합계에서 빼고 invalid 로 센다(숨기지 않음)', () => {
  const cost = [[{ id: 'g', count: -1 }, { id: 'g', count: 1.5 }, { id: 'g', count: 'x' }, null, 5, { id: 'g', count: 4 }]];
  const r = G.gwSum(cost, S(1, 2)); assert.equal(r.invalid, 5); assert.equal(r.rows[0][0].count, '4');
});

test('gwSum: 시작 레벨이 min 이 아니어도 구간 위치가 맞다, 재료 id 가 없으면 이름으로 묶는다', () => {
  const cost = [[{ name: 'A', count: 1 }], [{ name: 'A', count: 2 }], [{ name: 'B', count: 4 }]];   // 10→11, 11→12, 12→13
  const r = G.gwSum(cost, S(11, 13, 10)); assert.deepEqual(plain(r.rows[0].map(x => [x.name, x.count])), [['A', '2'], ['B', '4']]);
});

test('gwRuns: 이어진 레벨을 구간으로 합치고 4곳이 넘으면 줄인다', () => {
  assert.equal(G.gwRuns([5, 6, 7, 9]), 'Lv.5→8, Lv.9→10');
  assert.equal(G.gwRuns([1, 3, 5, 7, 9, 11]), 'Lv.1→2, Lv.3→4, Lv.5→6, Lv.7→8 외 2곳');
});

test('skVal: 배열은 레벨 칸(마지막 칸을 넘지 않음), {base, step} 은 레벨에 따라 소수 자릿수를 맞춘다', () => {
  assert.equal(K.skVal(['10%', '12%', '15%'], 2), '12%'); assert.equal(K.skVal(['10%', '12%'], 9), '12%');
  assert.equal(K.skVal({ base: 40, step: 2.5, unit: '%' }, 1), '40.0%'); assert.equal(K.skVal({ base: 40, step: 2.5, unit: '%' }, 3), '45.0%');
  assert.equal(K.skVal({ base: 10, step: 3, dec: 0 }, 4), '19');
  assert.equal(K.skVal(null, 1), ''); assert.equal(K.skVal(7, 1), '7'); assert.equal(K.skVal('고정', 5), '고정');
});
