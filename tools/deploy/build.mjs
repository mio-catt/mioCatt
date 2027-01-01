#!/usr/bin/env node
// 페이지 조립 도구(외부 패키지 없음): apps/web/manifest.json 의 parts 순서대로 파일을 이어 붙여요. 조각은 가공하지 않고 그대로 이어 붙여요.
// 산출물은 두 가지예요(WEB-01):
//   · GitHub Pages 용  character-site/index.html  — 큰 이미지(base64)를 character-site/assets/inline/ 의 파일로 뺀 가벼운 페이지(저장소에 올라가요)
//   · Claude 아티팩트용 dist/artifact.html        — 이미지가 전부 안에 들어 있는 한 파일(아티팩트는 외부 이미지를 못 불러와요. 저장소에는 올리지 않아요)
//   node tools/deploy/build.mjs          두 산출물을 만들어 씀(안 쓰는 옛 이미지 파일은 지워요)
//   node tools/deploy/build.mjs --compact-artifact  아티팩트용 한 파일에서 큰 지도 SVG 를 글자로 넣어 2.3MB 줄여요(기본은 꺼짐: compact_artifact.mjs 설명 참고)
//   node tools/deploy/build.mjs --check  저장소에 올라가는 산출물(Pages 용 페이지 + 이미지 파일)이 조각과 같은지만 확인(다르면 종료 코드 1)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { splitAssets } from './split_assets.mjs';
import { compactSvgUris } from './compact_artifact.mjs';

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
// 사이트 전용 머리말(분석 코드 등): GitHub Pages 용 페이지에만 <head> 바로 뒤에 넣어요. 아티팩트용 한 파일에는 넣지 않아요(외부 스크립트를 막기도 하고, 방문 기록을 모을 이유도 없어서요).
// 예전에는 이 코드를 생성된 character-site/index.html 에 직접 적었는데 다시 만들 때마다 사라져서, 조각(apps/web/src/app/head-analytics.html)으로 옮겼어요.
const siteHead = manifest.siteHead ? readFileSync(resolve(webDir, manifest.siteHead), 'utf8') : '';
if (siteHead && single.split('<head>\n').length !== 2) throw new Error('siteHead 를 넣을 <head> 줄을 하나만 찾아야 해요.');
// Pages는 큰 스타일 조각(캘린더·자료실)을 같은 순서로 별도 로드하고 단일 파일 미리보기는 그대로 내장합니다.
const splitCss = ['src/shared/styles/dark-mode-compiled.css', 'src/features/calendar/calendar.css', 'src/features/media/playlist.css', 'src/features/media/player.css', 'src/features/growth/growth.css', 'src/shared/styles/archive.css'].map(part => {
  const css = parts[manifest.parts.indexOf(part)], name = part.split('/').pop();
  if (!css || single.split(css).length !== 2) throw new Error(name + ' 스타일 조각을 확인해 주세요.');
  return { name, css, path: join(dirname(join(root, manifest.output)), name), version: createHash('sha256').update(css).digest('hex').slice(0, 12) };
});
const siteBody = splitCss.reduce((html, f) => html.replace(f.css, () => '</style><link rel="stylesheet" href="' + f.name + '?v=' + f.version + '"><style>\n'), single);
const siteSingle = siteHead ? siteBody.replace('<head>\n', () => '<head>\n' + siteHead) : siteBody;
const sp = manifest.splitAssets || null;
const names = sp && sp.names ? JSON.parse(readFileSync(join(root, sp.names), 'utf8')) : null;
const pages = sp ? splitAssets(siteSingle, { minBytes: sp.minBytes, urlPrefix: sp.urlPrefix, names }) : { html: siteSingle, files: new Map(), moved: 0 };
const out = join(root, manifest.output), assetsDir = sp ? join(root, sp.dir) : null;
const have = () => (assetsDir && existsSync(assetsDir) ? readdirSync(assetsDir) : []);

