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
    console: { now: { name: '세트', imgs: [im] }, rec: { name: '세트', imgs: [im] }, main: ['치명 피해'], sub: ['공격력 %'] },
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
