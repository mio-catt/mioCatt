// 코멘트 클라이언트(comments/core.js + relay-backend.js)의 상태 처리 시험 — 화면 없이 해당 코드만 꺼내 실행해요.
// 이슈 §2.3: COM-02(늦은 응답·잘못된 본문), COM-03(아티팩트 동시 쓰기·용량), COM-10(연결 재선택), COM-12(요청 마감·게시판별 쓰기 줄), COM-13(같은 작업 번호 재사용)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../../apps/web/src/features/comments/' + f, import.meta.url), 'utf8');
const SRC = read('core.js') + '\n' + read('relay-backend.js');
const plain = x => JSON.parse(JSON.stringify(x));
const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
const item = (i, k, extra = {}) => ({ i, k, t: 1, v: 'v', d: 'd', u: 'uu', ...extra });
function defer() { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; }

function load(fetchImpl, over = {}) {
  const ls = { data: {}, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } };
  const ctx = {
    window: { crypto: webcrypto, AbortController }, crypto: webcrypto, AbortController, localStorage: ls, JSON, Object, Math, Array, Date, Promise, Uint8Array, TextEncoder, TextDecoder, btoa, atob, setTimeout, clearTimeout, console,
    isStaticMode: false, fetch: fetchImpl || (async () => resp(200, { items: [] })), $: () => null,
    cmList() { ctx.lists++; }, ptList() {}, ptSumRefresh() {}, ptOnId() {}, bdOnId() {}, bdAllList() {}, lists: 0, ...over,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx;
}

test('COM-02: 다른 캐릭터로 옮긴 뒤 늦게 도착한 이전 캐릭터 응답은 화면 목록을 바꾸지 못한다(받아 둔 캐시에는 남음)', async () => {
  const a = defer();
  const c = load(url => url.endsWith('/c/A') ? a.p : Promise.resolve(resp(200, { items: [item('b1', 'B')] })));
  c.CM.cur = 'A'; const pa = new Promise(r => c.ghLoad('A', false, r));
  c.CM.cur = 'B'; await new Promise(r => c.ghLoad('B', false, r));
  assert.deepEqual(plain(Object.keys(c.CM.docs)), ['uu']); assert.equal(c.CM.docs.uu[0].k, 'B');
  a.res(resp(200, { items: [item('a1', 'A')] })); await pa;
  assert.equal(c.CM.docs.uu[0].k, 'B', '화면은 B 그대로');
  assert.equal(c.CM.cache.A[0].i, 'a1', 'A 의 캐시는 받아 둠');
});

test('COM-02: 저장 완료 전에 시작한 낡은 조회가 저장 뒤에 도착해도 저장 결과를 되돌리지 않는다', async () => {
  const slowRead = defer();
  let n = 0;
  const c = load((url, o) => (o.method === 'GET' && n++ === 0) ? slowRead.p : Promise.resolve(resp(200, { items: [item('new', 'A')] })));
  c.CM.cur = 'A'; c.CM.be = 'gh'; c.CM.okey = 'k'.repeat(32);
  const read = new Promise(r => c.ghLoad('A', true, r));          // 먼저 시작한 조회(느림)
  await c.cmAdd('A', { i: 'new', v: 'v', d: 'd' });              // 그 사이 저장이 끝남
  assert.equal(c.CM.cache.A[0].i, 'new');
  slowRead.res(resp(200, { items: [] })); await read;             // 낡은 응답(빈 목록)이 뒤늦게 도착
  assert.equal(c.CM.cache.A.length, 1, '빈 목록으로 되돌아가지 않음');
});

test('COM-02: 더 새로운 조회가 이미 반영됐다면 먼저 시작한 조회의 응답은 버린다', async () => {
  const first = defer(); let n = 0;
  const c = load(() => n++ === 0 ? first.p : Promise.resolve(resp(200, { items: [item('x2', 'A')] })));
  c.CM.cur = 'A';
  const p1 = new Promise(r => c.ghLoad('A', true, r)); await new Promise(r => c.ghLoad('A', true, r));
  first.res(resp(200, { items: [item('x1', 'A')] })); await p1;
  assert.equal(c.CM.cache.A[0].i, 'x2');
});

