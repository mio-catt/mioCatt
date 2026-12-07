// /api/v1 자동 검증 + 구형(/c/…)과의 호환 검증. 실행: node --test tests/worker/api-v1.test.mjs
// GitHub 를 흉내 내는 가짜 fetch 로 Worker 를 직접 호출하고, 저장소에 몇 번 쓰였는지까지 단언합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../apps/worker/src/worker.js';

const ORIGIN = 'https://site.example';
const K1 = 'a'.repeat(32), K2 = 'b'.repeat(32), K3 = 'c'.repeat(32);
const env = { GITHUB_TOKEN: 'T', REPO: 'o/r', ALLOWED_ORIGINS: ORIGIN, RATE_READ: '100000', RATE_WRITE: '100000' }; // 사용 한도는 worker.test.mjs 에서 따로 확인
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64');
const IV = 'AAAAAAAAAAAAAAAA', DATA = 'A'.repeat(32), DATA2 = 'B'.repeat(32);
let seq = 0; const nid = () => 'v1board' + (++seq);

function mockGitHub() {
  const st = { files: {}, calls: [], shaN: 0, putMode: null };
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).split('/contents/')[1], m = init.method || 'GET';
    st.calls.push(m + ' ' + path);
    if (m === 'GET') { const f = st.files[path]; return f ? new Response(JSON.stringify({ sha: f.sha, content: f.content, size: f.content.length }), { status: 200 }) : new Response('{}', { status: 404 }); }
    if (st.putMode === 'abort') throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
    const b = JSON.parse(init.body), cur = st.files[path];
    if ((cur && b.sha !== cur.sha) || (!cur && b.sha)) return new Response('{}', { status: 409 });
    st.files[path] = { sha: 's' + (++st.shaN), content: b.content };
    return new Response(JSON.stringify({ content: { sha: st.files[path].sha } }), { status: 200 });
  };
  return st;
}
const puts = st => st.calls.filter(c => c.startsWith('PUT')).length;
const stored = (st, cid) => JSON.parse(Buffer.from(st.files['comments/' + cid + '.json'].content, 'base64').toString()).items;
const seed = (st, cid, items) => { st.files['comments/' + cid + '.json'] = { sha: 's0', content: enc({ items }) }; };
// me(키)로 /api/v1 호출. 본문은 객체, 키는 헤더
const api = (method, path, { key, body, origin = ORIGIN } = {}) => worker.fetch(new Request('http://w/api/v1' + path, {
  method, headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json', ...(key ? { 'X-Author-Key': key } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
const legacy = (method, path, body) => worker.fetch(new Request('http://w' + path, { method, headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
const J = async r => r.json();
const cm = (workKey, over = {}) => ({ workKey, iv: IV, data: DATA, ...over });
const meta = (ti = '파티', m = [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }, { r: '서포터', o: [['p02', 2]] }]) => ({ ti, m });
const row = (i, t, over = {}) => ({ i, k: over.k, t, v: IV, d: DATA, u: over.u || 'u'.repeat(24), ...over });

test('작성 → 목록: 같은 시각에 쓴 글도 정렬 기준+글 ID 로 빠짐없이·겹침 없이 넘어간다', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, ['a', 'b', 'c', 'd', 'e'].map(i => row(i, 1000, { k: cid })));
  const seen = []; let cursor = null;
  for (let n = 0; n < 6; n++) {
    const r = await api('GET', `/characters/${cid}/comments?limit=2${cursor ? '&cursor=' + cursor : ''}`); assert.equal(r.status, 200);
    const j = await J(r); seen.push(...j.items.map(x => x.workKey)); cursor = j.nextCursor;
    if (n === 0) seed(st, cid, [...['a', 'b', 'c', 'd', 'e'].map(i => row(i, 1000, { k: cid })), row('zz', 2000, { k: cid })]); // 넘기는 도중에 새 글이 올라와도
    if (!cursor) break;
  }
  assert.equal(new Set(seen).size, seen.length, '중복');
  assert.ok(['a', 'b', 'c', 'd', 'e'].every(x => seen.includes(x)), '빠진 글: ' + seen);
  assert.ok(!seen.includes('zz') || seen.indexOf('zz') === 0, '새 글은 이미 지나간 쪽에 끼어들지 않는다');
});

test('커서 정렬 기준이 다르거나 깨졌으면 400 invalid_request(field=query.cursor), limit 범위 검사', async () => {
  const st = mockGitHub(), cid = nid(); seed(st, cid, [row('a', 1, { k: cid }), row('b', 2, { k: cid })]);
  const j = await J(await api('GET', `/characters/${cid}/comments?limit=1`)); assert.ok(j.nextCursor);
  for (const q of [`sort=old&cursor=${j.nextCursor}`, 'cursor=%%%', 'limit=0', 'limit=101', 'limit=x', 'sort=zzz']) {
    const r = await api('GET', `/characters/${cid}/comments?${q}`), e = (await J(r)).error; assert.equal(r.status, 400, q); assert.equal(e.code, 'invalid_request'); assert.equal(e.retryable, false); assert.ok(e.field, q);
  }
});

test('공개 응답에는 추천·비추천을 한 사람의 번호가 없고, 개수와 내 선택만 있다', async () => {
  const st = mockGitHub(), cid = nid();
  seed(st, cid, [row('p1', 1, { k: cid, up: ['voter000001', 'voter000002'], dn: ['voter000003'] })]);
  const raw = await (await api('GET', `/characters/${cid}/comments`)).text();
  assert.ok(!/voter0000/.test(raw), '투표자 번호가 노출됨'); assert.ok(!/"up":\[|"dn":\[/.test(raw));
  const it = JSON.parse(raw).items.find(x => x.workKey === 'p1'); assert.deepEqual(it.counts, { up: 2, down: 1 }); assert.equal(it.myVote, undefined, '키가 없으면 내 선택은 없음');
});

test('추천·비추천: PUT 으로 등록, DELETE 로 취소, 내 글은 403, 같은 선택 반복은 저장소에 쓰지 않는다', async () => {
  const st = mockGitHub(), cid = nid();
  const c = await J(await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('c1') })); const id = c.item.id; assert.equal(id, cid + '.c1');
  let r = await api('PUT', `/comments/${id}/vote`, { key: K1, body: { value: 'up' } }); assert.equal(r.status, 403); assert.equal((await J(r)).error.code, 'self_vote');
  r = await api('PUT', `/comments/${id}/vote`, { key: K2, body: { value: 'up' } }); assert.equal(r.status, 200); let j = await J(r);
  assert.deepEqual(j.item.counts, { up: 1, down: 0 }); assert.equal(j.item.myVote, 'up'); assert.ok(!/"up":\[/.test(JSON.stringify(j)));
  const n = puts(st); await api('PUT', `/comments/${id}/vote`, { key: K2, body: { value: 'up' } }); assert.equal(puts(st), n, '같은 선택은 쓰지 않음');
  j = await J(await api('PUT', `/comments/${id}/vote`, { key: K2, body: { value: 'down' } })); assert.deepEqual(j.item.counts, { up: 0, down: 1 });
  j = await J(await api('DELETE', `/comments/${id}/vote`, { key: K2 })); assert.deepEqual(j.item.counts, { up: 0, down: 0 }); assert.equal(j.item.myVote, null);
  r = await api('PUT', `/comments/${id}/vote`, { key: K2, body: { value: 'sideways' } }); assert.equal(r.status, 400); assert.equal((await J(r)).error.field, 'body.value');
  // 내 선택은 읽을 때 키를 보내면 보인다
  await api('PUT', `/comments/${id}/vote`, { key: K2, body: { value: 'up' } });
  const mine = (await J(await api('GET', `/characters/${cid}/comments`, { key: K2 }))).items[0]; assert.equal(mine.myVote, 'up'); assert.equal(mine.mine, false);
});

test('수정: 조회 당시 리비전이 맞으면 성공, 오래됐으면 409 revision_conflict(권한 오류 403 과 구분)', async () => {
  const st = mockGitHub(), cid = nid();
  const c = (await J(await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('c1') }))).item; assert.equal(c.rev, 1);
  let r = await api('PATCH', `/comments/${c.id}`, { key: K2, body: { rev: 1, iv: IV, data: DATA2 } }); assert.equal(r.status, 403); assert.equal((await J(r)).error.code, 'not_author');
  r = await api('PATCH', `/comments/${c.id}`, { key: K1, body: { rev: 1, iv: IV, data: DATA2 } }); assert.equal(r.status, 200); const j = await J(r); assert.equal(j.item.rev, 2); assert.equal(j.item.data, DATA2); assert.equal(typeof j.item.editedAt, 'number');
  r = await api('PATCH', `/comments/${c.id}`, { key: K1, body: { rev: 1, iv: IV, data: DATA } }); assert.equal(r.status, 409); const e = (await J(r)).error;
  assert.equal(e.code, 'revision_conflict'); assert.equal(e.currentRev, 2); assert.equal(e.retryable, false); assert.equal(stored(st, cid)[0].d, DATA2, '충돌한 수정은 저장되지 않음');
  r = await api('PATCH', `/comments/${c.id}`, { key: K1, body: { iv: IV, data: DATA } }); assert.equal(r.status, 400); assert.equal((await J(r)).error.field, 'body.rev');
});

test('구형 클라이언트의 수정도 리비전을 올려서, 새 API 로 보던 사람이 충돌을 알게 된다', async () => {
  const st = mockGitHub(), cid = nid(); const key = K1;
  await api('POST', `/characters/${cid}/comments`, { key, body: cm('c1') });
  const r = await legacy('PUT', `/c/${cid}/c1`, { k: key, v: IV, d: DATA2 }); assert.equal(r.status, 200);
  const stale = await api('PATCH', `/comments/${cid}.c1`, { key, body: { rev: 1, iv: IV, data: DATA } }); assert.equal(stale.status, 409);
});

test('호환: 같은 작업 키가 구형·새 API 양쪽으로 와도 한 번만 저장된다(어느 쪽이 먼저든)', async () => {
  const st = mockGitHub(), cid = nid();
  // 구형이 먼저 → 새 API 재시도
  const r1 = await legacy('POST', `/c/${cid}`, { k: K1, item: { i: 'same', v: IV, d: DATA } }); assert.equal(r1.status, 200);
  const r2 = await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('same') }); assert.equal(r2.status, 200); assert.equal((await J(r2)).replayed, true);
  assert.equal(stored(st, cid).length, 1); assert.equal(puts(st), 1);
  // 새 API 가 먼저 → 구형 재시도
  const c2 = nid(); const s2 = mockGitHub();
  await api('POST', `/characters/${c2}/comments`, { key: K1, body: cm('same2') });
  const r3 = await legacy('POST', `/c/${c2}`, { k: K1, item: { i: 'same2', v: IV, d: DATA } }); assert.equal(r3.status, 200);
  assert.equal(stored(s2, c2).length, 1); assert.equal(puts(s2), 1);
  // 내용이 다르면 어느 쪽이든 충돌
  const r4 = await api('POST', `/characters/${c2}/comments`, { key: K1, body: cm('same2', { data: DATA2 }) }); assert.equal(r4.status, 409); assert.equal((await J(r4)).error.code, 'duplicate_key');
  const r5 = await legacy('POST', `/c/${c2}`, { k: K2, item: { i: 'same2', v: IV, d: DATA } }); assert.equal(r5.status, 409);
});

