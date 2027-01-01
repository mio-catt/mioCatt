// worker.js 자동 검증 (Node 18+).  실행: node --test tests/worker/worker.test.mjs
// GitHub 를 흉내 내는 가짜 fetch 로 Worker 를 직접 호출하고, '외부 저장소에 몇 번 어떤 요청이 갔는지'까지 단언합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../apps/worker/src/worker.js';
import { readFileSync } from 'node:fs';

const ORIGIN = 'https://site.example';
const KEY = 'a'.repeat(32), KEY2 = 'b'.repeat(32);
const env = { GITHUB_TOKEN: 'T', REPO: 'o/r', ALLOWED_ORIGINS: ORIGIN, RATE_READ: '100000', RATE_WRITE: '100000' }; // 한도는 별도 시험에서 낮춰서 확인
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64');
let seq = 0; const nid = () => 'board' + (++seq); // 시험마다 새 게시판(서버 캐시가 겹치지 않게)

function mockGitHub() {
  const st = { files: {}, calls: [], shaN: 0, putMode: null, onGet: null };
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).split('/contents/')[1], m = init.method || 'GET';
    st.calls.push(m + ' ' + path);
    if (m === 'GET') {
      if (st.onGet) { const r = await st.onGet(path); if (r) return r; }
      if (st.getStatus) return new Response('{}', { status: st.getStatus });
      const f = st.files[path]; return f ? new Response(JSON.stringify({ sha: f.sha, content: f.content, size: f.content.length }), { status: 200 }) : new Response('{}', { status: 404 });
    }
    if (st.putMode === 'abort') throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
    if (st.putMode === '422') return new Response('{"message":"Invalid request"}', { status: 422 });
    const b = JSON.parse(init.body), cur = st.files[path];
    if (st.putMode === 'conflict-once') { st.putMode = null; return new Response('{}', { status: 409 }); }
    if ((cur && b.sha !== cur.sha) || (!cur && b.sha)) return new Response('{}', { status: 409 });
    st.files[path] = { sha: 's' + (++st.shaN), content: b.content };
    if (st.putMode === 'bad-body') return new Response('<<not json>>', { status: 200 });
    return new Response(JSON.stringify({ content: { sha: st.files[path].sha } }), { status: 200 });
  };
  return st;
}
const puts = st => st.calls.filter(c => c.startsWith('PUT')).length;
const stored = (st, cid) => JSON.parse(Buffer.from(st.files['comments/' + cid + '.json'].content, 'base64').toString()).items;
const req = (method, path, body, extra = {}) => new Request('http://w' + path, { method, headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...extra }, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
const call = (...a) => worker.fetch(req(...a), env);
const item = (i, over = {}) => ({ i, v: 'AAAAAAAAAAAAAAAA', d: 'A'.repeat(32), ...over });
const post = (cid, it, k = KEY) => call('POST', '/c/' + cid, { k, item: it });

test('파일이 없으면(404) 새로 만들고, 처음 PUT 에는 sha 가 없다', async () => {
  const st = mockGitHub(), cid = nid();
  const r = await post(cid, item('one')); assert.equal(r.status, 200);
  assert.equal(puts(st), 1); assert.equal(stored(st, cid).length, 1);
});

test('정상 빈 목록 파일에는 정상적으로 쓴다', async () => {
  const st = mockGitHub(), cid = nid(); st.files['comments/' + cid + '.json'] = { sha: 's0', content: enc({ items: [] }) };
  const r = await post(cid, item('one')); assert.equal(r.status, 200); assert.equal(puts(st), 1);
});

test('손상된 저장 파일: 읽기·쓰기 모두 503 으로 멈추고 PUT 을 보내지 않는다', async () => {
  const bads = { '깨진 base64': '%%%%', 'JSON 아님': Buffer.from('not json').toString('base64'), 'items 가 배열 아님': enc({ items: {} }), 'items 없음': enc({}), '원소가 객체 아님': enc({ items: [1] }), '원소에 i 없음': enc({ items: [{ k: 'x' }] }), '최상위가 배열': enc([]) };
  for (const [name, content] of Object.entries(bads)) {
    const st = mockGitHub(), cid = nid(); st.files['comments/' + cid + '.json'] = { sha: 's0', content };
    const g = await call('GET', '/c/' + cid); assert.equal(g.status, 503, name + ' GET');
    const p = await post(cid, item('one')); assert.equal(p.status, 503, name + ' POST'); assert.equal((await p.json()).error, 'corrupt');
    assert.equal(puts(st), 0, name + ': PUT 이 갔어요'); assert.equal(st.files['comments/' + cid + '.json'].content, content, name + ': 파일이 바뀌었어요');
  }
});

test('내용이 비어 오는데 크기가 있는 큰 파일은 덮어쓰지 않는다', async () => {
  const st = mockGitHub(), cid = nid(); st.getStatus = null;
  st.onGet = async () => new Response(JSON.stringify({ sha: 's0', content: '', size: 2_000_000 }), { status: 200 });
  const r = await post(cid, item('one')); assert.equal(r.status, 502); assert.equal(puts(st), 0);
});

test('GitHub 읽기 오류(500)는 빈 목록으로 취급하지 않고 502, PUT 없음', async () => {
  const st = mockGitHub(), cid = nid(); st.getStatus = 500;
  const r = await post(cid, item('one')); assert.equal(r.status, 502); assert.equal(puts(st), 0);
});

test('요청 검증: 잘못된 타입·큰 요청·알 수 없는 게시판은 외부 저장소를 부르기 전에 막는다', async () => {
  const st = mockGitHub(), cid = nid();
  for (const bad of [item(123), item('ok', { v: 5 }), item('ok', { d: ['x'.repeat(30)] }), item('ok', { p: 7 }), null, [], 'x'])
    assert.equal((await post(cid, bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call('POST', '/c/' + cid, { k: 5, item: item('a') })).status, 400);
  assert.equal((await call('POST', '/c/' + cid, '{oops')).status, 400);
  assert.equal((await call('POST', '/c/' + cid, JSON.stringify({ k: KEY, item: item('a', { d: 'A'.repeat(9000) }) }))).status, 413);
  assert.equal((await call('POST', '/c/' + cid, '{"k":"' + KEY + '"}', { 'Content-Length': '99999' })).status, 413);
  assert.equal((await call('PUT', '/c/' + cid + '/abc', { k: KEY, v: 1, d: 'A'.repeat(30) })).status, 400);
  assert.equal(st.calls.length, 0, '외부 저장소 호출이 있었어요: ' + st.calls.join(','));
  const e2 = { ...env, BOARD_PATTERN: '^(party|p\\d{2})$' };
  assert.equal((await worker.fetch(req('GET', '/c/unknown'), e2)).status, 404); assert.equal(st.calls.length, 0);
  assert.equal((await worker.fetch(req('GET', '/c/p01'), e2)).status, 200);
});

test('허용되지 않은 출처의 쓰기는 403', async () => {
  const st = mockGitHub(), cid = nid();
  const r = await worker.fetch(req('POST', '/c/' + cid, { k: KEY, item: item('a') }, { Origin: 'https://evil.example' }), env); assert.equal(r.status, 403); assert.equal(st.calls.length, 0);
});

test('같은 작업 ID 재전송은 중복 글을 만들지 않는다(내용이 다르면 409)', async () => {
  const st = mockGitHub(), cid = nid();
  assert.equal((await post(cid, item('dup1'))).status, 200);
  const again = await post(cid, item('dup1')); assert.equal(again.status, 200); assert.equal(puts(st), 1, '두 번째 PUT 이 갔어요'); assert.equal(stored(st, cid).length, 1);
  assert.equal((await post(cid, item('dup1', { d: 'B'.repeat(32) }))).status, 409);
  assert.equal((await post(cid, item('dup1'), KEY2)).status, 409, '다른 사람의 같은 ID');
});

test('저장은 됐는데 응답 본문을 못 읽어도 재전송이 중복되지 않는다', async () => {
  const st = mockGitHub(), cid = nid(); st.putMode = 'bad-body';
  assert.equal((await post(cid, item('lost1'))).status, 200); st.putMode = null;
  const g = await (await call('GET', '/c/' + cid)).json(); assert.equal(g.items.length, 1, '저장 직후 조회에 반영돼야 해요');
  assert.equal((await post(cid, item('lost1'))).status, 200); assert.equal(puts(st), 1);
});

test('GitHub 쓰기 중 시간 초과: 502, 같은 ID 로 다시 보내면 한 번만 저장', async () => {
  const st = mockGitHub(), cid = nid(); st.putMode = 'abort';
  assert.equal((await post(cid, item('slow1'))).status, 502); st.putMode = null;
  assert.equal((await post(cid, item('slow1'))).status, 200); assert.equal(stored(st, cid).length, 1);
});

test('409 충돌은 다시 시도하고, 고칠 수 없는 422 는 재시도하지 않는다', async () => {
  let st = mockGitHub(), cid = nid(); st.putMode = 'conflict-once';
  assert.equal((await post(cid, item('c1'))).status, 200); assert.equal(puts(st), 2);
  st = mockGitHub(); cid = nid(); st.putMode = '422';
  assert.equal((await post(cid, item('c2'))).status, 502); assert.equal(puts(st), 1);
});

test('같은 투표를 다시 보내면 저장소에 쓰지 않고, 자기 글 투표는 403', async () => {
  const st = mockGitHub(), cid = nid(); await post(cid, item('v1'), KEY);
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY2, v: 'up' })).status, 200); const n = puts(st);
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY2, v: 'up' })).status, 200); assert.equal(puts(st), n, '같은 투표인데 PUT 이 갔어요');
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY2, v: 'down' })).status, 200); assert.equal(puts(st), n + 1);
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY2, v: 'none' })).status, 200);
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY, v: 'up' })).status, 403);
  assert.equal((await call('POST', `/c/${cid}/v1/vote`, { k: KEY2, v: 'sideways' })).status, 400);
});

