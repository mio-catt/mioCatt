# content — 사람이 고치는 콘텐츠

코드와 분리해 두었고, `node tools/deploy/build.mjs` 가 페이지(`character-site/index.html` 과 아티팩트용 `dist/artifact.html`)에 그대로 끼워 넣어요.

| 파일 | 내용 | 고친 뒤 |
|---|---|---|
| `events/calendar-events.js` | 버전 캘린더 일정(`CALT`·`CALD`·`CALV`) | 빌드 → 아티팩트 재게시 |
| `events/banners.js` | 기본 소식 배너(`window.NTE_BANNERS`) | 빌드 → 아티팩트 재게시 |
| `events/banner-focus.js` | 이벤트 배너 배경 초점(`BN_EVP`) | 빌드 → 아티팩트 재게시 |
| `media/global-illusts.js` | 캐릭터를 특정하지 않은 공식 일러스트·월페이퍼(`window.NTE_ILLUSTS`) | 빌드 → 아티팩트 재게시 |

**캐릭터 정보(`characters.json`)는 여기에 없어요.** GitHub Pages 가 `character-site/` 폴더를 그대로 게시하고 페이지가 `data/characters.json` 을 직접 읽어서,
영상·일러스트 자동 반영(Actions·예약 작업)이 그 파일을 바로 고치게 해 뒀어요. 자세한 이유와 옮기는 순서는 `docs/architecture.md`.