test('호환: 한쪽에서 쓴 글이 다른 쪽에서 바로 보인다(저장 정본이 하나)', async () => {
  const st = mockGitHub(), cid = nid();
  await legacy('POST', `/c/${cid}`, { k: K1, item: { i: 'old1', v: IV, d: DATA } });
  const j = await J(await api('GET', `/characters/${cid}/comments`)); assert.equal(j.items.length, 1); assert.equal(j.items[0].rev, 1); assert.equal(j.items[0].id, cid + '.old1');
  await api('POST', `/characters/${cid}/comments`, { key: K2, body: cm('new1') });
  const l = await J(await legacy('GET', `/c/${cid}`)); assert.deepEqual(l.items.map(x => x.i).sort(), ['new1', 'old1']);
  assert.ok(l.items.every(x => !('pm' in x) && !('rev' in x) && !('meta' in x) && Number.isInteger(x.r)), '구형 응답은 수정 번호 r 만 더해지고 새 API 필드는 새지 않음');
});

test('답글: 작성·커서 조회, 부모를 지우면 삭제 표시로 남고 답글 수가 맞는다', async () => {
  const st = mockGitHub(), cid = nid();
  const top = (await J(await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('t1') }))).item;
  for (const [k, w] of [[K2, 'r1'], [K3, 'r2']]) { const r = await api('POST', `/comments/${top.id}/replies`, { key: k, body: cm(w) }); assert.equal(r.status, 201); assert.equal((await J(r)).item.parentId, top.id); }
  const list = await J(await api('GET', `/characters/${cid}/comments`)); assert.equal(list.items[0].replyCount, 2);
  const p1 = await J(await api('GET', `/comments/${top.id}/replies?limit=1`)); assert.equal(p1.items.length, 1); assert.ok(p1.nextCursor);
  const p2 = await J(await api('GET', `/comments/${top.id}/replies?limit=1&cursor=${p1.nextCursor}`)); assert.equal(p2.items.length, 1); assert.equal(p2.nextCursor, null); assert.notEqual(p1.items[0].id, p2.items[0].id);
  const del = await J(await api('DELETE', `/comments/${top.id}`, { key: K1 })); assert.equal(del.deleted, true); assert.equal(del.tombstone, true);
  const after = (await J(await api('GET', `/characters/${cid}/comments`))).items[0]; assert.equal(after.deleted, true); assert.equal(after.data, ''); assert.equal(after.replyCount, 2);
});

