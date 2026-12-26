// 아크·콘솔 화면(characters/gear.js)의 데이터 판정 시험 — 화면 없이 해당 코드만 실행해요. 이슈 §2.2 CAT-08(콘솔 유형을 ID 로), CAT-09(새 형식 콘솔 자료 인식·배치 행 검증)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/characters/gear.js', import.meta.url), 'utf8');
const hashSrc = readFileSync(new URL('../../apps/web/src/shared/char-hash.js', import.meta.url), 'utf8');   // 캐릭터 링크 주소(#character-<한국어 이름>)
function load(store) {
  const ctx = { store, EMV: {}, esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';'), safeUrl: u => u || '', arkIcon: () => '', arkTypeIcon: () => '', $: () => ({ hidden: false, innerHTML: '' }), Array, Object, Math, JSON, String, parseInt };
  vm.createContext(ctx); vm.runInContext(hashSrc, ctx); vm.runInContext(src, ctx); return ctx;
}
const C = [{ id: 'p01', name: '감정사', positions: ['서브 딜러'] }, { id: 'p02', name: '사키리', positions: ['메인 딜러'] }, { id: 'p03', name: '하토르', positions: ['버프형'] }];

test('믹싱 수치가 있는 모든 아크는 5티어까지 선택할 수 있고 기존 증가량 설명은 숨긴다', () => {
  const g = load(C);
  const data = JSON.parse(readFileSync(new URL('../../character-site/data/characters.json', import.meta.url), 'utf8'));
  for (const c of Object.values(data)) {
    for (const item of c.arkInfo?.items || []) {
      if (!item.mixingUpgrades && !item.text?.includes('믹싱 1티어마다')) continue;
      const html = g.arkEffect(item);
      assert.equal((html.match(/aria-pressed=/g) || []).length, 5, item.name);
      assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1, item.name);
      assert.doesNotMatch(html, /믹싱 1티어마다|믹싱 5티어 기준|NaN/, item.name);
    }
  }
});

test('아크별 고정 조건, 소수 증가량, 5티어 예외와 직접 입력한 수치를 유지한다', () => {
  const g = load(C);
  const text = '「수면 별자리」 피해 12.00% (믹싱 1티어마다 +2.50% 증가하되 5티어만 +1.50%, 믹싱 5티어 기준 21.00%)\n강도 36 (믹싱 1티어마다 +9 증가, 믹싱 5티어 기준 72) (15초 지속)';
  const html = g.arkEffect({ text });
  const values = s => Array.from(s.matchAll(/<b class="ak-v">([^<]+)<\/b>/g), m => m[1]);
  assert.deepEqual(values(html), ['12%', '36', '14.5%', '45', '17%', '54', '19.5%', '63', '21%', '72']);
  assert.equal(html.match(/15초 지속/g).length, 5);
  assert.deepEqual(values(g.arkEffect({ text: 'HP+30%', mixingUpgrades: ['37.5%', '45%', '52.5%', '60%'] })), ['30%', '37.5%', '45%', '52.5%', '60%']);
  assert.equal(g.arkEffect({ text: '고정 효과' }), g.arkRich('고정 효과'));
});

test('CAT-08: 명단에 이름이 있으면 그 유형, 없으면 포지션으로 추정(표시), ID 로 지정하면 이름·별칭과 무관하게 확정된다', () => {
  const g = load(C);
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType(C[1]))), { t: 1, guess: false }, '명단 이름');
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType({ ...C[0], name: '미등록 이름' }))), { t: 2, guess: true }, '명단에 없는 이름은 추정');
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType(C[0]))), { t: 3, guess: false }, '감정사(옛 이름 제로)는 명단(유형 3)에 있음');
  const pinned = { ...C[0], name: '이름을 고쳐도', consoleType: 3 };
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType(pinned))), { t: 3, guess: false }, 'ID 기준 지정은 이름과 무관하고 추정이 아님');
  assert.equal(g.consoleType({ ...C[0], name: '미등록 이름', consoleType: 9 }).guess, true, '허용 범위(1~4) 밖의 값은 무시하고 추정으로');
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType({ id: 'x', name: 'x', consoleInfo: { type: '4' } }))), { t: 4, guess: false }, 'consoleInfo.type 도 인정');
});

