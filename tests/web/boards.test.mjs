// 유틸리티 게시판(boards/board-kit.js · play.js · pinkpus.js) 시험 — 화면 없이 해당 코드만 실행해요.
// 사용자 요청: 연주 게시판(기타 건반·프렛 모드 / 피아노 / 드럼, 분류별 보기, 영상 링크)과 핑크퍼스(최대 4인 파티 + 파밍 루트) 게시판. 파티 구성 게시판과 같은 코멘트 규칙(COM-*)을 따르는지도 확인.
// 게임 배치는 사용자가 올린 영상·스크린샷에서 확인한 값이에요: 기타 건반 3줄×12칸(고음 1~= · 중음 Q~] · 저음 A~Enter, E→D#), 피아노 3줄×7음(Q~U · A~J · Z~M).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
const uiSrc = read('comments/ui.js'), TOMB_HELPERS = uiSrc.slice(uiSrc.indexOf('  var CM_PRISON = '), uiSrc.indexOf('  function cmAdmMsg(e)'));   // 수감된 댓글·글 문구와 끼워 넣기 도우미는 실제 코드를 그대로 씀
const SRC = ['media/helpers.js', '../shared/route-names.js', 'boards/board-kit.js', 'boards/play.js', 'boards/pinkpus.js', 'boards/customParty.js'].map(read).join('\n') + '\n' + TOMB_HELPERS;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
const plain = x => JSON.parse(JSON.stringify(x));
function el() { const e = { value: '', textContent: '', innerHTML: '', className: '', hidden: false, disabled: false, children: [], classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, setAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {} }; return e; }
function load(over = {}) {
  const els = {}, calls = [];
  const ctx = {
    window: {}, JSON, Object, Math, Array, Date, Promise, TextEncoder, console, setTimeout, clearTimeout, Number, String, parseInt, isFinite,
    esc, store: [{ id: 'p01', name: '감정사' }, { id: 'p02', name: '사키리' }], CAT: { byId: { p01: {}, p02: {} } },
    ptCh: id => ({ p01: 1, p02: 1 })[id] || null, ptNm: id => id, ptAv: () => '<span class="pt-av"></span>',
    cmEnc8: t => new TextEncoder().encode(t), cmNick: u => 'nick-' + u, cmTime: () => 't', vtIc: () => '', cmOpen: async () => null, cmValid: () => true, cmFlash() {}, cmStart() {}, cmAdm: () => false,
    CM: { uid: 'me', db: true, can: true, be: 'gh', cache: {}, last: 0, plain: {}, keyVol: false }, calls, els,
    document: { activeElement: null },
    $: id => (id in els ? els[id] : (els[id] = el())),
    openVideo: (...a) => calls.push(['openVideo', ...a]),
    ...over,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx;
}
const parseTxt = (c, B, o) => c.bdParse(B, JSON.stringify(o));

test('게임 배치(영상 확인값): 기타 건반 36음과 키, 피아노 21음과 키', () => {
  const c = load(), K = plain(c.PL_GNOTE);
  assert.equal(c.PL_GN.length, 36); assert.equal(c.PL_GN[0], 'E3'); assert.equal(c.PL_GN[35], 'D#6');
  const want = { E5: '1', 'F#5': '3', C6: '9', 'C#6': '0', D6: '-', 'D#6': '=', E4: 'Q', 'G#4': 'T', B4: 'I', C5: 'O', D5: '[', 'D#5': ']', E3: 'A', 'G#3': 'G', B3: 'K', C4: 'L', 'C#4': ';', D4: "'", 'D#4': '↵' };
  for (const [n, k] of Object.entries(want)) assert.equal(K[n], k, n);
  assert.equal(new Set(Object.values(K)).size, 36, '키가 겹치지 않음');
  const P = plain(c.PL_PKEY); assert.deepEqual([P.Q, P.U, P.A, P.J, P.Z, P.M], ['H1', 'H7', 'M1', 'M7', 'L1', 'L7']); assert.equal(Object.keys(P).length, 21);
  assert.deepEqual([1, 6, 12, 18, 25, 30].map(n => c.plRoman(n)), ['I', 'VI', 'XII', 'XVIII', 'XXV', 'XXX']);
  assert.deepEqual(plain(c.plWheel(7)), { page: 2, pos: 1 }); assert.deepEqual(plain(c.plWheel(18)), { page: 3, pos: 6 }); assert.deepEqual(plain(c.plWheel(30)), { page: 5, pos: 6 });
});

test('악보 읽기: 악기별 형식, 마디선·쉼표·화음, 잘못된 글자는 이유와 함께 거부', () => {
  const c = load(), S = (k, t) => plain(c.plSeq(k, t));
  let r = S('gk', 'E4 g#4+B4 - | | A3 |');
  assert.equal(r.err, ''); assert.equal(r.notes, 3); assert.equal(r.n, 4); assert.equal(c.plJoin(r.steps), 'E4 G#4+B4 - | A3', '정규화: 대문자·연속 마디선 하나·끝 마디선 제거');
  for (const bad of ['E2', 'D#7', 'F6', 'H4', 'E4+E4', 'E4+', 'Em', '11']) assert.notEqual(S('gk', bad).err, '', bad);
  assert.match(S('gk', 'E2').err, /쓸 수 없는 글자/);
  r = S('gf', '1d 4u 30 7D'); assert.equal(r.err, ''); assert.equal(c.plJoin(r.steps), '1d 4u 30 7d');
  for (const bad of ['0', '31', '4x', 'IV', '1d+2d', 'dd']) assert.notEqual(S('gf', bad).err, '', bad);
  r = S('p', 'M1 m3+M5 H1# L6b | L7'); assert.equal(r.err, ''); assert.equal(c.plJoin(r.steps), 'M1 M3+M5 H1# L6b | L7');
  for (const bad of ['X1', 'M8', 'M0', 'M1##', 'M1+M1', 'M1b#']) assert.notEqual(S('p', bad).err, '', bad);
  r = S('d', '킥 스네어 킥+하이햇 -'); assert.equal(r.err, ''); assert.equal(r.notes, 3);
  assert.notEqual(S('d', 'x'.repeat(13)).err, '');
  assert.equal(S('gk', Array(240).fill('E4').join(' ')).err, ''); assert.match(S('gk', Array(241).fill('E4').join(' ')).err, /최대 240박/);
  assert.equal(S('gk', '').n, 0); assert.equal(S('gk', '- - |').notes, 0, '쉼표만 있는 악보는 음이 없다고 센다');
});

test('게임 키 빠른 입력: 기타는 1~= · Q~] · A~↵, 피아노는 Q~U · A~J · Z~M(올림 #)', () => {
  const c = load(), K = (k, t) => plain(c.plKeysIn(k, t));
  assert.deepEqual(K('gk', 'Q W ER | a s _ 1= Enter'), { toks: ['E4', 'F4', 'F#4+G4', '|', 'E3', 'F3', '-', 'E5+D#6', 'D#4'], bad: [] }, '한 덩어리 = 한 박(화음), 낮은 음부터 정렬');
  assert.deepEqual(K('gk', 'Z 7;').bad, ['Z'], '기타 건반에 없는 키');
  assert.deepEqual(K('gk', 'QQ').bad, ['QQ'], '같은 키를 한 박에 두 번');
  assert.deepEqual(K('p', 'QE# A S | Zm').toks, ['H1+H3#', 'M1', 'M2', '|', 'L1+L7']);
  assert.deepEqual(K('p', '1').bad, ['1']);
  assert.deepEqual(K('p', 'Q♭').toks, ['H1b']);
});

test('연주 글: 저장 JSON 은 기본값을 빼 작고, 다시 읽으면 같은 악보가 된다(악기별)', () => {
  const c = load(), B = c.PLAY, base = () => { const o = c.bdBlank(B, null); o.ti = ' 테스트 곡 '; return o; };
  let o = base(); o.sg = '곡 – 가수'; o.tn = '디스토션'; o.ky = 'C'; o.bp = '120'; o.cd = ' Gyh41tq5-KO8F9NJL 66ik7syy ICRI1R6Z '; o.sq = 'e4  g#4+b4 - | a3';
  o.y[0].u = 'https://youtu.be/dQw4w9WgXcQ'; o.y[0].l = '내 연주'; o.y[1].u = '   ';
  assert.equal(B.check(o), '');
  let x = c.bdPack(B, o);
  assert.deepEqual(plain(x), { v: 1, ti: '테스트 곡', ds: '', y: [['dQw4w9WgXcQ', '내 연주']], sg: '곡 – 가수', tn: '디스토션', ky: 'C', bp: 120, cd: 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z', sq: 'E4 G#4+B4 - | A3' }, '기타 건반은 ia·md 를 저장하지 않음');
  let p = c.bdParse(B, JSON.stringify(x));
  assert.equal(p.ia, 'g'); assert.equal(p.md, 'k'); assert.equal(p.bp, 120); assert.equal(p.cd, 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z', '영문 대소문자는 그대로'); assert.equal(c.plJoin(p.st), 'E4 G#4+B4 - | A3');
  const back = c.bdBlank(B, p); back.id = 'x'; assert.equal(JSON.stringify(c.bdPack(B, back)), JSON.stringify(x), '수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다');
  o = base(); o.ia = 'g'; o.md = 'f'; o.tn = '클린'; o.sq = '1d 4u 5d | 2'; x = c.bdPack(B, o); assert.equal(x.md, 'f'); assert.equal(x.ia, undefined); p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.md, 'f');
  o = base(); o.ia = 'p'; o.md = 'f'; o.tn = '무시됨'; o.sq = 'M1 M3+M5 H1#'; x = c.bdPack(B, o); assert.equal(x.ia, 'p'); assert.equal(x.md, undefined, '피아노는 연주 방식이 없음'); assert.equal(x.tn, undefined, '음색은 기타만');
  p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.ia, 'p'); assert.equal(c.plJoin(p.st), 'M1 M3+M5 H1#');
  o = base(); o.ia = 'd'; o.sq = '킥 스네어 킥+하이햇'; x = c.bdPack(B, o); assert.equal(x.ia, 'd'); p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.ia, 'd');
});

test('연주 글: 규칙에 어긋나는 저장본은 통째로 거부한다', () => {
  const c = load(), B = c.PLAY, good = { v: 1, ti: 't', ds: '', sq: 'E4' };
  assert.ok(parseTxt(c, B, good), '최소 글은 통과'); assert.ok(parseTxt(c, B, { ...good, cd: 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z' }), '영문 대소문자+숫자 32자리는 통과'); assert.ok(parseTxt(c, B, { ...good, cd: 'D11B36E44F9A1B925C13FBA141C323BD' }), '16진수 모양도 통과'); assert.ok(parseTxt(c, B, { ...good, ia: 'p', sq: 'M1' })); assert.ok(parseTxt(c, B, { ...good, md: 'f', sq: '1d' }));
  const bad = [{ ia: 'x' }, { ia: 'p' }, { ia: 'g', md: 'z' }, { ia: 'p', md: 'f', sq: 'M1' }, { sq: '' }, { sq: 5 }, { sq: '- -' }, { sq: 'E2' }, { sq: 'E4+E4' }, { sq: 'E4 '.repeat(500) }, { bp: 10 }, { bp: 300 }, { bp: 1.5 },
    { sg: 'x'.repeat(41) }, { tn: 'x'.repeat(11) }, { ky: 'x'.repeat(9) }, { cd: 'abc' }, { cd: 'a'.repeat(31) }, { cd: 'a'.repeat(33) }, { cd: 'ab-d'.repeat(8) }, { cd: 'é'.repeat(32) }, { cd: 5 },
    { y: 'abc' }, { y: [['short', 'x']] }, { y: [['dQw4w9WgXcQ'], 5] }, { y: [['dQw4w9WgXcQ', ''], ['aaaaaaaaaaa', ''], ['bbbbbbbbbbb', '']] }];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
  assert.equal(c.bdParse(B, 'not json'), null); assert.equal(c.bdParse(B, null), null); assert.equal(c.bdParse(B, '[1]'), null); assert.equal(c.bdParse(B, '"x"'), null);
});

test('연주 글: 입력 확인 — BPM·악보 코드·악보 오류·빈 악보', () => {
  const c = load(), B = c.PLAY, mk = () => { const o = c.bdBlank(B, null); o.sq = 'E4 G4'; return o; };
  assert.equal(B.check(mk()), '');
  const a = mk(); a.bp = '30'; assert.match(B.check(a), /BPM/); a.bp = 'abc'; assert.match(B.check(a), /BPM/); a.bp = '240'; assert.equal(B.check(a), '');
  a.cd = 'xyz'; assert.match(B.check(a), /32자리/); a.cd = 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z'; assert.equal(B.check(a), '');
  assert.match(B.check(c.bdBlank(B, null)), /한 박 이상/); const r = mk(); r.sq = '- - |'; assert.match(B.check(r), /한 박 이상/);
  const z = mk(); z.sq = 'E4 Q9'; assert.match(B.check(z), /쓸 수 없는 글자/); z.ia = 'p'; z.sq = 'E4'; assert.match(B.check(z), /쓸 수 없는 글자/, '악기를 바꾸면 그 악기 규칙으로 확인');
});

test('연주 입력 패드·버튼: 한 음씩 바로 추가 / 화음 모드 / 쉼표·마디·되돌리기 / 프렛 휠 / 키 빠른 입력', () => {
  const c = load(), B = c.PLAY, o = c.bdBlank(B, null), btn = (act, d = {}) => ({ getAttribute: k => (k === 'data-act' ? act : d[k] ?? null) });
  const A = (act, d) => B.act(o, act, btn(act, d));
  assert.equal(A('pad', { 'data-t': 'E4' }), true); assert.equal(A('pad', { 'data-t': 'G#4' }), true); assert.equal(o.sq, 'E4 G#4');
  A('rest'); A('bar'); A('bar'); assert.equal(o.sq, 'E4 G#4 - |', '연속 마디선은 한 번만'); A('undo'); assert.equal(o.sq, 'E4 G#4 -');
  o.cm = true; A('pad', { 'data-t': 'B4' }); A('pad', { 'data-t': 'G#3' }); A('pad', { 'data-t': 'B4' }); assert.deepEqual(plain(o.pend), ['G#3'], '같은 패드를 다시 누르면 선택 해제'); A('pad', { 'data-t': 'F#5' });
  A('padadd'); assert.equal(o.sq, 'E4 G#4 - G#3+F#5', '낮은 음부터 적음'); assert.deepEqual(plain(o.pend), []);
  A('clr'); assert.equal(o.sq, '');
  o.ia = 'g'; o.md = 'f'; o.ws = 'u'; A('wh', { 'data-n': '7' }); o.ws = ''; A('wh', { 'data-n': '30' }); A('wh', { 'data-n': '31' }); assert.equal(o.sq, '7u 30'); A('wpage', { 'data-n': '9' }); assert.equal(o.wp, 1); A('wpage', { 'data-n': '4' }); assert.equal(o.wp, 4); A('wst', { 'data-s': 'x' }); assert.equal(o.ws, '');
  o.md = 'k'; o.sq = ''; o.kq = 'Q W ER'; assert.equal(A('kadd'), true); assert.equal(o.sq, 'E4 F4 F#4+G4'); assert.equal(o.kq, '');
  o.kq = 'Z'; c.els['pf-msg'] = c.els['pf-msg'] || { textContent: '', className: '' }; assert.equal(A('kadd'), false); assert.match(c.els['pf-msg'].textContent, /알 수 없는 키/);
  o.ia = 'p'; o.acc = '#'; o.cm = false; o.sq = ''; A('pad', { 'data-t': 'M4' }); assert.equal(o.sq, 'M4#', '피아노 올림 선택');
  const e = c.PLAY.input(o, { getAttribute: k => (k === 'data-f' ? 'ia' : null), value: 'd' }); assert.equal(e, 2, '악기 바꾸면 폼 다시 그림'); assert.equal(o.ia, 'd'); assert.equal(o.md, 'k'); assert.equal(o.acc, '');
});

test('연주 글: 화면 표시는 글자를 이스케이프하고 악기별 악보·악보 코드 복사·영상 버튼을 만든다', () => {
  const c = load(), B = c.PLAY, evil = '<img src=x onerror=alert(1)>';
  const base = { ti: evil, ds: '', sg: evil, tn: evil.slice(0, 10), ky: '<b>', bp: 0, cd: '', y: [['dQw4w9WgXcQ', evil]] };
  const gk = { ...base, ia: 'g', md: 'k', st: plain(c.plSeq('gk', 'E4 G#4+B4 - | A3')).steps };
  let html = B.body(gk) + c.bdVids(gk) + B.badge(gk);
  assert.ok(!html.includes('<img'), '이스케이프되지 않은 <img> 가 없어야 함'); assert.ok(html.includes('&#60;img src=x'), '글자 그대로(이스케이프) 보임');
  assert.match(html, /data-id="dQw4w9WgXcQ"/); assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /<b>G#4<\/b><i>T<\/i>/, '음 이름과 게임 키'); assert.ok(html.indexOf('>B4<') < html.indexOf('>G#4<'), '화면에는 화음의 높은 음이 위'); assert.match(html, /pf-bar/); assert.match(html, /pf-rest/); assert.match(html, /기타 · 건반 모드/);
  const gf = { ...base, ia: 'g', md: 'f', bp: 100, st: plain(c.plSeq('gf', '1d 7u 30')).steps };
  html = B.body(gf) + B.badge(gf); assert.match(html, /<b>VII<\/b><i>↑<\/i><small>2쪽 1번<\/small>/); assert.match(html, /<b>XXX<\/b><i>·<\/i>/); assert.match(html, /프렛 모드 · 100 BPM/);
  const pi = { ...base, ia: 'p', md: 'k', cd: 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z', st: plain(c.plSeq('p', 'M1 H3#+L7b')).steps };
  html = B.body(pi) + B.badge(pi); assert.match(html, /pf-pd rH"><b>♯3<\/b><i>E<\/i>/, '고음 줄: 위 점 + 올림표 + 키 E'); assert.match(html, /pf-pd rL"><b>♭7<\/b><i>M<\/i>/); assert.match(html, /data-act="copy" data-t="Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z"/); assert.match(html, /피아노/); assert.doesNotMatch(html, /프렛 모드|건반 모드/);
  const dr = { ...base, ia: 'd', md: 'k', st: plain(c.plSeq('d', '킥 ' + 'a<b' + '+하이햇')).steps };
  html = B.body(dr); assert.ok(!html.includes('<b>a<b'), '드럼 자유 입력도 이스케이프'); assert.match(html, /하이햇/);
});

test('연주 분류별 보기: 전체·기타·피아노·드럼·영상 있음 필터', () => {
  const c = load(), B = c.PLAY, mk = ia => ({ ia, y: [] });
  assert.deepEqual(plain(B.flt.map(f => f.t)), ['전체', '기타', '피아노', '드럼', '영상 있음']); assert.equal(B.fltLabel, '분류별 보기');
  const by = k => B.flt.find(f => f.k === k).f;
  assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('g')), [true, false, false]); assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('p')), [false, true, false]); assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('d')), [false, false, true]);
  assert.equal(by('vid')({ y: [['a']] }), true); assert.equal(by('vid')({ y: [] }), false);
  assert.deepEqual(plain(B.flt.map(f => !!f.x)), [false, false, false, false, true], '영상 있음만 다른 칩과 함께 고르는 추가 조건');
});

