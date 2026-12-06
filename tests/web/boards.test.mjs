// 유틸리티 게시판(boards/board-kit.js · guitar.js · pinkpus.js) 시험 — 화면 없이 해당 코드만 실행해요.
// 사용자 요청: 기타 연주(파워코드·탭·영상 링크) 게시판과 핑크퍼스(파밍 루트) 게시판. 파티 구성 게시판과 같은 코멘트 규칙(COM-*)을 따르는지도 확인.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
const SRC = ['media/helpers.js', 'boards/board-kit.js', 'boards/guitar.js', 'boards/pinkpus.js'].map(read).join('\n');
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

test('파워코드 프렛: 표준 튜닝·드롭 D·루트 줄 4/5/6 에서 실제 기타 운지와 같다', () => {
  const c = load(), P = (tn, r, s, n = 3) => plain(c.gtPower(tn, { r, s, n }));
  assert.deepEqual(P('std', 4, 6), [0, 2, 2, -1, -1, -1], 'E5');
  assert.deepEqual(P('std', 7, 6), [3, 5, 5, -1, -1, -1], 'G5 (6번줄)');
  assert.deepEqual(P('std', 9, 5), [-1, 0, 2, 2, -1, -1], 'A5');
  assert.deepEqual(P('std', 7, 5), [-1, 10, 12, 12, -1, -1], 'G5 (5번줄, 12프렛 쪽으로 올라감)');
  assert.deepEqual(P('std', 2, 4), [-1, -1, 0, 2, 3, -1], 'D5 (4번줄, G-B 줄 간격 보정)');
  assert.deepEqual(P('std', 4, 6, 2), [0, 2, -1, -1, -1, -1], '2음');
  assert.deepEqual(P('dropd', 2, 6), [0, 0, 0, -1, -1, -1], '드롭 D: D5 는 한 프렛 바레');
  assert.deepEqual(P('dropd', 4, 6), [2, 2, 2, -1, -1, -1], '드롭 D: E5');
  for (let tn of ['std', 'dropd', 'halfdn', 'dstd', 'dropc']) for (let r = 0; r < 12; r++) for (const s of [6, 5, 4]) for (const n of [2, 3]) {
    const f = P(tn, r, s, n); assert.ok(f.every(v => v >= -1 && v <= 24), `${tn} r${r} s${s} n${n}: ${f}`);
    assert.equal(f.filter(v => v >= 0).length, n, '치는 줄 수');
  }
});

test('유튜브 링크: 주소 형식·ID 만 받고 그 밖(스크립트 주소·짧은 글자)은 거부한다', () => {
  const c = load(), ok = 'dQw4w9WgXcQ';
  for (const u of ['https://youtu.be/' + ok, 'https://www.youtube.com/watch?v=' + ok, 'https://www.youtube.com/watch?feature=x&v=' + ok, 'https://youtube.com/shorts/' + ok, 'https://www.youtube.com/embed/' + ok, ok, '  https://youtu.be/' + ok + '?t=3 '])
    assert.equal(c.bdYid(u), ok, u);
  for (const u of ['', 'javascript:alert(1)', 'https://example.com/watch?v=' + ok, 'abc', 'https://youtu.be/short', null, undefined])
    assert.equal(c.bdYid(u), '', String(u));
});