test('COM-02: 200 응답이어도 본문이 약속과 다르면 마지막 정상 목록을 지키고, 성공하면 오류 상태가 풀린다', async () => {
  let body = { items: [item('ok', 'A')] };
  const c = load(async () => resp(200, body));
  c.CM.cur = 'A'; await new Promise(r => c.ghLoad('A', false, r)); assert.equal(c.CM.cache.A.length, 1);
  for (const bad of ['', 'not json', '[]', '{}', '{"items":"x"}', 'null']) {
    body = bad; const ok = await new Promise(r => c.ghLoad('A', false, r));
    assert.equal(ok, false, JSON.stringify(bad)); assert.equal(c.CM.cache.A.length, 1, '정상 목록 보존'); assert.equal(c.CM.failed, false, '받아 둔 목록이 있으면 실패 화면으로 바꾸지 않음');
  }
  const c2 = load(async () => resp(200, '{}')); c2.CM.cur = 'Z';
  await new Promise(r => c2.ghLoad('Z', false, r)); assert.equal(c2.CM.failed, true, '처음부터 못 받았으면 실패 표시');
  c2.fetch = async () => resp(200, { items: [] }); // (ctx.fetch 교체)
  await new Promise(r => c2.ghLoad('Z', false, r)); assert.equal(c2.CM.failed, false, '이후 성공하면 오류 상태 해제');
});

test('COM-12: 요청이 응답하지 않으면 마감 뒤 timeout 으로 끝난다', async () => {
  const c = load((url, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))));
  c.GH_MS = 30;
  await assert.rejects(() => c.ghCall('GET', '/c/A'), e => e.code === 'timeout');
  const c2 = load(async () => { throw new TypeError('network'); });
  await assert.rejects(() => c2.ghCall('GET', '/c/A'), e => e.code === 'net');
  const c3 = load(async () => resp(429, { error: 'too_fast' }));
  await assert.rejects(() => c3.ghCall('POST', '/c/A', { a: 1 }), e => e.code === 'http' && e.status === 429 && e.err === 'too_fast');
});

test('COM-12: 한 게시판의 응답 없는 저장이 다른 게시판의 저장을 막지 않고, 실패한 저장 뒤에도 다음 저장이 이어진다', async () => {
  const hang = defer(); let aPosts = 0;
  const c = load((url, o) => url.endsWith('/c/A') ? (o.method === 'POST' && aPosts++ === 0 ? hang.p : Promise.resolve(resp(200, { items: [item('a2', 'A')] }))) : Promise.resolve(resp(200, { items: [item('z', 'B')] })));
  c.CM.be = 'gh'; c.CM.okey = 'k'.repeat(32);
  const w1 = c.cmAdd('A', { i: 'a1', v: 'v', d: 'd' }), w2 = c.cmAdd('A', { i: 'a2', v: 'v', d: 'd' });
  await c.cmAdd('B', { i: 'z', v: 'v', d: 'd' });                      // B 는 A 의 미결 요청과 무관하게 끝남
  assert.equal(c.CM.cache.B[0].i, 'z'); assert.equal(aPosts, 1, 'A 의 두 번째 저장은 첫 번째가 끝나길 기다림');
  hang.rej({ code: 'timeout' }); await assert.rejects(w1, e => e.code === 'timeout');
  await w2; assert.equal(aPosts, 2); assert.equal(c.CM.cache.A[0].i, 'a2', '앞 작업이 실패해도 다음 작업은 실행');
});

test('COM-13: 같은 열쇠로 다시 시도하면 같은 작업 번호·같은 암호문을 쓰고, 성공하면 새 번호를 쓴다', async () => {
  const c = load();
  const a = await c.cmTryOp('k', '안녕', 'A'), b = await c.cmTryOp('k', '안녕', 'A');
  assert.equal(a.id, b.id); assert.equal(a.v, b.v); assert.equal(a.d, b.d);
  c.cmTryDone('k'); const n = await c.cmTryOp('k', '안녕', 'A'); assert.notEqual(n.id, a.id);
  const o = await c.cmTryOp('other', '안녕', 'A'); assert.notEqual(o.id, n.id);
});

test('COM-13: 서버가 저장했지만 응답을 잃어 재시도해도 같은 id·본문이 나간다', async () => {
  const bodies = []; let n = 0;
  const c = load(async (url, o) => { bodies.push(JSON.parse(o.body).item); if (n++ === 0) throw new TypeError('lost'); return resp(200, { items: [item(bodies[0].i, 'A')] }); });
  c.CM.be = 'gh'; c.CM.okey = 'k'.repeat(32);
  const send = async () => { const op = await c.cmTryOp('c|A|hi', 'hi', 'A'); return c.cmAdd('A', { i: op.id, k: 'A', t: 1, v: op.v, d: op.d }); };
  await assert.rejects(send(), e => e.code === 'net'); await send();
  assert.equal(bodies.length, 2); assert.deepEqual(plain(bodies[0]), plain(bodies[1]));
});

