// 멀티 파티 게시판(features/parties/multi-board.js: 궤도 너머 - 침묵의 고리 · 과거의 잔상) 시험 — 화면 없이 해당 코드만 실행해요.
// 사용자 요청: 파티마다 기본 4명 자리로 시작하되, 빈 채로 둔 자리는 올릴 때 저절로 빠져 2명·3명·1명만 채워도 그만큼만 저장·표시되게.
// 그리고 같은 캐릭터(기본·대체 모두 포함)는 한 글 안에서 최대 2개 파티까지만 쓸 수 있게.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
const SRC = ['media/helpers.js', 'boards/board-kit.js', 'parties/multi-board.js'].map(read).join('\n');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
const plain = x => JSON.parse(JSON.stringify(x));
function el() { const e = { value: '', textContent: '', innerHTML: '', className: '', hidden: false, disabled: false, children: [], classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, setAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {} }; return e; }
function load(over = {}) {
  const els = {}, calls = [];
  const CHARS = { p01: '감정사', p02: '사키리', p03: '하니엘', p04: '일리카' };
  const ctx = {
    window: {}, JSON, Object, Math, Array, Date, Promise, TextEncoder, console, setTimeout, clearTimeout, Number, String, parseInt, isFinite,
    esc, store: Object.keys(CHARS).map(id => ({ id, name: CHARS[id] })), CAT: { byId: Object.fromEntries(Object.keys(CHARS).map(id => [id, {}])) },
    PT_SLOTS: 4, ptCh: id => (CHARS[id] ? {} : null), ptNm: id => CHARS[id] || id, ptLv: a => (a ? a + '돌 이상' : '돌파 무관'), ptAv: () => '<span class="pt-av"></span>',
    cmEnc8: t => new TextEncoder().encode(t), cmNick: u => 'nick-' + u, cmTime: () => 't', vtIc: () => '', cmOpen: async () => null, cmValid: () => true, cmFlash() {}, cmStart() {}, cmAdm: () => false,
    rtHash: (n, id) => '#' + n + (id ? '-' + id : ''),
    CM: { uid: 'me', db: true, can: true, be: 'gh', cache: {}, last: 0, plain: {}, keyVol: false }, calls, els,
    document: { activeElement: null },
    $: id => (id in els ? els[id] : (els[id] = el())),
    ...over,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx;
}
const parseTxt = (c, B, o) => c.bdParse(B, JSON.stringify(o));

test('빈 글쓰기 폼: 파티마다 기본 4자리(파티 구성·핑크퍼스와 같음)', () => {
  const c = load();
  const karma = c.bdBlank(c.KARMA, null), illusion = c.bdBlank(c.ILLUSION, null);
  assert.equal(karma.pr.length, 3, '침묵의 고리는 3파티'); assert.ok(karma.pr.every(p => p.length === 4), '파티마다 기본 4자리');
  assert.equal(illusion.pr.length, 5, '과거의 잔상은 5개 파티'); assert.ok(illusion.pr.every(p => p.length === 4));
  assert.match(c.ILLUSION.lead, /5개 파티가 차례로 출전하는 릴레이 전투/);
  assert.match(c.ILLUSION.form(illusion), /1차 출전.*2차 출전.*3차 출전.*4차 출전.*5차 출전/);
});

test('빈 자리는 올릴 때 저절로 빠져, 2명·3명·1명만 채운 만큼만 저장되고 그대로 표시된다', () => {
  const c = load(), B = c.KARMA, o = c.bdBlank(B, null);
  o.pr[0][0].o[0] = ['p01', 0]; o.pr[0][1].o[0] = ['p02', 0];   // 상행선: 2명만 채움(나머지 2자리는 빈 채로)
  o.pr[1][0].o[0] = ['p03', 0];                                  // 중행선: 1명만
  o.pr[2][0].o[0] = ['p01', 0]; o.pr[2][1].o[0] = ['p02', 0]; o.pr[2][2].o[0] = ['p03', 0];   // 하행선: 3명
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o);
  assert.deepEqual(plain(x.pr.map(p => p.length)), [2, 1, 3], '채운 만큼만 저장(빈 자리는 빠짐)');
  const p = c.bdParse(B, JSON.stringify(x));
  const html = B.badge(p) + B.body(p);
  assert.match(html, /상행선 2인/); assert.match(html, /중행선 1인/); assert.match(html, /하행선 3인/);
  assert.equal((html.match(/pt-s1/g) || []).length, 6, '본문에는 2+1+3=6명만 그려짐(빈 자리는 그리지 않음)');
});

