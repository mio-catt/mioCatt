#!/usr/bin/env node
// 저장 형식을 바꾸기 전·후를 대조하기 위한 '논리 스냅샷'(이슈 §6.2 마지막 문단). 이 도구는 저장소를 바꾸지 않아요.
// 글마다 (게시판, 작업키, 부모, 글쓴이, 작성·수정 시각, 삭제 여부, 추천·비추천 수, 본문 해시)만 뽑아서, 저장 방식이 달라져도 같은 모양으로 비교할 수 있게 해요.
// 본문은 풀어서 SHA-256 해시만 남겨요(스냅샷 파일에 글 내용은 없음). 풀 수 없는 글은 hash:null 로 두고 개수를 알려 줘요.
//   node tools/migrate/storage_snapshot.mjs <comments 폴더> > before.json
//   node tools/migrate/storage_snapshot.mjs --compare before.json after.json          # 다르면 종료 코드 1
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openItem } from './backfill_party_meta.mjs';

const sha = t => createHash('sha256').update(t).digest('hex');

export async function snapshot(boards) { // boards: { 게시판: [글…] } → { rows:{ '게시판.작업키': {…} }, totals }
  const rows = {}, tot = { items: 0, replies: 0, deleted: 0, votesUp: 0, votesDown: 0, undecryptable: 0 };
  for (const [bid, items] of Object.entries(boards)) for (const it of items) {
    const id = bid + '.' + it.i, up = (it.up || []).length, dn = (it.dn || []).length;
    const text = it.g ? null : await openItem(it);
    rows[id] = { parent: it.p ? bid + '.' + it.p : null, author: it.u, createdAt: it.t, editedAt: typeof it.e === 'number' ? it.e : null, deleted: !!it.g, up, down: dn, hash: text === null ? null : sha(text) };
    tot.items++; if (it.p) tot.replies++; if (it.g) tot.deleted++; else if (text === null) tot.undecryptable++; tot.votesUp += up; tot.votesDown += dn;
  }
  return { rows, totals: tot };
}

export function compare(a, b) { // → 차이 목록(빈 배열이면 같음)
  const out = [];
  for (const id of Object.keys(a.rows)) {
    const x = a.rows[id], y = b.rows[id];
    if (!y) { out.push(id + ': 변환 뒤에 없어요(사라짐)'); continue; }
    for (const k of Object.keys(x)) if (x[k] !== y[k]) out.push(id + ': ' + k + ' 가 달라요(' + x[k] + ' → ' + y[k] + ')');
  }
  for (const id of Object.keys(b.rows)) if (!a.rows[id]) out.push(id + ': 변환 뒤에 새로 생겼어요');
  for (const k of Object.keys(a.totals)) if (a.totals[k] !== b.totals[k]) out.push('합계 ' + k + ': ' + a.totals[k] + ' → ' + b.totals[k]);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const a = process.argv.slice(2);
  if (a[0] === '--compare') {
    const d = compare(JSON.parse(readFileSync(a[1], 'utf8')), JSON.parse(readFileSync(a[2], 'utf8')));
    console.log(d.length ? d.join('\n') : '같아요'); process.exit(d.length ? 1 : 0);
  }
  if (!a[0]) { console.error('사용: storage_snapshot.mjs <comments 폴더>  또는  --compare before.json after.json'); process.exit(2); }
  const boards = {};
  for (const f of readdirSync(a[0]).filter(f => f.endsWith('.json'))) { const d = JSON.parse(readFileSync(join(a[0], f), 'utf8')); boards[basename(f, '.json')] = Array.isArray(d) ? d : d.items || []; }
  process.stdout.write(JSON.stringify(await snapshot(boards), null, 1));
}
