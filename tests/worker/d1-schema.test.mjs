// D1 제안 스키마·쓰기 문장 시험(이슈 #2 의 4번). 실행: node --test tests/worker/d1-schema.test.mjs
// node:sqlite(같은 SQLite 규칙) 위에서 제약·리비전 검사·배치 취소·삭제 규칙·검색 결과(현재 Worker 와 같은지)를 확인해요.
// 이것은 Cloudflare D1 자체에 대한 시험이 아니에요 — D1 에서 따로 확인할 항목은 docs/d1-evaluation.md 의 '실제 이전 전 확인표'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, batch, all, one, convert, reconcile, integrity, readBack } from '../../tools/migrate/d1_dryrun.mjs';
import * as S from '../../apps/worker/d1/statements.mjs';
import worker from '../../apps/worker/src/worker.js';

const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
const IV = 'AAAAAAAAAAAAAAAA', DATA = 'D'.repeat(40), DATA2 = 'E'.repeat(40);
const add = (db, p) => batch(db, [S.insertPost({ authorId: A, now: 1000, iv: IV, data: DATA, ...p })]);
const meta = (ti = '파티', m = [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }, { r: '서포터', o: [['p02', 2]] }]) => ({ ti, m });
const party = (db, workKey, over = {}) => batch(db, S.createPartyBatch({ workKey, authorId: A, now: 1000, iv: IV, data: DATA, meta: meta(), ...over }));
const count = (db, t) => one(db, ['SELECT COUNT(*) n FROM ' + t]).n;
const fails = (fn, re) => assert.throws(fn, e => re.test(e.message), String(re));

test('스키마 제약: 형식이 틀린 글은 데이터베이스가 거절한다', () => {
  const db = openDb();
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', authorId: 'xyz' }), /CHECK/);                        // 작성자 번호는 24자리 16진수
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', authorId: 'A'.repeat(24) }), /CHECK/);               // 대문자 16진수 아님
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', iv: 'short' }), /CHECK/);                            // iv 16자
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', data: '' }), /CHECK/);                               // 본문 비어 있으면 안 됨(삭제 표시만 예외)
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', data: 'x'.repeat(8193) }), /CHECK/);                 // 본문 8192자 상한
  fails(() => add(db, { boardId: 'p 01', workKey: 'ok1' }), /CHECK/);                                        // 게시판 문자 제한
  fails(() => add(db, { boardId: 'p01', workKey: 'a-b' }), /CHECK/);                                         // 작업키는 영문·숫자만
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', now: 0 }), /CHECK/);
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', rev: 0 }), /CHECK/);
  fails(() => add(db, { boardId: 'p01', workKey: 'ok1', deleted: true }), /CHECK/);                          // 삭제 표시인데 본문이 남아 있음
  assert.equal(count(db, 'posts'), 0);
  add(db, { boardId: 'p01', workKey: 'ok1' }); assert.equal(count(db, 'posts'), 1);
});

test('같은 작업키 재전송: 같은 내용은 성공(중복 글 없음), 다른 내용은 409, 게시판이 다르면 별개', () => {
  const db = openDb(); add(db, { boardId: 'p01', workKey: 'k1' });
  let err; try { add(db, { boardId: 'p01', workKey: 'k1' }); } catch (e) { err = e; }
  assert.ok(err && S.isDuplicateKeyError(err), '중복 키 오류로 인식');
  assert.deepEqual(S.addVerdict(one(db, S.selectPost('p01', 'k1')), { authorId: A, iv: IV, data: DATA }), { ok: true, replayed: true, status: 200 });
  assert.equal(S.addVerdict(one(db, S.selectPost('p01', 'k1')), { authorId: A, iv: IV, data: DATA2 }).status, 409);
  assert.equal(S.addVerdict(one(db, S.selectPost('p01', 'k1')), { authorId: B, iv: IV, data: DATA }).status, 409, '다른 작성자의 같은 작업키');
  add(db, { boardId: 'p02', workKey: 'k1' }); assert.equal(count(db, 'posts'), 2);
  assert.ok(!S.isDuplicateKeyError(new Error('CHECK constraint failed: x')));
});