test('COM-03: 아티팩트 DB — 연속 저장이 서로의 결과를 덮지 않고, 실패한 저장 뒤에도 이어지며, 같은 작업 재시도는 한 번만 저장된다', async () => {
  const sets = []; let fail = 1;
  const db = { doc: () => ({ set: v => { sets.push(plain(v).items.map(x => x.i)); return fail-- > 0 ? Promise.reject({ code: 'unavailable' }) : Promise.resolve(); } }) };
  const c = load(); c.CM.db = db; c.CM.uid = 'me';
  const p1 = c.cmAdd('A', item('1', 'A')), p2 = c.cmAdd('A', item('2', 'A')), p3 = c.cmAdd('A', item('3', 'A'));
  await assert.rejects(p1); await p2; await p3;
  assert.deepEqual(sets, [['1'], ['2'], ['2', '3']], '실패한 1 은 반영되지 않고, 2·3 은 최신 목록 위에 쌓임');
  await c.cmAdd('A', item('3', 'A')); assert.equal(sets.length, 3, '같은 작업(id 3) 재시도는 다시 저장하지 않음');
});

test('COM-03: 작성자 문서가 가득 차면 오래된 글을 지우지 않고 cap_full 로 알린다', async () => {
  const c = load(); c.CM.db = { doc: () => ({ set: () => Promise.resolve() }) }; c.CM.uid = 'me';
  c.CM.docs.me = Array.from({ length: c.CM_CAP }, (_, i) => item('i' + i, 'A'));
  await assert.rejects(c.cmAdd('A', item('new', 'A')), e => e.code === 'cap_full');
  assert.equal(c.CM.docs.me.length, c.CM_CAP); assert.equal(c.CM.docs.me[0].i, 'i0');
});

test('COM-03/04: 아티팩트 수정은 본문만 바꾸고 부모·게시판은 최신 저장본을 지키며, 없는 글 수정·삭제는 gone', async () => {
  const c = load(); c.CM.db = { doc: () => ({ set: () => Promise.resolve() }) }; c.CM.uid = 'me';
  c.CM.docs.me = [item('r1', 'A', { p: 'root', t: 5 })];
  await c.cmReplace('A', 'r1', { v: 'nv', d: 'nd', e: 9, p: undefined, k: 'WRONG' });
  assert.deepEqual(plain(c.CM.docs.me[0]), { i: 'r1', k: 'A', t: 5, v: 'nv', d: 'nd', u: 'uu', p: 'root', e: 9 });
  await assert.rejects(c.cmReplace('A', 'nope', { v: 'a', d: 'b', e: 1 }), e => e.code === 'gone');
  await assert.rejects(c.cmRemove('A', 'me', 'nope'), e => e.code === 'gone');
  await c.cmRemove('A', 'me', 'r1'); assert.equal(c.CM.docs.me.length, 0);
});

test('COM-10: 정적 모드로 바뀌었는데 게시판이 아티팩트 DB 에서 막혀 있으면 중계 서버 연결로 다시 고른다(늦게 끝난 DB 응답은 무시)', async () => {
  const late = defer();
  const c = load(async () => resp(200, { items: [] }), { window: { crypto: webcrypto, AbortController, claude: { use: n => n === 'db' ? late.p : Promise.resolve({ id: async () => 'u', canEdit: async () => true, can: async () => true }) } } });
  c.cmStart(); assert.equal(c.CM.be, 'db'); assert.equal(c.CM.started, true);
  c.isStaticMode = true; c.cmOnStatic();
  assert.equal(c.CM.be, 'gh', '중계 서버 연결로 전환'); assert.equal(c.CM.started, true);
  let subscribed = 0; late.res({ collection: () => ({ onSnapshot() { subscribed++; return () => {}; } }) });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(subscribed, 0, '이전 연결의 늦은 결과가 새 연결을 덮지 않음'); assert.equal(c.CM.be, 'gh');
});

