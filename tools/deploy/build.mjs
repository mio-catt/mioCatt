#!/usr/bin/env node
// 페이지 조립 도구(외부 패키지 없음): apps/web/manifest.json 의 parts 순서대로 파일을 이어 붙여
// 배포용 단일 파일(character-site/index.html)을 만듭니다. 조각은 가공하지 않고 그대로 이어 붙여요.
//   node tools/deploy/build.mjs          조립해서 출력 파일에 씀
//   node tools/deploy/build.mjs --check  출력 파일이 조각과 같은지만 확인(다르면 종료 코드 1)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const webDir = join(root, 'apps', 'web');
const manifest = JSON.parse(readFileSync(join(webDir, 'manifest.json'), 'utf8'));
const check = process.argv.includes('--check');

const parts = [];
for (const p of manifest.parts) {
  const f = resolve(webDir, p);
  if (relative(root, f).startsWith('..')) throw new Error('저장소 밖의 조각은 쓸 수 없어요: ' + p);
  if (!existsSync(f)) throw new Error('없는 조각: ' + p);
  parts.push(readFileSync(f, 'utf8'));
}
const html = parts.join('');
const out = join(root, manifest.output);
if (check) {
  const cur = existsSync(out) ? readFileSync(out, 'utf8') : null;
  if (cur !== html) {
    console.error('생성된 ' + manifest.output + ' 가 조각(apps/web, content)과 달라요. `node tools/deploy/build.mjs` 를 실행해 다시 만든 뒤 함께 커밋하세요.');
    process.exit(1);
  }
  console.log('정상: ' + manifest.output + ' 가 ' + parts.length + '개 조각과 일치해요 (' + html.length + '자)');
} else {
  writeFileSync(out, html);
  console.log('만듦: ' + manifest.output + ' ← ' + parts.length + '개 조각 (' + html.length + '자)');
}