test('수정·삭제는 작성자만, 답글이 있으면 삭제 표시로 남긴다', async () => {
  const st = mockGitHub(), cid = nid(); await post(cid, item('par1'), KEY);
  await new Promise(r => setTimeout(r, 10));
  const rep = await call('POST', '/c/' + cid, { k: KEY2, item: item('kid1', { p: 'par1' }) }); assert.equal(rep.status, 200);
  assert.equal((await call('PUT', `/c/${cid}/par1`, { k: KEY2, v: 'AAAAAAAAAAAAAAAA', d: 'C'.repeat(32) })).status, 403);
  assert.equal((await call('DELETE', `/c/${cid}/par1`, { k: KEY })).status, 200);
  const it = stored(st, cid).find(x => x.i === 'par1'); assert.equal(it.g, 1); assert.equal(stored(st, cid).length, 2);
});

test('캐시: 먼저 시작한 느린 조회가 저장 뒤에 돌아와도 낡은 목록이 캐시에 남지 않는다', async () => {
  const st = mockGitHub(), cid = nid(); st.files['comments/' + cid + '.json'] = { sha: 's0', content: enc({ items: [] }) };
  let release; const gate = new Promise(r => release = r); let first = true;
  st.onGet = async () => { if (first) { first = false; const snap = { sha: 's0', content: enc({ items: [] }) }; await gate; return new Response(JSON.stringify(snap), { status: 200 }); } return null; };
  const slow = call('GET', '/c/' + cid);            // 낡은(빈) 응답을 쥔 채 대기
  await new Promise(r => setTimeout(r, 5));
  assert.equal((await post(cid, item('fresh1'))).status, 200); // 그 사이 다른 사용자가 저장
  release(); await slow;
  const g = await (await call('GET', '/c/' + cid)).json(); assert.equal(g.items.length, 1, '저장한 글이 보여야 해요(낡은 빈 목록이 캐시됨)');
});

