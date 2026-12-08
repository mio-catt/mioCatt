// 육성 재료(growth/growth.js) 표시 시험 — 화면 없이 해당 코드만 실행해요.
// 이능력·레벨·아크 탭의 '필요한 재료'는 growth.<탭>.mats 의 줄·칸 그대로(아는 칸은 아이콘+이름, 모르는 칸 {} 은 임시 아이콘)로 그려야 해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = f => readFileSync(new URL('../../apps/web/src/features/growth/' + f, import.meta.url), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const safeUrl = u => (typeof u === 'string' && /^(https:\/\/|\/_blob\/|assets\/)/.test(u) ? u : '');
const stub = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
const ctx = { esc, safeUrl, $: () => stub, Array, String, Object, RegExp, Math, Number, parseInt, isFinite, isNaN, JSON };
vm.createContext(ctx);
for (const f of ['calculator.js', 'guide.js', 'materials-legacy.js', 'growth.js']) vm.runInContext(rd(f), ctx);

const ID = n => '/_blob/' + String(n).repeat(32);
const SKILL = { mats: [[{ name: '어린 새의 희망', img: ID('a') }, { name: '비둘기의 날갯짓', img: ID('b') }, { name: '「올리브 가지」', img: ID('c') }], [{}], [{}, {}, {}], [{}]] };
const panel = (html, k) => html.split('data-gwp="' + k + '"')[1].split('role="tabpanel"')[1].split('<div class="gw-pn"')[0];

test('이능력 탭: growth.skill.mats 의 아는 칸은 아이콘과 이름, 모르는 칸은 임시 아이콘으로 줄·칸 수 그대로 그린다', () => {
  const h = ctx.matsHtml({ id: 'p10', name: '치즈', growth: { skill: SKILL } });
  const p = panel(h, 'skill');
  for (const [i, n] of [['a', '어린 새의 희망'], ['b', '비둘기의 날갯짓'], ['c', '「올리브 가지」']]) {
    assert.ok(p.includes('<img class="gw-ic" src="' + ID(i) + '"'), n + ' 아이콘');
    assert.ok(p.includes('<small>' + n + '</small>'), n + ' 이름');
  }
  assert.equal((p.match(/<li class="gw-row"/g) || []).length, 4, '줄 수는 mats 가 정한다');
  assert.equal((p.match(/class="gw-ic ph"/g) || []).length, 1 + 3 + 1, '모르는 칸(1·3·1)만 임시 아이콘(위쪽 이능력 노드 칸은 lg 라 따로 센다)');
  assert.equal((p.match(/<span class="gw-it"/g) || []).length, 3 + 1 + 3 + 1, '칸 수 3·1·3·1');
});

test('growth 가 일부 탭만 채워져도 다른 탭은 예전처럼 임시 아이콘, 임시 아이콘 안내는 남는다', () => {
  const h = ctx.matsHtml({ id: 'p10', name: '치즈', growth: { skill: SKILL } });
  assert.equal((panel(h, 'level').match(/class="gw-ic ph"/g) || []).length, 3 + 1 + 3 + 1);
  assert.match(h, /아직 정리 중인 항목은 임시 아이콘으로 표시돼요/);
});

test('임시 칸이 하나도 안 그려질 만큼 모든 칸이 채워졌을 때만 임시 아이콘 안내를 감춘다', () => {
  const im = ID('z'), cell = { name: '재료', img: im }, t = { min: 1, max: 2, cost: [[{ id: 'x', name: '재료', img: im, count: 1 }]] };
  const full = {
    level: t,
    ark: Object.assign({ img: im, picks: [{ name: '아크', img: im }] }, t),
    skill: { nodes: [1, 2, 3, 4].map(() => ({ name: 'n', img: im, lv: '1/10' })), locked: '돌파 레벨 4', mats: [[cell]] },
    console: { rec: { name: '세트', imgs: [im] }, main: ['치명 피해'], sub: ['공격력 %'] },
  };
  assert.doesNotMatch(ctx.matsHtml({ id: 'p10', name: '치즈', growth: full }), /아직 정리 중인 항목은 임시 아이콘/);
  // 잠금 칸 아이콘은 일부러 그린 것 — 안내를 띄우는 근거가 아니다(위 fixture 에도 들어 있다)
  assert.match(ctx.matsHtml({ id: 'p10', name: '치즈', growth: full }), /class="gw-ic lg ph"/);
  // 네 탭에 자료가 있어도 일부 칸이 비어 있으면 안내는 남는다
  const part = { level: { mats: [[{}]] }, ark: { mats: [[{}]] }, skill: SKILL, console: { main: ['치명 피해'], sub: ['공격력 %'] } };
  assert.match(ctx.matsHtml({ id: 'p10', name: '치즈', growth: part }), /아직 정리 중인 항목은 임시 아이콘/);
});