test('COM-07: 이 브라우저가 작성 키를 저장하지 못하면 keyVol 로 표시한다', async () => {
  const c = load(); c.localStorage.setItem = () => { throw new Error('blocked'); };
  const id = await c.ghIdent(); assert.match(id, /^[0-9a-f]{24}$/); assert.equal(c.CM.keyVol, true);
  const c2 = load(); await c2.ghIdent(); assert.equal(c2.CM.keyVol, false);
});

// ── 관리자 삭제: 지운 코멘트는 '수감된 댓글입니다.'(g:2)로 남는다 ──
const admWin = (tok, extra = {}) => ({ crypto: webcrypto, AbortController, NTE_MAINT_API: { adminToken: () => tok }, ...extra });
const TOK = 'a'.repeat(64);

test('ADM: g:2(관리자 삭제) 표식은 유효하고, 그 밖의 값은 거부한다', () => {
  const c = load();
  assert.equal(c.cmValid(item('x', 'A', { g: 2 })), true);
  assert.equal(c.cmValid(item('x', 'A', { g: 1 })), true);
  assert.equal(c.cmValid(item('x', 'A', { g: 3 })), false);
  assert.equal(c.cmValid(item('x', 'A', { g: true })), false);
});

test('ADM: 아티팩트 DB — 소유자가 남의 코멘트를 지우면 본문·암호문을 비우고 g:2 로 바꾼다(작성자·시각·부모는 그대로)', async () => {
  const sets = [];
  const c = load(); c.CM.db = { doc: p => ({ set: v => { sets.push({ p, items: plain(v).items }); return Promise.resolve(); } }) };
  c.CM.uid = 'me'; c.CM.admin = true;
  c.CM.docs.other = [item('top', 'A', { u: 'other', t: 7, v: 'iv', d: 'cipher', up: ['z'] }), item('rep', 'A', { u: 'other', t: 8, p: 'top', v: 'iv', d: 'cipher2' }), item('keep', 'A', { u: 'other' })];
  await c.cmRemove('A', 'other', 'rep');
  assert.equal(sets.length, 1); assert.equal(sets[0].p, 'comments/other');
  assert.deepEqual(sets[0].items[1], { i: 'rep', k: 'A', t: 8, v: '', d: '', u: 'other', g: 2, p: 'top' }, '답글은 부모에 붙은 채 수감');
  assert.equal(sets[0].items.length, 3, '목록에서 빠지지 않음'); assert.equal(sets[0].items[0].d, 'cipher'); assert.equal(sets[0].items[2].d, 'd');
  await c.cmRemove('A', 'other', 'top');
  assert.deepEqual(plain(c.CM.docs.other[0]), { i: 'top', k: 'A', t: 7, v: '', d: '', u: 'other', g: 2 }, '추천·비추천 기록도 함께 비움');
  assert.equal(c.cmValid(c.CM.docs.other[0]), true, '수감된 항목도 다시 읽을 때 유효');
  await assert.rejects(c.cmRemove('A', 'other', 'top'), e => e.code === 'gone', '이미 수감된 건 gone');
  await assert.rejects(c.cmRemove('A', 'other', 'nope'), e => e.code === 'gone');
});

test('ADM: 아티팩트 DB — 관리자가 아니면 예전처럼 목록에서 빼고, 관리자가 자기 글을 지우면 g:2 가 아니라 보통 삭제', async () => {
  const c = load(); c.CM.db = { doc: () => ({ set: () => Promise.resolve() }) }; c.CM.uid = 'me';
  c.CM.docs.me = [item('mine', 'A', { u: 'me' })]; c.CM.docs.other = [item('o1', 'A', { u: 'other' })];
  assert.equal(c.cmAdm(), false);
  await c.cmRemove('A', 'other', 'o1'); assert.equal(c.CM.docs.other.length, 0, '일반 경로 그대로');
  c.CM.admin = true; assert.equal(c.cmAdm(), true);
  await c.cmRemove('A', 'me', 'mine'); assert.equal(c.CM.docs.me.length, 0, '내 글은 관리자여도 보통 삭제');
});

