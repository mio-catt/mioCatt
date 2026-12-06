// D1 로 옮길 경우의 쓰기·조회 문장(이슈 #2 의 4번). 아직 Worker 가 쓰지 않아요 — 시험(tests/worker/d1-schema.test.mjs)과 이전 연습(tools/migrate/d1_dryrun.mjs)만 써요.
// 이 파일은 DB 를 부르지 않고 [SQL, 바인드 값[]] 쌍과 '결과 해석' 함수만 돌려줘요. 실제 Worker 에서는
//   env.DB.batch(stmts.map(([q, p]) => env.DB.prepare(q).bind(...p)))
// 로 그대로 쓸 수 있고, 시험에서는 node:sqlite 위에 같은 규칙(전부 성공하거나 전부 취소)의 batch 를 얹어 확인해요.
// 파라미터는 ?1 ?2 … 형식(D1 은 이름 있는 파라미터를 지원하지 않아요).

const PARTY = 'party';
const POST_COLS = 'id, board_id, work_key, depth, parent_id, parent_depth, author_id, created_at, edited_at, rev, deleted, iv, data, legacy_up, legacy_down';

// ── 글 추가 ───────────────────────────────────────────────────
// 같은 (게시판, 작업키)가 이미 있으면 UNIQUE 위반으로 이 문장(과 같은 배치)이 통째로 취소돼요 → addVerdict 로 '같은 내용 재전송(성공)'과 '다른 내용(충돌)'을 가려요.
export function insertPost(p) { // p: {boardId, workKey, parentId?, authorId, now, iv, data, rev?, editedAt?, legacyUp?, legacyDown?, deleted?}
  const id = p.boardId + '.' + p.workKey, reply = !!p.parentId;
  return ['INSERT INTO posts (id, board_id, work_key, depth, parent_id, parent_depth, author_id, created_at, edited_at, rev, deleted, iv, data, legacy_up, legacy_down) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)',
    [id, p.boardId, p.workKey, reply ? 1 : 0, reply ? p.boardId + '.' + p.parentId : null, reply ? 0 : null, p.authorId, p.now, p.editedAt ?? null, p.rev ?? 1, p.deleted ? 1 : 0, p.iv, p.data, p.legacyUp ?? 0, p.legacyDown ?? 0]];
}
export const selectPost = (boardId, workKey) => ['SELECT ' + POST_COLS + ' FROM posts WHERE board_id = ?1 AND work_key = ?2', [boardId, workKey]];
export const isDuplicateKeyError = e => /UNIQUE constraint failed: posts\.(board_id|id)/.test(String(e && e.message));
export function addVerdict(existing, req) { // existing: selectPost 결과 행(없으면 undefined)
  if (!existing) return { ok: false, status: 500, error: 'unknown' }; // 중복 오류가 아닌데 행이 없다면 다른 제약 위반 — 호출한 쪽이 원래 오류를 올려요
  return existing.author_id === req.authorId && existing.iv === req.iv && existing.data === req.data ? { ok: true, replayed: true, status: 200 } : { ok: false, status: 409, error: 'duplicate_key' };
}

// ── 수정(리비전 검사) ─────────────────────────────────────────
// 조회했을 때의 rev 와 같을 때만 바뀌고 rev 가 1 올라가요. 바뀐 행이 0 이면 editVerdict 로 이유(없음/남의 글/낡은 rev)를 가려요.
export const updatePost = p => ['UPDATE posts SET iv = ?1, data = ?2, rev = rev + 1, edited_at = ?3 WHERE id = ?4 AND rev = ?5 AND author_id = ?6 AND deleted = 0', [p.iv, p.data, p.now, p.id, p.rev, p.authorId]];
export const selectPostById = id => ['SELECT ' + POST_COLS + ' FROM posts WHERE id = ?1', [id]];
export function editVerdict(row, req) { // row: selectPostById 결과(없으면 undefined)
  if (!row || row.deleted) return { status: 404, error: 'not_found' };
  if (row.author_id !== req.authorId) return { status: 403, error: 'not_author' };
  if (row.rev !== req.rev) {
    // D1 은 시간 초과·연결 끊김 뒤에도 쓰기가 반영돼 있을 수 있어요. 같은 수정을 다시 보냈는데 rev 가 한 칸 올라가 있고 내용이 내가 보낸 것과 같다면 내 이전 시도가 반영된 것이니 성공으로 봐요.
    if (req.iv !== undefined && row.rev === req.rev + 1 && row.iv === req.iv && row.data === req.data) return { status: 200, ok: true, replayed: true, rev: row.rev };
    return { status: 409, error: 'revision_conflict', currentRev: row.rev };
  }
  return { status: 500, error: 'unknown' };
}

// ── 배치 안에서 조건이 안 맞으면 전체 취소 ──────────────────
// D1 의 batch 는 한 트랜잭션이라 문장 하나가 '실패'하면 전부 취소되지만, 조건이 안 맞아 0 행을 바꾼 UPDATE 는 실패가 아니에요.
// 그래서 바로 앞 문장이 0 행을 바꿨을 때만 write_guard(CHECK ok = 1)에 0 을 넣어 일부러 실패시켜요.
export const guardStmt = () => ['INSERT INTO write_guard (ok) SELECT 0 WHERE changes() = 0', []];
export const isGuardError = e => /CHECK constraint failed: ok\s*=\s*1/.test(String(e && e.message));