test('기타 글: 저장 JSON 은 기본값을 빼 작고, 다시 읽으면 같은 코드가 된다', () => {
  const c = load(), B = c.GUITAR;
  const o = c.bdBlank(B, null); o.ti = ' 테스트 곡 '; o.sg = '곡 – 가수'; o.tn = 'dropd'; o.bp = '120'; o.cp = 2;
  o.c.push({ k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }, { k: 'p', r: 1, s: 5, n: 2, b: 2, m: 1, t: '인트로' }, { k: 'f', f: ['x', '3', '5', '5', '', 'X'], nm: 'Em', b: 4, m: 0, t: '' });
  o.y[0].u = 'https://youtu.be/dQw4w9WgXcQ'; o.y[0].l = '내 연주'; o.y[1].u = '   ';
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o), txt = JSON.stringify(x);
  assert.equal(txt.includes('"b":4'), false, 'b 기본값(4) 은 저장 안 함'); assert.ok(!txt.includes('"n":3') && !txt.includes('"s":6'));
  assert.deepEqual(plain(x.c[0]), { r: 4 }); assert.deepEqual(plain(x.c[1]), { r: 1, s: 5, n: 2, b: 2, m: 1, t: '인트로' }); assert.deepEqual(plain(x.c[2]), { f: [-1, 3, 5, 5, -1, -1], nm: 'Em' });
  assert.deepEqual(plain(x.y), [['dQw4w9WgXcQ', '내 연주']]);
  const p = c.bdParse(B, txt);
  assert.equal(p.ti, '테스트 곡'); assert.equal(p.tn, 'dropd'); assert.equal(p.bp, 120); assert.equal(p.cp, 2);
  assert.deepEqual(plain(p.c.map(v => v.k)), ['p', 'p', 'f']); assert.deepEqual(plain(p.c[2].f), [-1, 3, 5, 5, -1, -1]); assert.equal(p.c[1].t, '인트로');
  assert.deepEqual(plain(p.y), [['dQw4w9WgXcQ', '내 연주']]);
  // 수정: 읽어 온 글 → 입력 상태 → 다시 저장해도 같다
  const back = c.bdBlank(B, p); back.id = 'x'; assert.equal(JSON.stringify(c.bdPack(B, back)), txt);
});

test('기타 글: 규칙에 어긋나는 저장본은 통째로 거부한다(화면 코드가 깨진 데이터를 만나지 않게)', () => {
  const c = load(), B = c.GUITAR, good = { v: 1, ti: 't', ds: '', c: [{ r: 4 }] };
  assert.ok(parseTxt(c, B, good), '최소 글은 통과');
  const bad = [{ v: 2 }, { ti: 5 }, { ds: null }, { c: [] }, { c: 'x' }, { c: new Array(65).fill({ r: 0 }) }, { c: [{ r: 12 }] }, { c: [{ r: -1 }] }, { c: [{ r: 1.5 }] }, { c: [{ r: 0, s: 3 }] }, { c: [{ r: 0, n: 4 }] }, { c: [{ r: 0, b: 9 }] }, { c: [{ r: 0, m: 2 }] }, { c: [{ r: 0, t: 'x'.repeat(11) }] },
    { c: [{ f: [-1, -1, -1, -1, -1, -1] }] }, { c: [{ f: [0, 0, 0] }] }, { c: [{ f: [0, 0, 0, 0, 0, 25] }] }, { c: [{ f: [0, 0, 0, 0, 0, '3'] }] }, { c: [null] }, { c: [[]] },
    { tn: 'nope' }, { tn: '__proto__' }, { tn: 'constructor' }, { bp: 10 }, { bp: 300 }, { cp: 10 }, { sg: 'x'.repeat(41) },
    { y: 'abc' }, { y: [['short', 'x']] }, { y: [['dQw4w9WgXcQ'], 5] }, { y: [['dQw4w9WgXcQ', ''], ['aaaaaaaaaaa', ''], ['bbbbbbbbbbb', '']] }];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
  assert.equal(c.bdParse(B, 'not json'), null); assert.equal(c.bdParse(B, null), null); assert.equal(c.bdParse(B, '[1]'), null); assert.equal(c.bdParse(B, '"x"'), null);
});

test('기타 글: 입력 확인 — BPM·프렛·코드 수·치는 줄', () => {
  const c = load(), B = c.GUITAR, mk = () => { const o = c.bdBlank(B, null); o.c.push({ k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }); return o; };
  assert.equal(B.check(mk()), '');
  const a = mk(); a.bp = '30'; assert.match(B.check(a), /BPM/); a.bp = 'abc'; assert.match(B.check(a), /BPM/); a.bp = '240'; assert.equal(B.check(a), '');
  assert.match(B.check(c.bdBlank(B, null)), /코드를 한 개 이상/);
  const f = mk(); f.c.push({ k: 'f', f: ['x', 'x', 'x', 'x', 'x', 'x'], nm: '', b: 4, m: 0, t: '' }); assert.match(B.check(f), /코드 2/, '치는 줄이 없는 직접 입력');
  f.c[1].f = ['0', 'y', '', '', '', '']; assert.match(B.check(f), /코드 2/, '숫자가 아닌 프렛');
  f.c[1].f = ['0', '25', '', '', '', '']; assert.match(B.check(f), /코드 2/, '24 초과');
  f.c[1].f = ['0', '24', '', '', '', '']; assert.equal(B.check(f), '');
  const m = mk(); while (m.c.length < 65) m.c.push(m.c[0]); assert.match(B.check(m), /최대 64/);
});

