// 육성 가이드(growth/guide.js) 표시 시험 — 화면 없이 해당 코드만 실행해요. 이슈 §2.2 CAT-02(출처·적용 버전 표기, 준비 중은 계산 결과와 구별)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/growth/guide.js', import.meta.url), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); // 사이트의 esc 와 같은 결과
const safeUrl = u => (typeof u === 'string' && /^(https:\/\/|\/_blob\/|assets\/)/.test(u) ? u : '');
const ctx = { esc, safeUrl, Array, String, Object, RegExp };
vm.createContext(ctx); vm.runInContext(src, ctx);

const SRC = { author: 'silly1034', authorUrl: 'https://arca.live/u/@silly1034', site: '아카라이브 이환 채널', title: '한 눈에 보는 모든 캐릭터 육성', ver: '1.5', date: '2026-12-01' };
const G = () => ({
  source: { ...SRC }, position: '상속 메인딜', city: { hl: '음악 연주', lines: ['카페 효율'] }, cycle: '레모라 무한 지속', skillOrder: '**평>E=Q** > 서포트, **패시브2**',
  materials: ['라이더', '망상', '하트', '모픽스'], weapons: ['**달의 대척점(전무)**', '솜뭉치(패스)'],
  console: [{ label: '카트리지', set: '스트리트 복서', text: '상속성 피해 증가 / 치피' }, { label: '드라이브 모듈', set: 'Ⅲ형 공격력 +10%', text: '치확치피 > 피증공퍼\n둘째 줄' }],
  stats: { title: '추천 스탯(공격/치확/치피/통피증), 주옵 상피증 기준', cols: ['공격', '치확', '치피', '통피증'], rows: [{ label: '명전 평균 스탯', cells: ['2150+', '45+', '145+', '15+'] }, { label: '명전 종결 스탯', cells: ['2400+', '50+', '155+', '25+'] }] },
  awaken: [{ label: '우선순위', text: '**2** > 4 > 6' }, { label: '6공명', text: '줄\n바꿈' }], notes: ['메모 하나', '**강조** 메모'],
});
const html = (g, c = {}) => ctx.gdHtml({ id: 'p21', name: '아카네 린', growthGuide: g, ...c });

test('CAT-02: 출처(원작자 링크·채널·글 제목·적용 버전)가 이 칸의 맨 아래에 항상 보인다', () => {
  const h = html(G());
  assert.match(h, /class="gd-credit"[^>]*><span class="gd-tag">출처<\/span>/);
  assert.match(h, /원작자 <a href="https:\/\/arca\.live\/u\/@silly1034" target="_blank" rel="noopener noreferrer">silly1034<\/a>/);
  assert.match(h, /아카라이브 이환 채널 · 「한 눈에 보는 모든 캐릭터 육성」 1\.5 \(2026-12-01 수정\) 기준/);
  assert.ok(h.indexOf('gd-credit') > h.indexOf('참고사항'), '출처는 표·참고사항 뒤, 칸의 맨 아래');
  assert.ok(h.indexOf('gd-credit') < h.indexOf('권리는 원작자에게'), '출처 바로 아래에 권리 안내');
  assert.match(h, /권리는 원작자에게 있고/, '권리 안내');
});

test('본문: 칸 이름은 표 머리글로, 제목에는 주옵 기준만, **강조** 는 빨간 글씨, \\n 은 줄바꿈', () => {
  const h = html(G());
  assert.match(h, /<h4>추천 스탯<em>주옵 상피증 기준<\/em><\/h4>/);
  assert.match(h, /<th scope="col">공격<\/th><th scope="col">치확<\/th><th scope="col">치피<\/th><th scope="col">통피증<\/th>/);
  assert.match(h, /<th scope="row">명전 종결 스탯<\/th><td>2400\+<\/td><td>50\+<\/td><td>155\+<\/td><td>25\+<\/td>/);
  assert.match(h, /<b class="gd-hl">평&gt;E=Q<\/b> &gt; 서포트, <b class="gd-hl">패시브2<\/b>/);
  assert.match(h, /<dt>도시 일상<\/dt><dd><b class="gd-hl">음악 연주<\/b><br>카페 효율<\/dd>/);
  assert.match(h, /줄<br>바꿈/);
  for (const m of ['라이더', '망상', '하트', '모픽스']) assert.ok(h.includes('</i>' + m + '</li>'), m);
});