test('서버 캐시는 게시판 수 상한(100)을 넘지 않는다', async () => {
  mockGitHub(); for (let n = 0; n < 130; n++) await call('GET', '/c/cap' + n);
  const st = mockGitHub(); await call('GET', '/c/cap0'); assert.equal(st.calls.length, 1, '가장 오래된 게시판은 캐시에서 밀려나 다시 읽어야 해요');
  const st2 = mockGitHub(); await call('GET', '/c/cap129'); assert.equal(st2.calls.length, 0, '최근 게시판은 캐시에 남아야 해요');
});

test('구형 수정도 보던 수정 번호(rev)를 검사한다: 다른 수정이 먼저 끝났으면 409 + 현재 번호, 저장 내용은 그대로', async () => {
  const st = mockGitHub(), cid = nid(), put = (rev, d, extra = {}) => call('PUT', '/c/' + cid + '/one', { k: KEY, v: 'BBBBBBBBBBBBBBBB', d, ...(rev === undefined ? {} : { rev }), ...extra });
  assert.equal((await post(cid, item('one'))).status, 200);
  const g1 = await (await call('GET', '/c/' + cid)).json(); assert.equal(g1.items[0].r, 1);   // 목록에 수정 번호가 보인다
  const a = await put(1, 'A'.repeat(31) + 'X'); assert.equal(a.status, 200); assert.equal((await a.json()).items[0].r, 2);
  const before = stored(st, cid)[0].d, n = puts(st);
  const stale = await put(1, 'A'.repeat(31) + 'Y'); assert.equal(stale.status, 409);
  assert.deepEqual(await stale.json(), { error: 'rev', currentRev: 2 });
  assert.equal(stored(st, cid)[0].d, before); assert.equal(puts(st), n);   // 낡은 번호로는 아무것도 쓰지 않는다
  assert.equal((await put(2, 'A'.repeat(31) + 'Z')).status, 200);            // 현재 번호로는 된다
  assert.equal((await put(undefined, 'A'.repeat(31) + 'W')).status, 200);    // 예전 화면(번호 없음)은 그대로 동작
  for (const bad of [0, -1, 1.5, '2']) assert.equal((await put(bad, 'A'.repeat(32))).status, 400, 'rev=' + bad);
});