test('COM-04: 부모가 지워진 뒤에도 답글은 남고, 마지막 답글을 지우면 삭제 표시도 함께 사라진다', async () => {
  const st = mockGitHub(), cid = nid();
  const top = (await J(await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('t1') }))).item;
  const r1 = (await J(await api('POST', `/comments/${top.id}/replies`, { key: K2, body: cm('r1') }))).item;
  const r2 = (await J(await api('POST', `/comments/${top.id}/replies`, { key: K3, body: cm('r2') }))).item;
  assert.equal((await J(await api('DELETE', `/comments/${top.id}`, { key: K1 }))).tombstone, true);
  let reps = await J(await api('GET', `/comments/${top.id}/replies`)); assert.equal(reps.items.length, 2, '부모가 지워져도 답글은 보여요');
  assert.equal((await J(await api('DELETE', `/comments/${r1.id}`, { key: K2 }))).deleted, true);
  assert.equal((await J(await api('GET', `/characters/${cid}/comments`))).items[0].deleted, true, '답글이 남아 있으면 삭제 표시도 남아요');
  assert.equal((await J(await api('DELETE', `/comments/${r2.id}`, { key: K3 }))).deleted, true);
  assert.deepEqual((await J(await api('GET', `/characters/${cid}/comments`))).items, [], '마지막 답글까지 지우면 삭제 표시도 사라져요');
});