test('답글: 부모는 같은 게시판의 최상위 글만, 답글이 달린 글은 지울 수 없다', () => {
  const db = openDb(); add(db, { boardId: 'p01', workKey: 'top' }); add(db, { boardId: 'p02', workKey: 'other' });
  add(db, { boardId: 'p01', workKey: 'r1', parentId: 'top' });
  fails(() => add(db, { boardId: 'p01', workKey: 'r2', parentId: 'r1' }), /FOREIGN KEY/);      // 답글에 단 답글(두 단계)
  fails(() => add(db, { boardId: 'p01', workKey: 'r3', parentId: 'other' }), /FOREIGN KEY/);   // 다른 게시판 글 아래
  fails(() => add(db, { boardId: 'p01', workKey: 'r4', parentId: 'none' }), /FOREIGN KEY/);    // 없는 글
  fails(() => db.exec("DELETE FROM posts WHERE id = 'p01.top'"), /FOREIGN KEY/);               // 답글 있는 글의 행 삭제
  assert.equal(count(db, 'posts'), 3);
});

test('파티 제약: 슬롯 1~4·후보 1~4·돌파 0~6·같은 슬롯 후보 중복 금지, 최상위 파티 게시판 글에만 붙는다', () => {
  const db = openDb();
  const bad = [
    ['슬롯 5개', meta('x', Array.from({ length: 5 }, () => ({ r: '', o: [['p01', 0]] })))],
    ['후보 5명', meta('x', [{ r: '', o: ['a', 'b', 'c', 'd', 'e'].map(c => [c, 0]) }])],
    ['돌파 7', meta('x', [{ r: '', o: [['p01', 7]] }])], ['돌파 -1', meta('x', [{ r: '', o: [['p01', -1]] }])], ['돌파 1.5', meta('x', [{ r: '', o: [['p01', 1.5]] }])],
    ['같은 슬롯 후보 중복', meta('x', [{ r: '', o: [['p01', 0], ['p01', 2]] }])], ['제목 41자', meta('x'.repeat(41))], ['역할 13자', meta('x', [{ r: 'r'.repeat(13), o: [['p01', 0]] }])],
    ['후보 ID 형식', meta('x', [{ r: '', o: [['p 01', 0]] }])],
  ];
  for (const [name, m] of bad) { assert.throws(() => party(db, 'w' + Math.random().toString(36).slice(2, 8), { meta: m }), /constraint|CHECK|UNIQUE/i, name); assert.equal(count(db, 'posts'), 0, name + ': 글도 남으면 안 됨(전부 취소)'); }
  party(db, 'okp', { meta: meta('같은 캐릭터가 다른 슬롯에', [{ r: 'a', o: [['p01', 0]] }, { r: 'b', o: [['p01', 3]] }]) }); // 다른 슬롯에 같은 캐릭터는 허용(매칭이 한 슬롯만 쓰게 해요)
  assert.equal(count(db, 'party_candidates'), 2);
  add(db, { boardId: 'p01', workKey: 'cm' });
  fails(() => db.exec("INSERT INTO party_posts (post_id, title) VALUES ('p01.cm', 't')"), /CHECK|FOREIGN KEY/); // 파티 게시판이 아님
  add(db, { boardId: 'party', workKey: 'top' }); add(db, { boardId: 'party', workKey: 'rep', parentId: 'top' });
  fails(() => db.exec("INSERT INTO party_posts (post_id, title) VALUES ('party.rep', 't')"), /FOREIGN KEY/);    // 답글에는 못 붙임
});