test('유튜브 링크: 주소 형식·ID 만 받고 그 밖(스크립트 주소·짧은 글자)은 거부한다', () => {
  const c = load(), ok = 'dQw4w9WgXcQ';
  for (const u of ['https://youtu.be/' + ok, 'https://www.youtube.com/watch?v=' + ok, 'https://www.youtube.com/watch?feature=x&v=' + ok, 'https://youtube.com/shorts/' + ok, 'https://www.youtube.com/embed/' + ok, ok, '  https://youtu.be/' + ok + '?t=3 '])
    assert.equal(c.bdYid(u), ok, u);
  for (const u of ['', 'javascript:alert(1)', 'https://example.com/watch?v=' + ok, 'abc', 'https://youtu.be/short', null, undefined])
    assert.equal(c.bdYid(u), '', String(u));
});

test('핑크퍼스 글: 저장·복원·입력 확인(파티 최대 4명 + 역할)', () => {
  const c = load(), B = c.PINKPUS, o = c.bdBlank(B, null);
  assert.equal(o.pt.length, 4, '파티 칸은 4개');
  assert.match(B.check(o), /한 단계 이상/);
  o.ti = '8분 컷'; o.mn = '8'; o.fz = '12,000'; o.pc = '300'; o.es = '옥상'; o.cn = '순찰 주의\n두 번째 줄';
  o.st = [{ p: '입구', m: '왼쪽 금고' }, { p: ' 로비 ', m: '' }, { p: '', m: '' }];
  assert.match(B.check(o), /한 명 이상/, '파티원이 한 명도 없으면 안 됨');
  o.pt = [{ c: 'p01', r: ' 이동 ' }, { c: '', r: '' }, { c: 'p02', r: '' }, { c: '', r: '' }];
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o); assert.deepEqual(plain(x.st), [['입구', '왼쪽 금고'], ['로비']]); assert.equal(x.fz, 12000); assert.deepEqual(plain(x.pt), [['p01', '이동'], ['p02']]); assert.equal(x.ch, undefined);
  const p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.mn, 8); assert.equal(p.pc, 300); assert.deepEqual(plain(p.st), [['입구', '왼쪽 금고'], ['로비', '']]); assert.equal(p.cn, '순찰 주의\n두 번째 줄'); assert.deepEqual(plain(p.pt), [['p01', '이동'], ['p02', '']]);
  assert.equal(c.ppRate(p), 1500);
  const html = B.body(p) + B.badge(p); assert.match(html, /분당 약 <b>1,500<\/b>/); assert.match(html, /폰즈 12,000/); assert.match(html, /발바닥 코인 300/); assert.match(html, /pp-stl/); assert.match(html, /2인 파티/); assert.match(html, /pp-party/); assert.match(html, />이동<\/em>/, '역할 표시');
  const back = c.bdBlank(B, p); assert.deepEqual(plain(back.pt.map(m => m.c)), ['p01', 'p02', '', '']); assert.equal(back.pt[0].r, '이동'); back.id = 'x'; assert.equal(JSON.stringify(c.bdPack(B, back)), JSON.stringify(x), '수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다');
  // 입력 확인
  for (const [k, v] of [['mn', '0'], ['mn', '181'], ['mn', 'abc'], ['fz', '-5'], ['fz', '1000000000'], ['pc', '1.5']]) { const t = { ...o, [k]: v }; assert.notEqual(B.check(t), '', k + '=' + v); }
  assert.match(B.check({ ...o, st: [{ p: '', m: '메모만' }] }), /장소가 없는/);
  const P = (...l) => ({ ...o, pt: [0, 1, 2, 3].map(i => ({ c: (l[i] || [''])[0], r: (l[i] || ['', ''])[1] || '' })) });
  assert.match(B.check(P(['zzz'])), /고를 수 없는 캐릭터/); assert.match(B.check(P(['p01'], ['p01'])), /두 번/); assert.match(B.check(P(['', '역할만'], ['p01'])), /역할만 적고/);
  assert.equal(B.check(P(['p01'])), '', '혼자 가는 파티도 가능(1명)'); assert.equal(B.check(P(['p01'], ['p02'], ['p01'].map(() => 'p01'))), B.check(P(['p01'], ['p02'], ['p01'])), '');
  assert.equal(B.check({ ...o, mn: '', fz: '', pc: '' }), '', '수치는 모두 비워도 됨');
  // 4명 가득: 입력 상태 4칸 넘게는 만들 수 없고, 저장 값도 4명 이하
  const four = { ...o, pt: [{ c: 'p01', r: '' }, { c: 'p02', r: '' }, { c: 'p01', r: '' }, { c: '', r: '' }] }; assert.match(B.check(four), /두 번/);
  assert.equal(c.bdPack(B, { ...o, pt: [{ c: 'p01', r: '탱' }, { c: 'p02', r: '딜' }, { c: 'p01', r: '중복' }, { c: 'p02', r: '중복' }] }).pt.length, 2, '중복 캐릭터는 저장하지 않음');
});

