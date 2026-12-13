#!/usr/bin/env node
// 점검 관리 열쇠를 정하거나 바꿀 때 쓰는 도구. 열쇠를 표준입력(첫 줄)으로 받아, content/maintenance/schedule.js 에 넣을 두 줄(adminHash · adminTok)을 찍어요.
// 열쇠 자체는 어디에도 저장하지 않아요(소스엔 해시만). 쉘 기록에 남지 않게 인자가 아니라 입력으로 받아요:
//   node tools/deploy/maint_key.mjs        ← 실행한 뒤 열쇠를 입력하고 Enter
// 댓글 관리자 삭제를 켤 때는 --worker 를 붙이면, Cloudflare Worker 의 Secret 'ADMIN_HASH' 에 넣을 값 한 줄만 찍어요
// (이 값은 저장소에 넣지 말고 Cloudflare 설정에만 넣어요 — 열쇠를 바꾸면 이 값도 새로 만들어 바꿔 줘요):
//   node tools/deploy/maint_key.mjs --worker
// 규칙은 apps/web/src/features/maintenance/maint.js 와 같아요: 하이픈·공백을 빼고 대문자로 바꾼 글자로 계산해요.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const sha = s => createHash('sha256').update(s).digest('hex');
export function keyLines(raw) {
  const k = String(raw || '').replace(/[\s-]/g, '').toUpperCase();
  if (!k) throw new Error('열쇠가 비었어요');
  const tok = sha('nte-mt-tok:' + k);
  return { adminHash: sha('nte-mt:' + k), adminTok: sha('nte-mt-chk:' + tok), tok, workerHash: sha('nte-adm-srv:' + tok) };   // tok(브라우저에 저장되는 표식)은 찍지 않아요 — 시험용. workerHash = 서버(Worker)의 ADMIN_HASH
}
if (process.argv[1] && process.argv[1].endsWith('maint_key.mjs')) {
  const first = readFileSync(0, 'utf8').split(/\r?\n/)[0];
  try {
    const r = keyLines(first);
    if (process.argv.includes('--worker')) { console.log(r.workerHash); console.error('↑ Cloudflare Worker 의 Secret 변수 ADMIN_HASH 에 넣을 값이에요(저장소에는 넣지 마세요).'); }
    else console.log(`  adminHash: '${r.adminHash}',\n  adminTok: '${r.adminTok}',`);
  }
  catch (e) { console.error(e.message); process.exit(1); }
}
