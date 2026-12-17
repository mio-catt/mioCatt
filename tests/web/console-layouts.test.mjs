// 추천 콘솔 배치(characters/console-layouts.js 의 공통 표 + gear.js 의 찾기·그리기) 시험 — 화면 없이 해당 코드만 실행해요.
// 표는 tools/deploy/make_console_layouts.py 가 만들어요(운영자 사진 12장에서 읽은 배치 + 사진이 없는 조합은 계산). 여기서는 표가 게임 규칙과 맞는지 다시 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const data = JSON.parse(read('character-site/data/characters.json'));
const store = Object.entries(data).map(([id, c]) => ({ id, ...c }));
const ctx = { store, EMV: {}, esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';'), safeUrl: u => u || '', arkIcon: () => '', arkTypeIcon: () => '', $: () => ({ hidden: false, innerHTML: '' }), Array, Object, Math, JSON, String, parseInt };
vm.createContext(ctx);
for (const f of ['apps/web/src/shared/char-hash.js', 'apps/web/src/features/characters/console-layouts.js', 'apps/web/src/features/characters/gear.js']) vm.runInContext(read(f), ctx);
const g = ctx, J = o => JSON.parse(JSON.stringify(o));
const board = t => g.CTYPE[t].g.slice(1, 6).map(r => r.slice(1, 6));   // 7×7 윤곽의 안쪽 5×5 = 실제 콘솔 칸
const entries = Object.entries(J(g.CON_LAY)).flatMap(([key, lst]) => lst.map((l, i) => ({ key, i, l, t: +key.split('|')[0], fam: key.split('|')[1], size: +key.split('|')[2] })));

test('표의 키는 「유형|필수 드라이브 모양 묶음|특화 칸 수」 형식이고 배치가 하나 이상 있다', () => {
  const keys = Object.keys(g.CON_LAY);
  assert.ok(keys.length >= 14, '조합 14개 이상');
  for (const k of keys) {
    assert.match(k, /^[1-4]\|[A-Z0-9]+(\+[A-Z0-9]+){3}\|[23]$/, k);
    assert.ok(g.CON_LAY[k].length >= 1 && g.CON_LAY[k].length <= 4, k + ' 은 배치 1~4개(화면은 4개까지)');
    for (const l of g.CON_LAY[k]) assert.ok(typeof l.n === 'string' && l.n, k + ' 배치 이름');
  }
});

test('모든 배치는 5×5 한 판이고 장착 불가 칸이 그 유형의 콘솔 모양과 정확히 같다', () => {
  for (const { key, i, l, t } of entries) {
    assert.ok(g.layOk({ rows: l.r }), `${key}#${i} 행 형식`);
    assert.equal(l.r.length, 5, `${key}#${i} 5행`);
    const b = board(t);
    l.r.forEach((row, r) => { assert.equal(row.length, 5); for (let q = 0; q < 5; q++) assert.equal(row[q] === '.', b[r][q] === '.', `${key}#${i} (${r},${q}) 칸 모양`); });
  }
});

test('모든 배치는 20칸을 빈틈없이 채우고, 드라이브 하나하나가 이어진 2~4칸 조각이다', () => {
  for (const { key, i, l } of entries) {
    const by = {}; l.r.forEach((row, r) => [...row].forEach((ch, q) => { if (ch !== '.') (by[ch] = by[ch] || []).push([r, q]); }));
    assert.equal(Object.values(by).reduce((s, c) => s + c.length, 0), 20, `${key}#${i} 20칸`);
    for (const [ch, cells] of Object.entries(by)) {
      assert.equal(g.layComps(cells).length, 1, `${key}#${i} '${ch}' 한 덩어리`);
      assert.ok(cells.length >= 2 && cells.length <= 4, `${key}#${i} '${ch}' ${cells.length}칸`);
    }
  }
});