test('콘솔 탭: 메인·서브 속성 스탯 추천은 growth.console.main / .sub 글줄 그대로 그린다(없으면 준비 중 칸)', () => {
  const h = ctx.matsHtml({ id: 'p14', name: '민트', growth: { console: { main: ['령속성 이능력 피해 증강', '치명 피해'], sub: ['치명 확률, 치명 피해', '피해 증가', '공격력 %'] } } });
  const p = panel(h, 'console');
  assert.ok(p.includes('<li><i aria-hidden="true"></i>령속성 이능력 피해 증강</li>') && p.includes('<li><i aria-hidden="true"></i>치명 피해</li>'));
  for (const n of ['치명 확률, 치명 피해', '피해 증가', '공격력 %']) assert.ok(p.includes('<li><i aria-hidden="true"></i>' + n + '</li>'), n);
  assert.equal((p.match(/<li class="ph">/g) || []).length, 0, '자료가 있는 두 칸에는 준비 중이 없다');
  const e = panel(ctx.matsHtml({ id: 'p25', name: '우미츠키', growth: { skill: SKILL } }), 'console');
  assert.equal((e.match(/<li class="ph">/g) || []).length, 4 + 6, '자료가 없으면 메인 4칸·서브 6칸이 준비 중');
});

test('이미지 주소가 안전하지 않으면(http://) 그리지 않고 임시 아이콘으로 둔다', () => {
  const h = ctx.matsHtml({ id: 'p10', name: '치즈', growth: { skill: { mats: [[{ name: 'x', img: 'http://evil/a.png' }]] } } });
  assert.doesNotMatch(panel(h, 'skill'), /<img class="gw-ic" src="http/);
});

test('레벨·아크 탭: 첫 줄에 3단계 아이콘과 이름, 나머지 칸은 임시 아이콘(줄·칸 수는 mats 가 정한다)', () => {
  const T = (a, b, c) => [{ name: a, img: ID(a.length) }, { name: b, img: ID(b.length + 10) }, { name: c, img: ID(c.length + 20) }];
  const g = {
    level: { mats: [T('라이징 헌터 가이드', '베테랑 헌터 가이드', '특급 헌터 가이드'), [{}], [{}, {}, {}], [{}]] },
    ark: { mats: [T('철 사과씨', '은 사과씨', '금 사과씨'), [{}], [{}], [{}]] },
    skill: SKILL,
  };
  const h = ctx.matsHtml({ id: 'p10', name: '치즈', growth: g });
  const lv = panel(h, 'level'), ak = panel(h, 'ark');
  for (const n of ['라이징 헌터 가이드', '베테랑 헌터 가이드', '특급 헌터 가이드']) assert.ok(lv.includes('<small>' + n + '</small>'), n);
  for (const n of ['철 사과씨', '은 사과씨', '금 사과씨']) assert.ok(ak.includes('<small>' + n + '</small>'), n);
  assert.equal((lv.match(/<span class="gw-it"/g) || []).length, 3 + 1 + 3 + 1);
  assert.equal((ak.match(/<span class="gw-it"/g) || []).length, 3 + 1 + 1 + 1);
  assert.equal((lv.match(/<img class="gw-ic"/g) || []).length, 3);
  assert.equal((ak.match(/<img class="gw-ic"/g) || []).length, 3);
});

test('콘솔 탭: growth.console.mats 가 있으면 스탯 추천 아래에 필요한 재료(맨홀 3종)를 그리고, 없으면 카드를 만들지 않는다', () => {
  const C = (n, i) => ({ name: n, img: ID(i) });
  const mats = [[C('맨홀 갱스터', 'g'), C('맨홀 마스터', 'm'), C('맨홀 보스', 'b')]];
  const p = panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: { console: { main: ['치명 피해'], sub: ['공격력 %'], mats } } }), 'console');
  for (const n of ['맨홀 갱스터', '맨홀 마스터', '맨홀 보스']) assert.ok(p.includes('<small>' + n + '</small>'), n);
  assert.equal((p.match(/<img class="gw-ic"/g) || []).length, 3);
  assert.equal((p.match(/<h4>필요한 재료<\/h4>/g) || []).length, 1);
  assert.doesNotMatch(panel(ctx.matsHtml({ id: 'p25', name: '우미츠키', growth: { skill: SKILL } }), 'console'), /필요한 재료/);
});

test('레벨·이능력 탭: 마지막 줄 1칸에 강적·보스 드롭 아이콘과 이름을 그린다', () => {
  const g = {
    level: { mats: [[{}, {}, {}], [{}], [{}, {}, {}], [{ name: '장전한 기사의 점화 플러그', img: ID('r') }]] },
    skill: { mats: [[{}, {}, {}], [{}], [{}, {}, {}], [{ name: '착한 강아지 도장', img: ID('s') }]] },
  };
  const h = ctx.matsHtml({ id: 'p01', name: '감정사', growth: g });
  assert.ok(panel(h, 'level').includes('<small>장전한 기사의 점화 플러그</small>'));
  assert.ok(panel(h, 'skill').includes('<small>착한 강아지 도장</small>'));
  assert.equal((panel(h, 'level').match(/<img class="gw-ic"/g) || []).length, 1);
});