test('오류 응답과 서버 로그에 작성자 열쇠·본문(암호문)·iv 가 나오지 않는다', async () => {
  const SECRET = '5ec7e75ec7e75ec7e75ec7e75ec7e75e', BAD = 'NotHexKeyMustNotEcho', BODY = 'Qm9keVNlY3JldFRleHRUaGF0TXVzdE5vdExlYWs', IVV = 'IvSecretIvSecr1Q';
  const logs = [], orig = {}; for (const k of ['log', 'info', 'warn', 'error', 'debug']) { orig[k] = console[k]; console[k] = (...a) => logs.push(a.map(String).join(' ')); }
  const seen = [];
  try {
    const st = mockGitHub(), cid = nid(), cid2 = nid(), it = i => ({ i, v: IVV, d: BODY });
    const grab = async r => { seen.push(r.status + ' ' + await r.text()); };
    const origFetch = globalThis.fetch; // GitHub 가 오류 본문에 요청 내용을 되돌려 줘도 그대로 내보내지 않아야 한다
    st.putMode = '422'; await grab(await post(cid, it('a'), SECRET)); st.putMode = 'abort'; await grab(await post(cid, it('b'), SECRET)); st.putMode = null;
    globalThis.fetch = async (u, i) => (i && i.method === 'PUT') ? new Response('{"message":"' + SECRET + ' ' + BODY + '"}', { status: 500 }) : origFetch(u, i); await grab(await post(cid, it('c'), SECRET)); globalThis.fetch = origFetch;
    st.files['comments/' + cid2 + '.json'] = { sha: 'x', content: Buffer.from('not json ' + SECRET).toString('base64') }; await grab(await post(cid2, it('d'), SECRET)); await grab(await call('GET', '/c/' + cid2));
    assert.equal((await post(cid, it('e'), SECRET)).status, 200);
    await grab(await post(cid, it('e'), SECRET));                                   // 같은 작업키 재전송(성공)
    await grab(await post(cid, { ...it('e'), d: BODY.replace('B', 'C') }, SECRET)); // 같은 작업키·다른 내용(409)
    await grab(await post(cid, it('f'), SECRET));                                   // 너무 빠른 연속 작성
    await grab(await call('PUT', '/c/' + cid + '/e', { k: KEY2, v: IVV, d: BODY }));  // 남의 글 수정
    await grab(await call('PUT', '/c/' + cid + '/e', { k: SECRET, v: IVV, d: BODY, rev: 9 })); // 낡은 수정 번호
    await grab(await call('POST', '/c/' + cid, { k: SECRET, item: { ...it('g'), d: 'not base64!!' + BODY } })); // 잘못된 본문
    await grab(await call('POST', '/c/' + cid, { k: BAD, item: it('g2') })); // 형식이 틀린 열쇠
    await grab(await call('POST', '/c/' + cid, '{"k":"' + SECRET + '", oops')); // 깨진 JSON
    await grab(await worker.fetch(req('POST', '/c/' + cid, { k: SECRET, item: it('h') }, { Origin: 'https://evil.example' }), env)); // 허용되지 않은 출처
    // 새 API: 열쇠는 헤더로
    const v1 = (m, p, b, key = SECRET) => worker.fetch(new Request('http://w/api/v1' + p, { method: m, headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'X-Author-Key': key }, body: b === undefined ? undefined : JSON.stringify(b) }), env);
    await grab(await v1('POST', '/boards/' + cid + '/comments', { workKey: 'v1a', iv: IVV, data: 'not base64!!' + BODY }));
    await grab(await v1('POST', '/boards/' + cid + '/comments', { workKey: 'v1b', iv: IVV, data: BODY }, 'short'));
    await grab(await v1('PUT', '/comments/' + cid + '.nope', { iv: IVV, data: BODY, rev: 1 }));
    await grab(await v1('PUT', '/comments/' + cid + '.e', { iv: IVV, data: BODY, rev: 99 }));
    await grab(await v1('GET', '/boards/' + cid + '/comments?cursor=' + BAD));
    await grab(await v1('GET', '/boards/' + cid + '/comments', undefined, BAD));
  } finally { for (const k of Object.keys(orig)) console[k] = orig[k]; }
  assert.ok(seen.some(x => /^2/.test(x)) && seen.some(x => x.startsWith('409')) && seen.some(x => x.startsWith('429')) && seen.some(x => x.startsWith('403')) && seen.some(x => x.startsWith('503')), '성공·충돌·속도제한·권한·손상 시나리오가 모두 실제로 나와야 해요: ' + seen.map(x => x.slice(0, 3)).join(','));
  assert.ok(seen.length >= 14, '시나리오가 실행돼야 해요: ' + seen.length);
  // 성공 응답의 글 목록에는 (암호화된) 본문이 공개 데이터로 들어 있는 게 정상이에요. 열쇠는 어떤 응답에도, 본문·iv 는 오류 응답과 로그에 없어야 해요.
  const errors = seen.filter(x => !x.startsWith('2')).join('\n');
  for (const s of [SECRET, BAD]) assert.ok(!seen.join('\n').includes(s), '응답에 열쇠가 들어 있어요');
  for (const [name, text] of [['오류 응답', errors], ['로그', logs.join('\n')]]) for (const s of [SECRET, BAD, BODY, IVV]) assert.ok(!text.includes(s), name + '에 ' + s.slice(0, 8) + '… 가 들어 있어요');
});