test('리비전 검사: 조회 당시 rev 와 같을 때만 수정되고, 낡은 rev 는 0행 + 409(currentRev), 덮어쓰지 않는다', () => {
  const db = openDb(); add(db, { boardId: 'p01', workKey: 'e1' });
  const seenByA = one(db, S.selectPostById('p01.e1')), seenByB = one(db, S.selectPostById('p01.e1')); assert.equal(seenByA.rev, 1);
  let r = batch(db, [S.updatePost({ id: 'p01.e1', authorId: A, rev: seenByA.rev, now: 2000, iv: IV, data: DATA2 })]); assert.equal(r[0].changes, 1);
  const after = one(db, S.selectPostById('p01.e1')); assert.deepEqual([after.rev, after.data, after.edited_at], [2, DATA2, 2000]);
  r = batch(db, [S.updatePost({ id: 'p01.e1', authorId: A, rev: seenByB.rev, now: 3000, iv: IV, data: 'Z'.repeat(40) })]); assert.equal(r[0].changes, 0, '두 번째 사람은 낡은 rev');
  const still = one(db, S.selectPostById('p01.e1')); assert.deepEqual([still.rev, still.data], [2, DATA2], '덮어쓰지 않음');
  assert.deepEqual(S.editVerdict(still, { authorId: A, rev: 1 }), { status: 409, error: 'revision_conflict', currentRev: 2 });
  assert.deepEqual(S.editVerdict(still, { authorId: A, rev: 1, iv: IV, data: DATA2 }), { status: 200, ok: true, replayed: true, rev: 2 }, '응답이 유실돼 같은 수정을 다시 보낸 경우는 성공');
  assert.equal(S.editVerdict(still, { authorId: A, rev: 1, iv: IV, data: 'Y'.repeat(40) }).status, 409, '내용이 다르면 충돌');
  assert.equal(S.editVerdict(still, { authorId: B, rev: 2 }).status, 403);
  assert.equal(S.editVerdict(undefined, { authorId: A, rev: 1 }).status, 404);
  r = batch(db, [S.updatePost({ id: 'p01.e1', authorId: B, rev: 2, now: 3000, iv: IV, data: DATA })]); assert.equal(r[0].changes, 0, '남의 글');
});

test('배치 취소: 중간에 하나라도 실패하면 앞선 쓰기까지 전부 되돌아간다(파티 글 + 슬롯 + 후보)', () => {
  const db = openDb(); party(db, 'p1');
  const base = { posts: count(db, 'posts'), slots: count(db, 'party_slots'), cands: count(db, 'party_candidates') };
  // 마지막 후보에서 실패: 글·슬롯·앞쪽 후보가 이미 들어간 뒤에 CHECK 위반
  assert.throws(() => party(db, 'p2', { meta: meta('x', [{ r: 'a', o: [['p01', 0]] }, { r: 'b', o: [['p02', 0], ['p03', 9]] }]) }), /CHECK/);
  assert.deepEqual({ posts: count(db, 'posts'), slots: count(db, 'party_slots'), cands: count(db, 'party_candidates') }, base);
  assert.equal(one(db, S.selectPost('party', 'p2')), undefined);
  // 같은 작업키로 다시 만들면 첫 문장에서 중복 오류, 기존 글은 그대로
  const before = one(db, S.selectPost('party', 'p1'));
  assert.throws(() => party(db, 'p1', { data: DATA2 }), e => S.isDuplicateKeyError(e));
  assert.deepEqual(one(db, S.selectPost('party', 'p1')), before); assert.deepEqual({ slots: count(db, 'party_slots'), cands: count(db, 'party_candidates') }, { slots: base.slots, cands: base.cands });
});