test('핑크퍼스 글: 규칙에 어긋나는 저장본은 거부하고, 예전 글(ch)은 파티로 읽는다', () => {
  const c = load(), B = c.PINKPUS, good = { v: 1, ti: 't', ds: '', st: [['a']] };
  assert.ok(parseTxt(c, B, good));
  const bad = [{ st: [] }, { st: 'x' }, { st: new Array(11).fill(['a']) }, { st: [['']] }, { st: [['x'.repeat(17)]] }, { st: [['a', 'x'.repeat(41)]] }, { st: [[1]] }, { mn: 181 }, { mn: -1 }, { fz: 1e9 }, { pc: 1e7 }, { fz: 1.5 }, { es: 'x'.repeat(41) }, { cn: 'x'.repeat(201) },
    { pt: ['a'] }, { pt: 'x' }, { pt: [['a'], ['b'], ['c'], ['d'], ['e']] }, { pt: [['a b']] }, { pt: [[5]] }, { pt: [['a'], ['a']] }, { pt: [['a', 'x'.repeat(11)]] }, { pt: [['a', 5]] },
    { ch: ['a', 'b', 'c', 'd', 'e'] }, { ch: ['a b'] }, { ch: [5] }, { ch: ['a', 'a'] }];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
  assert.deepEqual(plain(parseTxt(c, B, { ...good, pt: [['a', '탱'], ['b'], ['c'], ['d']] }).pt), [['a', '탱'], ['b', ''], ['c', ''], ['d', '']], '4명까지 읽음');
  assert.deepEqual(plain(parseTxt(c, B, { ...good, ch: ['p01', 'p02'] }).pt), [['p01', ''], ['p02', '']], '예전 글의 추천 캐릭터는 파티로');
  assert.deepEqual(plain(parseTxt(c, B, good).pt), [], '캐릭터가 없는 예전 글도 읽힘');
});

test('핑크퍼스 입력·분류별 보기: 칸마다 캐릭터·역할이 들어가고, 4인/1~3인/영상/10분 필터', () => {
  const c = load(), B = c.PINKPUS, o = c.bdBlank(B, null), el = (f, i, v) => ({ getAttribute: k => (k === 'data-f' ? f : k === 'data-o' ? String(i) : null), value: v });
  assert.equal(B.input(o, el('ch', 2, 'p02')), 1); assert.equal(B.input(o, el('rl', 2, '서포터')), 1); assert.deepEqual(plain(o.pt[2]), { c: 'p02', r: '서포터' });
  B.input(o, el('ch', 9, 'p01')); assert.equal(o.pt.length, 4, '범위 밖 칸은 무시');
  assert.deepEqual(plain(B.flt.map(f => f.t)), ['전체', '4인 파티', '1~3인', '영상 있음', '10분 이내']); assert.equal(B.fltLabel, '분류별 보기');
  const by = k => B.flt.find(f => f.k === k).f, m = n => ({ pt: new Array(n).fill(['a', '']), y: [], mn: 0 });
  assert.deepEqual([0, 1, 3, 4].map(n => by('full')(m(n))), [false, false, false, true]); assert.deepEqual([0, 1, 3, 4].map(n => by('few')(m(n))), [false, true, true, false]);
  assert.equal(by('vid')({ y: [['a']] }), true); assert.equal(by('vid')({ y: [] }), false); assert.deepEqual([0, 5, 10, 11].map(mn => by('fast')({ mn })), [false, true, true, false]);
  assert.deepEqual(plain(B.flt.map(f => !!f.x)), [false, false, false, true, true], '영상 있음·10분 이내는 함께 고를 수 있는 추가 조건');
});

