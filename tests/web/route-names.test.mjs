// 화면 주소(shared/route-names.js): #홈 · #버전-캘린더-일정 · #갤러리 · #파티-구성 · #NAPS · #연주 · #핑크퍼스 — 화면 없이 해당 코드만 실행해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/shared/route-names.js', import.meta.url), 'utf8');
function load() { const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx; }
const NAMES = { list: '홈', calendar: '버전-캘린더-일정', gallery: '갤러리', party: '파티-구성', naps: 'NAPS', play: '연주', pinkpus: '핑크퍼스', checklist: '체크리스트', playlist: 'Playlist', updates: '업데이트', notice: '공지' };

test('안쪽 이름 → 한국어 주소 (글 번호는 -로 이어요)', () => {
  const g = load();
  for (const [k, v] of Object.entries(NAMES)) assert.equal(g.rtHash(k), '#' + v, k);
  assert.equal(g.rtHash('party', 'abc123'), '#파티-구성-abc123');
  assert.equal(g.rtHash('play', 'x_9'), '#연주-x_9');
  assert.equal(g.rtHash('pinkpus', 'p1'), '#핑크퍼스-p1');
});

test('한국어 주소·인코딩된 주소·대소문자·예전 영문 주소가 모두 같은 안쪽 이름으로 풀린다', () => {
  const g = load();
  for (const [k, v] of Object.entries(NAMES)) {
    assert.equal(g.rtInner('#' + v), k, v);
    assert.equal(g.rtInner('#' + encodeURIComponent(v)), k, '인코딩 ' + v);
    assert.equal(g.rtInner('#' + k), k, '예전 ' + k);
  }
  assert.equal(g.rtInner('#naps'), 'naps'); assert.equal(g.rtInner('#NAPS'), 'naps', 'NAPS 대소문자');
  assert.equal(g.rtInner('#파티-구성-12'), 'party-12');
  assert.equal(g.rtInner('#' + encodeURIComponent('연주-abc')), 'play-abc');
  assert.equal(g.rtInner('#핑크퍼스-Ab_1'), 'pinkpus-Ab_1', '글 번호의 대소문자는 그대로');
  assert.equal(g.rtInner('#party-12'), 'party-12', '예전 영문 글 번호 주소');
  assert.equal(g.rtInner('#업데이트-1-6'), 'updates-1-6', '버전 주소'); assert.equal(g.rtInner('#공지-9'), 'notice-9', '공지 번호 주소');
  assert.equal(g.rtHash('updates', '1-6'), '#업데이트-1-6'); assert.equal(g.rtHash('notice', '9'), '#공지-9');
});

test('화면 주소가 아니면 풀어 쓴 글자 그대로 (캐릭터 이름·알 수 없는 주소)', () => {
  const g = load();
  assert.equal(g.rtInner('#잔홍'), '잔홍');
  assert.equal(g.rtInner('#' + encodeURIComponent('아카네-린')), '아카네-린');
  assert.equal(g.rtInner('#character-p23'), 'character-p23');
  assert.equal(g.rtInner('#갤러리아'), '갤러리아', '이름이 앞부분만 같아도 화면 주소가 아님');
  assert.equal(g.rtInner('#갤러리-1'), '갤러리-1', '글 번호가 없는 화면은 뒤에 붙은 것을 화면 주소로 보지 않음');
  assert.equal(g.rtInner(''), '');
  assert.equal(g.rtInner('#%E0%A4%A'), '%E0%A4%A', '깨진 인코딩은 그대로');
});

test('예전 주소(#캐릭터-목록)도 그대로 열리고, 안쪽 이름은 새 주소로 바로잡힌다', () => {
  const g = load();
  assert.equal(g.rtInner('#캐릭터-목록'), 'list');
  assert.equal(g.rtInner('#' + encodeURIComponent('캐릭터-목록')), 'list', '인코딩된 예전 주소');
  assert.equal(g.rtOuter(g.rtInner('#캐릭터-목록')), '#홈', '예전 주소로 들어와도 주소창은 새 이름으로');
});

test('궤도 너머 게시판: 예전 주소(#궤도너머-침묵의고리)와 그 글 주소도 그대로 열리고 새 주소로 바로잡힌다', () => {
  const g = load();
  assert.equal(g.rtInner('#궤도-너머'), 'karma'); assert.equal(g.rtInner('#궤도-너머-Ab_1'), 'karma-Ab_1');
  assert.equal(g.rtInner('#궤도너머-침묵의고리'), 'karma'); assert.equal(g.rtInner('#궤도너머-침묵의고리-Ab_1'), 'karma-Ab_1', '예전에 나눈 글 주소');
  assert.equal(g.rtOuter(g.rtInner('#' + encodeURIComponent('궤도너머-침묵의고리-7'))), '#궤도-너머-7');
});

test('안쪽 이름 주소를 한국어 주소로: 화면 주소가 아니면 빈 값', () => {
  const g = load();
  assert.equal(g.rtOuter('list'), '#홈');
  assert.equal(g.rtOuter('calendar'), '#버전-캘린더-일정');
  assert.equal(g.rtOuter('party-12'), '#파티-구성-12');
  assert.equal(g.rtOuter('play-abc'), '#연주-abc');
  assert.equal(g.rtOuter('pinkpus-1'), '#핑크퍼스-1');
  assert.equal(g.rtOuter('updates'), '#업데이트'); assert.equal(g.rtOuter('updates-1-6'), '#업데이트-1-6'); assert.equal(g.rtOuter('notice-9'), '#공지-9');
  for (const x of ['naps-1', 'gallery-2', 'list-3', 'home', '', '잔홍', 'character-p23', 'party-']) assert.equal(g.rtOuter(x), '', JSON.stringify(x));
  assert.equal(g.rtOuter(null), '');
});