test('필요한 재료: 칸에 count 가 있으면 ×개수(3자리마다 쉼표) + 작은 이름으로, 개수 0 인 칸은 숨기고, 이름·그림 없는 칸({count})은 임시 아이콘과 개수만 그린다', () => {
  const g = { level: { mats: [[{ name: '특급 헌터 가이드', img: ID('g'), count: 325 }, { name: '베테랑 헌터 가이드', img: ID('h'), count: 0 }], [{ name: '알록달록 티켓 조각', img: ID('t'), count: 86 }], [{}], [{ count: 2150000 }]] } };
  const p = panel(ctx.matsHtml({ id: 'p09', name: '하토르', growth: g }), 'level');
  for (const t of ['<b>×325</b><small>특급 헌터 가이드</small>', '<b>×86</b><small>알록달록 티켓 조각</small>', '<b>×2,150,000</b><small>—</small>']) assert.ok(p.includes(t), t);
  assert.ok(p.includes('title="특급 헌터 가이드"'), '이름은 title 로도 남는다');
  assert.ok(!p.includes('×0') && !p.includes('베테랑 헌터 가이드'), '개수 0 인 칸(안 드는 재료)은 숨긴다');
  assert.ok(!p.includes('×2150000'), '쉼표 없는 큰 수는 쓰지 않는다');
  assert.equal((p.match(/class="gw-ic ph"/g) || []).length, 1 + 1, '이름·그림 없는 칸 {} · {count} 만 임시 아이콘');
});

test('필요한 재료: basis 가 있으면 제목 오른쪽에 "… 기준"으로 보여주고, 없거나 빈 글이면 보여주지 않는다(HTML 은 이스케이프)', () => {
  const mk = basis => panel(ctx.matsHtml({ id: 'p01', name: 'a', growth: { level: { basis, mats: [[{}]] }, ark: { basis: '아크 Lv.68 → 80', mats: [[{}]] }, skill: { mats: [[{}]] } } }), 'level');
  assert.ok(mk('Lv.1 → 80').includes('<h4>필요한 재료<em>Lv.1 → 80 기준</em></h4>'));
  assert.ok(mk('<b>x</b>').includes('&lt;b&gt;x&lt;/b&gt; 기준') && !mk('<b>x</b>').includes('<b>x</b>'));
  for (const none of [undefined, '', '  ', 5]) assert.ok(mk(none).includes('<h4>필요한 재료</h4>'), String(none));
  const h = ctx.matsHtml({ id: 'p01', name: 'a', growth: { ark: { basis: '아크 Lv.68 → 80', mats: [[{}]] }, skill: { mats: [[{}]] } } });
  assert.ok(panel(h, 'ark').includes('아크 Lv.68 → 80 기준'));
  assert.ok(panel(h, 'skill').includes('<h4>필요한 재료</h4>'), 'basis 가 없는 탭은 그대로');
});

test('자료가 없는 탭의 필요한 재료 기본 칸은 게임 화면 모양(레벨·이능력 3·1·3·1, 아크 3·3·3·1)', () => {
  const h = ctx.matsHtml({ id: 'p10', name: '치즈', growth: { console: { main: ['a'] } } });
  const cnt = k => (panel(h, k).match(/<span class="gw-it"/g) || []).length;
  assert.equal(cnt('level'), 3 + 1 + 3 + 1);
  assert.equal(cnt('skill'), 3 + 1 + 3 + 1);
  assert.equal(cnt('ark'), 3 + 3 + 3 + 1);
});

// ── 레벨·아크 탭은 최대 레벨(min → max)까지 드는 재료만, 한 줄로 보여준다(레벨 조절 컨트롤 없음) ──
const RANGE = { level: { min: 1, max: 80, basis: 'Lv.1 → 80', mats: [[{ name: '특급 헌터 가이드', img: ID('g'), count: 325 }], [{}], [{}], [{ name: '비틀 코인', img: ID('c'), count: 2150000 }]] } };