test('사용 한도: 조회는 접속 주소별, 쓰기(등록·수정·삭제·투표)는 작성자 키별로 세고, 넘으면 외부 저장소를 부르기 전에 429 로 멈춘다(COM-05)', async () => {
  const st = mockGitHub(), cid = nid(), lim = { ...env, RATE_READ: '3', RATE_WRITE: '3' };
  const go = (method, path, body, extra) => worker.fetch(req(method, path, body, extra), lim);
  for (let i = 0; i < 3; i++) assert.equal((await go('GET', '/c/' + cid, undefined, { 'CF-Connecting-IP': '1.1.1.1' })).status, 200);
  const before = st.calls.length;
  const g = await go('GET', '/c/' + cid, undefined, { 'CF-Connecting-IP': '1.1.1.1' }); assert.equal(g.status, 429);
  const gj = await g.json(); assert.equal(gj.error, 'rate_limited'); assert.ok(gj.retryAfterMs >= 1000); assert.ok(Number(g.headers.get('Retry-After')) >= 1);
  assert.equal(st.calls.length, before, '한도를 넘은 조회는 GitHub 를 부르지 않음');
  assert.equal((await go('GET', '/c/' + cid, undefined, { 'CF-Connecting-IP': '2.2.2.2' })).status, 200, '다른 주소는 따로 센다');
  // 쓰기: 같은 작성자 키로 3번까지(등록·수정·삭제), 4번째는 429. 다른 키는 영향 없음
  const K = 'c'.repeat(32), K2 = 'd'.repeat(32);
  assert.equal((await go('POST', '/c/' + cid, { k: K, item: item('r1') })).status, 200);
  assert.equal((await go('PUT', '/c/' + cid + '/r1', { k: K, v: 'AAAAAAAAAAAAAAAA', d: 'B'.repeat(32) })).status, 200);
  assert.equal((await go('POST', '/c/' + cid + '/r1/vote', { k: K2, v: 'up' })).status, 200);
  assert.equal((await go('DELETE', '/c/' + cid + '/r1', { k: K })).status, 200);
  const putsBefore = puts(st);
  const w = await go('POST', '/c/' + cid, { k: K, item: item('r2') }); assert.equal(w.status, 429); assert.equal((await w.json()).error, 'rate_limited');
  assert.equal(puts(st), putsBefore, '한도를 넘은 쓰기는 저장소에 쓰지 않음');
  assert.equal((await go('POST', '/c/' + cid + '/r1/vote', { k: K2, v: 'none' })).status !== 429, true, '다른 작성자 키는 따로 센다');
});

test('배포 확인: /meta 와 /api/v1/meta 는 버전·기능·한도만 돌려주고 GitHub 를 부르지 않으며 비밀값을 담지 않는다(OPS-05)', async () => {
  const st = mockGitHub();
  for (const path of ['/meta', '/api/v1/meta']) {
    const r = await call('GET', path); assert.equal(r.status, 200);
    const j = await r.json(); assert.match(j.version, /^\d{4}-\d{2}-\d{2}\.\d+$/); assert.ok(j.features.includes('rev-check') && j.features.includes('duplicate-candidate-check') && j.features.includes('rate-limit'));
    assert.equal(typeof j.limits.maxBodyBytes, 'number'); assert.equal(j.boardAllowList, false);
    const text = JSON.stringify(j); assert.ok(!text.includes('T') || !/GITHUB|token|o\/r/i.test(text), '비밀값·저장소 이름이 없음');
  }
  assert.equal(st.calls.length, 0, '외부 호출 0건');
  assert.equal((await call('POST', '/meta', {})).status, 404, '쓰기 메서드는 막힘');
});

test('유틸리티 게시판(play·pinkpus)은 코드 변경 없이 일반 게시판처럼 저장·수정·추천·삭제되고, 서로의 파일과 섞이지 않는다', async () => {
  const st = mockGitHub();
  const D = 'D'.repeat(3900); // 글 하나의 암호문 상한에 가까운 크기(기타 악보·파밍 루트 글)
  for (const cid of ['play', 'pinkpus']) {
    const r = await post(cid, item('g' + cid, { d: D })); assert.equal(r.status, 200, cid + ' POST');
    assert.equal((await post(cid, item('g' + cid, { d: D }))).status, 200, '같은 작업 재전송은 중복 없이 성공');
    assert.equal(stored(st, cid).filter(x => x.i === 'g' + cid).length, 1, cid + ' 중복 저장 없음');
    const up = await call('POST', '/c/' + cid + '/g' + cid + '/vote', { k: KEY2, v: 'up' }); assert.equal(up.status, 200, cid + ' 추천');
    const put = await call('PUT', '/c/' + cid + '/g' + cid, { k: KEY, v: 'AAAAAAAAAAAAAAAA', d: 'E'.repeat(40), rev: 1 }); assert.equal(put.status, 200, cid + ' 수정');
    const stale = await call('PUT', '/c/' + cid + '/g' + cid, { k: KEY, v: 'AAAAAAAAAAAAAAAA', d: 'F'.repeat(40), rev: 1 }); assert.equal(stale.status, 409, cid + ' 낡은 수정 번호는 409');
    assert.equal((await call('DELETE', '/c/' + cid + '/g' + cid, { k: KEY })).status, 200, cid + ' 삭제');
  }
  assert.ok('comments/play.json' in st.files && 'comments/pinkpus.json' in st.files, '게시판마다 따로 저장');
  assert.equal(stored(st, 'play').some(x => x.i === 'gpinkpus'), false);
});