if (check) {
  const bad = [];
  for (const f of splitCss) if (!existsSync(f.path) || readFileSync(f.path, 'utf8') !== f.css) bad.push(f.name + ' 스타일이 원본과 달라요.');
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
  for (const f of splitCss) writeFileSync(f.path, f.css);
  if (assetsDir) {
    mkdirSync(assetsDir, { recursive: true });
    for (const [name, bytes] of pages.files) writeFileSync(join(assetsDir, name), bytes);
    for (const name of have()) if (!pages.files.has(name)) rmSync(join(assetsDir, name));
  }
  console.log('만듦: ' + manifest.output + ' ← ' + parts.length + '개 조각 (' + pages.html.length + '자, 이미지 파일 ' + pages.files.size + '개를 ' + (sp ? sp.dir : '-') + ' 로 분리)');
  if (manifest.singleOutput) {
    const so = join(root, manifest.singleOutput);
    // --compact-artifact: 큰 지도 SVG 를 base64 로 한 번 더 감싸지 않고 글자 그대로 넣어요(그림은 그대로, 약 2.3MB 가벼워짐).
    // 기본으로는 끄고 있어요: 글자로 넣으면 SVG 안의 타일 그림 주소 1400여 개가 겉으로 드러나서, 아티팩트 게시 때 "data: 주소가 너무 많아 조직 밖 사람은 못 연다"는 경고가 떠요.
    const art = process.argv.includes('--compact-artifact') ? compactSvgUris(single) : { html: single, count: 0, saved: 0 };
    // 실시간 새로고침(src/features/live-reload)용 빌드 버전표: 아티팩트용 한 파일에만 심어요(저장소에 올라가는 character-site/index.html 은
    // --check 때마다 그대로여야 해서 시각이 매번 바뀌는 값을 넣을 수 없어요 — 거긴 __BUILD_REV__ 자리표시자가 그대로 남고, window.claude 가 없어 상관없어요).
    const buildRev = String(Date.now());
    const marked = art.html.split('__BUILD_REV__');
    if (marked.length !== 2) throw new Error('빌드 버전 자리표시자(__BUILD_REV__)를 아티팩트 한 파일에서 정확히 1개 찾아야 해요(실제로 ' + (marked.length - 1) + '개).');
    // 조각에 직접 적은 그림(HTML 의 src="assets/NTE_img_….webp", CSS 의 url("assets/NTE_img_….webp"))은 아티팩트에 그 파일이 없어서, 이름표(shared/asset-names.js)로 아티팩트 그림 주소(/_blob/<id>)로 바꿔요.
    const blobId = new Map([...single.matchAll(/"([0-9a-f]{32})": "(NTE_img_[^"]+)"/g)].map(m => [m[2], m[1]]));
    let artHtml = marked.join(buildRev).replace(/(src=|url\()"assets\/(NTE_img_[^"]+)"/g, (all, at, name) => {
      if (!blobId.has(name)) throw new Error('아티팩트 그림 주소를 모르는 파일이에요(asset-names.js 에 없음): ' + name);
      return at + '"/_blob/' + blobId.get(name) + '"';
    });
    // 캘린더 전용 그림(BN_CAL·BN_CALH)은 40장이 넘어서 한 파일에 넣으면 한도(16MB)를 넘어요 → dist/artifact-data/cal/ 로 빼고, 게시할 때 data/cal/ 아래로 같이 올려요.
    const calDir = join(dirname(so), 'artifact-data', 'cal'); let calLines = 0, calFiles = 0;
    rmSync(calDir, { recursive: true, force: true }); mkdirSync(calDir, { recursive: true });
    artHtml = artHtml.replace(/^  var BN_CALH? = \{.*\};$/gm, line => {
      const cut = splitAssets(line, { minBytes: 0, urlPrefix: 'data/cal/', names }); calLines++; calFiles += cut.files.size;
      // 파일 이름은 사이트와 같은 이름표(apps/web/inline-names.json)를 써요. 이름 없는 그림(NTE_img_Inline_<해시>)은 올리지 못하게 막아요.
      const unnamed = [...cut.files.keys()].filter(n => !n.startsWith('NTE_img_CalendarArt_'));
      if (unnamed.length) throw new Error('캘린더 그림 이름을 apps/web/inline-names.json 에 더해 주세요: ' + unnamed.join(', '));
      for (const [name, bytes] of cut.files) writeFileSync(join(calDir, name), bytes);
      return cut.html;
    });
    if (calLines !== 2) throw new Error('캘린더 그림(BN_CAL·BN_CALH) 두 줄을 찾아야 해요(실제로 ' + calLines + '줄).');
    console.log('만듦: dist/artifact-data/cal (캘린더 그림 ' + calFiles + '개)');
    // 임시 그림(-preview.webp): 아티팩트 에셋이 아니라 파일로 올려요 → dist/artifact-data/assets/ 를 게시할 때 assets/ 아래로 같이 올려요.
    const preDir = join(dirname(so), 'artifact-data', 'assets'), previews = [...blobId.keys()].filter(n => /-preview\.webp$/.test(n));
    rmSync(preDir, { recursive: true, force: true }); mkdirSync(preDir, { recursive: true });
    for (const n of previews) writeFileSync(join(preDir, n), readFileSync(join(dirname(join(root, manifest.output)), 'assets', n)));
    console.log('만듦: dist/artifact-data/assets (임시 그림 ' + previews.length + '개)');
    // Playlist 앨범 표지: 아티팩트는 유튜브 그림을 못 불러와서 파일로 같이 올려요 → 게시할 때 assets/playlist/ 아래로.
    const coverSrc = join(dirname(join(root, manifest.output)), 'assets', 'playlist'), covers = readdirSync(coverSrc).filter(n => /^NTE_img_AlbumCover_[a-z0-9-]+\.jpg$/.test(n));
    mkdirSync(join(preDir, 'playlist'), { recursive: true });
    for (const n of covers) writeFileSync(join(preDir, 'playlist', n), readFileSync(join(coverSrc, n)));
    console.log('만듦: dist/artifact-data/assets/playlist (앨범 표지 ' + covers.length + '개)');
    writeFileSync(so, artHtml);
    console.log('만듦: ' + manifest.singleOutput + ' (아티팩트용 한 파일, ' + artHtml.length + '자' + (art.count ? ', 지도 SVG ' + art.count + '개를 글자로 넣어 ' + art.saved + '자 줄임' : '') + ', 빌드 버전 ' + buildRev + ')');
  }
}