test('레벨 탭: 버튼·입력칸·슬라이더 없이 최대 레벨까지의 재료만 한 줄(ul 하나)로 그린다', () => {
  const p = panel(ctx.matsHtml({ id: 'p01', name: 'a', growth: RANGE }), 'level');
  for (const gone of ['gw-ctl', 'gw-cur', 'gw-tgt', 'gw-rg', 'data-gwb', '레벨 상승', 'Lv.?', 'gw-trk']) assert.ok(!p.includes(gone), gone + ' 는 없다');
  assert.equal((p.match(/<ul class="gw-rows">/g) || []).length, 1, '재료 줄은 하나');
  assert.ok(p.includes('<h4>필요한 재료<em>Lv.1 → 80 기준</em></h4>'));
  assert.ok(p.includes('<b>×325</b><small>특급 헌터 가이드</small>') && p.includes('<b>×2,150,000</b><small>비틀 코인</small>'));
  assert.ok(!p.includes('gw-hint'), '확인된 합계면 안내 없음');
});

test('아크 탭: 아크 추천 카드 + 최대 레벨까지의 재료 한 줄(레벨 조절·아크 강화 카드 없음)', () => {
  const p = panel(ctx.matsHtml({ id: 'p01', name: 'a', growth: { ark: { min: 1, max: 80, picks: [{ name: '아크 하나', tag: '시스템 추천' }], basis: '아크 Lv.1 → 80', mats: [[{ name: '혼돈 염료', img: ID('d'), count: 365 }], [{}], [{}], [{ name: '비틀 코인', img: ID('c'), count: 1431000 }]] } } }), 'ark');
  for (const gone of ['gw-ctl', 'data-gwb', '아크 강화', 'gw-ah']) assert.ok(!p.includes(gone), gone + ' 는 없다');
  assert.ok(p.includes('<h4>아크 추천</h4>') && p.includes('아크 하나'));
  assert.equal((p.match(/<ul class="gw-rows">/g) || []).length, 1);
  assert.ok(p.includes('아크 Lv.1 → 80 기준') && p.includes('<b>×365</b><small>혼돈 염료</small>'));
});

test('이벤트: 육성 탭 전환만 남았고(레벨 조절 입력 처리 없음) 탭을 누르면 해당 패널만 보인다', () => {
  const H = {}, hid = {}, btn = (k, on) => ({ getAttribute: () => k, classList: { toggle(c, v) { hid['b' + k] = v; } }, setAttribute() {} });
  const panes = ['level', 'ark', 'skill', 'console'].map(k => ({ getAttribute: () => k, set hidden(v) { hid[k] = v; }, get hidden() { return hid[k]; } }));
  const mats = { hidden: false, innerHTML: '', addEventListener(t, f) { H[t] = f; }, querySelector() { return null; }, querySelectorAll: s => (s === '[data-gwp]' ? panes : [btn('level'), btn('ark')]) };
  const c2 = { esc, safeUrl, $: id => (id === 'mats' ? mats : stub), Array, String, Object, RegExp, Math, Number, parseInt, isFinite, isNaN, JSON };
  vm.createContext(c2); for (const f of ['calculator.js', 'guide.js', 'materials-legacy.js', 'growth.js']) vm.runInContext(rd(f), c2);
  assert.deepEqual(Object.keys(H), ['click'], 'click 하나만 듣는다(change·input 없음)');
  H.click({ target: { closest: s => (s === '[data-gw]' ? { getAttribute: () => 'ark' } : null) } });
  assert.equal(hid.ark, false); assert.equal(hid.level, true);
});

test('필요한 재료 카드: 구간별 표(cost)가 없으면 부분 구간을 골랐을 때 "전체 구간 기준" 안내를 붙이고, 전체 구간이면 붙이지 않는다', () => {
  const def = ctx.gwDef([3, 1, 3, 1]), g = RANGE.level;
  const part = ctx.gwCost(g, { known: true, min: 1, max: 80, cur: 20, tgt: 60 }, def);
  assert.ok(part.includes('class="gw-hint"') && part.includes('Lv.20 → 60') && part.includes('Lv.1 → 80'));
  assert.ok(part.includes('×325') && part.endsWith('</p></div>'), '합계는 그대로, 안내는 카드 안에');
  assert.ok(!ctx.gwCost(g, { known: true, min: 1, max: 80, cur: 1, tgt: 80 }, def).includes('gw-hint'));
  assert.ok(!ctx.gwCost({ mats: g.mats }, { known: true, min: 1, max: 80, cur: 20, tgt: 60 }, def).includes('gw-hint'), 'basis 가 없으면 안내할 기준이 없다');
});

test('콘솔 탭: 추천 세트만 보여주고 현재 세트 칸은 없다(옛 데이터에 now 가 있어도 무시)', () => {
  const g = { console: { now: { name: '옛 세트', imgs: [ID('n')] }, rec: { name: '새 세트', imgs: [ID('r')] }, main: ['치명 피해'], sub: ['공격력 %'] } };
  const p = panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: g }), 'console');
  assert.ok(p.includes('<span>추천 세트</span><b>새 세트</b>'));
  assert.ok(!p.includes('현재 세트') && !p.includes('옛 세트'));
  assert.equal((p.match(/class="gw-set"/g) || []).length, 1);
  assert.ok(panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: { console: { main: ['a'] } } }), 'console').includes('<span>추천 세트</span><b>준비 중</b>'), '자료가 없어도 추천 세트 칸은 그대로');
});