test('추천 무기(위가 우선)와 콘솔 세팅(카트리지·드라이브 모듈의 세트 이름 + 추천 옵션)을 그린다', () => {
  const h = html(G());
  assert.match(h, /<h4>추천 무기<\/h4><ul class="gw-st"><li><i aria-hidden="true"><\/i><span><b class="gd-hl">달의 대척점\(전무\)<\/b><\/span><\/li><li><i aria-hidden="true"><\/i><span>솜뭉치\(패스\)<\/span>/);
  assert.match(h, /<h4>콘솔 세팅<\/h4>.*<th scope="row">카트리지<\/th><td class="s">스트리트 복서<\/td><td class="t">상속성 피해 증가 \/ 치피<\/td>/);
  assert.match(h, /<th scope="row">드라이브 모듈<\/th><td class="s">Ⅲ형 공격력 \+10%<\/td><td class="t">치확치피 &gt; 피증공퍼<br>둘째 줄<\/td>/);
  assert.ok(h.indexOf('추천 무기') < h.indexOf('콘솔 세팅') && h.indexOf('콘솔 세팅') < h.indexOf('추천 스탯'), '소재 → 무기 → 콘솔 → 스탯 순서');
  assert.match(h, /<th scope="row">명전 평균 스탯<\/th>/);
  assert.match(h, /파티 추천은 추천 조합 칸에서/); assert.doesNotMatch(h, /추천 무기·콘솔 세팅·파티 추천은/);
  const g = G(); delete g.weapons; delete g.console; const h2 = html(g); assert.doesNotMatch(h2, /추천 무기|콘솔 세팅/, '없으면 칸을 만들지 않음');
});

test('머리글이 없는 표(글 행·cells 만 있는 행)도 칸 수를 맞춰 그린다', () => {
  const g = G(); g.stats = { title: '추천 스탯(사이클 강도/치확 치피 피증 공퍼), 주옵 사강 기준', rows: [{ label: '사이클 강도', text: '사강 300' }, { label: '명전 종결 스탯', cells: ['2300+', '55+'] }] };
  const h = html(g);
  assert.doesNotMatch(h, /<thead>/);
  assert.match(h, /<h4>추천 스탯<em>\(사이클 강도\/치확 치피 피증 공퍼\), 주옵 사강 기준<\/em><\/h4>/, '머리글이 없으면 괄호도 그대로 둔다');
  assert.match(h, /<td class="t">사강 300<\/td>/); assert.match(h, /<td class="t">2300\+ \/ 55\+<\/td>/);
});

test('준비 중·출시 전은 점선 카드 하나로 알리고, 표나 출처 줄을 만들지 않는다', () => {
  const p = html({ status: 'pending' }), u = html({ status: 'unreleased' });
  assert.match(p, /gd-wait[^>]*role="status"/); assert.match(p, /<em>준비 중<\/em>/); assert.doesNotMatch(p, /gd-tb|gd-credit|기본 정보/);
  assert.match(u, /<em>출시 전<\/em>/); assert.match(u, /아직 출시되지 않은/);
  assert.equal(ctx.gdHtml({ id: 'x' }), '', 'growthGuide 가 없으면 아무것도 그리지 않음(옛 화면 그대로)');
  assert.equal(ctx.gdHtml({ id: 'x', growthGuide: 'oops' }), '');
});