test('파티 수정 배치: rev 가 맞으면 본문·슬롯이 함께 바뀌고, 낡은 rev·남의 글이면 아무것도 안 바뀐다(가드)', () => {
  const db = openDb(); party(db, 'e1');
  const snap = () => JSON.stringify([all(db, ['SELECT * FROM posts']), all(db, ['SELECT * FROM party_posts']), all(db, ['SELECT * FROM party_slots']), all(db, ['SELECT * FROM party_candidates'])]);
  const orig = snap(), m2 = meta('바뀐 제목', [{ r: '새역할', o: [['p05', 3]] }]);
  // 낡은 rev
  let e; try { batch(db, S.editPartyBatch({ id: 'party.e1', authorId: A, rev: 7, now: 2000, iv: IV, data: DATA2, meta: m2 })); } catch (x) { e = x; }
  assert.ok(e && S.isGuardError(e), '가드 오류: ' + (e && e.message)); assert.equal(snap(), orig, '전부 그대로');
  assert.equal(S.editVerdict(one(db, S.selectPostById('party.e1')), { authorId: A, rev: 7 }).status, 409);
  // 남의 글
  e = null; try { batch(db, S.editPartyBatch({ id: 'party.e1', authorId: B, rev: 1, now: 2000, iv: IV, data: DATA2, meta: m2 })); } catch (x) { e = x; }
  assert.ok(e && S.isGuardError(e)); assert.equal(snap(), orig);
  // 정상
  batch(db, S.editPartyBatch({ id: 'party.e1', authorId: A, rev: 1, now: 2000, iv: IV, data: DATA2, meta: m2 }));
  const p = one(db, S.selectPostById('party.e1')); assert.deepEqual([p.rev, p.data, p.edited_at], [2, DATA2, 2000]);
  assert.deepEqual(readBack(db).party[0].pm, { ti: '바뀐 제목', m: [{ r: '새역할', o: [['p05', 3]] }] });
  // 가드를 통과한 뒤 새 슬롯 정보가 제약을 어기면(같은 슬롯 후보 중복) 본문 수정도 취소
  const mid = snap(); e = null;
  try { batch(db, S.editPartyBatch({ id: 'party.e1', authorId: A, rev: 2, now: 3000, iv: IV, data: 'Q'.repeat(40), meta: meta('x', [{ r: '', o: [['p01', 0], ['p01', 1]] }]) })); } catch (x) { e = x; }
  assert.ok(e && /UNIQUE/.test(e.message)); assert.equal(snap(), mid, '본문·rev 도 되돌아감');
  assert.equal(count(db, 'write_guard'), 0, '가드 표는 항상 비어 있음');
});

test('투표: 내 글·삭제된 글 금지, 같은 선택 반복은 바뀐 행 0, 변경·취소, 예전 표와 합산', () => {
  const db = openDb(); add(db, { boardId: 'p01', workKey: 'v1', legacyUp: 2, legacyDown: 1 });
  const vote = (voter, value) => batch(db, [S.putVote({ postId: 'p01.v1', voterId: voter, value, now: 5000 })])[0].changes;
  assert.equal(vote(A, 'up'), 0); assert.equal(S.voteVerdict(one(db, S.selectVoteContext('p01.v1', A)), { voterId: A, value: 'up' }).error, 'self_vote');
  assert.equal(vote(B, 'up'), 1); assert.equal(vote(B, 'up'), 0, '같은 선택 반복');
  assert.deepEqual(S.voteVerdict(one(db, S.selectVoteContext('p01.v1', B)), { voterId: B, value: 'up' }), { status: 200, ok: true, unchanged: true });
  assert.equal(vote(B, 'down'), 1, '선택 바꾸기'); assert.equal(count(db, 'votes'), 1, '한 사람 한 표');
  assert.equal(vote(C, 'up'), 1);
  const c = one(db, S.searchParties()) ; assert.equal(c, undefined); // 파티 글이 아니라서 검색에는 안 나옴
  const counts = one(db, ['SELECT (legacy_up + (SELECT COUNT(*) FROM votes WHERE post_id = p.id AND value = \'up\')) up, (legacy_down + (SELECT COUNT(*) FROM votes WHERE post_id = p.id AND value = \'down\')) down FROM posts p WHERE id = ?1', ['p01.v1']]);
  assert.deepEqual({ ...counts }, { up: 3, down: 2 });
  batch(db, [S.removeVote({ postId: 'p01.v1', voterId: B })]); assert.equal(count(db, 'votes'), 1);
  batch(db, [S.removeVote({ postId: 'p01.v1', voterId: B })]); // 없는 표 취소는 무해
  fails(() => db.prepare("INSERT INTO votes (post_id, voter_id, value, created_at) VALUES ('p01.v1', ?1, 'meh', 1)").run(B), /CHECK/);
  fails(() => db.prepare("INSERT INTO votes (post_id, voter_id, value, created_at) VALUES ('p01.nope', ?1, 'up', 1)").run(B), /FOREIGN KEY/);
  assert.equal(S.voteVerdict(undefined, { voterId: B, value: 'up' }).status, 404);
});