test('이능력 강화 카드: 4칸은 캐릭터의 스킬 아이콘(원형 칸), 오른쪽은 패시브 스킬 아이콘·이름 — 자료가 없으면 임시 아이콘과 잠금 칸', () => {
  const c = {
    id: 'p14', name: '민트', growth: { skill: SKILL },
    skillIcons: { normal: ID('1'), bile: ID('2'), ult: ID('3'), support: ID('4'), ps0: ID('5'), ps1: ID('6') },
    skills: { normal: { name: '만점 수용술' }, bile: { name: '슈퍼 바람 할퀴기' }, ult: { name: '벽력 질풍참' }, support: { name: '무적 회오리검' } },
    passives: [{ name: '변신! 슈퍼 민트!' }, { name: '퇴근! 빙고 시간!' }],
  };
  const top = panel(ctx.matsHtml(c), 'skill').split('<ul class="gw-nd">')[1].split('</ul>')[0];
  const ids = [...top.matchAll(/<img class="gw-ic lg" src="\/_blob\/(.)\1{31}"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['1', '2', '3', '4', '5', '6'], '일반 공격·바이레일·울티·서포트, 이어서 패시브 두 개');
  assert.ok(top.includes('title="일반 공격 · 만점 수용술"') && top.includes('title="서포트 스킬 · 무적 회오리검"'));
  for (const n of ['만점 수용술', '무적 회오리검']) assert.ok(top.includes('<small>' + n + '</small>'), '아이콘 아래에는 "—/10" 대신 스킬 이름 ' + n);
  assert.ok(!top.includes('—/10'));
  const slots = [...top.matchAll(/<b class="gw-sl">([^<]*)<\/b>/g)].map(m => m[1]);
  assert.deepEqual(slots, ['평타', 'E', 'Q', '서포트', '패시브', '패시브'], '아이콘 아래 슬롯 이름: 평타·E·Q·서포트, 패시브 두 개');
  assert.ok(top.includes('<b class="gw-sl">평타</b><small>만점 수용술</small>'), '슬롯 이름 바로 밑에 스킬 이름');
  assert.ok(top.includes('<li class="ps lk" title="변신! 슈퍼 민트!">') && top.includes('<small>퇴근! 빙고 시간!</small>'), '패시브 이름과 구분선(첫 패시브 앞)');
  assert.ok(!top.includes('돌파 레벨 ?') && !top.includes('aria-label="잠금"'), '패시브가 있으면 잠금 칸은 없다');
  const bare = panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: { skill: SKILL } }), 'skill').split('<ul class="gw-nd">')[1].split('</ul>')[0];
  assert.equal((bare.match(/class="gw-ic ph lg"/g) || []).length, 4, '자료가 없으면 4칸은 임시 아이콘');
  assert.equal((bare.match(/class="gw-ic lg ph"/g) || []).length, 1, '오른쪽은 잠금 칸');
  assert.ok(bare.includes('돌파 레벨 ?') && bare.includes('<small>일반 공격</small>') && !bare.includes('—/10'), '스킬 이름 자료가 없으면 종류(일반 공격…)를 보여준다');
  const own = panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: { skill: { ...SKILL, nodes: [{ name: '직접', img: ID('9'), lv: '3/10' }] } }, skillIcons: c.skillIcons, passives: c.passives }), 'skill');
  assert.ok(own.includes('title="직접"') && own.includes('<small>3/10</small>'), 'growth.skill.nodes 가 있으면 그 값이 우선');
});

// ── 레벨·아크 구간 계산(calculator.js 의 gwCalc) — 게임 육성 화면 영상에서 읽은 값과 맞춰 봐요 ──
const calc = (id, a, b) => JSON.parse(JSON.stringify(ctx.gwCalc(id, a, b)));

test('레벨 계산: 영상의 목표 Lv.20~80 돌파 재료·Lv.80 합계(특급 가이드 325·코인 2,150,000)와 같다', () => {
  // [목표, 돌파 재료 1등급·2등급·3등급, 보스 드랍] — 게임 화면에서 읽은 값
  for (const [t, t1, t2, t3, boss] of [[30, 5, 0, 0, 0], [40, 17, 0, 0, 2], [50, 17, 6, 0, 10], [60, 17, 18, 0, 26], [70, 17, 18, 6, 50], [80, 17, 18, 15, 86]]) {
    const r = calc('char', 1, t).rows;
    assert.deepEqual([r[2], r[1]], [[t1, t2, t3], [boss]], 'Lv.1→' + t);
  }
  assert.deepEqual(calc('char', 1, 20).rows.slice(1, 3), [[0], [0, 0, 0]], 'Lv.20 까지는 돌파가 없다(20 에서 올라설 때 처음 든다)');
  const all = calc('char', 1, 80);
  assert.deepEqual(all.rows, [[0, 0, 325], [86], [17, 18, 15], [2150000]]);
  assert.equal(all.est, false, '1·20·30·…·80 끼리는 합계가 확인된 값');
});