test('나만의 조합 글: 저장·복원·입력 확인(정확히 4명, 중복·미입력·없는 캐릭터는 거부)', () => {
  const store4 = [1, 2, 3, 4].map(n => ({ id: 'p0' + n, name: '캐릭터' + n, version: '최초 출시' }));
  const CAT4 = { byId: Object.fromEntries(store4.map(c => [c.id, c])) };
  const c = load({ store: store4, CAT: CAT4 }), B = c.CUSTOMPARTY, o = c.bdBlank(B, null);
  assert.equal(o.m.length, 4, '캐릭터 칸은 4개');
  assert.match(B.check(o), /1번째 칸/, '아무것도 안 고르면 1번째 칸부터 안내');
  o.ti = '전속성 조합'; o.m = [['p01', ' 메인 딜러 '], ['p02', ''], ['p03', ''], ['p04', '']];
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o);
  assert.deepEqual(plain(x.m), [['p01', '메인 딜러'], ['p02'], ['p03'], ['p04']], '역할이 없으면 칸 자체(두 번째 자리)를 저장하지 않음');
  const p = c.bdParse(B, JSON.stringify(x));
  assert.deepEqual(plain(p.m), [['p01', '메인 딜러'], ['p02', ''], ['p03', ''], ['p04', '']]);
  const back = c.bdBlank(B, p); back.id = 'x';
  assert.equal(JSON.stringify(c.bdPack(B, back)), JSON.stringify(x), '수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다');
  // 입력 확인: 중복 · 빈 칸 · 없는 캐릭터
  o.m = [['p01', ''], ['p01', ''], ['p02', ''], ['p03', '']]; assert.match(B.check(o), /두 번/);
  o.m = [['p01', ''], ['zzz', ''], ['p02', ''], ['p03', '']]; assert.match(B.check(o), /고를 수 없는/);
  o.m = [['p01', ''], ['', ''], ['p02', ''], ['p03', '']]; assert.match(B.check(o), /2번째 칸/);
  // 용량 계산(bdPack)은 입력 중간에도 중복·빈 칸을 조용히 빼고 셈(제출은 여전히 check 가 막음)
  const mid = c.bdBlank(B, null); mid.m = [['p01', ''], ['p01', ''], ['', ''], ['p02', '']];
  assert.deepEqual(plain(c.bdPack(B, mid).m), [['p01'], ['p02']]);
});

test('나만의 조합 글: 저장본은 정확히 4명, 중복 없는 캐릭터 배열이어야 한다(parse)', () => {
  const c = load(), B = c.CUSTOMPARTY, good = { v: 1, ti: 't', ds: '', m: [['a'], ['b'], ['c'], ['d']] };
  assert.ok(parseTxt(c, B, good));
  const bad = [
    { m: [] }, { m: 'x' }, { m: [['a'], ['b'], ['c']] }, { m: [['a'], ['b'], ['c'], ['d'], ['e']] },
    { m: [['a'], ['b'], ['c'], ['a']] }, { m: [[''], ['b'], ['c'], ['d']] }, { m: [[5], ['b'], ['c'], ['d']] },
    { m: [['x'.repeat(41)], ['b'], ['c'], ['d']] }, { m: [['a', 5], ['b'], ['c'], ['d']] },
  ];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
  const withRole = parseTxt(c, B, { v: 1, ti: 't', ds: '', m: [['a', '탱'], ['b', ''], ['c', ''], ['d', '']] });
  assert.deepEqual(plain(withRole.m), [['a', '탱'], ['b', ''], ['c', ''], ['d', '']]);
  const longRole = parseTxt(c, B, { v: 1, ti: 't', ds: '', m: [['a', 'x'.repeat(20)], ['b'], ['c'], ['d']] });
  assert.equal(longRole.m[0][1].length, 12, '역할은 12자까지만 읽음');
});

test('나만의 조합 글: 화면 표시는 글자를 이스케이프하고 4명의 캐릭터·역할을 보여준다', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const c = load({ ptNm: id => (id === 'p01' ? evil : id) });
  const B = c.CUSTOMPARTY, p = { m: [['p01', evil], ['p02', ''], ['p03', ''], ['p04', '']] };
  const html = B.body(p);
  assert.ok(!html.includes('<img'), '이스케이프되지 않은 <img> 가 없어야 함');
  assert.ok(html.includes('&#60;img src=x'), '글자 그대로(이스케이프) 보임');
  assert.match(html, /cp-team/); assert.equal((html.match(/<small class="pt-lv">/g) || []).length, 1, '역할이 있는 칸(1명)만 역할을 그림');
});

test('나만의 조합 입력: 칸마다 캐릭터·역할이 따로 들어가고, 범위 밖 칸은 무시한다', () => {
  const c = load(), B = c.CUSTOMPARTY, o = c.bdBlank(B, null), el = (f, i, v) => ({ getAttribute: k => (k === 'data-f' ? f : k === 'data-o' ? null : k === 'data-s' ? String(i) : null), value: v });
  assert.equal(B.input(o, el('c', 1, 'p02')), 2); assert.equal(B.input(o, el('r', 1, '서포터')), 1); assert.deepEqual(plain(o.m[1]), ['p02', '서포터']);
  assert.equal(B.input(o, el('c', 9, 'p01')), 0, '범위 밖 칸은 무시'); assert.equal(o.m.length, 4);
});

test('용량: 글자·악보를 가득 채워도 UTF-8 2900바이트 안에 들어오는지 미리 알려 준다(넘으면 meter 가 over)', () => {
  const c = load(), B = c.PLAY, o = c.bdBlank(B, null);
  o.ti = '가'.repeat(40); o.ds = '나'.repeat(600); o.sq = Array(200).fill('E4+G#4').join(' ');
  assert.ok(c.bdSize(B, o) > 2900, '한글 가득+긴 악보는 한도 초과로 계산돼야 함: ' + c.bdSize(B, o));
  const small = c.bdBlank(B, null); small.ti = '곡'; small.sq = Array(100).fill('E4').join(' ');
  assert.ok(c.bdSize(B, small) < 2900, '짧은 악보는 여유 있게 들어감: ' + c.bdSize(B, small));
});

test('글 목록 HTML: 내 글에만 수정·삭제, 추천 10번 이상 비추천이면 가려진 상태, 링크는 #게시판이름-글번호(#연주-글번호)', () => {
  const c = load(), B = c.PLAY, p = { ti: 't', ds: '', sg: '', tn: '', ky: '', bp: 0, cd: '', ia: 'g', md: 'k', st: plain(c.plSeq('gk', 'E4 G#4')).steps, y: [] };
  const mk = (u, extra = {}) => ({ r: { u, it: { i: 'abc123', k: 'play', t: 1, ...extra } }, p });
  const mine = c.bdPostHtml(B, mk('me'), 0, [], {}), other = c.bdPostHtml(B, mk('you'), 0, [], {});
  assert.match(mine, /data-act="edit"/); assert.match(mine, /data-act="del"/); assert.doesNotMatch(other, /data-act="edit"|data-act="del"/);
  assert.match(other, /href="#연주-abc123"/, '글 링크는 한국어 화면 주소');
  assert.match(other, /data-act="vote"[^>]*aria-disabled="true"|data-act="vote"/); assert.match(mine, /data-why="mine"[^>]*aria-disabled="true"/, '내 글에는 투표 불가');
  const jailed = c.bdPostHtml(B, mk('you', { dn: new Array(10).fill('x') }), 0, [], {}); assert.match(jailed, /pt-jailed/); assert.doesNotMatch(jailed, /pf-cs/, '가려진 글은 본문을 그리지 않음');
});

test('글 목록 HTML: 관리자에게만 남의 글·댓글에 「관리자 삭제」가 보이고(내 글엔 보통 삭제), 수감된 댓글은 문구만 남는다', () => {
  const p = { ti: 't', ds: '', sg: '', tn: '', ky: '', bp: 0, cd: '', ia: 'g', md: 'k', st: [], y: [] };
  const mk = (u, extra = {}) => ({ r: { u, it: { i: 'abc123', k: 'play', t: 1, ...extra } }, p });
  const kid = (u, i, extra = {}) => ({ u, it: { i, k: 'play', t: 2, p: 'abc123', ...extra } });
  const v = load(), a = load({ cmAdm: () => true });
  assert.doesNotMatch(v.bdPostHtml(v.PLAY, mk('you'), 0, [], {}), /data-adm/, '방문자에겐 없음');
  const post = a.bdPostHtml(a.PLAY, mk('you'), 0, [], {}); assert.match(post, /data-act="del" data-adm="1" data-t="관리자 삭제"/); assert.doesNotMatch(post, /data-act="edit"/, '남의 글은 고칠 수 없음');
  const own = a.bdPostHtml(a.PLAY, mk('me'), 0, [], {}); assert.doesNotMatch(own, /data-adm/, '관리자라도 내 글은 보통 삭제');
  a.PLAY.S.open.abc123 = true; v.PLAY.S.open.abc123 = true;
  const kids = [kid('you', 'k1'), kid('you', 'k2', { g: 2, v: '', d: '' }), kid('you', 'k3', { g: 1, v: '', d: '' }), kid('me', 'k4')], T = { k1: '안녕', k4: '내 댓글' };
  const ha = a.bdPostHtml(a.PLAY, mk('you'), 0, kids, T), hv = v.bdPostHtml(v.PLAY, mk('you'), 0, kids, T);
  assert.equal((ha.match(/수감된 댓글입니다\./g) || []).length, 1, '관리자가 지운 댓글(g:2)만 수감 문구로 남음'); assert.doesNotMatch(ha, /삭제된 코멘트/, '작성자가 지운 답글(g:1)은 그대로 숨김');
  assert.match(ha, /댓글 2</, '개수에는 수감·삭제 자리를 세지 않음');
  assert.match(ha, /data-act="rdel" data-adm="1"[^>]*data-i="k1"/); assert.doesNotMatch(ha, /data-adm="1"[^>]*data-i="k4"/, '내 댓글엔 관리자 버튼 없음'); assert.doesNotMatch(ha, /data-adm="1"[^>]*data-i="k2"/, '이미 수감된 댓글엔 버튼 없음');
  assert.doesNotMatch(hv, /data-adm/); assert.match(hv, /수감된 댓글입니다\./, '방문자에게도 수감 문구는 보임');
});