test('파워코드 빠른 입력: E5·F#5·Bb5·소문자·쉼표·| 를 읽고, 파워코드가 아닌 글자는 알려 준다', () => {
  const c = load(), r = plain(c.gtBulk('E5 G5, A5 | C5  f#5 Bb5 e b5 ab5', 6));
  assert.deepEqual(r.ok.map(x => x.r), [4, 7, 9, 0, 6, 10, 4, 11, 8]); assert.equal(r.bad.length, 0); assert.ok(r.ok.every(x => x.s === 6 && x.n === 3 && x.b === 4));
  assert.deepEqual(plain(c.gtBulk('E5 Em Cmaj7 H5 5', 5)).bad, ['Em', 'Cmaj7', 'H5', '5']);
  assert.deepEqual(plain(c.gtBulk('', 6)), { ok: [], bad: [] });
  assert.equal(c.gtBulk('E5', 5).ok[0].s, 5, '기본 줄 지정');
});

test('기타 글: 화면 표시는 글자를 이스케이프하고 탭·진행·영상 버튼을 만든다', () => {
  const c = load(), B = c.GUITAR, evil = '<img src=x onerror=alert(1)>';
  const p = { ti: evil, ds: '', sg: evil, tn: 'std', bp: 0, cp: 0, c: [{ k: 'f', f: [-1, 0, 2, 2, 1, 0], nm: evil.slice(0, 8), b: 4, m: 1, t: '<b>' }, { k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }], y: [['dQw4w9WgXcQ', evil]] };
  const html = B.body(p) + c.bdVids(p) + B.badge(p);
  assert.ok(!html.includes('<img'), '이스케이프되지 않은 <img> 가 없어야 함'); assert.ok(html.includes('&#60;img src=x'), '글자 그대로(이스케이프) 보임'); assert.ok(html.includes('&#60;b&#62;'), '구간 이름의 <b> 도 글자로');
  assert.match(html, /data-id="dQw4w9WgXcQ"/); assert.match(html, /href="https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ"/); assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /E5/); assert.match(html, /P\.M\./); assert.match(html, /gt-tab/); assert.match(html, /6번줄 개방/, '탭 읽어 주기 문구에 개방현');
});

test('핑크퍼스 글: 저장·복원·입력 확인', () => {
  const c = load(), B = c.PINKPUS, o = c.bdBlank(B, null);
  assert.match(B.check(o), /한 단계 이상/);
  o.ti = '8분 컷'; o.mn = '8'; o.fz = '12,000'; o.pc = '300'; o.es = '옥상'; o.cn = '순찰 주의\n두 번째 줄'; o.ch = ['p01', '', 'p02', ''];
  o.st = [{ p: '입구', m: '왼쪽 금고' }, { p: ' 로비 ', m: '' }, { p: '', m: '' }];
  assert.equal(B.check(o), '');
  const x = c.bdPack(B, o); assert.deepEqual(plain(x.st), [['입구', '왼쪽 금고'], ['로비']]); assert.equal(x.fz, 12000); assert.deepEqual(plain(x.ch), ['p01', 'p02']);
  const p = c.bdParse(B, JSON.stringify(x)); assert.equal(p.mn, 8); assert.equal(p.pc, 300); assert.deepEqual(plain(p.st), [['입구', '왼쪽 금고'], ['로비', '']]); assert.equal(p.cn, '순찰 주의\n두 번째 줄');
  assert.equal(c.ppRate(p), 1500);
  const html = B.body(p) + B.badge(p); assert.match(html, /분당 약 <b>1,500<\/b>/); assert.match(html, /폰즈 12,000/); assert.match(html, /발바닥 코인 300/); assert.match(html, /pp-stl/);
  // 입력 확인
  for (const [k, v] of [['mn', '0'], ['mn', '181'], ['mn', 'abc'], ['fz', '-5'], ['fz', '1000000000'], ['pc', '1.5']]) { const t = { ...o, [k]: v }; assert.notEqual(B.check(t), '', k + '=' + v); }
  assert.match(B.check({ ...o, st: [{ p: '', m: '메모만' }] }), /장소가 없는/);
  assert.match(B.check({ ...o, ch: ['zzz', '', '', ''] }), /고를 수 없는 캐릭터/); assert.match(B.check({ ...o, ch: ['p01', 'p01', '', ''] }), /두 번/);
  assert.equal(B.check({ ...o, mn: '', fz: '', pc: '' }), '', '수치는 모두 비워도 됨');
});