test('삭제: 답글이 없으면 행 삭제(표·파티 정보 함께), 있으면 삭제 표시로 남기고, 마지막 답글이 지워지면 표시된 부모도 정리', () => {
  const db = openDb();
  party(db, 'pp'); batch(db, [S.putVote({ postId: 'party.pp', voterId: B, value: 'up', now: 1 })]);
  assert.equal(count(db, 'party_candidates'), 3);
  let r = batch(db, S.deleteBatch({ id: 'party.pp', authorId: B })); assert.equal(r[0].changes + r[1].changes, 0, '남의 글'); assert.equal(S.deleteVerdict(0, one(db, S.selectPostById('party.pp')), { authorId: B }).status, 403);
  assert.equal(S.deleteVerdict(0, undefined, { authorId: A }).status, 404);
  r = batch(db, S.deleteBatch({ id: 'party.pp', authorId: A })); assert.equal(r[0].changes, 1);
  assert.deepEqual(['posts', 'party_posts', 'party_slots', 'party_candidates', 'votes'].map(t => count(db, t)), [0, 0, 0, 0, 0], '연쇄 삭제');
  // 답글이 있는 파티 글: 삭제 표시
  party(db, 'q1'); add(db, { boardId: 'party', workKey: 'rr', parentId: 'q1', authorId: C }); batch(db, [S.putVote({ postId: 'party.q1', voterId: B, value: 'down', now: 1 })]);
  r = batch(db, S.deleteBatch({ id: 'party.q1', authorId: A })); assert.deepEqual([r[0].changes, r[1].changes], [0, 1]);
  const t = one(db, S.selectPostById('party.q1')); assert.deepEqual([t.deleted, t.iv, t.data, t.rev], [1, '', '', 2]);
  assert.equal(count(db, 'votes'), 0, '삭제 표시된 글의 표 정리'); assert.equal(count(db, 'party_posts'), 0, '검색 정보 정리');
  assert.equal(batch(db, [S.putVote({ postId: 'party.q1', voterId: B, value: 'up', now: 2 })])[0].changes, 0, '삭제된 글에는 투표 불가');
  assert.equal(S.editVerdict(t, { authorId: A, rev: 2 }).status, 404);
  // 마지막 답글을 지우면 삭제 표시된 부모도 함께 정리
  r = batch(db, S.deleteBatch({ id: 'party.rr', authorId: C, parentId: 'party.q1' })); assert.equal(r[0].changes, 1); assert.equal(count(db, 'posts'), 0);
  // 답글이 둘이면 하나를 지워도 부모는 남아 있음
  add(db, { boardId: 'p01', workKey: 'x' }); add(db, { boardId: 'p01', workKey: 'y1', parentId: 'x', authorId: B }); add(db, { boardId: 'p01', workKey: 'y2', parentId: 'x', authorId: B });
  batch(db, S.deleteBatch({ id: 'p01.x', authorId: A })); batch(db, S.deleteBatch({ id: 'p01.y1', authorId: B, parentId: 'p01.x' })); assert.equal(count(db, 'posts'), 2);
  batch(db, S.deleteBatch({ id: 'p01.y2', authorId: B, parentId: 'p01.x' })); assert.equal(count(db, 'posts'), 0);
  assert.deepEqual(integrity(db).bad, []);
});