test('파티마다 캐릭터를 한 명 이상 골라야 한다', () => {
  const c = load(), B = c.KARMA, o = c.bdBlank(B, null);
  o.pr[0][0].o[0] = ['p01', 0]; o.pr[2][0].o[0] = ['p02', 0];   // 중행선을 통째로 비워 둠
  assert.match(B.check(o), /중행선 파티에 캐릭터를 한 명 이상/);
});

test('한 파티 안에서는 같은 캐릭터를 기본 슬롯에 두 번 넣을 수 없다', () => {
  const c = load(), B = c.KARMA, o = c.bdBlank(B, null);
  o.pr[0][0].o[0] = ['p01', 0]; o.pr[0][1].o[0] = ['p01', 0];
  o.pr[1][0].o[0] = ['p02', 0]; o.pr[2][0].o[0] = ['p02', 0];
  assert.match(B.check(o), /상행선 안에서 같은 캐릭터를 기본 슬롯에 두 번/);
});

test('같은 캐릭터(기본·대체 모두 포함)는 최대 2개 파티까지만 쓸 수 있다', () => {
  const c = load(), B = c.ILLUSION, o = c.bdBlank(B, null);
  // p01 을 1파티엔 기본으로, 2파티엔 대체로, 3파티엔 기본으로 → 3개 파티에 걸침(금지)
  o.pr[0][0].o[0] = ['p01', 0];
  o.pr[1][0].o[0] = ['p02', 0]; o.pr[1][0].o[1] = ['p01', 1];
  o.pr[2][0].o[0] = ['p01', 0];
  o.pr[3][0].o[0] = ['p03', 0];
  o.pr[4][0].o[0] = ['p04', 0];
  assert.match(B.check(o), /2개 파티까지만 넣을 수 있어요/);
  // 2개 파티까지는 허용
  o.pr[2][0].o[0] = ['p04', 0];
  assert.equal(B.check(o), '');
});

test('글 수정: 저장된 글을 다시 읽어 입력 상태로 돌리면 자리 수가 그대로다(일부러 늘리지 않음)', () => {
  const c = load(), B = c.ILLUSION, o = c.bdBlank(B, null);
  o.pr[0][0].o[0] = ['p01', 0]; o.pr[1][0].o[0] = ['p02', 0]; o.pr[2][0].o[0] = ['p03', 0]; o.pr[3][0].o[0] = ['p04', 0];
  assert.match(B.check(o), /5차 출전 파티에 캐릭터/);
  o.pr[4][0].o[0] = ['p02', 3];
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o), p = c.bdParse(B, JSON.stringify(x));
  assert.match(B.badge(p), /5차 출전 1인/);
  assert.match(B.body(p), /5차 출전.*사키리.*3돌 이상/);
  const back = c.bdBlank(B, p);
  assert.deepEqual(plain(back.pr.map(pt => pt.length)), [1, 1, 1, 1, 1], '채워 저장한 만큼만(4자리로 다시 부풀리지 않음)');
  back.id = 'x'; assert.equal(JSON.stringify(c.bdPack(B, back)), JSON.stringify(x), '수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다');
});

