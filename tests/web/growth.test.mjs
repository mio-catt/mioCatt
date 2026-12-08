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
  assert.equal((p.match(/<li class="gw-row">/g) || []).length, 4, '줄 수는 mats 가 정한다');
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

test('필요한 재료: 칸에 count 가 있으면 ×개수(3자리마다 쉼표)로, 이름·그림 없는 칸({count})은 임시 아이콘과 개수만 그린다', () => {
  const g = { level: { mats: [[{ name: '특급 헌터 가이드', img: ID('g'), count: 325 }, { name: '베테랑 헌터 가이드', img: ID('h'), count: 0 }], [{ name: '알록달록 티켓 조각', img: ID('t'), count: 86 }], [{}], [{ count: 2150000 }]] } };
  const p = panel(ctx.matsHtml({ id: 'p09', name: '하토르', growth: g }), 'level');
  for (const t of ['<small>×325</small>', '<small>×0</small>', '<small>×86</small>', '<small>×2,150,000</small>']) assert.ok(p.includes(t), t);
  assert.ok(p.includes('title="특급 헌터 가이드"'), '개수를 보여줘도 이름은 title 로 남는다');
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

// ── 레벨·아크 구간(min·max)이 있으면 현재/목표 레벨 입력·슬라이더·버튼이 켜지고, 없으면 'Lv.?' 와 함께 잠긴다 ──
const RANGE = { level: { min: 1, max: 80, basis: 'Lv.1 → 80', mats: [[{ name: '특급 헌터 가이드', img: ID('g'), count: 325 }], [{}], [{}], [{ name: '비틀 코인', img: ID('c'), count: 2150000 }]] } };

test('레벨 상승 카드: 구간(1~80)이 있으면 입력칸·슬라이더·버튼이 켜지고 목표는 기본 80(전체 구간)', () => {
  ctx.matsUpdate(null); // 앞 시험에서 남은 화면 상태를 비운다
  const p = panel(ctx.matsHtml({ id: 'p01', name: 'a', growth: RANGE }), 'level');
  assert.ok(p.includes('class="gw-cur"') && p.includes('class="gw-tgt"') && p.includes('class="gw-rg"'), '현재·목표 입력칸과 슬라이더');
  assert.ok(/class="gw-tgt"[^>]*max="80"[^>]*value="80"/.test(p), '목표 기본값은 max');
  assert.ok(/class="gw-cur"[^>]*min="1"[^>]*value="1"/.test(p));
  assert.ok(p.includes('--a:0.0000;--b:1.0000'), '슬라이더 채움: 처음엔 전체 구간');
  assert.ok(!/disabled/.test(p.split('class="gw-cw"')[0]), '컨트롤은 잠기지 않는다');
  assert.equal((p.match(/data-gwb="/g) || []).length, 6, 'Min −10 −1 +1 +10 Max');
  assert.ok(!p.includes('Lv.?'));
  assert.ok(!p.includes('gw-hint'), '전체 구간이면 안내 없음');
});

test('레벨 상승 카드: 구간 정보가 없으면 컨트롤을 잠그고 "Lv.?" 는 전역 .ph(회색 막대)를 쓰지 않는다', () => {
  ctx.matsUpdate(null);
  const p = panel(ctx.matsHtml({ id: 'p01', name: 'a', growth: { level: { mats: [[{}]] } } }), 'level');
  assert.ok(p.includes('<b class="gw-unk" aria-label="목표 레벨">Lv.?</b>'));
  assert.ok(!/class="gw-unk[^"]*ph/.test(p) && !/gw-tg ph/.test(p), '.ph 와 섞이지 않는다');
  assert.equal((p.match(/disabled/g) || []).length, 1 + 6 + 1, '현재 입력 + 버튼 6 + 슬라이더');
});

test('필요한 재료 카드: 구간별 표(cost)가 없으면 부분 구간을 골랐을 때 "전체 구간 기준" 안내를 붙이고, 전체 구간이면 붙이지 않는다', () => {
  const def = ctx.gwDef([3, 1, 3, 1]), g = RANGE.level;
  const part = ctx.gwCost(g, { known: true, min: 1, max: 80, cur: 20, tgt: 60 }, def);
  assert.ok(part.includes('class="gw-hint"') && part.includes('Lv.20 → 60') && part.includes('Lv.1 → 80'));
  assert.ok(part.includes('×325') && part.endsWith('</p></div>'), '합계는 그대로, 안내는 카드 안에');
  assert.ok(!ctx.gwCost(g, { known: true, min: 1, max: 80, cur: 1, tgt: 80 }, def).includes('gw-hint'));
  assert.ok(!ctx.gwCost({ mats: g.mats }, { known: true, min: 1, max: 80, cur: 20, tgt: 60 }, def).includes('gw-hint'), 'basis 가 없으면 안내할 기준이 없다');
});

test('레벨 상승 카드: 버튼·입력·슬라이더가 상태를 바꾸고 입력칸·슬라이더·재료 카드를 제자리에서 갱신한다', () => {
  const H = {}, el = () => ({ value: '', innerHTML: '', style: { v: {}, setProperty(k, x) { this.v[k] = x; } } });
  const P = { '.gw-cur': el(), '.gw-tgt': el(), '.gw-rg': el(), '.gw-trk': el(), '.gw-cw': el() };
  const pn = { querySelector: s => P[s] || null };
  const mats = { hidden: false, innerHTML: '', addEventListener(t, f) { H[t] = f; }, querySelector: s => (s === '[data-gwp="level"]' ? pn : null), querySelectorAll() { return []; } };
  const c2 = { esc, safeUrl, $: id => (id === 'mats' ? mats : stub), Array, String, Object, RegExp, Math, Number, parseInt, isFinite, isNaN, JSON };
  vm.createContext(c2); for (const f of ['calculator.js', 'guide.js', 'materials-legacy.js', 'growth.js']) vm.runInContext(rd(f), c2);
  c2.matsUpdate({ id: 'p01', name: 'a', growth: RANGE });
  const attrs = (k, extra) => n => (n === 'data-gwk' ? k : extra && extra[n]);
  const click = d => H.click({ target: { closest: s => (s === '[data-gwb]' ? { disabled: false, getAttribute: attrs('level', { 'data-gwb': d }) } : null) } });
  const field = (cls, v) => ({ target: { classList: { contains: c => c === cls }, getAttribute: attrs('level'), value: v } });
  click('-10');
  assert.equal(P['.gw-tgt'].value, 70); assert.equal(P['.gw-rg'].value, 70);
  assert.equal(P['.gw-trk'].style.v['--b'], '0.8734'); assert.equal(P['.gw-trk'].style.v['--a'], '0.0000');
  assert.ok(P['.gw-cw'].innerHTML.includes('Lv.1 → 70') && P['.gw-cw'].innerHTML.includes('gw-hint'));
  click('min'); assert.equal(P['.gw-tgt'].value, 1, 'Min = 현재 레벨까지');
  click('max'); assert.equal(P['.gw-tgt'].value, 80); assert.ok(!P['.gw-cw'].innerHTML.includes('gw-hint'), '전체 구간으로 돌아오면 안내가 사라진다');
  H.change(field('gw-cur', '50')); assert.equal(P['.gw-cur'].value, 50); assert.equal(P['.gw-tgt'].value, 80, '목표는 그대로');
  H.input(field('gw-rg', '10')); assert.equal(P['.gw-tgt'].value, 50, '슬라이더로는 현재 레벨보다 낮게 못 내린다');
  H.input(field('gw-rg', '65')); assert.equal(P['.gw-tgt'].value, 65);
  H.change(field('gw-tgt', '999')); assert.equal(P['.gw-tgt'].value, 80, '범위를 넘는 입력은 max 로');
  H.change(field('gw-cur', '90')); assert.equal(P['.gw-cur'].value, 80, '현재가 max 를 넘으면 max 로'); assert.equal(P['.gw-tgt'].value, 80);
  H.change(field('gw-cur', 'abc')); assert.equal(P['.gw-cur'].value, 80, '숫자가 아니면 직전 값 유지');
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
  assert.ok(top.includes('<li class="ps lk" title="변신! 슈퍼 민트!">') && top.includes('<small>퇴근! 빙고 시간!</small>'), '패시브 이름과 구분선(첫 패시브 앞)');
  assert.ok(!top.includes('돌파 레벨 ?') && !top.includes('aria-label="잠금"'), '패시브가 있으면 잠금 칸은 없다');
  const bare = panel(ctx.matsHtml({ id: 'p14', name: '민트', growth: { skill: SKILL } }), 'skill').split('<ul class="gw-nd">')[1].split('</ul>')[0];
  assert.equal((bare.match(/class="gw-ic ph lg"/g) || []).length, 4, '자료가 없으면 4칸은 임시 아이콘');
  assert.equal((bare.match(/class="gw-ic lg ph"/g) || []).length, 1, '오른쪽은 잠금 칸');
  assert.ok(bare.includes('돌파 레벨 ?'));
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

test('목표 레벨 기본값: def 가 있으면 그것, 없으면 rec, 둘 다 없으면 max', () => {
  assert.equal(ctx.gwClamp({ min: 1, max: 80, rec: 60, def: 1 }, {}).tgt, 1);
  assert.equal(ctx.gwClamp({ min: 1, max: 80, rec: 60 }, {}).tgt, 60);
  assert.equal(ctx.gwClamp({ min: 1, max: 80 }, {}).tgt, 80);
});

test('레벨 탭(calc): 처음엔 Lv.1 → 1 이라 재료가 없고, 목표를 올리면 그 구간만큼 이름·아이콘 그대로 수량이 바뀐다', () => {
  const cell = (n, i) => ({ name: n, img: ID(i) });
  const level = { min: 1, max: 80, def: 1, calc: 'char', basis: 'Lv.1 → 80', mats: [[cell('라이징', 'a'), cell('베테랑', 'b'), cell('특급', 'c')], [cell('보스', 'd')], [cell('빛바랜', 'e'), cell('초점', 'f'), cell('어두운', 'g')], [cell('코인', 'h')]] };
  const c = { id: 'p98', name: '시험', growth: { level } };
  ctx.matsUpdate(null);
  let p = panel(ctx.matsHtml(c), 'level');
  assert.match(p, /목표 레벨을 현재보다 높게 정하면 필요한 재료가 나와요/);
  assert.ok(p.includes('class="gw-tgt"') && /class="gw-tgt"[^>]*value="1"/.test(p), '목표 입력 기본값 1');
  ctx.GW.st.level = { cur: 1, tgt: 40 };
  p = panel(ctx.matsHtml(c), 'level');
  assert.ok(p.includes('Lv.1 → 40 기준'), '제목 구간이 지금 고른 구간');
  for (const [i, n, k] of [['c', '특급', 35], ['d', '보스', 2], ['e', '빛바랜', 17], ['h', '코인', 250000]]) {
    assert.ok(p.includes('<img class="gw-ic" src="' + ID(i) + '"'), n + ' 아이콘');
    assert.ok(p.includes('<small>×' + k.toLocaleString('en-US') + '</small>'), n + ' ×' + k);
  }
  assert.ok(!p.includes(ID('f')) && !p.includes(ID('g')), '이번 구간에 안 드는 2·3등급 돌파 재료는 숨긴다');
  assert.match(p, /gw-hint/, '추정 안내');
  ctx.GW.st.level = { cur: 1, tgt: 80 };
  p = panel(ctx.matsHtml(c), 'level');
  assert.ok(p.includes('<small>×325</small>') && p.includes('<small>×2,150,000</small>') && p.includes('<small>×86</small>'));
  assert.doesNotMatch(p, /추정값이라/, '확인된 구간(1→80)이면 추정 문구는 없다(올림 안내만)');
  ctx.matsUpdate(null);
});

test('아크 탭(calc): 제목의 아크 이름은 남기고 구간만 바뀐다 / min·max 가 1~80 이 아니면 계산을 쓰지 않는다', () => {
  const ark = { min: 1, max: 80, def: 1, calc: 'ark-a', basis: '뒤틀린 도시의 부름 Lv.1 → 80', mats: [[{ name: '연한' }, { name: '무채색' }, { name: '혼돈' }], [{ name: '통조림1' }, {}, {}], [{ name: '계열1' }, {}, {}], [{ name: '코인' }]] };
  ctx.matsUpdate(null);
  ctx.GW.st.ark = { cur: 1, tgt: 25 };
  const p = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark } }), 'ark');
  assert.ok(p.includes('뒤틀린 도시의 부름 Lv.1 → 25 기준'));
  assert.equal((p.match(/<small>×3<\/small>/g) || []).length, 2, 'Lv.20 돌파 한 번 = A급 1등급 통조림 3개 + 계열 3개(2·3등급 칸은 숨김)');
  assert.ok(!p.includes('class="gw-it" title="">'), '이름 없는 빈 칸은 그리지 않는다');
  ctx.matsUpdate(null);
  const odd = panel(ctx.matsHtml({ id: 'p98', name: '시험', growth: { ark: Object.assign({}, ark, { max: 60 }) } }), 'ark');
  assert.ok(odd.includes('뒤틀린 도시의 부름 Lv.1 → 80 기준') || /전체 구간/.test(odd), '모델을 못 쓰면 예전 방식(mats 합계)');
  ctx.matsUpdate(null);
});
