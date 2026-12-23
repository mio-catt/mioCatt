// 이 사본이 만들어진 시각(빌드마다 새 값으로 바뀜). src/features/live-reload/live-reload.js 가
// 아티팩트 DB 의 최신 값과 이 값을 비교해, 뒤처졌으면(= 그 사이 새 버전이 게시됐으면) 화면을 새로고침해요.
// 빌드 스크립트(tools/deploy/build.mjs)가 아티팩트용 한 파일(dist/artifact.html)을 만들 때만 아래 자리표시자를
// 실제 값으로 바꿔 넣어요 — GitHub Pages 용 character-site/index.html 에는 이 자리표시자가 그대로 남는데,
// 그쪽은 window.claude 가 없어 live-reload.js 가 곧장 꺼지니 상관없어요.
window.NTE_BUILD_REV = '__BUILD_REV__';
