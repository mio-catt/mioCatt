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