test('과거의 잔상 기존 4개 파티 공략은 그대로 읽고 수정할 때만 5차 출전을 추가한다', () => {
  const c = load(), B = c.ILLUSION;
  const old = { v: 1, ti: '기존 공략', ds: '순서', pr: ['p01','p02','p03','p04'].map(id => [{ r: '딜러', o: [[id, 2]] }]) };
  const p = parseTxt(c, B, old);
  assert.deepEqual(plain(p.pr), old.pr);
  assert.doesNotMatch(B.body(p) + B.badge(p), /5차 출전/);
  const edit = c.bdBlank(B, p);
  assert.deepEqual(plain(edit.pr.slice(0, 4)), old.pr);
  assert.equal(edit.pr[4].length, 4);
  assert.match(B.check(edit), /5차 출전/);
  edit.pr[4][0].o[0] = ['p02', 1];
  assert.equal(B.check(edit), '');
  assert.equal(parseTxt(c, B, c.bdPack(B, edit)).pr.length, 5);
  for (const pr of [old.pr.slice(0, 3), old.pr.concat(old.pr.slice(0, 2)), [...old.pr, []]]) {
    assert.equal(parseTxt(c, B, { ...old, pr }), null);
  }
});

test('저장본 검증: 파티 수가 다르거나 모양이 틀리면 거부한다', () => {
  const c = load(), B = c.KARMA;
  const onePerson = i => [{ r: '', o: [['p01', 0]] }];
  const good = { v: 1, ti: 't', ds: '', pr: [0, 1, 2].map(onePerson) };
  assert.ok(parseTxt(c, B, good));
  assert.equal(parseTxt(c, B, { ...good, pr: good.pr.slice(0, 2) }), null, '파티 수가 3개가 아니면 거부');
  assert.equal(parseTxt(c, B, { ...good, pr: [...good.pr, onePerson()] }), null, '4개도 거부(고정 3파티)');
  assert.equal(parseTxt(c, B, { ...good, pr: 'x' }), null);
  assert.equal(parseTxt(c, B, { ...good, pr: [[], good.pr[1], good.pr[2]] }), null, '빈 파티는 거부');
  assert.equal(parseTxt(c, B, { ...good, pr: [new Array(5).fill(onePerson()[0]), good.pr[1], good.pr[2]] }), null, '파티당 최대 4슬롯');
});

test('입력 칸 변경: 역할·캐릭터·돌파 칸이 맞는 자리(파티·슬롯·대체)에 쓰인다', () => {
  const c = load(), B = c.KARMA, o = c.bdBlank(B, null);
  const fld = (f, p, s, oI) => ({ getAttribute: k => ({ 'data-f': f, 'data-p': String(p), 'data-s': String(s), 'data-o': oI === undefined ? null : String(oI) }[k] ?? null) });
  assert.equal(B.input(o, { ...fld('r', 1, 2), value: '서포터' }), 1); assert.equal(o.pr[1][2].r, '서포터');
  assert.equal(B.input(o, { ...fld('c', 0, 0, 0), value: 'p01' }), 1); assert.equal(o.pr[0][0].o[0][0], 'p01');
  assert.equal(B.input(o, { ...fld('a', 0, 0, 0), value: '3' }), 1); assert.equal(o.pr[0][0].o[0][1], 3);
  assert.equal(B.input(o, { getAttribute: () => null, value: 'x' }), 0, '모르는 칸은 무시');
});

test('버튼: 슬롯·대체 추가/삭제는 그 파티 안에서만 움직이고 한도(4슬롯·4대체)를 지킨다', () => {
  const c = load(), B = c.KARMA, o = c.bdBlank(B, null);
  const act = (a, p, s, oI) => ({ getAttribute: k => ({ 'data-act': a, 'data-p': String(p), 'data-s': s === undefined ? null : String(s), 'data-o': oI === undefined ? null : String(oI) }[k] ?? null) });
  assert.equal(B.act(o, 'adds', act('adds', 0)), true); // 이미 4칸이라 늘지 않음(최대만 유지)
  assert.equal(o.pr[0].length, 4);
  assert.equal(B.act(o, 'dels', act('dels', 0, 3)), true); assert.equal(o.pr[0].length, 3, '슬롯 지우기는 그 파티에서만');
  assert.equal(o.pr[1].length, 4, '다른 파티는 영향 없음');
  assert.equal(B.act(o, 'addo', act('addo', 1, 0)), true); assert.equal(o.pr[1][0].o.length, 2, '대체 캐릭터 추가');
  assert.equal(B.act(o, 'delo', act('delo', 1, 0, 1)), true); assert.equal(o.pr[1][0].o.length, 1);
});