test('BOARD_PATTERN 을 설정하면 play·pinkpus 도 허용 목록에 있어야 열린다(문서의 예시 정규식 확인)', async () => {
  const st = mockGitHub();
  const old = { ...env, BOARD_PATTERN: '^(party|p\\d{2,3})$' }, withUtil = { ...env, BOARD_PATTERN: '^(party|p\\d{2,3}|play|pinkpus)$' };
  assert.equal((await worker.fetch(req('GET', '/c/play'), old)).status, 404, '허용 목록에 없으면 404');
  assert.equal((await worker.fetch(req('GET', '/c/pinkpus'), old)).status, 404);
  assert.equal(st.calls.length, 0, '허용되지 않은 게시판은 GitHub 를 부르지 않음');
  for (const cid of ['play', 'pinkpus', 'party', 'p01']) assert.equal((await worker.fetch(req('GET', '/c/' + cid), withUtil)).status, 200, cid);
  assert.equal((await worker.fetch(req('GET', '/c/play2'), withUtil)).status, 404, '정규식 밖의 이름은 막힘');
});

test('wrangler.toml 의 BOARD_PATTERN 은 사이트가 쓰는 모든 게시판(캐릭터·파티 구성·연주·핑크퍼스·궤도 너머·과거의 잔상·나만의 조합)을 열고 그 밖은 막는다', async () => {
  const toml = readFileSync(new URL('../../apps/worker/wrangler.toml', import.meta.url), 'utf8');
  const line = toml.split('\n').find(l => /^BOARD_PATTERN\s*=/.test(l)); assert.ok(line, 'wrangler.toml 에 BOARD_PATTERN 이 켜져 있어야 함(주석 아님)');
  const pat = JSON.parse(/=\s*(".*?")\s*(#|$)/.exec(line)[1]); // TOML 기본 문자열 → 실제 정규식
  assert.equal(pat, '^(party|p\\d{2,3}|play|pinkpus|karma|illusion|customParty)$', 'README·worker.js 주석의 예시와 같은 값');
  for (const b of ['play', 'pinkpus', 'karma', 'illusion', 'customParty']) assert.ok(pat.includes(b), b + ' 포함');
  const e = { ...env, BOARD_PATTERN: pat }; mockGitHub();
  // 사이트 코드에 적힌 게시판 이름과 같은지(이름이 바뀌면 이 시험이 알려 줌)
  const play = readFileSync(new URL('../../apps/web/src/features/boards/play.js', import.meta.url), 'utf8'), pink = readFileSync(new URL('../../apps/web/src/features/boards/pinkpus.js', import.meta.url), 'utf8');
  const customParty = readFileSync(new URL('../../apps/web/src/features/boards/customParty.js', import.meta.url), 'utf8');
  const multi = readFileSync(new URL('../../apps/web/src/features/parties/multi-board.js', import.meta.url), 'utf8');
  assert.match(play, /\bid: 'play'/); assert.match(pink, /\bid: 'pinkpus'/); assert.match(customParty, /\bid: 'customParty'/);
  assert.match(multi, /\bid: 'karma'/); assert.match(multi, /\bid: 'illusion'/);
  for (const cid of ['play', 'pinkpus', 'karma', 'illusion', 'customParty', 'party', 'p01', 'p28', 'p100']) assert.equal((await worker.fetch(req('GET', '/c/' + cid), e)).status, 200, cid + ' 열림');
  for (const cid of ['guitar', 'admin', 'play2', 'p1']) assert.equal((await worker.fetch(req('GET', '/c/' + cid), e)).status, 404, cid + ' 막힘');
});

// ── 관리자 삭제: 남의 코멘트를 지우면 내용만 비우고 자리는 남겨요(g:2, 화면에는 '수감된 댓글입니다.') ──
import { createHash } from 'node:crypto';
const sha = s => createHash('sha256').update(s).digest('hex');
const ADMTOK = sha('nte-mt-tok:ADMIN-TEST'), ADMHASH = sha('nte-adm-srv:' + ADMTOK), KEY3 = 'c'.repeat(32);   // 표식(브라우저에 저장) → 서버 비밀 변수는 그 해시
const U = k => sha('nte-cm:' + k).slice(0, 24);   // 서버가 글에 붙이는 글쓴이 번호(= 열쇠 해시 앞 12바이트)
const aenv = { ...env, ADMIN_HASH: ADMHASH };
const acall = (method, path, body, e = aenv) => worker.fetch(req(method, path, body), e);
function seed(st, cid, items) { st.files['comments/' + cid + '.json'] = { sha: 's0', content: enc({ items }) }; }
const mkIt = (cid, i, k, over = {}) => ({ i, k: cid, t: 1700000000000 + seq, v: 'AAAAAAAAAAAAAAAA', d: 'A'.repeat(32), u: U(k), ...over });

test('관리자 삭제: 남의 최상위 글은 내용만 비우고 g:2 로 남고, 답글은 그대로이며 글쓴이 번호는 유지된다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'top', KEY), mkIt(cid, 'rp1', KEY2, { p: 'top' })]);
  const r = await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK }); assert.equal(r.status, 200);
  const top = stored(st, cid).find(x => x.i === 'top');
  assert.deepEqual({ g: top.g, v: top.v, d: top.d, u: top.u, p: top.p }, { g: 2, v: '', d: '', u: U(KEY), p: undefined });
  assert.equal(stored(st, cid).find(x => x.i === 'rp1').d, 'A'.repeat(32), '답글은 그대로');
  assert.equal((await (await call('GET', '/c/' + cid)).json()).items.find(x => x.i === 'top').g, 2, '읽기 응답에도 g:2');
});

