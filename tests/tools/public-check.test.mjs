// tools/deploy/check_public.mjs — 공개 경계 검사가 실제로 잡아내는지(OPS-07)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { check, glob } from '../../tools/deploy/check_public.mjs';

const policy = JSON.parse(readFileSync(new URL('../../contracts/public-files.json', import.meta.url), 'utf8'));
const run = (files, texts = {}, sizes = {}) => check(files, policy, f => texts[f] ?? null, f => sizes[f] || 0);

test('glob: ** 는 하위 폴더 전체, * 는 한 단계', () => {
  assert.ok(glob('character-site/**').test('character-site/a/b.webp')); assert.ok(!glob('character-site/**').test('other/a'));
  assert.ok(glob('**/*.pem').test('a/b/c.pem')); assert.ok(glob('**/*.pem').test('c.pem')); assert.ok(!glob('*.js').test('a/b.js'));
  assert.ok(glob('**/.env.*').test('x/.env.local'));
});
test('정상 파일은 통과하고, 분류되지 않은 파일은 경고', () => {
  const r = run(['index.html', 'character-site/index.html', 'apps/web/src/a.js', 'docs/x.md', 'mystery/file.bin']);
  assert.deepEqual(r.err, []); assert.equal(r.warn.length, 1); assert.match(r.warn[0], /mystery\/file\.bin/);
});
test('키·환경 변수·DB·백업·로그·비밀 이름은 오류', () => {
  for (const f of ['.env', 'a/.env.production', 'k/server.pem', 'x/private.key', 'db.sqlite', 'node_modules/a/b.js', 'a/characters.nte-backup', 'x/y.log', 'credentials.json', 'config/my-secret.json']) assert.equal(run([f]).err.length, 1, f);
});
test('크기 상한과 토큰·개인 키 문자열', () => {
  assert.match(run(['character-site/big.webp'], {}, { 'character-site/big.webp': 21e6 }).err[0], /너무 커요/);
  const tok = 'ghp_' + 'a'.repeat(36);
  assert.match(run(['docs/a.md'], { 'docs/a.md': 'token=' + tok }).err[0], /토큰/);
  assert.equal(run(['docs/a.md'], { 'docs/a.md': ['-----BEGIN', 'RSA PRIVATE', 'KEY-----'].join(' ') /* 검사기가 이 시험 파일 자체를 비밀로 오인하지 않게 조각내서 만듦 */ }).err.length, 1);
  assert.deepEqual(run(['docs/a.md'], { 'docs/a.md': 'ghp_ 는 접두사 설명일 뿐' }).err, []);
});
test('이 저장소의 추적 파일은 모두 분류돼 있고 금지 항목이 없다', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' }).split('\0').filter(Boolean);
  const r = check(files, policy); assert.deepEqual(r.err, []); assert.deepEqual(r.warn, []);
});