// ── 파티 글(본문 + 슬롯 + 후보를 한 배치로) ───────────────────
function metaStmts(postId, meta) { // meta: {ti, m:[{r, o:[[캐릭터ID, 최소 돌파]…]}…]}  (현재 Worker 의 pm 과 같은 모양)
  const out = [['INSERT INTO party_posts (post_id, board_id, depth, title) VALUES (?1, ?2, 0, ?3)', [postId, PARTY, meta.ti]]];
  meta.m.forEach((s, si) => {
    out.push(['INSERT INTO party_slots (post_id, slot_no, role) VALUES (?1, ?2, ?3)', [postId, si + 1, s.r || '']]);
    s.o.forEach((q, qi) => out.push(['INSERT INTO party_candidates (post_id, slot_no, rank, character_id, min_awakening) VALUES (?1, ?2, ?3, ?4, ?5)', [postId, si + 1, qi + 1, q[0], q[1]]]));
  });
  return out;
}
export const createPartyBatch = p => [insertPost({ ...p, boardId: PARTY, parentId: null }), ...metaStmts(PARTY + '.' + p.workKey, p.meta)];
export const editPartyBatch = p => [ // p: {id, authorId, rev, now, iv, data, meta}
  updatePost(p), guardStmt(),
  ['DELETE FROM party_posts WHERE post_id = ?1', [p.id]], // 슬롯·후보는 ON DELETE CASCADE 로 함께 지워져요
  ...metaStmts(p.id, p.meta),
];

// ── 투표 ───────────────────────────────────────────────────────
// 글이 있고, 지워지지 않았고, 내 글이 아닐 때만 등록. 같은 선택을 다시 보내면 0 행(아무것도 안 바뀜).
export const putVote = v => ['INSERT INTO votes (post_id, voter_id, value, created_at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM posts WHERE id = ?1 AND deleted = 0 AND author_id <> ?2) ON CONFLICT (post_id, voter_id) DO UPDATE SET value = excluded.value, created_at = excluded.created_at WHERE votes.value <> excluded.value', [v.postId, v.voterId, v.value, v.now]];
export const removeVote = v => ['DELETE FROM votes WHERE post_id = ?1 AND voter_id = ?2', [v.postId, v.voterId]];
export const selectVoteContext = (postId, voterId) => ['SELECT p.author_id, p.deleted, (SELECT value FROM votes WHERE post_id = ?1 AND voter_id = ?2) AS mine FROM posts p WHERE p.id = ?1', [postId, voterId]];
export function voteVerdict(ctx, v) { // putVote 가 0 행을 바꿨을 때 이유
  if (!ctx || ctx.deleted) return { status: 404, error: 'not_found' };
  if (ctx.author_id === v.voterId) return { status: 403, error: 'self_vote' };
  if (ctx.mine === v.value) return { status: 200, ok: true, unchanged: true };
  return { status: 500, error: 'unknown' };
}

// ── 삭제 ───────────────────────────────────────────────────────
// 한 배치로 두 경우를 모두 처리(미리 답글이 있는지 읽지 않아도 됨):
//  답글이 없으면 행을 지우고, 있으면 내용을 비운 '삭제 표시'로 남겨요(투표·파티 정보는 비움). 지운 글이 삭제 표시된 부모의 마지막 답글이면 그 부모도 지워요.
const noKids = col => 'NOT EXISTS (SELECT 1 FROM posts c WHERE c.parent_id = ' + col + ')';
export const deleteBatch = d => [ // d: {id, authorId, parentId?(= '<게시판>.<작업키>' 형식 부모 글 ID)}
  ['DELETE FROM posts WHERE id = ?1 AND author_id = ?2 AND deleted = 0 AND ' + noKids('?1'), [d.id, d.authorId]],
  ["UPDATE posts SET deleted = 1, iv = '', data = '', legacy_up = 0, legacy_down = 0, rev = rev + 1 WHERE id = ?1 AND author_id = ?2 AND deleted = 0 AND NOT " + noKids('?1'), [d.id, d.authorId]],
  ['DELETE FROM votes WHERE post_id = ?1 AND EXISTS (SELECT 1 FROM posts WHERE id = ?1 AND deleted = 1)', [d.id]],
  ['DELETE FROM party_posts WHERE post_id = ?1 AND EXISTS (SELECT 1 FROM posts WHERE id = ?1 AND deleted = 1)', [d.id]],
  ['DELETE FROM posts WHERE id = ?1 AND deleted = 1 AND ' + noKids('?1'), [d.parentId ?? null]],
];
export function deleteVerdict(changesFirstTwo, row, req) { // 앞 두 문장이 바꾼 행 수의 합이 0 일 때만 부름
  if (changesFirstTwo > 0) return { status: 200, ok: true };
  if (!row || row.deleted) return { status: 404, error: 'not_found' };
  if (row.author_id !== req.authorId) return { status: 403, error: 'not_author' };
  return { status: 500, error: 'unknown' };
}