test('CAT-08: 같은 유형 링크에 ID 로 지정한 캐릭터가 포함되고, 본인은 링크가 아니다', () => {
  const pinned = { ...C[0], consoleType: 3 }, g = load([pinned, C[1], C[2]]);
  const html = g.consoleGrid({ ...C[2], name: '하토르' });   // 하토르(유형 3)가 보는 화면
  assert.match(html, /href="#감정사"/, 'p01(감정사)이 유형 3 목록에 한국어 이름 주소(#감정사)로 링크됨');
  assert.doesNotMatch(g.consoleGrid(pinned), /href="#감정사"/, '본인은 링크가 아님');
});

test('CAT-09: 세트만·팁만·특성만 있는 새 형식 콘솔 문서도 미공개로 처리하지 않는다', () => {
  const g = load(C), html = ci => g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: ci });
  assert.match(html({}), /아직 공개되지 않았어요/);
  assert.doesNotMatch(html({ sets: [{ cartridge: '음속 블루 고슴도치', main: 'a', sub: 'b' }] }), /아직 공개되지 않았어요/);
  assert.match(html({ sets: [{ cartridge: '음속 블루 고슴도치' }] }), /gr-sets/);
  assert.match(html({ tips: ['메모 하나'] }), /메모 하나/);
  assert.match(html({ trait: '특성', traitText: '설명' }), /콘솔 특성/);
  assert.match(html({ rows: [{ label: '카트리지', value: '디아볼로스' }] }), /gr-sets/, '구형 rows 문서는 그대로');
  assert.match(html({ sets: [{ main: '카트리지 없음' }] }), /아직 공개되지 않았어요/, '카트리지가 없는 세트만 있으면 미공개');
});

test('CAT-09: 추천 배치의 잘못된 행(빈 배열·길이 다름·허용되지 않은 문자·숫자 아님)은 건너뛰고 오류 없이 나머지를 그린다', () => {
  const g = load(C), good = { name: '좋은 배치', rows: ['1.2', '.g3', '444'] };
  const bad = [{ name: 'a', rows: [] }, { name: 'b', rows: ['11', '1'] }, { name: 'c', rows: ['1X1'] }, { name: 'd', rows: [123] }, { name: 'e' }, null, { name: 'f', rows: new Array(10).fill('11') }];
  const html = g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { sets: [{ cartridge: '음속 블루 고슴도치', layouts: [...bad, good] }] } });
  assert.match(html, /<figcaption><b>좋은 배치<\/b>/); assert.match(html, /추천 콘솔 배치/); assert.equal((html.match(/<figure class="lay"/g) || []).length, 1, '유효한 한 개만 그림');
  for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) assert.ok(!html.includes('<figcaption><b>' + n + '</b>'), n);
  assert.doesNotMatch(g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { sets: [{ cartridge: '디아볼로스', layouts: bad }] } }), /lay-h|class="lay"/, '유효한 배치가 없으면 배치 영역 없음');
});

test('CAT-09: 시너지 자료가 깨져 있어도 화면이 죽지 않고 미공개로 표시한다', () => {
  const g = load(C);
  for (const syn of [{ label: 'x' }, { label: 'x', shapes: 'no' }, { label: 'x', shapes: [[1]] }, { shapes: [['1']] }])
    assert.match(g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { sets: [{ cartridge: 'zzz', syn }] } }), /아직 공개되지 않았어요/);
});

test('CAT-08: 정본 데이터의 감정사(p01, 옛 이름 제로)는 배치 유형 3으로 확정돼 있고 추정이 아니다', () => {
  const data = JSON.parse(readFileSync(new URL('../../character-site/data/characters.json', import.meta.url), 'utf8'));
  assert.equal(data.p01.consoleType, 3, 'p01 문서에 consoleType 3');
  const store = Object.entries(data).map(([id, c]) => ({ id, ...c })), g = load(store);
  assert.deepEqual(JSON.parse(JSON.stringify(g.consoleType(store.find(c => c.id === 'p01')))), { t: 3, guess: false });
  assert.match(g.consoleGrid(store.find(c => c.id === 'p01')), /배치 유형 3/);
  assert.doesNotMatch(g.consoleGrid(store.find(c => c.id === 'p01')), /포지션 기준/, '추정 표기가 없어야 해요');
  assert.doesNotMatch(g.consoleGrid(store.find(c => c.id === 'p01')), />제로</, '옛 이름 칩이 따로 생기지 않아야 해요');
});