test('관리자 삭제: 답글도 부모 아래 자리(p)를 유지한 채 g:2 로 남는다. 부모가 작성자 삭제(g:1)여도 관리자가 지운 자리(g:2)가 남아 있으면 부모도 남는다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'top', KEY), mkIt(cid, 'rp1', KEY2, { p: 'top' })]);
  assert.equal((await acall('DELETE', `/c/${cid}/rp1`, { k: KEY3, adm: ADMTOK })).status, 200);
  const rp = stored(st, cid).find(x => x.i === 'rp1'); assert.equal(rp.g, 2); assert.equal(rp.p, 'top'); assert.equal(rp.d, '');
  assert.equal((await call('DELETE', `/c/${cid}/top`, { k: KEY })).status, 200);   // 작성자가 부모를 지움 → 답글(g:2)이 있으니 g:1 로 남음
  assert.deepEqual(stored(st, cid).map(x => [x.i, x.g]), [['top', 1], ['rp1', 2]]);
  assert.equal((await call('DELETE', `/c/${cid}/rp1`, { k: KEY2 })).status, 404, '이미 지워진 자리는 작성자도 지울 수 없어요(gone)');
});

test('관리자 삭제: g:2 부모는 마지막 답글이 지워져도 자동 정리되지 않고(g:1 만 정리), 관리자가 지운 자리는 수정·투표·답글·재삭제가 모두 막힌다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'top', KEY), mkIt(cid, 'rp1', KEY2, { p: 'top' }), mkIt(cid, 'solo', KEY2)]);
  await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK });
  assert.equal((await call('DELETE', `/c/${cid}/rp1`, { k: KEY2 })).status, 200);   // 마지막 답글을 작성자가 지움
  assert.deepEqual(stored(st, cid).map(x => [x.i, x.g]), [['top', 2], ['solo', undefined]], 'g:2 는 남고 답글만 사라져요');
  assert.equal((await call('PUT', `/c/${cid}/top`, { k: KEY, v: 'AAAAAAAAAAAAAAAA', d: 'C'.repeat(32) })).status, 404, '수정 불가');
  assert.equal((await call('POST', `/c/${cid}/top/vote`, { k: KEY2, v: 'up' })).status, 404, '투표 불가');
  assert.equal((await call('POST', '/c/' + cid, { k: KEY2, item: item('rp9', { p: 'top' }) })).status, 404, '답글 불가');
  assert.equal((await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK })).status, 404, '관리자도 다시 지울 수 없어요(gone)');
});

test('관리자 삭제 거절: 표식이 틀리거나(403 not_admin) 서버에 ADMIN_HASH 가 없거나(403 admin_off) DELETE 가 아니면 아무것도 바뀌지 않고, 작성자 삭제로 둔갑하지 않는다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'top', KEY)]); const before = st.files['comments/' + cid + '.json'].content;
  for (const adm of ['0'.repeat(64), sha('nte-mt-tok:WRONG'), ADMHASH, 'x', 123, null]) { const r = await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm }); assert.equal(r.status, 403, String(adm).slice(0, 10)); assert.ok(['not_admin', 'admin_off'].includes((await r.json()).error)); }
  assert.equal((await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK }, env)).status, 403, '서버에 ADMIN_HASH 없음'); assert.equal((await (await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK }, env)).json()).error, 'admin_off');
  assert.equal((await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm: ADMTOK }, { ...env, ADMIN_HASH: 'zz' })).status, 403, '잘못된 설정값도 거절');
  assert.equal((await acall('PUT', `/c/${cid}/top`, { k: KEY, adm: ADMTOK, v: 'AAAAAAAAAAAAAAAA', d: 'C'.repeat(32) })).status, 400, 'DELETE 외에는 adm 불가');
  assert.equal((await acall('POST', '/c/' + cid, { k: KEY3, adm: ADMTOK, item: item('x1') })).status, 400);
  assert.equal((await call('DELETE', `/c/${cid}/top`, { k: KEY3 })).status, 403, 'adm 없는 남의 글 삭제는 그대로 not_yours');
  assert.equal(puts(st), 0, 'PUT 없음'); assert.equal(st.files['comments/' + cid + '.json'].content, before, '저장 파일 그대로');
});

