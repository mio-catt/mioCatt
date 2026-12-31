// 캐릭터 상세 주소(shared/char-hash.js): #<한국어 이름> 으로 열리고, 예전 #character-… 번호 주소·영문 이름·인코딩된 한글도 같은 캐릭터로 열려야 해요 — 화면 없이 해당 코드만 실행해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/shared/char-hash.js', import.meta.url), 'utf8');
const store = [
  { id: 'p23', name: '잔홍', nameAlt: 'Zankou' },
  { id: 'p21', name: '아카네 린', nameAlt: 'Akane Rin' },
  { id: 'p28', name: 'Exe', nameAlt: 'Exe' },
  { id: 'p01', name: '감정사', nameAlt: 'Zero' }
];
function load() { const ctx = { store }; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx; }
const id = (g, k) => { const c = g.charFind(k); return c ? c.id : null; };

test('주소는 #<한국어 이름>: 공백은 -, 영문 이름은 그대로', () => {
  const g = load();
  assert.equal(g.charHash(store[0]), '#잔홍');
  assert.equal(g.charHash(store[1]), '#아카네-린');
  assert.equal(g.charHash(store[2]), '#Exe');
  assert.equal(g.charHash({ id: 'p99', name: '' }), '#p99', '이름이 없으면 번호로');
  assert.equal(g.charHash({ id: 'p98', name: 'a#b?c/d' }), '#abcd', '주소를 깨는 글자는 뺌');
});

test('이름·번호·영문 이름·인코딩된 한글·예전 #character-… 주소가 모두 같은 캐릭터를 찾는다', () => {
  const g = load();
  for (const h of ['#잔홍', '#' + encodeURIComponent('잔홍'), '#character-잔홍', '#character-' + encodeURIComponent('잔홍'), '#character-p23', '#p23', '#Zankou', '#zankou', '#character-Zankou'])
    assert.equal(id(g, g.charKey(h)), 'p23', h);
  assert.equal(id(g, g.charKey('#' + encodeURIComponent('아카네-린'))), 'p21');
  assert.equal(id(g, '아카네 린'), 'p21', '공백 이름도');
  assert.equal(id(g, g.charKey('#exe')), 'p28', '대소문자 무시');
  assert.equal(id(g, '없는이름'), null);
  assert.equal(id(g, ''), null);
});

test('다른 화면 주소와 플랫폼 주소는 캐릭터 이름으로 보지 않는다', () => {
  const g = load();
  for (const h of ['', '#', '#home', '#list', '#calendar', '#gallery', '#party', '#party-12', '#naps', '#play', '#play-3', '#pinkpus', '#checklist', '#체크리스트', '#Playlist', '#playlist', '#유틸리티', '#guitar', '#홈', '#캐릭터-목록', '#버전-캘린더-일정', '#갤러리', '#파티-구성', '#파티-구성-12', '#NAPS', '#연주', '#연주-3', '#핑크퍼스', '#' + encodeURIComponent('버전-캘린더-일정'), '#settings', '#sidebar', '#customize', '#upgrade', '#downloads', '#comment-abc', '#Comment-abc'])
    assert.equal(g.charKey(h), '', JSON.stringify(h));
  assert.equal(g.charKey('#잔홍'), '잔홍');
  assert.equal(g.charKey('#character-%ED%9A%A8'), '효', '인코딩은 풀어요');
  assert.equal(g.charKey('#%E0%A4%A'), '%E0%A4%A', '깨진 인코딩은 그대로 둬요');
});

test('지금 보는 캐릭터 번호: 이름 주소·예전 주소는 번호로, 못 찾으면 예전 형식만 키 그대로', () => {
  const g = load();
  assert.equal(g.charIdFromHash('#' + encodeURIComponent('잔홍')), 'p23');
  assert.equal(g.charIdFromHash('#character-p01'), 'p01');
  assert.equal(g.charIdFromHash('#character-미공개'), '미공개', '예전 형식은 못 찾아도 키 그대로(데이터가 오기 전에도 쓸 수 있게)');
  assert.equal(g.charIdFromHash('#미공개'), '', '이름 주소는 못 찾으면 캐릭터 주소가 아님');
  assert.equal(g.charIdFromHash('#calendar'), '');
  assert.equal(g.charIdFromHash(''), '');
});
