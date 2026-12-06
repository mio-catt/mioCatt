// 파티 매칭(parties/matcher.js)·글 해석·보유 저장(parties/board.js)의 자동 시험. 화면 전체를 띄우지 않고 해당 코드만 꺼내 실행해요.
// 이슈 §5.3: 슬롯별 후보의 돌파 조건을 확인하고, 한 캐릭터를 한 파티의 여러 슬롯에 배치하지 않는다. 보유 목록은 브라우저 저장소에서만.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/parties/board.js', import.meta.url), 'utf8');
const matcher = readFileSync(new URL('../../apps/web/src/features/parties/matcher.js', import.meta.url), 'utf8');
const between = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a + ' ~ ' + b); return src.slice(i, j); };

function load(stored) {
  const ls = { data: stored === undefined ? {} : { 'nte-owned': stored }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } };
  const code = [
    'var PT_SLOTS = 4, PT_DS = 800, PT_TI = 40;',
    'var PT = { owned: {} };',
    between('try { var po0', 'function ptCh('),   // 저장된 보유 목록 읽기 + 저장 함수
    between('function ptParse(', 'function ptStat('), // 글 해석
    matcher,                                          // 매칭(parties/matcher.js, 순수 함수)
    'this.api = { PT: PT, ptParse: ptParse, ptMatch: ptMatch, ptSaveOwned: ptSaveOwned };'
  ].join('\n');
  const ctx = { localStorage: ls, JSON, Object, Math, Array, Date }; vm.runInNewContext(code, ctx);
  return { ...ctx.api, ls };
}
const plain = x => JSON.parse(JSON.stringify(x)); // vm 안에서 만든 배열은 prototype 이 달라 deepEqual 전에 평범한 값으로 바꿔요
const slot = (...o) => ({ r: '', o });
const run = (owned, slots) => load().ptMatch(slots, owned);   // 매칭은 보유 자료를 인자로 받는 순수 함수

test('돌파 조건: 보유 돌파가 후보의 최소 돌파 이상일 때만 채운다(0돌 보유도 보유)', () => {
  assert.equal(run({ a: 2 }, [slot(['a', 2])]).n, 1);
  assert.equal(run({ a: 1 }, [slot(['a', 2])]).n, 0);
  assert.equal(run({ a: 0 }, [slot(['a', 0])]).n, 1);
  assert.equal(run({}, [slot(['a', 0])]).n, 0);
  assert.equal(run({ a: 6 }, [slot(['a', 6])]).n, 1);
});

test('같은 캐릭터는 한 파티 안에서 한 슬롯만 채운다', () => {
  const r = run({ a: 6 }, [slot(['a', 0]), slot(['a', 0])]);
  assert.equal(r.n, 1);
  assert.equal(r.as.filter(x => x === 'a').length, 1);
});

test('대체 후보를 함께 고려해 최대한 많은 슬롯을 채운다(욕심쟁이 배치로는 실패하는 경우)', () => {
  // 슬롯1 은 a 또는 b, 슬롯2 는 a 만. a 를 슬롯1 에 먼저 쓰면 슬롯2 가 비므로 b→슬롯1, a→슬롯2 여야 해요.
  const r = run({ a: 0, b: 0 }, [slot(['a', 0], ['b', 0]), slot(['a', 0])]);
  assert.equal(r.n, 2); assert.deepEqual(plain(r.as), ['b', 'a']);
});

test('후보마다 돌파 조건이 달라도 만족하는 후보로 채운다', () => {
  const r = run({ a: 1, b: 4 }, [slot(['a', 3], ['b', 4])]);
  assert.equal(r.n, 1); assert.deepEqual(plain(r.as), ['b']);
});

test('채울 수 없는 슬롯은 비워 두고 나머지를 채운다(부족한 수 = 슬롯 수 - n)', () => {
  const r = run({ a: 0, c: 0 }, [slot(['a', 0]), slot(['b', 0]), slot(['c', 0]), slot(['d', 0])]);
  assert.equal(r.n, 2); assert.deepEqual(plain([r.as[0], r.as[1] ?? null, r.as[2], r.as[3] ?? null]), ['a', null, 'c', null]);
});

test('슬롯 4개·후보 4개 최대 크기에서도 즉시 끝난다', () => {
  const s = [0, 1, 2, 3].map(i => slot(...[0, 1, 2, 3].map(j => ['c' + ((i + j) % 6), 0])));
  const owned = Object.fromEntries(['c0', 'c1', 'c2', 'c3', 'c4', 'c5'].map(k => [k, 6]));
  const t = Date.now(); assert.equal(run(owned, s).n, 4); assert.ok(Date.now() - t < 200);
});

test('글 해석: 슬롯 1~4, 후보 1~4, 돌파 0~6 밖이면 버리거나 거절한다', () => {
  const { ptParse } = load(), ok = m => JSON.stringify({ v: 1, ti: '제목', ds: '', m });
  assert.ok(ptParse(ok([{ r: '', o: [['a', 0]] }])));
  assert.equal(ptParse(ok([])), null);
  assert.equal(ptParse(ok([1, 2, 3, 4, 5].map(() => ({ r: '', o: [['a', 0]] })))), null);
  assert.equal(ptParse(ok([{ r: '', o: [] }])), null);
  assert.equal(ptParse(ok([{ r: '', o: [['a', 0], ['b', 0], ['c', 0], ['d', 0], ['e', 0]] }])), null);
  assert.equal(ptParse(ok([{ r: '', o: [['a', 7]] }])), null);   // 후보가 모두 무효면 슬롯이 비어 글 전체를 거절
  assert.deepEqual(plain(ptParse(ok([{ r: '', o: [['a', 7], ['b', 3]] }])).m[0].o), [['b', 3]]);   // 무효 후보만 버림
  assert.equal(ptParse('{oops'), null); assert.equal(ptParse(JSON.stringify({ v: 2, ti: 't', ds: '', m: [] })), null);
});

test('보유 목록은 브라우저 저장소에서만 읽고, 이상한 값은 버린다', () => {
  const t = load(JSON.stringify({ a: 3, b: 0, c: 7, d: -1, e: '2', f: null, g: 2.7 }));
  assert.deepEqual({ ...t.PT.owned }, { a: 3, b: 0, g: 2 });
  assert.deepEqual({ ...load('깨진 json').PT.owned }, {});
  assert.deepEqual({ ...load('[1,2]').PT.owned }, {});   // 배열이 와도 이상한 키는 걸러져요
  t.PT.owned.z = 4; t.ptSaveOwned(); assert.equal(JSON.parse(t.ls.data['nte-owned']).z, 4);
  // 서버로 보내는 코드 경로에 보유 목록이 섞이지 않는다
  assert.ok(!/pm\s*=\s*\{[^}]*owned/.test(src) && !/ghCall\([^)]*owned/.test(src));
});

test('매칭은 순수 함수다: 같은 입력이면 같은 결과, 입력을 바꾸지 않고, 화면·저장소·서버 이름을 쓰지 않는다', () => {
  const owned = { a: 1, b: 2 }, slots = [slot(['a', 0], ['b', 0]), slot(['b', 2])], snap = JSON.stringify([owned, slots]);
  assert.deepEqual(plain(run(owned, slots)), plain(run(owned, slots)));
  assert.equal(JSON.stringify([owned, slots]), snap);
  assert.ok(!/\b(PT|CM|document|window|localStorage|fetch|\$)\b/.test(matcher.replace(/\/\/.*$/gm, '')), 'matcher.js 는 화면 상태·DOM·저장소·네트워크를 쓰면 안 돼요');
});
