// 유틸리티 게시판(boards/board-kit.js · play.js · pinkpus.js) 시험 — 화면 없이 해당 코드만 실행해요.
// 사용자 요청: 연주 게시판(기타 건반·프렛 모드 / 피아노 / 드럼, 분류별 보기, 영상 링크)과 핑크퍼스(최대 4인 파티 + 파밍 루트) 게시판. 파티 구성 게시판과 같은 코멘트 규칙(COM-*)을 따르는지도 확인.
// 게임 배치는 사용자가 올린 영상·스크린샷에서 확인한 값이에요: 기타 건반 3줄×12칸(고음 1~= · 중음 Q~] · 저음 A~Enter, E→D#), 피아노 3줄×7음(Q~U · A~J · Z~M).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
const SRC = ['media/helpers.js', 'boards/board-kit.js', 'boards/play.js', 'boards/pinkpus.js'].map(read).join('\n');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
const plain = x => JSON.parse(JSON.stringify(x));
function el() { const e = { value: '', textContent: '', innerHTML: '', className: '', hidden: false, disabled: false, children: [], classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, setAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {} }; return e; }
function load(over = {}) {
  const els = {}, calls = [];
  const ctx = {
    window: {}, JSON, Object, Math, Array, Date, Promise, TextEncoder, console, setTimeout, clearTimeout, Number, String, parseInt, isFinite,
    esc, store: [{ id: 'p01', name: '감정사' }, { id: 'p02', name: '사키리' }], CAT: { byId: { p01: {}, p02: {} } },
    ptCh: id => ({ p01: 1, p02: 1 })[id] || null, ptNm: id => id, ptAv: () => '<span class="pt-av"></span>',
    cmEnc8: t => new TextEncoder().encode(t), cmNick: u => 'nick-' + u, cmTime: () => 't', vtIc: () => '', cmOpen: async () => null, cmValid: () => true, cmFlash() {}, cmStart() {},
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
  let o = base(); o.sg = '곡 – 가수'; o.tn = '디스토션'; o.ky = 'C'; o.bp = '120'; o.cd = ' 3e056cd4-4779 db8e7d4e6fa6aa8add2d '; o.sq = 'e4  g#4+b4 - | a3';
  o.y[0].u = 'https://youtu.be/dQw4w9WgXcQ'; o.y[0].l = '내 연주'; o.y[1].u = '   ';
  assert.equal(B.check(o), '');
  let x = c.bdPack(B, o);
  assert.deepEqual(plain(x), { v: 1, ti: '테스트 곡', ds: '', y: [['dQw4w9WgXcQ', '내 연주']], sg: '곡 – 가수', tn: '디스토션', ky: 'C', bp: 120, cd: '3E056CD44779DB8E7D4E6FA6AA8ADD2D', sq: 'E4 G#4+B4 - | A3' }, '기타 건반은 ia·md 를 저장하지 않음');
  let p = c.bdParse(B, JSON.stringify(x));
  assert.equal(p.ia, 'g'); assert.equal(p.md, 'k'); assert.equal(p.bp, 120); assert.equal(p.cd, '3E056CD44779DB8E7D4E6FA6AA8ADD2D'); assert.equal(c.plJoin(p.st), 'E4 G#4+B4 - | A3');
  const back = c.bdBlank(B, p); back.id = 'x'; assert.equal(JSON.stringify(c.bdPack(B, back)), JSON.stringify(x), '수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다');
  o = base(); o.ia = 'g'; o.md = 'f'; o.tn = '클린'; o.sq = '1d 4u 5d | 2'; x = c.bdPack(B, o); assert.equal(x.md, 'f'); assert.equal(x.ia, undefined); p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.md, 'f');
  o = base(); o.ia = 'p'; o.md = 'f'; o.tn = '무시됨'; o.sq = 'M1 M3+M5 H1#'; x = c.bdPack(B, o); assert.equal(x.ia, 'p'); assert.equal(x.md, undefined, '피아노는 연주 방식이 없음'); assert.equal(x.tn, undefined, '음색은 기타만');
  p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.ia, 'p'); assert.equal(c.plJoin(p.st), 'M1 M3+M5 H1#');
  o = base(); o.ia = 'd'; o.sq = '킥 스네어 킥+하이햇'; x = c.bdPack(B, o); assert.equal(x.ia, 'd'); p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.ia, 'd');
});

test('연주 글: 규칙에 어긋나는 저장본은 통째로 거부한다', () => {
  const c = load(), B = c.PLAY, good = { v: 1, ti: 't', ds: '', sq: 'E4' };
  assert.ok(parseTxt(c, B, good), '최소 글은 통과'); assert.ok(parseTxt(c, B, { ...good, ia: 'p', sq: 'M1' })); assert.ok(parseTxt(c, B, { ...good, md: 'f', sq: '1d' }));
  const bad = [{ ia: 'x' }, { ia: 'p' }, { ia: 'g', md: 'z' }, { ia: 'p', md: 'f', sq: 'M1' }, { sq: '' }, { sq: 5 }, { sq: '- -' }, { sq: 'E2' }, { sq: 'E4+E4' }, { sq: 'E4 '.repeat(500) }, { bp: 10 }, { bp: 300 }, { bp: 1.5 },
    { sg: 'x'.repeat(41) }, { tn: 'x'.repeat(11) }, { ky: 'x'.repeat(9) }, { cd: 'abc' }, { cd: '3e056cd44779db8e7d4e6fa6aa8add2d' }, { cd: 'G'.repeat(32) }, { cd: 5 },
    { y: 'abc' }, { y: [['short', 'x']] }, { y: [['dQw4w9WgXcQ'], 5] }, { y: [['dQw4w9WgXcQ', ''], ['aaaaaaaaaaa', ''], ['bbbbbbbbbbb', '']] }];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
  assert.equal(c.bdParse(B, 'not json'), null); assert.equal(c.bdParse(B, null), null); assert.equal(c.bdParse(B, '[1]'), null); assert.equal(c.bdParse(B, '"x"'), null);
});

