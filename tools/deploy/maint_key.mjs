#!/usr/bin/env node
// 점검 관리 열쇠를 정하거나 바꿀 때 쓰는 도구. 열쇠를 표준입력(첫 줄)으로 받아, content/maintenance/schedule.js 에 넣을 두 줄(adminHash · adminTok)을 찍어요.
// 열쇠 자체는 어디에도 저장하지 않아요(소스엔 해시만). 쉘 기록에 남지 않게 인자가 아니라 입력으로 받아요:
//   node tools/deploy/maint_key.mjs        ← 실행한 뒤 열쇠를 입력하고 Enter
// 규칙은 apps/web/src/features/maintenance/maint.js 와 같아요: 하이픈·공백을 빼고 대문자로 바꾼 글자로 계산해요.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const sha = s => createHash('sha256').update(s).digest('hex');
export function keyLines(raw) {
  const k = String(raw || '').replace(/[\s-]/g, '').toUpperCase();
  if (!k) throw new Error('열쇠가 비었어요');
  const tok = sha('nte-mt-tok:' + k);
  return { adminHash: sha('nte-mt:' + k), adminTok: sha('nte-mt-chk:' + tok), tok };   // tok(브라우저에 저장되는 표식)은 찍지 않아요 — 시험용
}
if (process.argv[1] && process.argv[1].endsWith('maint_key.mjs')) {
  const first = readFileSync(0, 'utf8').split(/\r?\n/)[0];
  try { const r = keyLines(first); console.log(`  adminHash: '${r.adminHash}',\n  adminTok: '${r.adminTok}',`); }
  catch (e) { console.error(e.message); process.exit(1); }
}
