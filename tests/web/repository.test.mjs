// characters/repository.js — 정적 JSON 과 아티팩트 DB 가 같은 카탈로그 모델(정규화·ID 인덱스·리비전)을 돌려주는지 (이슈 §4)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { revisionOf } from '../../tools/deploy/build_catalog.mjs';

const src = readFileSync(new URL('../../apps/web/src/features/characters/repository.js', import.meta.url), 'utf8');
const names = readFileSync(new URL('../../apps/web/src/shared/asset-names.js', import.meta.url), 'utf8');   // id → 파일 이름표(정적 사이트의 이미지 주소)
const real = readFileSync(new URL('../../character-site/data/characters.json', import.meta.url), 'utf8');
function load() {
  const ctx = { window: {}, Object, Array, JSON, Math, Error }; vm.runInNewContext(names + '\n' + src + '\nthis.api={ASSET_FILE:ASSET_FILE,CAT:CAT,catRows:catRows,catIndex:catIndex,catValid:catValid,catDocs:catDocs,catRawOf:catRawOf,catFromText:catFromText,catSha256:catSha256,catRevision:catRevision,catRevisionNow:catRevisionNow}', ctx);
  return { ...ctx.api, window: ctx.window };
}
const R = load(), plain = x => JSON.parse(JSON.stringify(x));

test('SHA-256 구현이 표준과 같다(빈 문자열·경계 길이·한글·긴 글)', () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64), 'a'.repeat(65), '한글 이모지 😀 \u0000 끝', '가'.repeat(5000), JSON.stringify(JSON.parse(real)).slice(0, 200000)])
    assert.equal(R.catSha256(s), createHash('sha256').update(s, 'utf8').digest('hex'), s.slice(0, 20));
});

test('리비전: 화면 쪽 계산이 빌드 도구의 리비전과 같고, data/catalog/index.json 에 적힌 값과 같다', () => {
  const obj = JSON.parse(real), idx = JSON.parse(readFileSync(new URL('../../character-site/data/catalog/index.json', import.meta.url), 'utf8'));
  assert.equal(R.catRevision(obj), revisionOf(obj)); assert.equal(R.catRevision(obj), idx.revision);
  const shuffled = Object.fromEntries(Object.entries(obj).reverse().map(([k, v]) => [k, Object.fromEntries(Object.entries(v).reverse())]));
  assert.equal(R.catRevision(shuffled), idx.revision);   // 키 순서와 무관
});

test('정적 JSON 과 아티팩트 DB 는 같은 모델을 돌려준다(같은 문서 → 같은 store·인덱스·리비전)', () => {
  const obj = JSON.parse(real);
  const fromStatic = R.catFromText(real);                                              // 정적: 글자 → 읽기 결과
  const fromDb = { docs: Object.keys(obj).reverse().map(id => ({ id, data: () => obj[id] })) };   // 아티팩트: 문서 묶음(순서 뒤죽박죽)
  const a = R.catRows(fromStatic.docs), b = R.catRows(fromDb.docs);
  assert.deepEqual(a.map(c => c.id), b.map(c => c.id));                                // order → id 순으로 같은 정렬
  assert.equal(a.length, Object.keys(obj).length, '문서 수만큼 읽어요(캐릭터가 늘어도 고정 숫자에 의존하지 않아요)'); assert.ok(a.every((c, i) => i === 0 || (a[i - 1].order || 0) <= (c.order || 0)));
  // 에셋 주소는 정적에서만 /_blob/<id> → assets/NTE_img_….webp(이름표) 로 바뀌고(아티팩트는 실행 환경이 /_blob 을 해석), 그것 말고는 모든 필드가 같다
  const asStatic = x => JSON.parse(JSON.stringify(x).replace(/"\/_blob\/([0-9a-f]{32})"/g, (m, id) => { assert.ok(R.ASSET_FILE[id], '이름표에 없는 에셋 id: ' + id); return '"assets/' + R.ASSET_FILE[id] + '"'; }));
  assert.deepEqual(plain(a), plain(asStatic(b)));
  const ia = R.catIndex(a); assert.equal(ia.p11, a.find(c => c.id === 'p11')); assert.equal(ia.p11.name, '호토리');   // 인덱스는 store 안의 같은 객체
  assert.equal(R.catRevision(fromStatic.raw()), R.catRevision(R.catRawOf(fromDb.docs)));       // 치환 전 원본으로 계산해서 두 읽기 방식의 리비전이 같다
});

test('정적 JSON 검증: 빈 파일·배열·잘못된 항목은 빈 카탈로그로 착각하지 않고 오류', () => {
  for (const bad of ['{}', '[]', 'null', '"x"', '{"a":null}', '{"a":[]}', '{"a":1}', '{"a":{},"b":[1]}']) assert.throws(() => R.catFromText(bad), /카탈로그 형식 오류/, bad);
  assert.throws(() => R.catFromText('{oops'));
  assert.doesNotThrow(() => R.catFromText('{"a":{}}'));
});

test('에셋 주소 치환은 값이 정확히 /_blob/<32자리> 일 때만(이름표에 있으면 NTE_img_ 파일 이름, 없으면 옛 <id>.webp)', () => {
  const k = 'a'.repeat(32), c = R.catRows(R.catFromText(JSON.stringify({ x: { img: '/_blob/' + k, text: '설명 /_blob/' + k + ' 끝', short: '/_blob/abc', list: ['/_blob/' + k] } })).docs)[0];
  assert.equal(c.img, 'assets/' + k + '.webp'); assert.equal(c.text, '설명 /_blob/' + k + ' 끝'); assert.equal(c.short, '/_blob/abc'); assert.equal(c.list[0], 'assets/' + k + '.webp');
  const id = Object.keys(R.ASSET_FILE)[0], d = R.catRows(R.catFromText(JSON.stringify({ x: { img: '/_blob/' + id } })).docs)[0];
  assert.equal(d.img, 'assets/' + R.ASSET_FILE[id]); assert.match(d.img, /^assets\/NTE_img_[A-Za-z]+_.+\.webp$/);
});

test('로딩 상태·리비전: 준비되기 전에는 빈 값, 준비되면 한 번만 계산해 기억한다', () => {
  const r = load(); assert.equal(r.CAT.state, 'loading'); assert.equal(r.catRevisionNow(), '');
  const c = r.catFromText(real); r.CAT.state = 'ready'; r.CAT.raw = c.raw;
  const v = r.catRevisionNow(); assert.match(v, /^[0-9a-f]{16}$/); r.CAT.raw = () => { throw new Error('다시 계산하면 안 돼요'); }; assert.equal(r.catRevisionNow(), v);
  assert.equal(typeof r.window.NTE_CAT.get, 'function'); assert.equal(r.window.NTE_CAT.get('nope'), null);
});

test('이 파일은 DOM·네트워크·저장소를 쓰지 않는다', () => {
  assert.ok(!/\b(document|localStorage|fetch|XMLHttpRequest|\$\()/.test(src.replace(/\/\/.*$/gm, '')));
});