test('핑크퍼스 글: 규칙에 어긋나는 저장본은 거부한다', () => {
  const c = load(), B = c.PINKPUS, good = { v: 1, ti: 't', ds: '', st: [['a']] };
  assert.ok(parseTxt(c, B, good));
  const bad = [{ st: [] }, { st: 'x' }, { st: new Array(11).fill(['a']) }, { st: [['']] }, { st: [['x'.repeat(17)]] }, { st: [['a', 'x'.repeat(41)]] }, { st: [[1]] }, { mn: 181 }, { mn: -1 }, { fz: 1e9 }, { pc: 1e7 }, { fz: 1.5 }, { ch: ['a', 'b', 'c', 'd', 'e'] }, { ch: ['a b'] }, { ch: [5] }, { es: 'x'.repeat(41) }, { cn: 'x'.repeat(201) }];
  for (const b of bad) assert.equal(parseTxt(c, B, { ...good, ...b }), null, JSON.stringify(b).slice(0, 60));
});

test('용량: 글자·코드를 가득 채워도 UTF-8 2900바이트 안에 들어오는지 미리 알려 준다(넘으면 meter 가 over)', () => {
  const c = load(), B = c.GUITAR, o = c.bdBlank(B, null);
  o.ti = '가'.repeat(40); o.ds = '나'.repeat(600);
  for (let i = 0; i < 64; i++) o.c.push({ k: 'f', f: ['0', '2', '2', '1', '0', '0'], nm: 'Em7', b: 2, m: 1, t: '구간' });
  assert.ok(c.bdSize(B, o) > 2900, '한글 가득+직접 입력 64개는 한도 초과로 계산돼야 함: ' + c.bdSize(B, o));
  const small = c.bdBlank(B, null); small.ti = '곡'; for (let i = 0; i < 64; i++) small.c.push({ k: 'p', r: i % 12, s: 6, n: 3, b: 4, m: 0, t: '' });
  assert.ok(c.bdSize(B, small) < 2900, '파워코드 64개는 여유 있게 들어감: ' + c.bdSize(B, small));
});

test('글 목록 HTML: 내 글에만 수정·삭제, 추천 10번 이상 비추천이면 가려진 상태, 링크는 #게시판-글번호', () => {
  const c = load(), B = c.GUITAR, p = { ti: 't', ds: '', sg: '', tn: 'std', bp: 0, cp: 0, c: [{ k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }], y: [] };
  const mk = (u, extra = {}) => ({ r: { u, it: { i: 'abc123', k: 'guitar', t: 1, ...extra } }, p });
  const mine = c.bdPostHtml(B, mk('me'), 0, [], {}), other = c.bdPostHtml(B, mk('you'), 0, [], {});
  assert.match(mine, /data-act="edit"/); assert.match(mine, /data-act="del"/); assert.doesNotMatch(other, /data-act="edit"|data-act="del"/);
  assert.match(other, /href="#guitar-abc123"/);
  assert.match(other, /data-act="vote"[^>]*aria-disabled="true"|data-act="vote"/); assert.match(mine, /data-why="mine"[^>]*aria-disabled="true"/, '내 글에는 투표 불가');
  const jailed = c.bdPostHtml(B, mk('you', { dn: new Array(10).fill('x') }), 0, [], {}); assert.match(jailed, /pt-jailed/); assert.doesNotMatch(jailed, /gt-cs/, '가려진 글은 본문을 그리지 않음');
});