test('레벨 계산: 누적 경험치는 구간 합계에 정확히 맞고, 게임 화면의 베테랑 가이드(5,000 EXP) 개수와 맞는다', () => {
  const exp = t => calc('char', 1, t).exp;
  assert.deepEqual([20, 30, 40, 50, 60, 70, 80].map(exp), [100790, 313240, 684580, 1289320, 2274360, 3879010, 6492840]);
  // 게임 화면: 목표 10·20·30·40 은 베테랑 3·21·63·137개, 50·60·70 은 베테랑 243개 + 특급 4·53·134개
  assert.deepEqual([10, 20, 30, 40].map(t => Math.ceil(exp(t) / 5000)), [3, 21, 63, 137]);
  assert.deepEqual([50, 60, 70].map(t => Math.ceil((exp(t) - 243 * 5000) / 20000)), [4, 53, 134]);
  // 레벨이 오를수록 같거나 늘어난다(역전 없음)
  for (let L = 1; L < 80; L++) assert.ok(exp(L + 1) >= exp(L), 'Lv.' + L + '→' + (L + 1));
});

test('레벨 계산: 돌파는 현재 ≤ 20·30·… < 목표 일 때만 들어간다', () => {
  assert.deepEqual(calc('char', 21, 30).rows[2], [0, 0, 0]);
  assert.deepEqual(calc('char', 20, 21).rows[2], [5, 0, 0]);
  assert.deepEqual(calc('char', 30, 40).rows.slice(1, 3), [[2], [12, 0, 0]]);
  assert.equal(calc('char', 20, 21).rows[3][0], 25000 + 5000, '돌파 코인 + 경험치 재료 1개 코인');
  assert.deepEqual(calc('char', 33, 33).rows, [[0, 0, 0], [0], [0, 0, 0], [0]]);
  assert.equal(calc('char', 21, 25).est, true, '확인된 단위(20·30·…) 사이는 추정');
});

test('아크 계산: 영상의 S급 Lv.70→80(혼돈 염료 149·통조림 12·계열 12·코인 567,000)과 A급 Lv.1→80(365·11/15/15·1,431,000)과 같다', () => {
  assert.deepEqual(calc('ark-s', 70, 80).rows, [[0, 0, 149], [0, 0, 12], [0, 0, 12], [567000]]);
  assert.deepEqual(calc('ark-a', 1, 80).rows, [[0, 0, 365], [11, 15, 15], [11, 15, 15], [1431000]]);
  const s = calc('ark-s', 1, 80);
  assert.deepEqual([s.rows[1], s.rows[2]], [[14, 18, 18], [14, 18, 18]], 'S급 돌파 합계 14·18·18');
  assert.equal(s.rows[3][0], s.rows[0][2] * 3000 + 420000, '코인 = 염료×3,000 + S급 돌파 코인 420,000');
  assert.equal(s.est, true, '아크 경험치는 추정');
  assert.equal(ctx.gwCalc('없는 모델', 1, 80), null);
});

test('레벨 탭(calc): 이름·아이콘은 mats 그대로, 수량은 최대 레벨(1→80) 계산값 — 안 드는 칸은 숨긴다 / 구간을 직접 주면 그 구간만 계산한다', () => {
  const cell = (n, i) => ({ name: n, img: ID(i) });
  const level = { min: 1, max: 80, calc: 'char', basis: 'Lv.1 → 80', mats: [[cell('라이징', 'a'), cell('베테랑', 'b'), cell('특급', 'c')], [cell('보스', 'd')], [cell('빛바랜', 'e'), cell('초점', 'f'), cell('어두운', 'g')], [cell('코인', 'h')]] };
  let p = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { level } }), 'level');
  for (const [i, n, k] of [['c', '특급', 325], ['d', '보스', 86], ['e', '빛바랜', 17], ['f', '초점', 18], ['g', '어두운', 15], ['h', '코인', 2150000]]) {
    assert.ok(p.includes('<img class="gw-ic" src="' + ID(i) + '"'), n + ' 아이콘');
    assert.ok(p.includes('<b>×' + k.toLocaleString('en-US') + '</b><small>' + n + '</small>'), n + ' ×' + k);
  }
  assert.ok(!p.includes(ID('a')) && !p.includes(ID('b')), '라이징·베테랑(×0)은 숨긴다');
  assert.ok(p.includes('Lv.1 → 80 기준') && !p.includes('gw-hint'));
  // 엔진은 구간도 계산한다: Lv.1→40 은 돌파 2단계까지, 2·3등급 돌파 칸은 숨는다
  const part = ctx.gwCost(level, { known: true, min: 1, max: 80, cur: 1, tgt: 40 }, ctx.gwDef([3, 1, 3, 1]));
  assert.ok(part.includes('<b>×35</b><small>특급</small>') && part.includes('<b>×2</b><small>보스</small>') && part.includes('<b>×17</b><small>빛바랜</small>') && part.includes('Lv.1 → 40 기준'));
  assert.ok(!part.includes(ID('f')) && !part.includes(ID('g')) && !part.includes('gw-hint'), '2·3등급 숨김, 확인된 단위(1→40)라 안내 없음');
  assert.ok(ctx.gwCost(level, { known: true, min: 1, max: 80, cur: 1, tgt: 45 }, ctx.gwDef([3, 1, 3, 1])).includes('gw-hint'), '단위 사이(1→45)는 추정 안내');
});