test('아크 효과 글: 효과 이름 머리글·수치 강조·보조 괄호·변형 아크 줄을 나누고 글자는 이스케이프한다', () => {
  const g = load(C);
  const html = g.arkRich('「마몬」 착용자가 「울티메이트」 시전 시 피해가 2.50% (믹싱 1티어마다 +0.50% 증가, 믹싱 5티어 기준 4.50%) 상승한다. (최대 10중첩)\n변형 아크·「검은 책」: 사용 <b>가능</b>');
  assert.match(html, /^<p class="ak-hd"><span class="ak-k">효과<\/span><b>마몬<\/b><\/p>/, '첫 줄의 「효과 이름」은 머리글로');
  assert.match(html, /<b class="ak-v">2\.50%<\/b> <span class="ak-mx">\(믹싱 1티어마다 \+0\.50% 증가, 믹싱 5티어 기준 4\.50%\)<\/span>/, '1티어 수치는 굵게, 믹싱 괄호는 보조 글로');
  assert.match(html, /<span class="ak-cd">\(최대 10중첩\)<\/span>/, '지속·중첩 조건 괄호는 보조 글로');
  assert.match(html, /<span class="ak-t">「울티메이트」<\/span>/, '「키워드」 강조');
  assert.match(html, /<p class="ak-l ak-var"><b class="ak-vt">변형 아크·「검은 책」<\/b> /, '변형 아크: 줄은 라벨 + 들여쓴 문단');
  assert.doesNotMatch(html, /<b>가능<\/b>/, '데이터 글의 태그는 이스케이프');
  assert.equal((html.match(/<p class="ak-l/g) || []).length, 2, '줄마다 문단 하나');
  assert.equal(g.arkRich(''), '');
  assert.equal(g.arkRich(null), '');
  assert.equal(g.arkRich('이름 괄호가 없는 설명'), '<div class="ak-bd"><p class="ak-l">이름 괄호가 없는 설명</p></div>', '설명 문단은 안쪽 칸(ak-bd) 하나로 묶여요');
  assert.match(g.arkRich('「이름」 첫 문단\n둘째 문단'), /^<p class="ak-hd">.*<\/p><div class="ak-bd"><p class="ak-l">첫 문단<\/p><p class="ak-l">둘째 문단<\/p><\/div>$/, '머리글은 칸 밖, 문단들은 칸 안');
  assert.equal(g.arkRich('「이름만」'), '<p class="ak-hd"><span class="ak-k">효과</span><b>이름만</b></p>', '이름만 있으면 머리글만');
});

test('아크 능력치 줄(arkStats) — 이름은 옅게·값은 굵게, 없으면 아무것도 안 그려요', () => {
  const g = load({});
  assert.equal(g.arkStats(undefined), '');
  assert.equal(g.arkStats([]), '');
  assert.equal(g.arkStats(['', '  ']), '');
  const html = g.arkStats(['공격력 512', '공격력 27.50%', '붕괴 강도 120', 'HP 25.00%']);
  assert.match(html, /^<p class="ak-st"><span class="ak-k">능력치<\/span>/);
  assert.match(html, /<em>공격력<\/em> <b>512<\/b>/);
  assert.match(html, /<em>공격력<\/em> <b>27\.50%<\/b>/);
  assert.match(html, /<em>붕괴 강도<\/em> <b>120<\/b>/, '이름에 띄어쓰기가 있어도 끝의 숫자만 값');
  assert.equal((html.match(/class="ak-sv"/g) || []).length, 4);
  assert.match(g.arkStats(['<img src=x>']), /&#60;img src=x&#62;/, '숫자가 없는 글도 이스케이프');
  const card = g.gearNew('ark', '아크', { items: [{ name: '광폭의 솜뭉치', stats: ['공격력 512'] }] }, { id: 'p17' });
  assert.match(card, /class="ak-st"/, '글이 없어도 능력치만 있으면 칸을 그려요');
});

test('콘솔 세트 12종: 2·4세트 효과와 조합 시너지가 모두 들어 있고, 같은 내용은 두 번 나오지 않는다', () => {
  const g = load(C), fx = JSON.parse(JSON.stringify(g.CART_FX)), names = Object.keys(fx);
  assert.equal(names.length, 12, '스크린샷의 세트 12종(중복 카드 제외)');
  for (const n of names) {
    const f = fx[n];
    assert.match(f.coin, /^[0-9a-f]{32}$/, n + ' 코인 에셋 id');
    assert.ok(f.fx2 && f.fx4, n + ' 2·4세트 효과 글');
    assert.doesNotMatch(f.fx2 + f.fx4, /영웅!|전설!|\[[24]\]/, n + ': "영웅! [2]:" · "전설! [4]:" 머리말은 2세트/4세트 칸 이름과 겹쳐서 뺀다');
    assert.equal(f.syn.shapes.length, 4, n + ' 조합 시너지는 드라이브 4개');
    for (const sh of f.syn.shapes) { assert.ok(sh.every(r => /^[1.]+$/.test(r) && r.length === sh[0].length), n); assert.ok(sh.join('').split('1').length - 1 >= 2, n + ' 드라이브는 2칸 이상'); }
  }
  const html = g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { rows: [{ label: '카트리지', value: '음속 블루 고슴도치 / 디아볼로스' }] } });
  assert.match(html, /<dt>2세트<\/dt><dd>에너지 충전 효율\+12%<\/dd>/, '이 캐릭터 카트리지 칸에 효과가 붙음');
  assert.match(html, /암속성 이능력 피해\+10%/);
  assert.doesNotMatch(html, /fx-all|다른 콘솔 세트|콘솔 세트 효과/, '다른 세트 목록은 없음 — 이 캐릭터의 콘솔 세트만 보여줌');
  assert.equal((html.match(/<dt>2세트<\/dt>/g) || []).length, 2, '이 캐릭터의 두 세트만 2세트·4세트 효과가 나옴');
  assert.equal((html.match(/에너지 충전 효율\+12%/g) || []).length, 1, '같은 효과 글이 한 번만');
  assert.equal((html.match(/class="syn-row"/g) || []).length, 2, '조합 시너지도 이 캐릭터의 두 세트 것만');
  assert.doesNotMatch(g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { tips: ['메모'] } }), /fx-ln|fx-all|syn-row/, '카트리지 자료가 없는 캐릭터에는 세트 효과를 따로 늘어놓지 않음');
  assert.doesNotMatch(g.gearHtml('console', '콘솔', { ...C[1], consoleInfo: { sets: [{ cartridge: '없는 세트' }] } }), /fx-ln/, '모르는 카트리지는 자기 칸에 효과 칸 없음');
});