test('저장: 새 글은 같은 작업 번호 키로 올리고, 저장 불확실이면 같은 내용으로 다시 눌러도 같은 키를 쓴다(COM-13)', async () => {
  const keys = [], adds = [];
  let fail = true;
  const c = load({
    cmTryOp: async (key, text, cid) => { keys.push(key); return { id: 'w1', v: 'vv', d: 'dd' }; }, cmTryDone() {}, cmSeal: async () => ({ v: 'v2', d: 'd2' }),
    cmAdd: async (cid, item) => { adds.push([cid, item]); if (fail) throw { code: 'timeout' }; }, cmReplace: async () => {}, ghSync() {}, bdList: undefined,
  });
  const B = c.PLAY, o = c.bdBlank(B, null); o.ti = '곡명'; o.sq = 'E4 G4'; B.S.comp = o;
  const btn = { disabled: false };
  c.bdSubmit(B, btn); await new Promise(r => setTimeout(r, 20));
  assert.equal(btn.disabled, false, '실패 뒤 버튼이 다시 켜짐'); assert.match(c.els['pf-msg'].textContent, /저장됐는지 확인하지 못했어요/);
  c.CM.last = 0; fail = false; c.bdSubmit(B, btn); await new Promise(r => setTimeout(r, 20));
  assert.equal(keys.length, 2); assert.equal(keys[0], keys[1], '같은 내용이면 같은 작업 키'); assert.match(keys[0], /^b\|play\|/);
  assert.equal(adds[1][0], 'play'); assert.equal(adds[1][1].i, 'w1'); assert.equal(adds[1][1].k, 'play'); assert.equal(B.S.comp, null, '성공하면 폼 닫힘');
});

test('저장: 잘못된 영상 링크·중복 영상·용량 초과는 서버에 보내기 전에 막는다', async () => {
  let sent = 0;
  const c = load({ cmTryOp: async () => { sent++; return { id: 'w', v: 'v', d: 'd' }; }, cmTryDone() {}, cmAdd: async () => {}, bdList: undefined });
  const B = c.PLAY, mk = () => { const o = c.bdBlank(B, null); o.ti = '곡명'; o.sq = 'E4 G4'; B.S.comp = o; return o; }, btn = { disabled: false };
  let o = mk(); o.y[0].u = 'https://example.com/x'; c.bdSubmit(B, btn); assert.match(c.els['pf-msg'].textContent, /YouTube 주소가 아니에요/);
  o = mk(); o.y[0].u = 'dQw4w9WgXcQ'; o.y[1].u = 'https://youtu.be/dQw4w9WgXcQ'; c.bdSubmit(B, btn); assert.match(c.els['pf-msg'].textContent, /같은 영상/);
  o = mk(); o.ti = 'a'; c.bdSubmit(B, btn); assert.match(c.els['pf-msg'].textContent, /제목/);
  o = mk(); o.ds = '가'.repeat(600); o.ti = '가'.repeat(40); o.sq = Array(200).fill('E4+G#4').join(' '); c.bdSubmit(B, btn); assert.match(c.els['pf-msg'].textContent, /너무 길어요/);
  assert.equal(sent, 0, '서버로는 한 번도 안 보냄'); assert.equal(btn.disabled, false);
});

test('오류 문구: 서버 코드별 안내와 rev 충돌 때 목록 새로 받기', () => {
  const synced = [], c = load({ ghSync: id => synced.push(id) }), B = c.PINKPUS, form = { x: 1 }; B.S.comp = form;
  const say = er => { c.bdDone(B, er, form); return c.els['pp-msg'].textContent; };
  assert.match(say({ code: 'http', status: 409, err: 'rev' }), /다른 곳에서 먼저 수정/); assert.deepEqual(synced, ['pinkpus']);
  assert.match(say({ code: 'http', status: 429 }), /너무 많아요/); assert.match(say({ code: 'http', err: 'not_yours' }), /내가 쓴 글만/); assert.match(say({ code: 'cap_full' }), /가득/); assert.match(say({ code: 'net' }), /확인하지 못했어요/);
  c.els['pp-msg'].textContent = ''; c.bdDone(B, { code: 'net' }, { other: 1 }); assert.equal(c.els['pp-msg'].textContent, '', '다른 폼이 열려 있으면 이전 글의 결과를 띄우지 않음');
});

test('딥링크: bdFocus 는 해당 게시판에만 글 번호를 주고 다른 게시판 표시는 지운다', () => {
  const c = load(); c.PLAY.S.fdone = 'x'; c.PINKPUS.S.focus = 'old';
  c.bdFocus('play', 'abc'); assert.equal(c.PLAY.S.focus, 'abc'); assert.equal(c.PINKPUS.S.focus, ''); assert.equal(c.PLAY.S.fdone, 'x', '같은 링크에서 다시 그릴 때는 이미 이동한 글을 또 흔들지 않음');
  c.bdFocus('pinkpus', ''); assert.equal(c.PLAY.S.focus, ''); assert.equal(c.PLAY.S.fdone, '', '글 번호가 없으면 이동 기록 초기화');
});

// ── 악보 타이핑 입력(사용자 요청: 악보는 타이핑으로 입력해도 할 수 있게 · 버튼 입력은 그대로 살림) ──
function liveSetup(over = {}) {
  const timers = [], reg = [];
  const c = load({ setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout: id => { if (id) timers[id - 1] = null; }, document: { activeElement: null, addEventListener: (t, f, cap) => reg.push([t, cap]) }, ...over });
  const o = c.plBlank(); c.PLAY.S.comp = o; const pd = { n: 0 };
  const key = (code, ex = {}) => c.plLiveKey({ target: { id: 'pf-kb' }, code, preventDefault() { pd.n++; }, stopPropagation() {}, ...ex });
  const flush = () => c.plLiveFlush();
  return { c, o, key, flush, pd, timers, reg };
}

test('한글 입력 상태 글자 → 같은 자리의 영문 자판 글자(ㅂ=q, 나=sk, 값=rkqt)', () => {
  const c = load();
  assert.equal(c.plHan('ㅂㅈㄷ'), 'qwe'); assert.equal(c.plHan('나'), 'sk'); assert.equal(c.plHan('값'), 'rkqt'); assert.equal(c.plHan('ㅃ'), 'Q'); assert.equal(c.plHan('왜'), 'dho'); assert.equal(c.plHan('의'), 'dml');
  assert.equal(c.plHan('ㄷ4 ㅎ#4+ㅠ4'), 'e4 g#4+b4'); assert.equal(c.plHan('E4 abc 12'), 'E4 abc 12', '한글이 없으면 그대로');
  const S = (k, t) => plain(c.plSeq(k, t));
  assert.equal(c.plJoin(S('gk', 'ㄷ4 ㅎ#4+ㅠ4 - |').steps), 'E4 G#4+B4 -'); assert.equal(c.plJoin(S('gf', '1ㅇ 4ㅕ 12').steps), '1d 4u 12'); assert.equal(c.plJoin(S('p', 'ㅡ3+ㅡ5 ㅗ1#').steps), 'M3+M5 H1#');
  assert.equal(S('d', '킥 스네어').err, '', '드럼은 한글 이름을 그대로 씀'); assert.equal(c.plJoin(S('d', '킥 스네어').steps), '킥 스네어');
  assert.deepEqual(plain(c.plKeysIn('gk', 'ㅂ ㅈ ㄷㄱ | ㅁ ㄴ')), { toks: ['E4', 'F4', 'F#4+G4', '|', 'E3', 'F3'], bad: [] }); assert.deepEqual(plain(c.plKeysIn('p', 'ㅂㄷ ㅁ ㄴ')).toks, ['H1+H3', 'M1', 'M2']);
});