// ── 파티 검색(현재 Worker 의 char / maxAwakening / sort 와 같은 뜻) ──
// chars: 모두 포함(대체 후보 포함)해야 하는 캐릭터 ID 들(빈 배열이면 조건 없음). maxAwakening: 각 슬롯에서 요구 돌파가 가장 낮은 후보를 골랐을 때 필요한 가장 높은 돌파가 N 이하(null 이면 조건 없음).
// 캐릭터 목록은 JSON 한 개의 파라미터로 보내요(D1 은 질의당 바인드 값 100개 제한). 첫 캐릭터는 인덱스(party_candidates_char)로 후보 글을 먼저 좁혀서 읽는 행 수를 줄여요.
const UP = '(p.legacy_up + (SELECT COUNT(*) FROM votes v WHERE v.post_id = p.id AND v.value = \'up\'))';
const DOWN = '(p.legacy_down + (SELECT COUNT(*) FROM votes v WHERE v.post_id = p.id AND v.value = \'down\'))';
const KIDS = '(SELECT COUNT(*) FROM posts r WHERE r.board_id = p.board_id AND r.parent_id = p.id AND r.deleted = 0)'; // board_id 를 함께 걸어야 posts_replies 인덱스를 찾아 읽어요(안 그러면 답글 인덱스 전체를 글마다 훑어요)
const SORTS = { new: 'p.created_at DESC, p.id DESC', old: 'p.created_at ASC, p.id ASC', up: 'up DESC, p.created_at DESC, p.id DESC', comments: 'kids DESC, p.created_at DESC, p.id DESC' };
export function searchParties({ chars = [], maxAwakening = null, sort = 'up', limit = 20 } = {}) {
  const order = SORTS[sort]; if (!order) throw new Error('sort');
  const first = chars.length ? ' AND p.id IN (SELECT post_id FROM party_candidates WHERE character_id = ?4)' : '';
  const q = 'SELECT p.id, p.created_at, ' + UP + ' AS up, ' + DOWN + ' AS down, ' + KIDS + ' AS kids FROM party_posts pp CROSS JOIN posts p ON p.id = pp.post_id WHERE p.deleted = 0' + first // CROSS JOIN: 파티 글(party_posts)부터 읽도록 순서를 고정(다른 게시판 글 전체를 훑지 않게)
    + ' AND NOT EXISTS (SELECT 1 FROM json_each(?1) w WHERE NOT EXISTS (SELECT 1 FROM party_candidates pc WHERE pc.post_id = p.id AND pc.character_id = w.value))'
    + ' AND (?2 IS NULL OR (SELECT MAX(m) FROM (SELECT MIN(min_awakening) AS m FROM party_candidates WHERE post_id = p.id GROUP BY slot_no)) <= ?2)'
    + ' ORDER BY ' + order + ' LIMIT ?3';
  return [q, chars.length ? [JSON.stringify(chars), maxAwakening, limit, chars[0]] : [JSON.stringify(chars), maxAwakening, limit]];
}

// ── 점검 질의: 결과가 비어 있어야 정상 ──────────────────────
// (스키마가 표현하지 못하는 '빠짐'을 찾아요. 운영 중에도 읽기만 하므로 안전해요)
export const INTEGRITY = {
  party_without_slots: 'SELECT post_id FROM party_posts pp WHERE NOT EXISTS (SELECT 1 FROM party_slots s WHERE s.post_id = pp.post_id)',
  slot_without_candidates: 'SELECT post_id, slot_no FROM party_slots s WHERE NOT EXISTS (SELECT 1 FROM party_candidates c WHERE c.post_id = s.post_id AND c.slot_no = s.slot_no)',
  slot_numbers_not_contiguous: 'SELECT post_id FROM party_slots GROUP BY post_id HAVING MAX(slot_no) <> COUNT(*)',
  rank_not_contiguous: 'SELECT post_id, slot_no FROM party_candidates GROUP BY post_id, slot_no HAVING MAX(rank) <> COUNT(*)',
  deleted_without_replies: 'SELECT id FROM posts p WHERE deleted = 1 AND ' + noKids('p.id'),
  votes_on_deleted_or_own_post: 'SELECT v.post_id, v.voter_id FROM votes v JOIN posts p ON p.id = v.post_id WHERE p.deleted = 1 OR p.author_id = v.voter_id',
  party_board_top_post_without_meta_info: "SELECT id FROM posts p WHERE board_id = 'party' AND depth = 0 AND deleted = 0 AND NOT EXISTS (SELECT 1 FROM party_posts pp WHERE pp.post_id = p.id)", // 정보용: 예전 파티 글(슬롯 정보 없음)이 있으면 나와요 — 오류는 아니에요
};
export const INFO_ONLY = new Set(['party_board_top_post_without_meta_info']);
export const FOREIGN_KEY_CHECK = 'PRAGMA foreign_key_check';
