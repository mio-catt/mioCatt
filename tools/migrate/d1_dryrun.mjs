#!/usr/bin/env node
// D1 이전 '연습'(이슈 #2 의 4번): 지금 저장 형식(comments/<게시판>.json)을 제안 스키마(apps/worker/d1/schema.sql)로 옮겨 보고,
// 옮긴 결과를 다시 읽어 원본과 같은지(기존 storage_snapshot 대조 + 암호문 바이트 비교) 확인해요.
// 이 도구는 **메모리 안의 임시 SQLite** 에서만 일해요. 저장소·Worker·Cloudflare 는 건드리지 않아요.
//   node tools/migrate/d1_dryrun.mjs <comments 폴더>     # 규모 보고 + 변환·되읽기 대조(다르면 종료 코드 1)
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { snapshot, compare } from './storage_snapshot.mjs';
import * as S from '../../apps/worker/d1/statements.mjs';

const SCHEMA = join(dirname(fileURLToPath(import.meta.url)), '../../apps/worker/d1/schema.sql');
const sid = u => u.slice(0, 12);

export function openDb(file = ':memory:') { const db = new DatabaseSync(file); db.exec(readFileSync(SCHEMA, 'utf8')); return db; }

// D1 의 batch 와 같은 규칙: 문장을 차례로 실행하고, 하나라도 오류면 전부 되돌리고(ROLLBACK) 오류를 올려요. 각 문장의 changes 를 돌려줘요.
export function batch(db, stmts) {
  const res = []; db.exec('BEGIN');
  try { for (const [q, p] of stmts) { const r = db.prepare(q).run(...p); res.push({ changes: Number(r.changes) }); } db.exec('COMMIT'); return res; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
export const all = (db, [q, p = []]) => db.prepare(q).all(...p);
export const one = (db, [q, p = []]) => db.prepare(q).get(...p);

// boards: { 게시판: [글…] }(저장 파일의 items 그대로). 반환: 문장 목록 + 변환 보고
export function convert(boards) {
  const authors = new Set(); for (const items of Object.values(boards)) for (const it of items) authors.add(it.u);
  const byPrefix = new Map(); for (const a of authors) { const k = sid(a); byPrefix.set(k, (byPrefix.get(k) || []).concat(a)); }
  const stmts = [], rep = { posts: 0, replies: 0, deleted: 0, parties: 0, slots: 0, candidates: 0, votesLinked: 0, legacyVotes: 0, ambiguousVotes: 0, selfVotes: 0, bodyBytes: 0 };
  const votes = [];
  for (const [bid, items] of Object.entries(boards)) {
    const ordered = items.filter(x => !x.p).concat(items.filter(x => x.p)); // 부모(최상위)가 먼저 들어가야 외래 키가 맞아요
    for (const it of ordered) {
      const legacy = { up: 0, down: 0 };
      for (const [list, kind] of [[it.up || [], 'up'], [it.dn || [], 'down']]) for (const pre of list) {
        const c = byPrefix.get(pre) || [];
        if (c.length === 1 && c[0] === it.u) { rep.selfVotes++; legacy[kind]++; } // 내 글에 단 표: 새 규칙에 어긋나서 숫자로만 보존
        else if (c.length === 1) { votes.push({ postId: bid + '.' + it.i, voterId: c[0], value: kind }); rep.votesLinked++; }
        else { legacy[kind]++; if (c.length > 1) rep.ambiguousVotes++; }
      }
      rep.legacyVotes += legacy.up + legacy.down;
      rep.posts++; if (it.p) rep.replies++; if (it.g) rep.deleted++; rep.bodyBytes += (it.v || '').length + (it.d || '').length;
      stmts.push(S.insertPost({ boardId: bid, workKey: it.i, parentId: it.p || null, authorId: it.u, now: it.t, editedAt: typeof it.e === 'number' ? it.e : null, rev: it.r || 1, deleted: !!it.g, iv: it.g ? '' : it.v, data: it.g ? '' : it.d, legacyUp: legacy.up, legacyDown: legacy.down }));
      if (it.pm && !it.g) {
        const m = S.createPartyBatch({ workKey: it.i, authorId: it.u, now: it.t, iv: it.v, data: it.d, meta: it.pm }).slice(1); // 글 문장은 위에서 이미 만들었어요
        rep.parties++; rep.slots += it.pm.m.length; rep.candidates += it.pm.m.reduce((n, s) => n + s.o.length, 0); stmts.push(...m);
      }
    }
  }
  for (const v of votes) stmts.push(['INSERT INTO votes (post_id, voter_id, value, created_at) VALUES (?1, ?2, ?3, NULL)', [v.postId, v.voterId, v.value]]);
  return { stmts, report: rep };
}

// 옮긴 DB 에서 예전 저장 형식(글 목록)을 다시 만들어요. 투표자 번호는 연결된 표만 앞 12자리로 복원하고, 예전 표('legacy')는 개수만큼 '~' 자리표시자를 넣어요(대조는 개수로 해요).
export function readBack(db) {
  const boards = {};
  const pm = new Map();
  for (const t of all(db, ['SELECT post_id, title FROM party_posts'])) pm.set(t.post_id, { ti: t.title, m: [] });
  for (const s of all(db, ['SELECT post_id, slot_no, role FROM party_slots ORDER BY post_id, slot_no'])) pm.get(s.post_id).m[s.slot_no - 1] = { r: s.role, o: [] };
  for (const c of all(db, ['SELECT post_id, slot_no, rank, character_id, min_awakening FROM party_candidates ORDER BY post_id, slot_no, rank'])) pm.get(c.post_id).m[c.slot_no - 1].o[c.rank - 1] = [c.character_id, c.min_awakening];
  const vs = new Map(); for (const v of all(db, ['SELECT post_id, voter_id, value FROM votes ORDER BY post_id, voter_id'])) (vs.get(v.post_id) || vs.set(v.post_id, []).get(v.post_id)).push(v);
  for (const p of all(db, ['SELECT * FROM posts ORDER BY board_id, created_at, id'])) {
    const it = { i: p.work_key, k: p.board_id, t: p.created_at, v: p.iv, d: p.data, u: p.author_id };
    if (p.edited_at !== null) it.e = p.edited_at; if (p.parent_id) it.p = p.parent_id.slice(p.board_id.length + 1); if (p.deleted) it.g = 1; if (p.rev > 1) it.r = p.rev;
    const mine = vs.get(p.id) || [], up = mine.filter(v => v.value === 'up').map(v => sid(v.voter_id)).concat(Array(p.legacy_up).fill('~')), dn = mine.filter(v => v.value === 'down').map(v => sid(v.voter_id)).concat(Array(p.legacy_down).fill('~'));
    if (up.length) it.up = up; if (dn.length) it.dn = dn; if (pm.has(p.id)) it.pm = pm.get(p.id);
    (boards[p.board_id] || (boards[p.board_id] = [])).push(it);
  }
  return boards;
}

// 원본과 되읽은 결과를 대조해 차이 목록을 돌려줘요(빈 배열이면 같음)
export async function reconcile(src, db) {
  const back = readBack(db), diffs = compare(await snapshot(src), await snapshot(back));
  for (const [bid, items] of Object.entries(src)) for (const it of items) {
    const b = (back[bid] || []).find(x => x.i === it.i); if (!b) continue; // 사라짐은 snapshot 대조가 이미 알려요
    for (const f of ['v', 'd']) if ((it.g ? '' : it[f]) !== b[f]) diffs.push(bid + '.' + it.i + ': 본문(' + f + ')이 달라요');
    if ((it.r || 1) !== (b.r || 1)) diffs.push(bid + '.' + it.i + ': 수정 번호가 달라요');
    if (JSON.stringify(it.pm && !it.g ? { ti: it.pm.ti, m: it.pm.m.map(s => ({ r: s.r || '', o: s.o })) } : null) !== JSON.stringify(b.pm || null)) diffs.push(bid + '.' + it.i + ': 파티 슬롯 정보가 달라요');
  }
  return diffs;
}

export function integrity(db) { // 점검 질의 결과(오류 목록, 정보 목록)
  const bad = [], info = {};
  for (const [name, q] of Object.entries(S.INTEGRITY)) { const rows = all(db, [q]); if (S.INFO_ONLY.has(name)) info[name] = rows.length; else if (rows.length) bad.push(name + ': ' + rows.length + '건'); }
  const fk = all(db, [S.FOREIGN_KEY_CHECK]); if (fk.length) bad.push('foreign_key_check: ' + fk.length + '건');
  return { bad, info };
}

export function loadBoards(dir) {
  const boards = {};
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) { const d = JSON.parse(readFileSync(join(dir, f), 'utf8')); boards[basename(f, '.json')] = Array.isArray(d) ? d : d.items || []; }
  return boards;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  if (!process.argv[2]) { console.error('사용: d1_dryrun.mjs <comments 폴더>'); process.exit(2); }
  const src = loadBoards(process.argv[2]), { stmts, report } = convert(src), db = openDb();
  const t0 = performance.now(); batch(db, stmts); const ms = Math.round(performance.now() - t0);
  const diffs = await reconcile(src, db), ig = integrity(db);
  const rows = {}; for (const t of ['posts', 'party_posts', 'party_slots', 'party_candidates', 'votes']) rows[t] = one(db, ['SELECT COUNT(*) n FROM ' + t]).n;
  console.log(JSON.stringify({ 변환_보고: report, 적재된_행: rows, 문장_수: stmts.length, 적재_밀리초: ms, 점검_오류: ig.bad, 점검_정보: ig.info, 원본과_차이: diffs }, null, 1));
  process.exit(diffs.length || ig.bad.length ? 1 : 0);
}