test('자료 속 글은 마크업이 아니다: 태그·따옴표는 이스케이프, https 가 아닌 원작자 링크는 글자로만', () => {
  const g = G(); g.position = '<img src=x onerror=alert(1)>'; g.notes = ['"><script>x</script>']; g.source.author = '<b>나</b>'; g.source.authorUrl = 'javascript:alert(1)';
  const h = html(g);
  assert.doesNotMatch(h, /<img src=x|<script>|<b>나<\/b>/); assert.match(h, /&lt;img src=x/); assert.doesNotMatch(h, /href="javascript:/);
  assert.match(h, /원작자 <b>&lt;b&gt;나&lt;\/b&gt;<\/b>/, '링크가 아니면 굵은 글자로만');
  g.source.authorUrl = 'http://arca.live/x'; assert.doesNotMatch(html(g), /<a href=/, 'http 도 링크로 만들지 않음');
});

test('원본 카드 이미지는 img 가 있을 때만, 안전한 주소일 때만, 접어서 보여준다(나중에 올릴 자리)', () => {
  assert.doesNotMatch(html(G()), /gd-img/, '지금은 이미지 없음');
  const g = G(); g.img = 'assets/guide/p21.webp'; const h = html(g);
  assert.match(h, /<details class="gd-img"><summary>원본 카드 이미지 보기<\/summary><figure><img src="assets\/guide\/p21\.webp" alt="아카네 린 육성 가이드 카드 \(원작자 silly1034\)" loading="lazy"/);
  assert.match(h, /<figcaption><span class="gd-tag">출처<\/span>/, '이미지 아래에도 출처');
  g.img = 'javascript:alert(1)'; assert.doesNotMatch(html(g), /gd-img/); g.img = 'http://x/y.png'; assert.doesNotMatch(html(g), /gd-img/);
});

test('원본 카드와 이름이 다르면(cardLabel) 알려 준다', () => {
  const g = G(); g.cardLabel = '제로'; assert.match(html(g, { name: '감정사' }), /원본 카드에는 「제로」로 적혀 있어요/);
  assert.doesNotMatch(html(G()), /원본 카드에는/);
});

test('이환 인벤 카드(버전·글 제목·작성자 링크 없음): 출처는 원작자·사이트만, 사이트 이름에 https 링크', () => {
  const g = G(); g.source = { author: 'Rune', site: '이환 인벤', siteUrl: 'https://nte.inven.co.kr/' };
  const h = html(g);
  assert.match(h, /<span class="gd-tag">출처<\/span><span>원작자 <b>Rune<\/b> · <a href="https:\/\/nte\.inven\.co\.kr\/" target="_blank" rel="noopener noreferrer">이환 인벤<\/a><\/span>/);
  assert.doesNotMatch(h.slice(h.indexOf('gd-credit'), h.indexOf('gd-fine')), /기준|수정|「/, '없는 버전·날짜·제목은 만들어 쓰지 않음');
  g.source.siteUrl = 'javascript:alert(1)'; const h2 = html(g); assert.doesNotMatch(h2, /href="javascript:/); assert.match(h2, /원작자 <b>Rune<\/b> · 이환 인벤<\/span>/);
});

test('도시 일상·사이클 패시브·추천 스탯이 없는 카드도 빈 줄·빈 표 없이 그린다', () => {
  const g = G(); delete g.city; delete g.cycle; delete g.stats;
  const h = html(g);
  assert.doesNotMatch(h, /도시 일상|사이클 패시브|추천 스탯|<dt><\/dt>|<dd><\/dd>/);
  assert.match(h, /<dt>포지션<\/dt>/); assert.match(h, /<dt>스킬 육성<\/dt>/); assert.match(h, /<h4>콘솔 세팅<\/h4>/);
});

test('콘솔 세팅: 세트 이름만 / 옵션만 있는 줄은 두 칸을 합치고, 둘 다 없는 줄은 만들지 않는다', () => {
  const g = G(); g.console = [{ label: '카트리지', set: '숲속 반딧불의 마음' }, { label: '추천 콘솔 속성', text: '치명 피해 % / 공격력 %' }, { label: '드라이브 모듈', set: 'Ⅲ형 치명 확률 +8%' }, { label: '빈 줄' }];
  const h = html(g);
  assert.match(h, /<th scope="row">카트리지<\/th><td class="s" colspan="2">숲속 반딧불의 마음<\/td><\/tr>/);
  assert.match(h, /<th scope="row">추천 콘솔 속성<\/th><td class="t" colspan="2">치명 피해 % \/ 공격력 %<\/td><\/tr>/);
  assert.match(h, /<th scope="row">드라이브 모듈<\/th><td class="s" colspan="2">Ⅲ형 치명 확률 \+8%<\/td>/);
  assert.doesNotMatch(h, /빈 줄/);
  assert.match(html(G()), /<td class="s">스트리트 복서<\/td><td class="t">상속성 피해 증가/, '둘 다 있으면 colspan 없이 두 칸');
});
