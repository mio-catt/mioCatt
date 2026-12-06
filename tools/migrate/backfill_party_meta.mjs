#!/usr/bin/env node
// 예전에 올라온 파티 글(암호문뿐)에 검색용 슬롯 정보(pm)를 채워 넣습니다. 암호 해독 키는 페이지 코드에 공개돼 있는 '저장 데이터 보호용' 키와 같아요
// (features/comments/core.js 의 cmKey). 서버(Worker)는 CPU 한도 때문에 이 일을 하지 않고, 이 도구가 내려받은 파일에서 한 번만 해요.
//
// 사용(비공개 저장소 nte-comments 를 내려받은 폴더에서):
//   node tools/migrate/backfill_party_meta.mjs comments/party.json              # 미리보기(파일을 바꾸지 않음)
//   node tools/migrate/backfill_party_meta.mjs comments/party.json --write      # 같은 폴더의 임시 파일에 쓴 뒤 교체
// 이미 pm 이 있는 글, 답글, 삭제 표시, 해독·형식 검사에 실패한 글은 건드리지 않고 개수만 알려 줘요. 여러 번 돌려도 결과가 같아요.
import { readFileSync, writeFileSync, renameSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { webcrypto } from 'node:crypto';

const enc = new TextEncoder();
let keyP = null;
const key = () => keyP || (keyP = webcrypto.subtle.importKey('raw', enc.encode('nte-directory-archive/comments/v1'), 'PBKDF2', false, ['deriveKey'])
  .then(k => webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('nte-archive-comment-salt'), iterations: 120000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])));
const unb64 = t => Uint8Array.from(Buffer.from(t, 'base64'));

export async function openItem(it) { // 글 하나의 암호문을 평문 문자열로(실패하면 null)
  try { return new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(it.v), additionalData: enc.encode(it.k + '|' + it.i) }, await key(), unb64(it.d))); } catch (e) { return null; }
}
// 화면(ptParse)이 읽는 글 JSON → 서버(Worker)가 받는 슬롯 정보 pm. 서버의 검사(checkMeta)와 같은 기준을 통과하는 것만 돌려줘요
export function metaFrom(text) {
  let o; try { o = JSON.parse(text); } catch (e) { return null; }
  if (!o || o.v !== 1 || typeof o.ti !== 'string' || !Array.isArray(o.m) || o.m.length < 1 || o.m.length > 4) return null;
  const m = [];
  for (const s of o.m) {
    if (!s || !Array.isArray(s.o) || !s.o.length || s.o.length > 4) return null;
    const os = [], seen = new Set(); for (const p of s.o) if (Array.isArray(p) && typeof p[0] === 'string' && !seen.has(p[0]) && seen.add(p[0]) && /^[A-Za-z0-9_-]{1,40}$/.test(p[0]) && typeof p[1] === 'number' && p[1] >= 0 && p[1] <= 6) os.push([p[0], Math.floor(p[1])]);
    if (!os.length) return null;
    m.push({ r: typeof s.r === 'string' ? s.r.slice(0, 12) : '', o: os });
  }
  const ti = o.ti.slice(0, 40); if (!ti.trim()) return null;
  return { ti, m };
}
export async function backfill(items) { // → { items(새 배열), stats }
  const stats = { filled: 0, already: 0, skipped: 0, failed: 0 }, out = [];
  for (const it of items) {
    if (!it || typeof it !== 'object' || it.p || it.g || it.k !== 'party') { stats.skipped++; out.push(it); continue; } // 답글·삭제 표시·다른 게시판
    if (it.pm) { stats.already++; out.push(it); continue; }
    const t = await openItem(it), pm = t === null ? null : metaFrom(t);
    if (!pm) { stats.failed++; out.push(it); continue; }
    stats.filled++; out.push({ ...it, pm });
  }
  return { items: out, stats };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const file = process.argv[2], write = process.argv.includes('--write');
  if (!file || !existsSync(file)) { console.error('사용: node tools/migrate/backfill_party_meta.mjs <comments/party.json> [--write]'); process.exit(2); }
  let doc; try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.error('파일을 읽을 수 없어요: ' + e.message); process.exit(1); }
  if (!doc || !Array.isArray(doc.items)) { console.error('items 배열이 없는 파일이에요. 아무것도 바꾸지 않았어요.'); process.exit(1); }
  const { items, stats } = await backfill(doc.items);
  console.log(`전체 ${doc.items.length}건 — 채움 ${stats.filled}, 이미 있음 ${stats.already}, 대상 아님(답글·삭제·다른 게시판) ${stats.skipped}, 해독·형식 실패 ${stats.failed}`);
  if (!write) { console.log('미리보기예요. 반영하려면 --write 를 붙이세요.'); process.exit(0); }
  if (!stats.filled) { console.log('바꿀 내용이 없어요.'); process.exit(0); }
  const tmp = join(dirname(file), '.backfill-' + process.pid + '-' + basename(file) + '.tmp');
  try { writeFileSync(tmp, JSON.stringify({ ...doc, items })); renameSync(tmp, file); } catch (e) { try { unlinkSync(tmp); } catch (e2) {} console.error('쓰지 못했어요(원본은 그대로): ' + e.message); process.exit(1); }
  console.log('반영했어요: ' + file);
}