test('숫자(필수 드라이브)는 4개이고 그 모양 묶음이 키와 같다 — 돌려서 같은 모양만 허용(뒤집기 없음)', () => {
  for (const { key, i, l, fam } of entries) {
    const by = {}; l.r.forEach((row, r) => [...row].forEach((ch, q) => { if (/\d/.test(ch)) (by[ch] = by[ch] || []).push([r, q]); }));
    const need = Object.values(by);
    assert.equal(need.length, 4, `${key}#${i} 필수 드라이브 4개`);
    assert.equal(g.layFam(need.map(cells => { const n = g.layNorm(cells), R = Math.max(...n.map(x => x[0])) + 1, C = Math.max(...n.map(x => x[1])) + 1, rows = Array.from({ length: R }, () => '.'.repeat(C).split('')); n.forEach(x => { rows[x[0]][x[1]] = '1'; }); return rows.map(r => r.join('')); })), fam, `${key}#${i} 모양 묶음`);
  }
});

// 니샤가 실제 게임에서 쓰는 배치(화면에는 꼬리표 없이 조용히 끼워 넣음) — 필수 4개는 다 들어가지만
// 그 외 칸이 3칸으로 안 뭉쳐서 아래 "최대" 검증을 통과 못 해요. 운영자가 직접 짚어 준 실제 배치라 예외로 둬요.
const ACTUAL_PLACEMENT_ROWS = ['.aa33', 'aa432', '144.2', '14..2', 'bbcc.'].join('/');
test('특화 칸 수 드라이브가 최대다 — 3칸이면 필수 3칸 개수 + 2, 2칸이면 필수 2칸 개수 + 4(단, 니샤의 실제 게임 배치 한 종류는 예외)', () => {
  for (const { key, i, l, size } of entries) {
    if (l.r.join('/') === ACTUAL_PLACEMENT_ROWS) continue;
    const L = g.layParse(l.r), n = L.pcs.filter(p => p.cells.length === size).length, req = L.pcs.filter(p => p.req && p.cells.length === size).length;
    assert.equal(n, req + (size === 3 ? 2 : 4), `${key}#${i} 특화 ${size}칸 드라이브 수`);
  }
});

test('같은 키 안의 배치는 서로 다르다', () => {
  for (const [k, lst] of Object.entries(J(g.CON_LAY))) assert.equal(new Set(lst.map(l => l.r.join('/'))).size, lst.length, k);
});