// ── 현재 Worker 와 같은 검색 결과인지 ──
test('파티 검색: 같은 자료를 현재 Worker(/api/v1/parties)와 D1 질의에 넣으면 조건·정렬 결과가 같다', async () => {
  const chars = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06'];
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const items = [], db = openDb();
  for (let n = 0; n < 40; n++) {
    const slots = 1 + rnd(4), m = [];
    for (let s = 0; s < slots; s++) { const pool = chars.slice().sort(() => rnd(3) - 1), k = 1 + rnd(4); m.push({ r: 'r' + s, o: pool.slice(0, k).map(c => [c, rnd(7)]) }); }
    const t = 1000 + n * 10 + (n % 5 === 0 ? 0 : 0), key = 'w' + String(n).padStart(2, '0'), ups = Array.from({ length: rnd(4) }, (_, j) => (j + 1 + n * 7).toString(16).padStart(12, '0'));
    items.push({ i: key, k: 'party', t, v: IV, d: DATA, u: 'd'.repeat(24), pm: { ti: 't' + n, m }, ...(ups.length ? { up: ups } : {}) });
    batch(db, [...S.createPartyBatch({ workKey: key, authorId: 'd'.repeat(24), now: t, iv: IV, data: DATA, meta: { ti: 't' + n, m } }),
      ...ups.map((p, j) => ['INSERT INTO votes (post_id, voter_id, value, created_at) VALUES (?1, ?2, \'up\', NULL)', ['party.' + key, p + String(j).padStart(12, '0')]])]);
    if (n % 7 === 0) items.push({ i: 'rep' + n, k: 'party', t: t + 1, v: IV, d: DATA, u: 'd'.repeat(24), p: key }), batch(db, [S.insertPost({ boardId: 'party', workKey: 'rep' + n, parentId: key, authorId: 'd'.repeat(24), now: t + 1, iv: IV, data: DATA })]);
  }
  const env = { GITHUB_TOKEN: 'T', REPO: 'o/r', ALLOWED_ORIGINS: 'https://s.example' };
  const files = { 'comments/party.json': { sha: 's0', content: Buffer.from(JSON.stringify({ items })).toString('base64') } };
  globalThis.fetch = async (url, init = {}) => { const f = files[String(url).split('/contents/')[1]]; return (init.method || 'GET') === 'GET' && f ? new Response(JSON.stringify({ sha: f.sha, content: f.content, size: f.content.length }), { status: 200 }) : new Response('{}', { status: 404 }); };
  const ask = async q => { const r = await worker.fetch(new Request('http://w/api/v1/parties?limit=100&' + q, { headers: { Origin: 'https://s.example' } }), env); assert.equal(r.status, 200, q); return (await r.json()).items.map(x => x.workKey); };
  let compared = 0, nonEmpty = 0;
  for (const sort of ['new', 'old', 'up', 'comments']) for (const cs of [[], ['p01'], ['p02', 'p05'], ['p03', 'p04', 'p06'], ['p01', 'p02', 'p03', 'p04', 'p05']]) for (const mx of [null, 0, 1, 2, 4, 6]) {
    const q = [cs.length ? 'char=' + cs.join(',') : '', mx === null ? '' : 'maxAwakening=' + mx, 'sort=' + sort].filter(Boolean).join('&');
    const want = await ask(q), got = all(db, S.searchParties({ chars: cs, maxAwakening: mx, sort, limit: 100 })).map(r => r.id.slice('party.'.length));
    assert.deepEqual(got, want, q); compared++; if (want.length) nonEmpty++;
  }
  assert.ok(compared === 120 && nonEmpty >= 40, `비교 ${compared}건, 결과가 있는 조합 ${nonEmpty}건`);
});

test('질의 계획: 목록·답글·캐릭터 검색이 인덱스를 쓴다(D1 은 읽은 행 수로 과금하므로 전체 훑기를 피함)', () => {
  const db = openDb(), plan = ([q, p]) => all(db, ['EXPLAIN QUERY PLAN ' + q, p]).map(r => r.detail).join(' | ');
  const list = plan(['SELECT id FROM posts WHERE board_id = ?1 AND depth = 0 ORDER BY created_at DESC, id DESC LIMIT 20', ['p01']]);
  assert.match(list, /posts_board_new/); assert.doesNotMatch(list, /TEMP B-TREE/);
  assert.match(plan(['SELECT id FROM posts WHERE board_id = ?1 AND parent_id = ?2 ORDER BY created_at, id', ['p01', 'p01.a']]), /posts_replies/);
  assert.match(plan(['SELECT 1 FROM votes WHERE post_id = ?1', ['x']]), /sqlite_autoindex_votes|PRIMARY KEY/);
  assert.match(plan(S.searchParties({ chars: ['p01', 'p02'] })), /party_candidates_char/);
  for (const a of [{}, { chars: ['p01'], maxAwakening: 2, sort: 'comments' }]) { // 검색은 다른 게시판 글이나 답글 전체를 훑지 않는다
    const pl = plan(S.searchParties(a)); assert.doesNotMatch(pl, /SCAN p( |$)/, pl); assert.doesNotMatch(pl, /SCAN r/, pl); assert.match(pl, /SEARCH r USING (COVERING )?INDEX posts_replies \(board_id=\? AND parent_id=\?\)/, pl);
  }
  assert.match(plan(S.searchParties()), /SCAN pp/, '조건이 없으면 파티 글 목록만 훑는다');
  // 한 글을 고치는 문장은 기본 키로 바로 찾아요
  assert.match(plan(['UPDATE posts SET rev = rev + 1 WHERE id = ?1 AND rev = ?2', ['x', 1]]), /PRIMARY KEY|sqlite_autoindex_posts_1/);
});