test('파티: 슬롯 정보와 함께 작성, 캐릭터·돌파 조건으로 검색, 정렬, 예전(구형) 글은 조건 검색에서 빠지고 알려 준다', async () => {
  const st = mockGitHub();
  const a = await api('POST', '/parties', { key: K1, body: { ...cm('pa'), meta: meta('A팀', [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }, { r: '서포터', o: [['p02', 2]] }]) } }); assert.equal(a.status, 201);
  const b = await api('POST', '/parties', { key: K2, body: { ...cm('pb'), meta: meta('B팀', [{ r: '딜러', o: [['p18', 0]] }]) } }); assert.equal(b.status, 201);
  const old = await legacy('POST', '/c/party', { k: K3, item: { i: 'old', v: IV, d: DATA } }); assert.equal(old.status, 200); // 구형 클라이언트가 올린 암호문뿐인 파티
  const all = await J(await api('GET', '/parties')); assert.equal(all.items.length, 3); assert.equal(all.unindexedExcluded, undefined);
  assert.equal(all.items.find(x => x.workKey === 'old').meta, null);
  let j = await J(await api('GET', '/parties?char=p18')); assert.deepEqual(j.items.map(x => x.workKey).sort(), ['pa', 'pb']); assert.equal(j.unindexedExcluded, 1);
  j = await J(await api('GET', '/parties?char=p18,p02')); assert.deepEqual(j.items.map(x => x.workKey), ['pa']);
  j = await J(await api('GET', '/parties?char=p11')); assert.deepEqual(j.items.map(x => x.workKey), ['pa'], '대체 후보로 들어 있는 캐릭터도 찾는다');
  // 돌파 조건: A팀은 (슬롯1 최소 0 = p11) , (슬롯2 2) → 필요 2돌, B팀은 0돌
  j = await J(await api('GET', '/parties?maxAwakening=1')); assert.deepEqual(j.items.map(x => x.workKey), ['pb']);
  j = await J(await api('GET', '/parties?maxAwakening=2')); assert.deepEqual(j.items.map(x => x.workKey).sort(), ['pa', 'pb']);
  await api('PUT', '/parties/party.pb/vote', { key: K1, body: { value: 'up' } });
  j = await J(await api('GET', '/parties?sort=up&limit=1')); assert.equal(j.items[0].workKey, 'pb'); assert.ok(j.nextCursor);
  const detail = await J(await api('GET', '/parties/party.pa')); assert.equal(detail.item.meta.ti, 'A팀'); assert.deepEqual(detail.item.meta.m[0].o, [['p18', 1], ['p11', 0]]);
  for (const q of ['maxAwakening=9', 'char=bad id', 'sort=nope']) assert.equal((await api('GET', '/parties?' + q)).status, 400, q);
});