test('ADM: 중계 서버 — 관리자 표식이 있고 남의 코멘트일 때만 adm 을 보내고, 내 코멘트·일반 방문자는 보내지 않는다', async () => {
  const calls = [];
  const f = async (url, o) => { calls.push({ url, method: o.method, body: o.body ? JSON.parse(o.body) : null }); return resp(200, { items: [] }); };
  const c = load(f, { window: admWin(TOK) }); c.CM.be = 'gh'; c.CM.okey = 'k'.repeat(32); c.CM.uid = 'meid'; c.CM.cur = 'A';
  assert.equal(c.cmAdm(), true);
  await c.cmRemove('A', 'otherid', 'x1');
  assert.deepEqual(calls[0], { url: 'https://nte-comments.sinjehin.workers.dev/c/A/x1', method: 'DELETE', body: { k: 'k'.repeat(32), adm: TOK } });
  await c.cmRemove('A', 'meid', 'x2');
  assert.deepEqual(calls[1].body, { k: 'k'.repeat(32) }, '내 코멘트는 표식을 보내지 않음');
  const v = load(f, { window: admWin('') }); v.CM.be = 'gh'; v.CM.okey = 'k'.repeat(32); v.CM.uid = 'meid'; v.CM.cur = 'A';
  assert.equal(v.cmAdm(), false); await v.cmRemove('A', 'otherid', 'x3');
  assert.deepEqual(calls[2].body, { k: 'k'.repeat(32) }, '방문자는 표식이 없음');
  const n = load(f); n.CM.be = 'gh'; assert.equal(n.cmAdm(), false, 'maint 가 없어도 오류 없이 관리자 아님');
  const bad = load(f, { window: { crypto: webcrypto, NTE_MAINT_API: { adminToken() { throw new Error('boom'); } } } }); bad.CM.be = 'gh'; assert.equal(bad.cmAdm(), false);
});

test('ADM: 아티팩트 연결에서는 소유자 확인(isOwner)이 관리자 여부가 되고, 확인할 수 없으면 관리자가 아니다', async () => {
  const mk = isOwner => load(async () => resp(200, { items: [] }), { window: { crypto: webcrypto, AbortController, claude: { use: n => Promise.resolve(n === 'db' ? { collection: () => ({ onSnapshot() { return () => {}; } }) } : { id: async () => 'u1', canEdit: async () => true, can: async () => true, ...(isOwner === undefined ? {} : { isOwner }) }) } } });
  const a = mk(async () => true); a.cmStart(); await new Promise(r => setTimeout(r, 20)); assert.equal(a.CM.admin, true); assert.equal(a.cmAdm(), true);
  const b = mk(async () => false); b.cmStart(); await new Promise(r => setTimeout(r, 20)); assert.equal(b.CM.admin, false);
  const c = mk(async () => { throw new Error('x'); }); c.cmStart(); await new Promise(r => setTimeout(r, 20)); assert.equal(c.CM.admin, false);
  const d = mk(undefined); d.cmStart(); await new Promise(r => setTimeout(r, 20)); assert.equal(d.CM.admin, false);
  const e = mk(async () => 'yes'); e.cmStart(); await new Promise(r => setTimeout(r, 20)); assert.equal(e.CM.admin, false, '정확히 true 일 때만');
});