test('연주 글: 입력 확인 — BPM·악보 코드·악보 오류·빈 악보', () => {
  const c = load(), B = c.PLAY, mk = () => { const o = c.bdBlank(B, null); o.sq = 'E4 G4'; return o; };
  assert.equal(B.check(mk()), '');
  const a = mk(); a.bp = '30'; assert.match(B.check(a), /BPM/); a.bp = 'abc'; assert.match(B.check(a), /BPM/); a.bp = '240'; assert.equal(B.check(a), '');
  a.cd = 'xyz'; assert.match(B.check(a), /32자리/); a.cd = '3E056CD44779DB8E7D4E6FA6AA8ADD2D'; assert.equal(B.check(a), '');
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
  const pi = { ...base, ia: 'p', md: 'k', cd: '3E056CD44779DB8E7D4E6FA6AA8ADD2D', st: plain(c.plSeq('p', 'M1 H3#+L7b')).steps };
  html = B.body(pi) + B.badge(pi); assert.match(html, /pf-pd rH"><b>♯3<\/b><i>E<\/i>/, '고음 줄: 위 점 + 올림표 + 키 E'); assert.match(html, /pf-pd rL"><b>♭7<\/b><i>M<\/i>/); assert.match(html, /data-act="copy" data-t="3E056CD44779DB8E7D4E6FA6AA8ADD2D"/); assert.match(html, /피아노/); assert.doesNotMatch(html, /프렛 모드|건반 모드/);
  const dr = { ...base, ia: 'd', md: 'k', st: plain(c.plSeq('d', '킥 ' + 'a<b' + '+하이햇')).steps };
  html = B.body(dr); assert.ok(!html.includes('<b>a<b'), '드럼 자유 입력도 이스케이프'); assert.match(html, /하이햇/);
});

test('연주 분류별 보기: 전체·기타·피아노·드럼·영상 있음 필터', () => {
  const c = load(), B = c.PLAY, mk = ia => ({ ia, y: [] });
  assert.deepEqual(plain(B.flt.map(f => f.t)), ['전체', '기타', '피아노', '드럼', '영상 있음']); assert.equal(B.fltLabel, '분류별 보기');
  const by = k => B.flt.find(f => f.k === k).f;
  assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('g')), [true, false, false]); assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('p')), [false, true, false]); assert.deepEqual([mk('g'), mk('p'), mk('d')].map(by('d')), [false, false, true]);
  assert.equal(by('vid')({ y: [['a']] }), true); assert.equal(by('vid')({ y: [] }), false);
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
});

test('용량: 글자·악보를 가득 채워도 UTF-8 2900바이트 안에 들어오는지 미리 알려 준다(넘으면 meter 가 over)', () => {
  const c = load(), B = c.PLAY, o = c.bdBlank(B, null);
  o.ti = '가'.repeat(40); o.ds = '나'.repeat(600); o.sq = Array(200).fill('E4+G#4').join(' ');
  assert.ok(c.bdSize(B, o) > 2900, '한글 가득+긴 악보는 한도 초과로 계산돼야 함: ' + c.bdSize(B, o));
  const small = c.bdBlank(B, null); small.ti = '곡'; small.sq = Array(100).fill('E4').join(' ');
  assert.ok(c.bdSize(B, small) < 2900, '짧은 악보는 여유 있게 들어감: ' + c.bdSize(B, small));
});

test('글 목록 HTML: 내 글에만 수정·삭제, 추천 10번 이상 비추천이면 가려진 상태, 링크는 #게시판-글번호', () => {
  const c = load(), B = c.PLAY, p = { ti: 't', ds: '', sg: '', tn: '', ky: '', bp: 0, cd: '', ia: 'g', md: 'k', st: plain(c.plSeq('gk', 'E4 G#4')).steps, y: [] };
  const mk = (u, extra = {}) => ({ r: { u, it: { i: 'abc123', k: 'play', t: 1, ...extra } }, p });
  const mine = c.bdPostHtml(B, mk('me'), 0, [], {}), other = c.bdPostHtml(B, mk('you'), 0, [], {});
  assert.match(mine, /data-act="edit"/); assert.match(mine, /data-act="del"/); assert.doesNotMatch(other, /data-act="edit"|data-act="del"/);
  assert.match(other, /href="#play-abc123"/);
  assert.match(other, /data-act="vote"[^>]*aria-disabled="true"|data-act="vote"/); assert.match(mine, /data-why="mine"[^>]*aria-disabled="true"/, '내 글에는 투표 불가');
  const jailed = c.bdPostHtml(B, mk('you', { dn: new Array(10).fill('x') }), 0, [], {}); assert.match(jailed, /pt-jailed/); assert.doesNotMatch(jailed, /pf-cs/, '가려진 글은 본문을 그리지 않음');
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