test('파티 작성·수정은 슬롯 정보(meta)가 필수이고 형식이 틀리면 field 를 알려 준다. 수정하면 검색 정보도 함께 바뀐다', async () => {
  const st = mockGitHub();
  for (const bad of [undefined, { ti: '', m: [] }, { ti: 'x', m: [{ o: [] }] }, { ti: 'x', m: [{ o: [['p1', 7]] }] }, { ti: 'x', m: [{ o: [['p1', 1.5]] }] }, { ti: 'x'.repeat(41), m: [{ o: [['p1', 1]] }] }, { ti: 'x', m: Array(5).fill({ o: [['p1', 1]] }) }]) {
    const r = await api('POST', '/parties', { key: K1, body: { ...cm('px'), meta: bad } }); assert.equal(r.status, 400); assert.equal((await J(r)).error.field, 'body.meta');
  }
  assert.equal(puts(st), 0);
  const p = (await J(await api('POST', '/parties', { key: K1, body: { ...cm('pe'), meta: meta('처음', [{ o: [['p18', 0]] }]) } }))).item;
  const r = await api('PATCH', `/parties/${p.id}`, { key: K1, body: { rev: 1, iv: IV, data: DATA2, meta: meta('바뀜', [{ o: [['p02', 0]] }]) } }); assert.equal(r.status, 200);
  assert.equal((await J(await api('GET', '/parties?char=p18'))).items.length, 0); assert.equal((await J(await api('GET', '/parties?char=p02'))).items.length, 1);
  // 구형 클라이언트가 본문만 고치면 낡은 슬롯 정보가 남지 않도록 검색에서 빠진다
  await legacy('PUT', `/c/party/pe`, { k: K1, v: IV, d: DATA }); assert.equal((await J(await api('GET', '/parties?char=p02'))).items.length, 0);
});