test('관리자가 자기 글을 지우면 작성자 삭제와 같고(답글이 없으면 사라짐), 허용되지 않은 출처의 관리자 삭제는 403 이다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'mine', KEY3)]);
  assert.equal((await acall('DELETE', `/c/${cid}/mine`, { k: KEY3, adm: ADMTOK })).status, 200); assert.equal(stored(st, cid).length, 0);
  seed(st, cid, [mkIt(cid, 'top', KEY)]);
  const bad = await worker.fetch(new Request('http://w/c/' + cid + '/top', { method: 'DELETE', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ k: KEY3, adm: ADMTOK }) }), aenv);
  assert.equal(bad.status, 403); assert.equal(stored(st, cid).length, 1);
});

test('관리자 삭제 로그·응답에 표식·ADMIN_HASH 가 나오지 않고, /meta 는 기능만 알린다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [mkIt(cid, 'top', KEY)]); const logs = [];
  const orig = { log: console.log, error: console.error, warn: console.warn }; console.log = console.error = console.warn = (...a) => logs.push(a.join(' '));
  let bodies = [];
  try { for (const adm of [ADMTOK, '1'.repeat(64)]) bodies.push(await (await acall('DELETE', `/c/${cid}/top`, { k: KEY3, adm })).text()); bodies.push(await (await acall('GET', '/meta', undefined)).text()); } finally { Object.assign(console, orig); }
  const all = logs.join('\n') + bodies.join('\n');
  assert.ok(!all.includes(ADMTOK) && !all.includes(ADMHASH) && !all.includes(KEY3), '표식·해시·열쇠가 응답·로그에 없어요');
  assert.ok(JSON.parse(bodies[2]).features.includes('admin-delete'));
});

test('시즌 2 접수 마감은 서버 시간 기준이며 답글과 다른 게시판에는 적용하지 않는다', async () => {
  const st=mockGitHub(), cid='customParty', end=Date.parse('2027-02-02T15:00:00Z');
  const original=Date.now;
  let now=end-1;
  Date.now=()=>now;
  try {
    assert.equal((await post(cid,item('early'))).status,200);
    assert.equal(stored(st,cid)[0].t,end-1);
    now=end;
    const late=await post(cid,item('late',{t:end-1}),KEY2);
    assert.equal(late.status,403);
    assert.equal((await late.json()).error,'closed');
    assert.equal((await call('PUT','/c/customParty/early',{k:KEY,...item('early')})).status,403);
    assert.equal(puts(st),1);
    assert.equal((await post(cid,item('reply',{p:'early'}),KEY2)).status,200);
    assert.equal((await post(nid(),item('ok'))).status,200);
  } finally { Date.now=original; }
});

test('시즌 2 파일 첨부는 저장소 연결 시에만 허용하고 마감, 구간 재생, 삭제를 처리한다', async () => {
  mockGitHub();
  const end=Date.parse('2027-02-02T15:00:00Z'), original=Date.now, blobs=new Map();
  let now=end-86400000, finish=now;
  Date.now=()=>now;
  const target={...env,VIDEOS:{
    async put(k,file,meta){ blobs.set(k,{file,size:file.size,...meta}); now=finish; },
    async head(k){return blobs.get(k);},
    async get(k,{range:{offset,length}}){return {body:blobs.get(k).file.slice(offset,offset+length).stream()};},
    async delete(k){blobs.delete(k);}
  }};
  const path='/c/customParty';
  async function add(i, body='0000ftypisom', cfg=target, twice=false){
    const f=new FormData();
    f.append('data',JSON.stringify({k:KEY,item:item(i)}));
    const blob=new Blob([body],{type:'video/mp4'});
    f.append('video',blob,'video');
    if(twice) f.append('video',blob,'second');
    const r=new Request('http://w'+path,{method:'POST',headers:{Origin:ORIGIN},body:f});
    r.headers.set('Content-Length',String((await r.clone().arrayBuffer()).byteLength));
    return worker.fetch(r,cfg);
  }
  try {
    assert.equal((await (await worker.fetch(req('GET','/meta'),target)).json()).contestVideo,true);
    assert.equal((await add('off','0000ftypisom',env)).status,400);
    assert.equal((await add('bad','plain text')).status,400);
    assert.equal((await add('two','0000ftypisom',target,true)).status,400);
    assert.equal(blobs.size,0);
    const result=await add('video1');
    assert.equal(result.status,200);
    const {clip}= (await result.json()).items.find(it=>it.i==='video1');
    assert.equal(blobs.size,1);
    const url=path+'/video1/'+clip;
    const part=await worker.fetch(req('GET',url,undefined,{Range:'bytes=4-7'}),target);
    assert.equal(part.status,206);
    assert.equal(await part.text(),'ftyp');
    assert.equal((await worker.fetch(req('DELETE',path+'/video1',{k:KEY}),target)).status,200);
    assert.equal(blobs.size,0);
    assert.equal((await worker.fetch(req('GET',url),target)).status,404);
    now=end-1; finish=end;
    assert.equal((await add('atmidnight')).status,403);
    assert.equal(blobs.size,0);
    assert.equal((await add('toolate')).status,403);
  } finally { Date.now=original; }
});
