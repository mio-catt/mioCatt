// worker.js 자동 검증 (Node 18+).  실행: node --test tests/worker/worker.test.mjs
// GitHub 를 흉내 내는 가짜 fetch 로 Worker 를 직접 호출하고, '외부 저장소에 몇 번 어떤 요청이 갔는지'까지 단언합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../apps/worker/src/worker.js';

const ORIGIN = 'https://site.example';
const KEY = 'a'.repeat(32), KEY2 = 'b'.repeat(32);
const env = { GITHUB_TOKEN: 'T', REPO: 'o/r', ALLOWED_ORIGINS: ORIGIN };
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