test('저장: 새 글은 같은 작업 번호 키로 올리고, 저장 불확실이면 같은 내용으로 다시 눌러도 같은 키를 쓴다(COM-13)', async () => {
  const keys = [], adds = [];
  let fail = true;
  const c = load({
    cmTryOp: async (key, text, cid) => { keys.push(key); return { id: 'w1', v: 'vv', d: 'dd' }; }, cmTryDone() {}, cmSeal: async () => ({ v: 'v2', d: 'd2' }),
    cmAdd: async (cid, item) => { adds.push([cid, item]); if (fail) throw { code: 'timeout' }; }, cmReplace: async () => {}, ghSync() {}, bdList: undefined,
  });
  const B = c.GUITAR, o = c.bdBlank(B, null); o.ti = '곡명'; o.c.push({ k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }); B.S.comp = o;
  const btn = { disabled: false };
  c.bdSubmit(B, btn); await new Promise(r => setTimeout(r, 20));
  assert.equal(btn.disabled, false, '실패 뒤 버튼이 다시 켜짐'); assert.match(c.els['gt-msg'].textContent, /저장됐는지 확인하지 못했어요/);
  c.CM.last = 0; fail = false; c.bdSubmit(B, btn); await new Promise(r => setTimeout(r, 20));
  assert.equal(keys.length, 2); assert.equal(keys[0], keys[1], '같은 내용이면 같은 작업 키'); assert.match(keys[0], /^b\|guitar\|/);
  assert.equal(adds[1][0], 'guitar'); assert.equal(adds[1][1].i, 'w1'); assert.equal(adds[1][1].k, 'guitar'); assert.equal(B.S.comp, null, '성공하면 폼 닫힘');
});

test('저장: 잘못된 영상 링크·중복 영상·용량 초과는 서버에 보내기 전에 막는다', async () => {
  let sent = 0;
  const c = load({ cmTryOp: async () => { sent++; return { id: 'w', v: 'v', d: 'd' }; }, cmTryDone() {}, cmAdd: async () => {}, bdList: undefined });
  const B = c.GUITAR, mk = () => { const o = c.bdBlank(B, null); o.ti = '곡명'; o.c.push({ k: 'p', r: 4, s: 6, n: 3, b: 4, m: 0, t: '' }); B.S.comp = o; return o; }, btn = { disabled: false };
  let o = mk(); o.y[0].u = 'https://example.com/x'; c.bdSubmit(B, btn); assert.match(c.els['gt-msg'].textContent, /YouTube 주소가 아니에요/);
  o = mk(); o.y[0].u = 'dQw4w9WgXcQ'; o.y[1].u = 'https://youtu.be/dQw4w9WgXcQ'; c.bdSubmit(B, btn); assert.match(c.els['gt-msg'].textContent, /같은 영상/);
  o = mk(); o.ti = 'a'; c.bdSubmit(B, btn); assert.match(c.els['gt-msg'].textContent, /제목/);
  o = mk(); o.ds = '가'.repeat(600); o.ti = '가'.repeat(40); for (let i = 0; i < 40; i++) o.c.push({ k: 'f', f: ['0', '2', '2', '1', '0', '0'], nm: 'Em7', b: 2, m: 1, t: '구간' }); c.bdSubmit(B, btn); assert.match(c.els['gt-msg'].textContent, /너무 길어요/);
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
  const c = load(); c.GUITAR.S.fdone = 'x'; c.PINKPUS.S.focus = 'old';
  c.bdFocus('guitar', 'abc'); assert.equal(c.GUITAR.S.focus, 'abc'); assert.equal(c.PINKPUS.S.focus, ''); assert.equal(c.GUITAR.S.fdone, 'x', '같은 링크에서 다시 그릴 때는 이미 이동한 글을 또 흔들지 않음');
  c.bdFocus('pinkpus', ''); assert.equal(c.GUITAR.S.focus, ''); assert.equal(c.GUITAR.S.fdone, '', '글 번호가 없으면 이동 기록 초기화');
});