test('조합 시너지: 코인 칸 1개 + 블록 칸 4개가 모두 같은 동그란 칸(.syn-ring)이고, 블록은 구분선·바깥 테두리 없는 금색 한 덩어리', () => {
  const g = load(C), svg = g.pieceGrid(['1.', '11'], 8, 'ring');
  assert.doesNotMatch(svg, /<path|stroke/, '칸 구분선·테두리 선이 없음');
  assert.equal((svg.match(/<rect/g) || []).length, 3, '3칸 모양 = 사각형 3개');
  assert.match(svg, /width="16" height="16"/, '여백 없이 칸 수 × 8px');
  assert.doesNotMatch(svg, /#ece6ec|#2b2218/, '빈 칸 표시·어두운 선 없음');
  const syn = g.synHtml('음속 블루 고슴도치');
  assert.equal((syn.match(/class="syn-ring"/g) || []).length, 5, '코인 칸 1 + 블록 칸 4');
  assert.doesNotMatch(syn, /<path|stroke=/);
  assert.equal((syn.match(/class="syn-sh"/g) || []).length, 4, '블록 칸 4개는 아이콘 그림');
  assert.match(syn, /class="syn-emb"/, '코인 칸에는 세트 문양');
  assert.match(g.pieceGrid(['1.', '11'], 11, 'sm'), /<path/, '다른 곳에서 쓰는 sm 모양은 그대로 구분선이 있음');
});

test('조합 시너지 블록 칸은 게임 블록 아이콘(ConsoleShard 14종)을 쓰고, 12세트의 모든 모양이 아이콘에 연결돼 있다', () => {
  const g = load(C), fx = JSON.parse(JSON.stringify(g.CART_FX)), shard = JSON.parse(JSON.stringify(g.SHARD));
  assert.equal(Object.keys(shard).length, 14, '2칸 2종 · 3칸 6종 · 4칸 6종');
  assert.equal(new Set(Object.values(shard)).size, 14, '모양마다 다른 그림');
  for (const [name, f] of Object.entries(fx)) {
    const syn = g.synHtml(name);
    assert.equal((syn.match(/class="syn-sh"/g) || []).length, 4, name + ': 블록 4개가 모두 아이콘');
    assert.doesNotMatch(syn, /<svg/, name + ': 직접 그린 블록이 섞이지 않음');
    for (const sh of f.syn.shapes) assert.ok(shard[sh.join('/')], name + ': 아이콘 없는 모양 ' + sh.join('/'));
  }
  const odd = g.synHtml('음속 블루 고슴도치', { label: '시험', shapes: [['111', '1..']] });
  assert.match(odd, /<svg class="pg ring"/, '아이콘에 없는 모양은 금색 블록으로 대신해요');
  assert.equal((odd.match(/class="syn-sh"/g) || []).length, 0);
});