test('ADM: 화면 코드 — 수감 문구·관리자 삭제 버튼·답글 자리 유지가 세 곳(캐릭터 코멘트·파티·게시판)에 모두 있다', () => {
  const rd = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
  const ui = rd('comments/ui.js'), pt = rd('parties/board.js'), bk = rd('boards/board-kit.js');
  assert.match(ui, /CM_PRISON = '수감된 댓글입니다\.'/);
  assert.match(ui, /it\.g === 2 \? CM_PRISON : '삭제된 코멘트입니다\.'/);
  assert.match(ui, /cmAdm\(\)\s*\?\s*'<button type="button" class="cm-del cm-adm"/);
  for (const [n, s] of [['parties', pt], ['boards', bk]]) {
    assert.match(s, /k\.it\.g !== 1/, n + ': 관리자가 지운 댓글(g:2)은 목록에 남김');
    assert.match(s, /CM_PRISON/, n + ': 수감 문구');
    assert.match(s, /data-adm="1"/, n + ': 관리자 삭제 버튼');
    assert.match(s, /cmAdmMsg\(er\)/, n + ': 관리자 삭제 오류 안내');
  }
});

// ── 관리자 삭제: 게시판 글(최상위) → '수감된 글입니다.' ──
function loadMerge() {
  const src = readFileSync(new URL('../../apps/web/src/features/comments/ui.js', import.meta.url), 'utf8');
  const a = src.indexOf("  var CM_PRISON_POST"), b = src.indexOf('  function cmAdmMsg(e)');
  assert.ok(a > 0 && b > a, '수감된 글 도우미를 찾을 수 없어요');
  const ctx = { esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') }; vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx); return ctx;
}
const post = (i, t) => ({ r: { it: { i, t } } }), tomb = (i, t) => ({ r: { it: { i, t, g: 2 } }, gone: true });
const ids = a => a.map(x => x.r.it.i).join(',');

test('ADM-글: 수감된 글 자리는 최신순·오래된순에서 시간 순서대로 끼워 넣고, 다른 정렬에서는 끝에 붙인다', () => {
  const c = loadMerge(), vis = [post('p5', 50), post('p3', 30), post('p1', 10)], ts = [tomb('t4', 40), tomb('t0', 0), tomb('t9', 90)];
  assert.equal(ids(c.cmMergeTombs(vis, ts, 'new', true)), 't9,p5,t4,p3,p1,t0');
  assert.equal(ids(c.cmMergeTombs(vis.slice().reverse(), ts, 'old', true)), 't0,p1,p3,t4,p5,t9');
  assert.equal(ids(c.cmMergeTombs(vis, ts, 'up', true)), 'p5,p3,p1,t9,t4,t0', '추천순 등은 끝에(최신 순)');
  assert.equal(ids(c.cmMergeTombs(vis, [], 'new', true)), 'p5,p3,p1'); assert.equal(c.cmMergeTombs(vis, [], 'new', true), vis, '없으면 그대로');
});

test('ADM-글: 더 보기로 잘려 있으면 보이는 구간의 수감 자리만 보이고, 글이 하나도 없어도 수감 자리는 보인다', () => {
  const c = loadMerge(), ts = [tomb('t4', 40), tomb('t0', 0), tomb('t9', 90)], vis = [post('p5', 50), post('p3', 30)];
  assert.equal(ids(c.cmMergeTombs(vis, ts, 'new', false)), 't9,p5,t4,p3', '맨 아래(오래된 쪽) 글보다 오래된 t0 는 다음 쪽에서');
  assert.equal(ids(c.cmMergeTombs(vis.slice().reverse(), ts, 'old', false)), 't0,p3,t4,p5', '오래된순에선 가장 새 글보다 새로운 t9 는 다음 쪽에서');
  assert.equal(ids(c.cmMergeTombs(vis, ts, 'up', false)), 'p5,p3', '다른 정렬은 마지막 쪽에서만');
  assert.equal(ids(c.cmMergeTombs([], ts, 'new', true)), 't9,t4,t0'); assert.equal(ids(c.cmMergeTombs([], ts, 'new', false)), '');
});

test('ADM-글: 수감 자리 모양은 문구뿐(본문·버튼·작성자 없음)이고 글 id 만 달린다', () => {
  const c = loadMerge(), h = c.cmTombHtml(tomb('ab"c', 1));
  assert.equal(h, '<li class="pt-post pt-gone" data-i="ab&quot;c"><p class="pt-prison">수감된 글입니다.</p></li>');
  assert.doesNotMatch(h, /button|data-act|<b>/);
});

test('ADM-글: 파티·연주·핑크퍼스 글 화면 코드 — 남의 글에 관리자 삭제, 수감 자리(개수 제외), 필터를 건 동안엔 숨김', () => {
  const rd = f => readFileSync(new URL('../../apps/web/src/features/' + f, import.meta.url), 'utf8');
  for (const [n, s] of [['parties', rd('parties/board.js')], ['boards', rd('boards/board-kit.js')]]) {
    assert.match(s, /else if \(r\.it\.g === 2\) tombs\.push\(\{ r: r, gone: true \}\)/, n + ': g:2 글을 따로 모음(글 개수에는 안 셈: posts 에 안 넣음)');
    assert.match(s, /cmMergeTombs\(vis, showT,/, n + ': 수감 자리를 보이는 글 사이에 끼움');
    assert.match(s, /x\.gone \? cmTombHtml\(x\)/, n + ': 수감 자리 표시');
    assert.match(s, /showT = [^;]*\? tombs : \[\]/, n + ': 필터를 건 동안엔 숨김');
    assert.match(s, /data-act="del" data-adm="1"/, n + ': 남의 글 관리자 삭제 버튼');
    assert.match(s, /!list\.length && !showT\.length/, n + ': 글이 다 수감돼도 빈 목록 안내로 덮지 않음');
  }
  assert.match(rd('comments/ui.js'), /CM_PRISON_POST = '수감된 글입니다\.'/);
});