test('생성기 --check: 파일이 규칙(사진 입력 + 계산)과 같다', () => {
  const r = spawnSync('python3', ['-I', 'tools/deploy/make_console_layouts.py', '--check'], { cwd: new URL('../../', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('찾기: 배치 유형이 확실하고 Ⅱ/Ⅲ형 특성이 있으면 공통 표에서, 아니면 아무것도 안 붙인다', () => {
  const gu = store.find(c => c.name === '구원'), ty = J(g.consoleType(gu)), ti = J(g.traitInfo(gu.consoleInfo));
  assert.deepEqual(ty, { t: 4, guess: false }); assert.deepEqual(ti, { size: 2, stat: '치명 확률', per: 6 });
  const lays = g.layoutsFor('숲속 반딧불의 마음', {}, ty, ti);
  assert.ok(lays.length >= 1 && lays.every(l => Array.isArray(l.rows)), '구원 숲속 반딧불의 마음');
  assert.deepEqual(J(g.layoutsFor('숲속 반딧불의 마음', {}, { t: 4, guess: true }, ti)), [], '포지션 추정 유형은 안 붙임');
  assert.deepEqual(J(g.layoutsFor('숲속 반딧불의 마음', {}, ty, null)), [], '특성 없으면 안 붙임');
  assert.deepEqual(J(g.layoutsFor('숲속 반딧불의 마음', {}, ty, { size: 4, stat: '', per: 0 })), [], 'Ⅳ형 특화는 표가 없음');
  assert.deepEqual(J(g.layoutsFor('없는 카트리지', {}, ty, ti)), [], '모양 자료 없는 카트리지');
});

test('찾기: 캐릭터 문서에 직접 적은 유효 배치가 있으면 그것만 쓴다(표보다 우선)', () => {
  const gu = store.find(c => c.name === '구원'), ty = J(g.consoleType(gu)), ti = J(g.traitInfo(gu.consoleInfo));
  const own = [{ name: '내 배치', rows: ['11.22', '13g42', '33g44', '.ggg.', '.ggg.'] }];
  assert.deepEqual(J(g.layoutsFor('숲속 반딧불의 마음', { layouts: own }, ty, ti)), own);
  assert.ok(g.layoutsFor('숲속 반딧불의 마음', { layouts: [{ name: 'x', rows: [] }] }, ty, ti).length >= 1, '직접 적은 게 전부 잘못이면 표로');
});

test('그리기: 일로이의 직접 입력 배치(g 칸)는 3칸 드라이브가 많게 나눠 보너스를 계산한다', () => {
  const L = g.layParse(['11.22', '13g42', '33g44', '.ggg.', '.ggg.']);
  assert.equal(L.pcs.length, 7, '필수 4 + 그 외 3');
  assert.equal(L.pcs.filter(p => p.req).length, 4);
  assert.equal(L.pcs.filter(p => p.cells.length === 3).length, 6, '3칸 6개(필수 4 + 그 외 2)');
  assert.deepEqual(J(g.layBonus(L, { size: 3, stat: '공격력', per: 10 })), { n: 6, kind: 'Ⅲ형 6개', text: '공격력 +60%' });
  assert.deepEqual(J(g.layBonus(L, null)), null);
  assert.equal(g.layBonus(L, { size: 3, stat: '', per: 0 }).text, '', '능력치를 모르면 개수만');
});

test('화면: 세트 카드마다 조합 시너지 바로 아래에 「추천 콘솔 배치」가 붙고 보너스 문구가 맞다', () => {
  const html = n => g.gearHtml('console', '콘솔', store.find(c => c.name === n));
  const sets = h => h.split('<div class="gr-set">').slice(1);
  for (const [n, want] of [['구원', '치명 확률 +30%'], ['엘림', '치명 확률 +32%'], ['레이븐', '치명 확률 +32%'], ['아카네 린', '공격력 +40%'], ['Exe', '치명 확률 +32%']]) {
    const s = sets(html(n)); assert.equal(s.length, 1, n);
    assert.ok(s[0].indexOf('조합 시너지') >= 0 && s[0].indexOf('조합 시너지') < s[0].indexOf('추천 콘솔 배치'), n + ' 순서: 시너지 → 추천 배치');
    assert.ok(s[0].includes(want), n + ' ' + want);
    assert.equal((s[0].match(/<svg class="lay-bd"/g) || []).length, (s[0].match(/<figure class="lay"/g) || []).length, n + ' 배치마다 그림 하나');
  }
  const il = sets(html('일로이'));   // 일로이는 문서에 직접 적은 배치(음속 1개 · 숲속 2개)
  assert.equal(il.length, 2);
  assert.equal((il[0].match(/<figure class="lay"/g) || []).length, 1); assert.equal((il[1].match(/<figure class="lay"/g) || []).length, 2);
  assert.ok(il[0].includes('공격력 +60%') && il[1].includes('공격력 +40%'));
});

test('화면: 배치 유형이 확실하고 특성이 있는 세트는 모두 추천 배치가 있다(세트가 없는 캐릭터만 빈칸)', () => {
  const missing = [];
  for (const c of store) {
    if (!c.consoleInfo) continue;
    const ty = g.consoleType(c); if (!ty || ty.guess || !g.traitInfo(c.consoleInfo)) continue;
    const sets = g.gearHtml('console', '콘솔', c).split('<div class="gr-set">').slice(1);
    sets.forEach((s, i) => { if (!/class="syn-h lay-h"/.test(s)) missing.push(c.name + '#' + i); });
  }
  assert.deepEqual(missing, [], '추천 배치가 빠진 세트');
});

test('화면: 최대 4개까지만 그리고, 배치가 없으면 영역 자체가 없다', () => {
  assert.equal(g.layoutHtml([], null), '');
  assert.equal(g.layoutHtml(null, null), '');
  const five = Array.from({ length: 5 }, (_, i) => ({ name: 'n' + i, rows: ['11', '22'] }));
  const h = g.layoutHtml(five, null);
  assert.equal((h.match(/<figure class="lay"/g) || []).length, 4); assert.match(h, /lay-grid n4/);
  assert.doesNotMatch(h, /lay-bn/, '특성을 모르면 보너스 줄 없음');
});