test('파티 댓글·삭제: 파티 API 와 댓글 API 가 서로의 글을 건드리지 않는다', async () => {
  const st = mockGitHub();
  const p = (await J(await api('POST', '/parties', { key: K1, body: { ...cm('pp'), meta: meta() } }))).item;
  let r = await api('POST', `/parties/${p.id}/comments`, { key: K2, body: cm('pc1') }); assert.equal(r.status, 201);
  assert.equal((await J(await api('GET', '/parties'))).items[0].replyCount, 1);
  const kids = await J(await api('GET', `/parties/${p.id}/comments`)); assert.equal(kids.items.length, 1);
  // 파티 글을 댓글 API 로 고치거나 지우거나 추천할 수 없다 / 반대로 댓글을 파티 API 로도 못 한다
  assert.equal((await api('PATCH', `/comments/${p.id}`, { key: K1, body: { rev: 1, iv: IV, data: DATA } })).status, 404);
  assert.equal((await api('DELETE', `/comments/${p.id}`, { key: K1 })).status, 404);
  assert.equal((await api('PUT', `/comments/${p.id}/vote`, { key: K2, body: { value: 'up' } })).status, 404);
  assert.equal((await api('DELETE', '/parties/party.pc1', { key: K2 })).status, 404);
  assert.equal((await api('POST', `/characters/party/comments`, { key: K1, body: cm('zz') })).status, 404);
  // 파티 댓글은 댓글 API 로 추천할 수 있다
  assert.equal((await api('PUT', '/comments/party.pc1/vote', { key: K1, body: { value: 'up' } })).status, 200);
  // 댓글이 달린 파티를 지우면 삭제 표시로 남고, 목록에서는 빠진다
  const del = await J(await api('DELETE', `/parties/${p.id}`, { key: K1 })); assert.equal(del.tombstone, true);
  assert.equal((await J(await api('GET', '/parties'))).items.length, 0);
});

test('오류 형식: 코드·재시도 가능 여부·잘못된 입력 위치. 키 없음 401, 허용 안 된 출처 403', async () => {
  const st = mockGitHub(), cid = nid();
  let r = await api('POST', `/characters/${cid}/comments`, { body: cm('a') }); assert.equal(r.status, 401); assert.equal((await J(r)).error.code, 'author_key_required');
  r = await api('POST', `/characters/${cid}/comments`, { key: 'short', body: cm('a') }); assert.equal(r.status, 400); assert.equal((await J(r)).error.field, 'header.X-Author-Key');
  r = await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('a'), origin: 'https://evil.example' }); assert.equal(r.status, 403); assert.equal((await J(r)).error.code, 'forbidden_origin');
  for (const [over, field] of [[{ workKey: 'bad id!' }, 'body.workKey'], [{ iv: 'x' }, 'body.iv'], [{ data: 'short' }, 'body.data']]) {
    r = await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('a', over) }); assert.equal(r.status, 400); const e = (await J(r)).error; assert.equal(e.field, field); assert.equal(e.retryable, false); assert.ok(e.message);
  }
  assert.equal((await api('POST', `/characters/${cid}/comments`, { key: K1, body: 'x' })).status, 400);
  assert.equal(puts(st), 0, '잘못된 요청은 저장소를 건드리지 않음');
  assert.equal((await api('GET', '/nothing')).status, 404);
  assert.equal((await api('GET', '/characters/bad id/comments')).status, 404);
  assert.equal((await api('GET', '/comments/nodot')).status, 404);
});

