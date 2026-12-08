#!/usr/bin/env node
// 페이지 조립 도구(외부 패키지 없음): apps/web/manifest.json 의 parts 순서대로 파일을 이어 붙여요. 조각은 가공하지 않고 그대로 이어 붙여요.
// 산출물은 두 가지예요(WEB-01):
//   · GitHub Pages 용  character-site/index.html  — 큰 이미지(base64)를 character-site/assets/inline/ 의 파일로 뺀 가벼운 페이지(저장소에 올라가요)
//   · Claude 아티팩트용 dist/artifact.html        — 이미지가 전부 안에 들어 있는 한 파일(아티팩트는 외부 이미지를 못 불러와요. 저장소에는 올리지 않아요)
//   node tools/deploy/build.mjs          두 산출물을 만들어 씀(안 쓰는 옛 이미지 파일은 지워요)
//   node tools/deploy/build.mjs --check  저장소에 올라가는 산출물(Pages 용 페이지 + 이미지 파일)이 조각과 같은지만 확인(다르면 종료 코드 1)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitAssets } from './split_assets.mjs';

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
const single = parts.join('');
const sp = manifest.splitAssets || null;
const names = sp && sp.names ? JSON.parse(readFileSync(join(root, sp.names), 'utf8')) : null;
const pages = sp ? splitAssets(single, { minBytes: sp.minBytes, urlPrefix: sp.urlPrefix, names }) : { html: single, files: new Map(), moved: 0 };
const out = join(root, manifest.output), assetsDir = sp ? join(root, sp.dir) : null;
const have = () => (assetsDir && existsSync(assetsDir) ? readdirSync(assetsDir) : []);

if (check) {
  const bad = [];
  const cur = existsSync(out) ? readFileSync(out, 'utf8') : null;
  if (cur !== pages.html) bad.push('생성된 ' + manifest.output + ' 가 조각(apps/web, content)과 달라요.');
  for (const [name, bytes] of pages.files) {
    const f = join(assetsDir, name);
    if (!existsSync(f)) bad.push('빠진 이미지 파일: ' + sp.dir + '/' + name);
    else if (!readFileSync(f).equals(bytes)) bad.push('내용이 다른 이미지 파일: ' + sp.dir + '/' + name);
  }
  for (const name of have()) if (!pages.files.has(name)) bad.push('쓰이지 않는 이미지 파일: ' + sp.dir + '/' + name);
  if (bad.length) {
    console.error(bad.slice(0, 8).join('\n') + (bad.length > 8 ? '\n… 외 ' + (bad.length - 8) + '건' : ''));
    console.error('`node tools/deploy/build.mjs` 를 실행해 다시 만든 뒤 함께 커밋하세요.');
    process.exit(1);
  }
  console.log('정상: ' + manifest.output + ' 가 ' + parts.length + '개 조각과 일치해요 (' + pages.html.length + '자, 이미지 파일 ' + pages.files.size + '개 분리)');
} else {
  writeFileSync(out, pages.html);
  if (assetsDir) {
    mkdirSync(assetsDir, { recursive: true });
    for (const [name, bytes] of pages.files) writeFileSync(join(assetsDir, name), bytes);
    for (const name of have()) if (!pages.files.has(name)) rmSync(join(assetsDir, name));
  }
  console.log('만듦: ' + manifest.output + ' ← ' + parts.length + '개 조각 (' + pages.html.length + '자, 이미지 파일 ' + pages.files.size + '개를 ' + (sp ? sp.dir : '-') + ' 로 분리)');
  if (manifest.singleOutput) {
    const so = join(root, manifest.singleOutput);
    mkdirSync(dirname(so), { recursive: true }); writeFileSync(so, single);
    console.log('만듦: ' + manifest.singleOutput + ' (아티팩트용 한 파일, ' + single.length + '자)');
  }
}