test('점검 질의: 정상 자료에서는 비어 있고, 빠진 자료·깨진 참조는 찾아낸다', () => {
  const db = openDb(); party(db, 'g1'); add(db, { boardId: 'party', workKey: 'legacy1' }); // 예전 파티 글(슬롯 정보 없음)은 정보로만 센다
  let ig = integrity(db); assert.deepEqual(ig.bad, []); assert.equal(ig.info.party_board_top_post_without_meta_info, 1);
  db.exec("DELETE FROM party_candidates WHERE slot_no = 2");               assert.match(integrity(db).bad.join(), /slot_without_candidates/);
  db.exec("DELETE FROM party_slots WHERE slot_no = 2");                    assert.deepEqual(integrity(db).bad, []);
  db.exec("DELETE FROM party_candidates WHERE rank = 1 AND slot_no = 1");  assert.match(integrity(db).bad.join(), /rank_not_contiguous/);
  db.exec("DELETE FROM party_slots");                                      assert.match(integrity(db).bad.join(), /party_without_slots/);
  db.exec('PRAGMA foreign_keys = OFF'); db.exec("INSERT INTO votes (post_id, voter_id, value) VALUES ('p01.ghost', '" + B + "', 'up')"); db.exec('PRAGMA foreign_keys = ON');
  assert.match(integrity(db).bad.join(), /foreign_key_check/);
});

test('이전 연습: 변환 → 되읽기 대조가 같고(투표 연결·예전 표 보존), 합성 자료의 어긋남은 대조가 찾아낸다', async () => {
  const U1 = '1'.repeat(24), U2 = '2'.repeat(24), U3 = '3'.repeat(24);
  const src = {
    p01: [{ i: 'a1', k: 'p01', t: 1000, v: IV, d: DATA, u: U1, up: [U2.slice(0, 12), 'ffffffffffff'], dn: [U3.slice(0, 12)] }, { i: 'b1', k: 'p01', t: 2000, v: IV, d: DATA2, u: U2, p: 'a1', e: 3000, r: 3 }, { i: 'c1', k: 'p01', t: 4000, v: '', d: '', u: U3, g: 1, r: 2 }, { i: 'd1', k: 'p01', t: 4500, v: IV, d: DATA, u: U1, p: 'c1' }],
    party: [{ i: 'q1', k: 'party', t: 5000, v: IV, d: DATA, u: U1, pm: meta(), up: [U3.slice(0, 12)] }],
  };
  const { stmts, report } = convert(src); assert.deepEqual([report.posts, report.replies, report.deleted, report.parties, report.slots, report.candidates, report.votesLinked, report.legacyVotes], [5, 2, 1, 1, 2, 3, 3, 1]);
  const db = openDb(); batch(db, stmts);
  assert.deepEqual(await reconcile(src, db), []); assert.deepEqual(integrity(db).bad, []);
  db.exec("UPDATE posts SET data = '" + 'X'.repeat(40) + "' WHERE id = 'p01.a1'");  assert.match((await reconcile(src, db)).join(), /본문/);
  db.exec("UPDATE posts SET data = '" + DATA + "' WHERE id = 'p01.a1'");           assert.deepEqual(await reconcile(src, db), []);
  db.exec("DELETE FROM votes WHERE value = 'up' AND post_id = 'p01.a1'");           assert.match((await reconcile(src, db)).join(), /up|합계/);
});