test('아크 추천: arkInfo 의 전용 아크·대체 아크를 번들 아크 그림(ARKI)과 함께 보여준다 — 전용이 없으면 추천 1·2순위, 자료가 없으면 임시 아이콘', () => {
  ctx.ARKI = { '광속의 솜뭉치': 'data:image/webp;base64,AAAA', '정화 개시': 'data:image/webp;base64,BBBB', '마지막 장미': 'data:image/webp;base64,CCCC' };
  const ark = { min: 1, max: 80, mats: [[{}]] };
  const pk = (info, g) => panel(ctx.matsHtml({ id: 'p98', name: '시험', arkInfo: info, growth: { ark: g || ark } }), 'ark').split('<ul class="gw-pk">')[1].split('</ul>')[0];
  // 전용(own)이 있으면 [전용 아크 · 대체 아크(전용 다음 첫 아크, 효율이 있으면 같이)]
  let h = pk({ items: [{ name: '마지막 장미', own: true }, { name: '광속의 솜뭉치', pct: '82.2%' }, { name: '정화 개시' }] });
  assert.ok(h.includes('<b>마지막 장미</b><em class="own">전용 아크</em>') && h.includes('<b>광속의 솜뭉치</b><em class="alt">대체 아크 · 전용 대비 82.2%</em>'));
  assert.ok(h.includes('src="data:image/webp;base64,CCCC"') && h.includes('src="data:image/webp;base64,AAAA"') && !h.includes('BBBB'), '아크 이름으로 찾은 그림');
  assert.equal((h.match(/<li>/g) || []).length, 2, '두 칸');
  // 전용이 없으면 추천 1·2순위
  h = pk({ items: [{ name: '광속의 솜뭉치', rank: 1 }, { name: '정화 개시', rank: 2 }] });
  assert.ok(h.includes('<b>광속의 솜뭉치</b><em>추천 1순위</em>') && h.includes('<b>정화 개시</b><em>추천 2순위</em>') && !h.includes('전용 아크'));
  // 아크가 하나뿐이면 빈 둘째 칸('준비 중')은 숨기고, 하나도 없을 때만 두 칸 모두 임시 아이콘 + '준비 중'
  h = pk({ items: [{ name: '정화 개시', own: true }] });
  assert.ok(h.includes('<b>정화 개시</b><em class="own">전용 아크</em>') && !h.includes('준비 중') && (h.match(/<li>/g) || []).length === 1 && !h.includes('class="gw-ic ph lg"'), '아크가 하나면 한 칸만 — 빈 둘째 칸(준비 중 · 임시 아이콘)은 숨김');
  h = pk({ items: [{ name: '광속의 솜뭉치', rank: 1 }] });
  assert.ok(h.includes('<b>광속의 솜뭉치</b><em>추천 1순위</em>') && !h.includes('준비 중') && (h.match(/<li>/g) || []).length === 1, '전용 없이 추천 1순위만 있어도 둘째 칸 숨김');
  h = pk({ items: [{ name: '광속의 솜뭉치', rank: 1 }, { name: '정화 개시', rank: 2 }] });
  assert.equal((h.match(/<li>/g) || []).length, 2, '둘 다 있으면 두 칸 그대로');
  h = pk(undefined);
  assert.equal((h.match(/<b>준비 중<\/b>/g) || []).length, 2);
  assert.equal((h.match(/class="gw-ic ph lg"/g) || []).length, 2);
  // 이름이 ARKI 에 없으면 임시 아이콘, 모양이 이상한 arkInfo 는 무시
  assert.ok(pk({ items: [{ name: '없는 아크', own: true }] }).includes('class="gw-ic ph lg"'));
  assert.equal((pk({ items: 'x' }).match(/<b>준비 중<\/b>/g) || []).length, 2);
  // growth.ark.picks 를 직접 적으면 그 값이 우선(img 가 있으면 그 그림)
  h = pk({ items: [{ name: '마지막 장미', own: true }] }, { ...ark, picks: [{ name: '직접', img: ID('z'), tag: '내 추천' }] });
  assert.ok(h.includes('<b>직접</b><em>내 추천</em>') && h.includes(ID('z')) && !h.includes('마지막 장미'));
  delete ctx.ARKI;
});