test('연속 작성은 429 + retryAfterMs(재시도 가능), 저장소 시간 초과는 502 retryable, 손상 파일은 503 retryable=false', async () => {
  const st = mockGitHub(), cid = nid();
  await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('a1') });
  let r = await api('POST', `/characters/${cid}/comments`, { key: K1, body: cm('a2') }); assert.equal(r.status, 429); let e = (await J(r)).error; assert.equal(e.code, 'rate_limited'); assert.equal(e.retryable, true); assert.ok(e.retryAfterMs > 0 && e.retryAfterMs <= 6000);
  st.putMode = 'abort'; r = await api('POST', `/characters/${cid}/comments`, { key: K2, body: cm('b1') }); assert.equal(r.status, 502); e = (await J(r)).error; assert.equal(e.code, 'upstream'); assert.equal(e.retryable, true);
  st.putMode = null; const bad = nid(); st.files['comments/' + bad + '.json'] = { sha: 's0', content: 'not-base64!!' };
  r = await api('GET', `/characters/${bad}/comments`); assert.equal(r.status, 503); e = (await J(r)).error; assert.equal(e.code, 'corrupt'); assert.equal(e.retryable, false);
});

test('CORS: PATCH 와 X-Author-Key 를 허용한 출처에만 알린다', async () => {
  const st = mockGitHub();
  const ok = await worker.fetch(new Request('http://w/api/v1/parties', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env); assert.equal(ok.status, 204);
  assert.match(ok.headers.get('Access-Control-Allow-Methods'), /PATCH/); assert.match(ok.headers.get('Access-Control-Allow-Headers'), /X-Author-Key/);
  const no = await worker.fetch(new Request('http://w/api/v1/parties', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }), env); assert.equal(no.status, 403); assert.equal(no.headers.get('Access-Control-Allow-Origin'), null);
});

test('§6 파티 제약: 슬롯 1~4, 후보 1~4, 돌파 0~6, 한 슬롯의 같은 후보 중복은 meta 가 거절된다', async () => {
  mockGitHub(); const post = (wk, m, key = K1) => api('POST', '/parties', { key, body: { workKey: wk, iv: IV, data: DATA, meta: m } });
  const ok = (id, lv = 0) => ({ r: '', o: [[id, lv]] });
  assert.equal((await post('w1', { ti: 't', m: [ok('p01'), ok('p02'), ok('p03'), ok('p04')] })).status, 201);   // 슬롯 4개까지
  const bads = {
    '슬롯 0개': { ti: 't', m: [] },
    '슬롯 5개': { ti: 't', m: [ok('p01'), ok('p02'), ok('p03'), ok('p04'), ok('p05')] },
    '후보 0개': { ti: 't', m: [{ r: '', o: [] }] },
    '후보 5개': { ti: 't', m: [{ r: '', o: [['p01', 0], ['p02', 0], ['p03', 0], ['p04', 0], ['p05', 0]] }] },
    '돌파 7': { ti: 't', m: [ok('p01', 7)] },
    '돌파 -1': { ti: 't', m: [ok('p01', -1)] },
    '돌파 소수': { ti: 't', m: [ok('p01', 1.5)] },
    '같은 슬롯에 같은 후보(우선순위 충돌)': { ti: 't', m: [{ r: '', o: [['p01', 0], ['p01', 3]] }] },
  };
  let n = 0;
  for (const [why, m] of Object.entries(bads)) assert.equal((await post('b' + n++, m)).status, 400, why);
  // 서로 다른 슬롯에 같은 캐릭터가 올라오는 건 허용(실제 배치에서 한 슬롯만 채우는 건 화면의 짝짓기가 맡아요)
  assert.equal((await post('w2', { ti: 't', m: [{ r: '', o: [['p01', 0], ['p02', 1]] }, { r: '', o: [['p01', 0]] }] }, K2)).status, 201);
});
