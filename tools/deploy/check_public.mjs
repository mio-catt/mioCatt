#!/usr/bin/env node
// 공개 산출물 경계 검사(OPS-07). Pages 배포 workflow 가 character-site/ 폴더를 공개하므로, 추적 파일이
//   ① contracts/public-files.json 의 public/repoOnly 어디에도 없으면(분류 안 된 파일) 경고,
//   ② forbidden 패턴(키·백업·DB·로그·비밀 이름)에 걸리면 오류,
//   ③ 크기 상한을 넘으면 오류, ④ 텍스트 파일에 토큰·개인 키처럼 보이는 문자열이 있으면 오류.
// 사용: node tools/deploy/check_public.mjs [--strict]   (--strict: 분류 안 된 파일도 오류)
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const glob = g => new RegExp('^' + g.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, m => m === '**/' ? '(?:.*/)?' : m === '**' ? '.*' : m === '*' ? '[^/]*' : m === '?' ? '[^/]' : '\\' + m) + '$');
const TEXT = /\.(js|mjs|json|html|css|md|txt|py|yml|yaml|toml|svg|csv)$/i;

export function check(files, policy, read = () => null, size = () => 0) {
  const out = { err: [], warn: [] }, pub = policy.public.map(glob), rep = policy.repoOnly.map(glob), bad = policy.forbidden.map(glob), pats = (policy.secretPatterns || []).map(p => new RegExp(p));
  for (const f of files) {
    if (bad.some(r => r.test(f))) out.err.push('공개하면 안 되는 이름의 파일이 추적되고 있어요: ' + f);
    else if (!pub.some(r => r.test(f)) && !rep.some(r => r.test(f))) out.warn.push('분류되지 않은 파일(공개할지 저장소에만 둘지 contracts/public-files.json 에 적어 주세요): ' + f);
    if (size(f) > policy.maxFileBytes) out.err.push('파일이 너무 커요(' + Math.round(size(f) / 1e6) + 'MB > ' + Math.round(policy.maxFileBytes / 1e6) + 'MB): ' + f);
    if (TEXT.test(f) && size(f) <= 5e6) { const t = read(f); if (t) for (const p of pats) if (p.test(t)) { out.err.push('토큰·개인 키처럼 보이는 문자열이 있어요(' + p.source.slice(0, 24) + '…): ' + f); break; } }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const policy = JSON.parse(readFileSync(path.join(ROOT, 'contracts', 'public-files.json'), 'utf8'));
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  const r = check(files, policy, f => { try { return readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return null; } }, f => { try { return statSync(path.join(ROOT, f)).size; } catch (e) { return 0; } });
  const strict = process.argv.includes('--strict');
  r.err.forEach(m => console.log('[오류] ' + m)); r.warn.forEach(m => console.log('[경고] ' + m));
  console.log('추적 파일 ' + files.length + '개 — 오류 ' + r.err.length + ', 경고 ' + r.warn.length);
  process.exit(r.err.length || (strict && r.warn.length) ? 1 : 0);
}