test('키보드로 바로 입력(기타 건반): 게임 키를 그대로 누르면 한 박씩, 동시에 누르면 화음, 한글 입력 상태와 무관(물리 키)', () => {
  const { c, o, key, flush, pd, timers, reg } = liveSetup();
  assert.deepEqual(reg.map(r => r[0]).sort(), ['focusout', 'keydown'], '문서에 키·포커스 이탈 감시를 걸어 둠'); assert.ok(reg.every(r => r[1] === true), '캡처 단계');
  key('KeyQ'); assert.equal(o.sq, '', '잠깐 모아서 확정(화음 대기)'); assert.equal(timers.filter(Boolean).length, 1); key('KeyE'); key('KeyQ'); flush();
  assert.equal(o.sq, 'E4+F#4', 'Q+E 를 함께 누르면 한 박의 화음(낮은 음부터), 같은 키 중복은 한 번만'); assert.equal(c.$('pf-sq').value, 'E4+F#4', '악보 칸·미리보기도 맞춤');
  key('Digit1'); flush(); key('Minus'); flush(); key('Equal'); flush(); key('KeyA'); flush(); key('Quote'); flush(); key('Enter'); flush();
  assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4', '1·-·=·A·\'·Enter 도 게임 배치대로');
  key('Space'); key('Backslash'); key('Backslash'); key('KeyS'); flush(); assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4 - | F3', 'Space = 쉼표, \\ = 마디선(연속 마디선은 하나)');
  key('Backspace'); assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4 - |'); key('Backspace'); key('Backspace'); assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4', 'Backspace = 마지막 것 지우기');
  key('KeyW'); key('Backspace'); flush(); assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4', '확정 전에 Backspace 면 방금 누른 키만 취소');
  const n = pd.n; key('ArrowLeft'); key('KeyZ'); assert.equal(pd.n, n, '쓰지 않는 키·기타 건반에 없는 키는 건드리지 않음');
  for (const ex of [{ ctrlKey: true }, { metaKey: true }]) { key('KeyQ', ex); flush(); } assert.equal(o.sq, 'E4+F#4 E5 D6 D#6 E3 D4 D#4', 'Ctrl/Cmd 조합은 브라우저 단축키라 무시');
  c.plLiveKey({ target: { id: 'other' }, code: 'KeyQ', preventDefault() {}, stopPropagation() {} }); flush(); assert.equal(o.sq.endsWith('D#4'), true, '입력 상자가 아닌 곳에서는 동작하지 않음');
  key('KeyQ', { repeat: true }); flush(); assert.equal(o.sq.endsWith('D#4'), true, '키를 계속 누르고 있어도 한 번만');
  assert.equal(c.plSeq('gk', o.sq).err, '', '만들어진 악보는 항상 올바른 형식');
});

test('키보드로 바로 입력(피아노): Shift = ♯, Alt = ♭, 반음 선택값 존중', () => {
  const { c, o, key, flush } = liveSetup(); o.ia = 'p';
  key('KeyQ'); flush(); key('KeyQ', { shiftKey: true }); flush(); key('KeyA', { altKey: true }); flush(); key('KeyZ'); key('KeyM'); flush();
  assert.equal(o.sq, 'H1 H1# M1b L1+L7'); o.acc = '#'; key('KeyJ'); flush(); key('KeyJ', { altKey: true }); flush(); assert.equal(o.sq.endsWith('M7# M7b'), true, '반음 선택이 있으면 기본으로, Shift/Alt 가 우선');
  assert.equal(c.plSeq('p', o.sq).err, ''); const n = o.sq; key('Digit1'); flush(); assert.equal(o.sq, n, '피아노에는 숫자 키가 없음');
});

test('키보드로 바로 입력(프렛 모드): 숫자로 코드 휠 번호, d/u 로 스트로크, Space·Enter 는 기본 스트로크', () => {
  const { c, o, key, flush, pd } = liveSetup(); o.ia = 'g'; o.md = 'f'; o.ws = 'd';
  key('Digit1'); key('Digit2'); key('KeyU'); assert.equal(o.sq, '12u');
  key('Digit4'); key('Space'); assert.equal(o.sq, '12u 4d', 'Space = 기본 스트로크(d)로 확정'); o.ws = ''; key('Digit7'); key('Enter'); assert.equal(o.sq, '12u 4d 7', '기본 스트로크가 "지정 안 함"이면 번호만');
  o.ws = 'd'; key('Digit3'); key('Digit1'); assert.equal(o.sq, '12u 4d 7 3d', '31 은 범위를 넘어서 3 을 확정하고 1 부터 새로 시작'); key('ArrowUp'); assert.equal(o.sq.endsWith('3d 1u'), true);
  key('Digit0'); key('Space'); assert.equal(o.sq.endsWith('1u -'), true, '0 으로 시작하는 번호는 받지 않고, 확정할 번호가 없는 Space 는 쉼표');
  key('Digit3'); key('Digit0'); key('ArrowDown'); assert.equal(o.sq.endsWith('- 30d'), true); key('Numpad2'); key('KeyD'); assert.equal(o.sq.endsWith('30d 2d'), true, '숫자패드도 됨');
  key('Digit5'); key('Backspace'); key('Digit6'); key('KeyU'); assert.equal(o.sq.endsWith('2d 6u'), true, '확정 전 Backspace 는 친 숫자 지우기');
  key('Digit9'); key('Backslash'); assert.equal(o.sq.endsWith('6u 9d |'), true, '마디선 앞에서 번호 확정'); const n = pd.n; key('KeyD'); assert.equal(pd.n, n, '확정할 번호가 없을 때 d 는 그냥 지나감');
  assert.equal(c.plSeq('gf', o.sq).err, '');
});

test('키보드로 바로 입력: 최대 240박·드럼 제외·입력 상자 위치·버튼 입력은 그대로 있음', () => {
  const { c, o, key, flush, pd } = liveSetup(); o.sq = Array(240).fill('E4').join(' '); key('KeyQ'); flush(); assert.equal(o.sq.split(' ').length, 240, '240박이 가득 차면 더 넣지 않음');
  o.sq = ''; o.ia = 'd'; const n = pd.n; key('KeyQ'); key('Space'); flush(); assert.equal(o.sq, '', '드럼에는 키보드 입력 없음(자유 입력)'); assert.equal(pd.n, n);
  c.PLAY.S.comp = null; key('KeyQ'); flush();   // 폼이 닫혀 있으면 아무 일도 없음
  const html = k => { const q = c.plBlank(); q.ia = k === 'p' ? 'p' : k === 'd' ? 'd' : 'g'; q.md = k === 'gf' ? 'f' : 'k'; return c.plForm(q); };
  for (const k of ['gk', 'gf', 'p']) { const h = html(k); assert.match(h, /id="pf-kb"[^>]*tabindex="0"/, k + ' 키보드 입력 상자'); assert.match(h, /id="pf-kbs"/); assert.match(h, /data-act="rest"/); assert.match(h, /data-act="undo"/); }
  assert.match(html('gk'), /data-act="pad"/, '입력 패드 버튼 유지'); assert.match(html('p'), /data-act="pad"/); assert.match(html('gf'), /data-act="wh"/, '코드 휠 버튼 유지'); assert.match(html('gf'), /data-act="wst"/);
  assert.doesNotMatch(html('d'), /id="pf-kb"/); assert.match(html('gk'), /id="pf-sq"/, '악보 칸에 직접 쓰기도 유지');
});

// ── 악보 공유 코드(사용자 요청: 이름 변경 · 32자리 제한 · 임의 예시 코드) ──
test('악보 공유 코드: 영문 알파벳+숫자 32자리까지만 받고(대소문자 그대로), 자리수를 보여 주며, 이름·예시가 바뀌었다', () => {
  const c = load(), B = c.PLAY, code = 'D11B36E44F9A1B925C13FBA141C323BD', mix = 'Gyh41tq5KO8F9NJL66ik7syyICRI1R6Z';
  assert.equal(code.length, 32, '사용자가 알려 준 코드는 32자리'); assert.equal(mix.length, 32); assert.equal(c.PL_CD, 32);
  const o = c.plBlank(), mk = v => ({ value: v, getAttribute: () => 'cd' });
  let t = mk('Gyh4-1tq5 KO8F9NJL 66ik7syy ICRI1R6Z'); assert.equal(c.plInput(o, t), 1); assert.equal(o.cd, mix, '띄어쓰기·하이픈은 지우고 대소문자는 그대로'); assert.equal(t.value, mix, '입력칸도 바로 고쳐 줌'); assert.equal(c.$('pf-cdn').textContent, '32 / 32자리');
  t = mk(mix + 'ffff'); c.plInput(o, t); assert.equal(o.cd, mix, '33번째부터는 받지 않음'); assert.equal(t.value, mix);
  t = mk('ZZ12xyz'); c.plInput(o, t); assert.equal(o.cd, 'ZZ12xyz', '0~9·A~F 밖의 영문(G~Z, 소문자)도 받음'); assert.equal(c.$('pf-cdn').textContent, '7 / 32자리');
  t = mk('ab_c#d 한글!e'); c.plInput(o, t); assert.equal(o.cd, 'abcde', '영문·숫자가 아닌 글자는 받지 않음'); assert.equal(c.$('pf-cdn').textContent, '5 / 32자리');
  const a = c.bdBlank(B, null); a.sq = 'E4 G4'; a.cd = code; assert.equal(B.check(a), '', '16진수 모양 코드도 그대로 통과'); a.cd = mix; assert.equal(B.check(a), ''); a.cd = mix.slice(0, 31); assert.match(B.check(a), /악보 공유 코드는.*영문 알파벳과 숫자.*32자리.*지금 31자리/); a.cd = mix + '0'; assert.match(B.check(a), /32자리/, '길어도 거부'); a.cd = mix.slice(0, 31) + '_'; assert.match(B.check(a), /32자리/, '기호가 섞이면 거부');
  const f = B.form(c.plBlank()); assert.match(f, /악보 공유 코드 \(선택\)/); assert.match(f, /영문 알파벳\+숫자/); assert.doesNotMatch(f, /게임 악보 코드/); assert.match(f, /id="pf-cdn"[^>]*>0 \/ 32자리/);
  const ph = /data-f="cd"[^>]*placeholder="예: ([0-9A-Za-z]+)"/.exec(f); assert.ok(ph, '예시 코드'); assert.equal(ph[1].length, 32, '예시도 32자리'); assert.match(ph[1], /[G-Z]/, '16진수(A~F)가 아니라 영문+숫자 조합'); assert.match(ph[1], /[0-9]/); assert.notEqual(ph[1], code, '사용자의 코드를 예시로 쓰지 않음'); assert.notEqual(ph[1], '3E056CD44779DB8E7D4E6FA6AA8ADD2D', '이전 예시와 다른 임의 값');
  const pi = { ia: 'g', md: 'k', sg: '', tn: '', ky: '', bp: 0, cd: mix, st: [{ k: 'n', t: ['E4'] }], ti: 'x', ds: '', y: [] };
  assert.match(B.body(pi), /악보 공유 코드<\/b>/); assert.match(B.body(pi), new RegExp(mix)); assert.doesNotMatch(B.body(pi), /<b>악보 코드<\/b>/);
  const e = c.plBlank({ ia: 'g', md: 'k', sg: '', tn: '', ky: '', bp: 0, cd: mix, st: [{ k: 'n', t: ['E4'] }] }); assert.match(B.form(e), /32 \/ 32자리/); assert.match(B.form(e), /pf-cdn ok/);
});