test('필요한 재료 색 구분: 레벨·아크 탭은 레벨업(경험치)·돌파(드롭·돌파)·코인 타일 색 + 색 설명, 이능력·콘솔 탭은 색 구분이 없다', () => {
  const cell = (n, i) => ({ name: n, img: ID(i) });
  const grid = [[cell('라이징', 'a'), cell('베테랑', 'b'), cell('특급', 'c')], [cell('보스', 'd')], [cell('빛바랜', 'e'), cell('초점', 'f'), cell('어두운', 'g')], [cell('코인', 'h')]];
  const level = { min: 1, max: 80, calc: 'char', basis: 'Lv.1 → 80', mats: grid };
  let p = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { level } }), 'level');
  const tiles = [...p.matchAll(/<li class="gw-row k-(\w+)"[^>]*>/g)].map(m => m[1]);
  assert.deepEqual(tiles, ['lv', 'up', 'up', 'cn'], '경험치 → 레벨업, 드롭·돌파 → 돌파, 코인 → 코인(0 인 라이징·베테랑이 숨겨져도 순서로 정해진다)');
  assert.ok(p.includes('aria-label="레벨업 재료"') && p.includes('aria-label="돌파 재료"'));
  assert.ok(/<p class="gw-lg"[^>]*><span class="lv"><i aria-hidden="true"><\/i>레벨업<\/span><span class="up"><i aria-hidden="true"><\/i>돌파<\/span><span class="cn"><i aria-hidden="true"><\/i>코인<\/span><\/p>/.test(p), '색 설명 한 줄');
  const sk = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { skill: { mats: grid } } }), 'skill');
  assert.ok(!/ k-(lv|up|cn)"/.test(sk) && !sk.includes('gw-lg'), '이능력 탭은 색 구분·색 설명 없음');
  const co = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { console: { mats: [[cell('맨홀', 'a')]] } } }), 'console');
  assert.ok(!/ k-(lv|up|cn)"/.test(co) && !co.includes('gw-lg'), '콘솔 탭도 색 구분 없음');
  const ark = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark: { min: 1, max: 80, calc: 'ark-a', basis: '아크 Lv.1 → 80', mats: grid } } }), 'ark');
  assert.deepEqual([...ark.matchAll(/<li class="gw-row k-(\w+)"/g)].map(m => m[1]), ['lv', 'up', 'up', 'cn'], '아크 탭도 같은 색 구분');
});

test('아크 탭(calc): S급은 계산값(추정) 안내가 붙고 A급은 확인된 값이라 안내가 없다 / 모델을 못 쓰면(min·max 가 1~80 아님) 예전 방식 mats', () => {
  const mats = [[{ name: '연한' }, { name: '무채색' }, { name: '혼돈' }], [{ name: '통조림1' }, { name: '통조림2' }, { name: '통조림3' }], [{ name: '계열1' }, { name: '계열2' }, { name: '계열3' }], [{ name: '코인' }]];
  const ark = calc => ({ min: 1, max: 80, calc, basis: '뒤틀린 도시의 부름 Lv.1 → 80', mats });
  const a = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark: ark('ark-a') } }), 'ark');
  assert.ok(a.includes('<b>×365</b><small>혼돈</small>') && a.includes('<b>×11</b><small>통조림1</small>') && a.includes('<b>×15</b><small>통조림2</small>') && a.includes('<b>×1,431,000</b><small>코인</small>'));
  assert.ok(a.includes('뒤틀린 도시의 부름 Lv.1 → 80 기준') && !a.includes('gw-hint') && !a.includes('>연한<'), 'A급 1→80 은 확인된 값, ×0 염료는 숨김');
  const s = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark: ark('ark-s') } }), 'ark');
  assert.ok(s.includes('<b>×369</b><small>혼돈</small>') && s.includes('<b>×14</b><small>통조림1</small>') && s.includes('<b>×1,527,000</b><small>코인</small>') && s.includes('class="gw-hint"') && s.includes('추정값'));
  const odd = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark: Object.assign(ark('ark-a'), { max: 60, mats: [[{ name: '염료', count: 7 }]] }) } }), 'ark');
  assert.ok(odd.includes('<b>×7</b><small>염료</small>') && odd.includes('Lv.1 → 80 기준') && !odd.includes('Lv.1 → 60'), '모델을 못 쓰면 mats 그대로');
});