// ── 분류 칩: '영상 있음' 은 기타/피아노/드럼과 함께 고른다(사용자 요청) ──
// 칩(분류)·목록 그리기·링크로 온 글 보이기를 실제 bdList/클릭 처리로 확인해요.
async function chipRig(B0, posts) {
  const E = {}, mkEl = id => { const e = el(); e.id = id; e.ls = {}; e.addEventListener = (t, f) => { e.ls[t] = f; }; return e; };
  const $ = id => (E[id] || (E[id] = mkEl(id)));
  const c = load({ $, cmOpen: async it => it.txt }), B = c[B0];
  const chip = f => { const b = el(); b.cls = new Set(); b.aria = ''; b.getAttribute = n => (n === 'data-f' ? f.k : null); b.classList = { toggle: (n, on) => { on ? b.cls.add(n) : b.cls.delete(n); }, add() {}, remove() {}, contains: n => b.cls.has(n) }; b.setAttribute = (n, v) => { if (n === 'aria-pressed') b.aria = String(v); }; return b; };
  const btns = B.flt.map(chip), flt = $(B.key + '-flt'); flt.children = btns; flt.querySelector = s => btns[B.flt.findIndex(f => s === '[data-f="' + f.k + '"]')] || null;
  $(B.key + '-srt').children = []; $(B.view).hidden = false;
  B.S.ready = true; B.S.sort = 'new';
  c.CM.cache[B.id] = posts.map((p, i) => ({ i: p.id, k: B.id, u: 'u' + i, t: 100 - i, txt: JSON.stringify(p.o), up: [], dn: [] }));
  const list = $(B.key + '-list'), sum = $(B.key + '-sum');
  const tick = () => new Promise(r => setTimeout(r, 5));
  const click = async k => { E[B.box].ls.click({ target: { closest: () => ({ getAttribute: n => ({ 'data-act': 'flt', 'data-f': k })[n] ?? null }) } }); await tick(); };
  const shown = () => plain([...list.innerHTML.matchAll(/data-i="([^"]+)"/g)].map(m => m[1]).filter((v, i, a) => a.indexOf(v) === i && posts.some(p => p.id === v)));
  const on = () => plain(B.flt.filter((f, i) => btns[i].cls.has('on')).map(f => f.k)), pressed = () => plain(btns.map(b => b.aria));
  const counts = () => plain(btns.map(b => +/pt-n">(\d+)</.exec(b.innerHTML)[1]));
  c.bdList(B); await tick();
  return { c, B, S: B.S, click, shown, on, pressed, counts, sum: () => sum.innerHTML, tick };
}
const Y = [['dQw4w9WgXcQ', 'x']];

test('연주 분류 칩: 영상 있음 + 기타/피아노/드럼을 함께 고르면 둘 다 만족하는 글만(켜고 끄기, 칩 숫자·요약 포함)', async () => {
  const mk = (id, ia, vid) => ({ id, o: { v: 1, ti: 't' + id, ds: '', sq: ia === 'p' ? 'M1' : ia === 'd' ? '킥' : 'E4', ...(ia === 'g' ? {} : { ia }), ...(vid ? { y: Y } : {}) } });
  const r = await chipRig('PLAY', [mk('a', 'g', 1), mk('b', 'g', 0), mk('c', 'p', 1), mk('d', 'd', 0), mk('e', 'd', 1)]);
  assert.deepEqual(r.shown(), ['a', 'b', 'c', 'd', 'e']); assert.deepEqual(r.on(), ['all']); assert.deepEqual(r.counts(), [5, 2, 1, 2, 3], '전체·기타·피아노·드럼·영상 있음');
  await r.click('g'); assert.deepEqual(r.shown(), ['a', 'b']); assert.deepEqual(r.on(), ['g']); assert.equal(r.counts()[4], 1, '영상 있음 칩 숫자 = 기타 중 영상 있는 글');
  await r.click('vid'); assert.deepEqual(r.shown(), ['a'], '기타 + 영상 있음 = 둘 다 만족'); assert.deepEqual(r.on(), ['g', 'vid'], '두 칩이 함께 눌려 있음'); assert.deepEqual(r.pressed(), ['false', 'true', 'false', 'false', 'true']);
  assert.deepEqual(r.counts(), [3, 1, 1, 1, 1], '칩 숫자는 영상 있음을 켠 채로 센 글 수'); assert.match(r.sum(), /올라온 글 <b>5개<\/b> · 지금 보기 <b>1개<\/b>/);
  await r.click('d'); assert.deepEqual(r.shown(), ['e'], '악기만 바꿔도 영상 있음은 그대로'); assert.deepEqual(r.on(), ['d', 'vid']);
  await r.click('p'); assert.deepEqual(r.shown(), ['c']);
  await r.click('vid'); assert.deepEqual(r.shown(), ['c'], '피아노는 1개뿐'); assert.deepEqual(r.on(), ['p']); await r.click('d'); assert.deepEqual(r.shown(), ['d', 'e'], '영상 있음을 끄면 드럼 전체');
  await r.click('vid'); await r.click('all'); assert.deepEqual(r.shown(), ['a', 'c', 'e'], '전체 + 영상 있음 = 영상 있는 글 모두'); assert.deepEqual(r.on(), ['all', 'vid']);
  assert.match(r.sum(), /지금 보기 <b>3개<\/b>/, '영상 있음만 켜도 지금 보기 개수를 보여 줌'); await r.click('vid'); assert.deepEqual(r.on(), ['all']); assert.doesNotMatch(r.sum(), /지금 보기/);
  assert.equal(r.S.fx.vid, false);
});

test('연주 분류 칩: 링크로 온 글이 영상 있음 조건에 가려져 있으면 분류와 추가 조건을 풀어서 보여 준다', async () => {
  const mk = (id, ia, vid) => ({ id, o: { v: 1, ti: 't' + id, ds: '', sq: 'E4', ...(ia === 'g' ? {} : { ia: 'd', sq: '킥' }), ...(vid ? { y: Y } : {}) } });
  const r = await chipRig('PLAY', [mk('a', 'g', 1), mk('b', 'g', 0), mk('c', 'd', 1)]);
  await r.click('g'); await r.click('vid'); assert.deepEqual(r.shown(), ['a']);
  r.S.focus = 'b'; r.c.bdList(r.B); await r.tick();
  assert.deepEqual(r.on(), ['all'], '분류를 전체로'); assert.equal(r.S.fx.vid, undefined, '영상 있음도 꺼짐'); assert.deepEqual(r.shown(), ['a', 'b', 'c']);
  r.S.focus = ''; await r.click('vid'); r.S.focus = 'a'; r.c.bdList(r.B); await r.tick(); assert.deepEqual(r.on(), ['all', 'vid'], '보이는 글이면 조건을 그대로 둠'); assert.deepEqual(r.shown(), ['a', 'c']);
});

test('핑크퍼스 분류 칩: 4인 파티/1~3인 + 영상 있음 + 10분 이내를 함께 고른다', async () => {
  const ids = ['p01', 'p02', 'p03', 'p04'], mk = (id, n, vid, mn) => ({ id, o: { v: 1, ti: 't' + id, ds: '', st: [['A']], pt: ids.slice(0, n).map(x => [x]), ...(vid ? { y: Y } : {}), ...(mn ? { mn } : {}) } });
  const r = await chipRig('PINKPUS', [mk('a', 4, 1, 8), mk('b', 4, 0, 5), mk('c', 2, 1, 20), mk('d', 2, 0, 0), mk('e', 3, 1, 9)]);
  assert.deepEqual(plain(r.B.flt.map(f => f.k)), ['all', 'full', 'few', 'vid', 'fast']); assert.deepEqual(r.counts(), [5, 2, 3, 3, 3], '전체·4인·1~3인·영상 있음·10분 이내');
  await r.click('full'); assert.deepEqual(r.shown(), ['a', 'b']); await r.click('vid'); assert.deepEqual(r.shown(), ['a'], '4인 파티 + 영상 있음'); assert.deepEqual(r.on(), ['full', 'vid']);
  await r.click('fast'); assert.deepEqual(r.shown(), ['a'], '4인 파티 + 영상 있음 + 10분 이내'); assert.deepEqual(r.on(), ['full', 'vid', 'fast']); assert.deepEqual(r.counts(), [2, 1, 1, 1, 1], '전체 칩 숫자 = 영상 있음 + 10분 이내인 글(a·e)');
  await r.click('few'); assert.deepEqual(r.shown(), ['e'], '분류를 바꿔도 추가 조건 두 개는 그대로'); assert.deepEqual(r.on(), ['few', 'vid', 'fast']);
  await r.click('vid'); assert.deepEqual(r.shown(), ['e'], '10분 이내만 남음(c 는 20분)'); assert.deepEqual(r.on(), ['few', 'fast']);
  await r.click('fast'); await r.click('few'); assert.deepEqual(r.shown(), ['c', 'd', 'e']); assert.deepEqual(r.on(), ['few']);
  await r.click('fast'); await r.click('vid'); await r.click('full'); await r.click('few'); await r.click('all'); assert.deepEqual(r.shown(), ['a', 'e'], '영상 있음 + 10분 이내(전체 중)');
});

test('대회 SEASON2 · 니샤와 앨리는 같은 부문, 영상 한 개와 사이트 투표만 사용', () => {
  const store = ['니샤','앨리','링코','민트','신쿠','구원'].map((name,i)=>({id:'c'+i,name,version:'1.6',ark:i%2?'결합':'고체'}));
  const CAT = {byId:Object.fromEntries(store.map(c=>[c.id,c]))};
  const c=load({store,CAT,ptNm:id=>CAT.byId[id].name,ARKT:{별:'결합',달:'고체',해:'고체'},arkIcon:()=>''});
  const B=c.CUSTOMPARTY;
  B.S.flt='pick';
  const o=c.bdBlank(B,null);
  assert.equal(o.y.length,1);
  assert.equal(c.bdBlank(c.PLAY,null).y.length,2);
  o.ti='무대';o.y[0].u='https://youtu.be/abcdefghijk';
  for(const ids of [[0,1,2,3],[0,2,3,4],[1,2,3,4],[2,3,4,5]]){
    o.m=ids.map(i=>['c'+i,'']);
    const allowed=ids[0]<2;
    assert.equal(B.check(o)==='',allowed);
    assert.equal(!!c.bdParse(B,JSON.stringify(c.bdPack(B,o))),allowed);
  }
  o.m=[0,1,2,3].map(i=>['c'+i,'']);
  for (const version of ['2.0','2.n','3.0']) {
    store[3].version=version;
    assert.doesNotMatch(c.cpCopt(''),/민트/);
    assert.match(B.check(o),/1\.x/);
  }
  store[3].version='최초 출시';
  assert.match(c.cpCopt(''),/민트/);
  o.gear[0]=[6,'별',5];
  assert.match(B.check(o),/속성/);
  o.gear[0][1]='달';
  assert.equal(B.check(o),'');
  assert.deepEqual(plain(c.cpArks('c0')),['달','해']);
  const p=c.bdParse(B,JSON.stringify(c.bdPack(B,o)));
  assert.equal(p.y.length,1);
  assert.equal(c.bdBlank(B,p).y.length,1);
  assert.equal(B.xs.length,0);
  assert.equal('likes' in c.bdPack(B,o),false);
  const old=c.bdParse(B,JSON.stringify({...c.bdPack(B,o),likes:[400,500],y:[['abcdefghijk'],['12345678901']]}));
  assert.equal(old.y.length,1);
  assert.equal('likes' in old,false);
  assert.match(B.check({...o,y:[...o.y,...o.y]}),/1개/);
  assert.match(B.check({...o,y:[{u:o.y[0].u+' https://youtu.be/12345678901'}]}),/1개/);
  assert.deepEqual(plain(p.gear[0]),[6,'달',5]);
  for(const kind of ['g','pick','f']){
    p.kind=kind;
    const html=c.bdPostHtml(B,{p,r:{it:{i:'post',t:1,dn:['x']},u:'other'}},0,[],{});
    assert.ok(html.includes(kind==='f'?'재밌어요':'좋아요'));
    assert.doesNotMatch(html,/작성자 입력|YouTube 좋아요/);
    assert.doesNotMatch(html,/비추천|싫어요|data-v="down"/);
  }
});

test('대회 아크 드롭다운은 전체 아크를 캐릭터 속성별로 제공', () => {
  const ARKT=JSON.parse(read('../shared/assets/ark-icons.js').match(/var ARKT = (.*);/)[1]);
  const store=Object.values(JSON.parse(readFileSync(new URL('../../character-site/data/characters.json',import.meta.url),'utf8')));
  const CAT={byId:Object.fromEntries(store.map((c,i)=>['t'+i,c]))};
  const c=load({store,CAT,ARKT});
  store.forEach((ch,i)=>{
    const expected=Object.keys(ARKT).filter(n=>ARKT[n]===ch.ark);
    assert.deepEqual(plain(c.cpArks('t'+i)).sort(),expected.sort(),ch.name);
  });
});

test('시즌 2 마감 시각부터 접수와 집계 제외 (KST)', () => {
  const end = Date.parse('2027-02-02T15:00:00Z');
  let now = end - 1;
  const c = load({ Date:class extends Date { static now(){return now;} } }), B=c.CUSTOMPARTY;
  const counted=t=>B.match(B,{r:{it:{t,i:'abc'}}});
  assert.equal(B.closed(),false);
  now++;
  assert.equal(B.closed(),true);
  assert.equal(counted(end-1),true);
  assert.equal(counted(end),false);
  assert.equal(counted(end+1),false);
  assert.equal(counted(undefined),false);
  assert.equal(c.PLAY.closed,undefined);
});

test('시즌 2 플레이 영상은 탭별 입력을 유지하고 선택한 방식 하나만 제출한다', () => {
  const c=load(), B=c.CUSTOMPARTY, o=c.bdBlank(B,null);
  assert.doesNotMatch(B.videoForm(o), /data-f="clip"/);
  B.upload=true;
  assert.match(B.videoForm(o), /value="url" checked/);
  assert.doesNotMatch(B.videoForm(o), /type="file"|bd-yl|YouTube 좋아요/);
  o.y[0].u='https://youtu.be/abcdefghijk';
  const select=value=>B.input(o,{value,getAttribute:k=>k==='data-f'?'source':null});
  select('file');
  assert.match(B.videoForm(o),/type="file"/);
  assert.doesNotMatch(B.videoForm(o),/bd-yu/);
  const file={type:'video/mp4',size:100,name:'one.mp4'};
  B.input(o,{files:[file],getAttribute:k=>k==='data-f'?'clip':null});
  assert.equal(B.activeMedia(o).file,file);
  assert.equal(c.bdPack(B,B.activeMedia(o)).y,undefined);
  select('url');
  assert.equal(B.activeMedia(o).file,null);
  assert.equal(c.bdPack(B,B.activeMedia(o)).y[0][0],'abcdefghijk');
  select('file');
  assert.match(B.videoForm(o),/one.mp4/);
  const edit={...c.bdBlank(B,null),clip:'existing'};
  assert.match(B.videoForm(edit),/value="file" checked/);
  edit.source='url';
  assert.equal(B.activeMedia(edit).removeClip,true);
  edit.source='file';
  assert.equal(B.activeMedia(edit).clip,'existing');
});

test('시즌 2 조합 상세는 기존 영상 하나를 공유하고 설명 토글은 목록을 교체하지 않는다', () => {
  let onClick;
  const box = { addEventListener(type,fn) { if (type==='click') onClick=fn; } };
  const c=load({CM_API:'https://example.test', $:id=>id==='cp-box'?box:null});
  const B=c.CUSTOMPARTY;
  const p={kind:'g',season:2,ti:'조합 제목',ds:'긴 설명'.repeat(60),m:[],y:[]};
  const html=c.bdPostHtml(B,{p,r:{it:{i:'sample',clip:'test',t:1},u:'other'}},0,[],{});
  assert.equal((html.match(/<video /g)||[]).length,1);
  assert.match(html,/<dialog[^>]*조합 상세[\s\S]+<video [\s\S]+class="cp-open"[\s\S]+data-act="vote"[\s\S]+<\/dialog>/);
  assert.doesNotMatch(html,/data-v="down"/);
  c.bdList=()=>assert.fail('설명 토글은 플레이어가 있는 목록을 다시 그리면 안 됨');
  let clamped=true, expanded;
  const btn={
    closest:()=>btn,
    getAttribute:n=>({'data-act':'mo','data-i':'sample'})[n],
    setAttribute(n,v){if(n==='aria-expanded') expanded=v;},
    previousElementSibling:{classList:{toggle(n,v){if(n==='clamp') clamped=v;}}}
  };
  for (const show of [true,false]) {
    onClick({target:btn});
    assert.equal(clamped,!show);
    assert.equal(B.S.more.sample,show);
    assert.equal(expanded,String(show));
    assert.equal(btn.textContent,show?'접기':'더 보기');
  }
});
