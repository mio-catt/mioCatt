# content — 사람이 고치는 콘텐츠

코드와 분리해 두었고, `node tools/deploy/build.mjs` 가 페이지(`character-site/index.html` 과 아티팩트용 `dist/artifact.html`)에 그대로 끼워 넣어요.

| 파일 | 내용 | 고친 뒤 |
|---|---|---|
| `events/calendar-events.js` | 버전 캘린더 일정(`CALT`·`CALD`·`CALV`) | 빌드 → 아티팩트 재게시 |
| `events/banners.js` | 기본 소식 배너(`window.NTE_BANNERS`) | 빌드 → 아티팩트 재게시 |
| `events/banner-focus.js` | 이벤트 배너 배경 초점(`BN_EVP`) | 빌드 → 아티팩트 재게시 |
| `media/global-illusts.js` | 캐릭터를 특정하지 않은 공식 일러스트·월페이퍼(`window.NTE_ILLUSTS`) | 빌드 → 아티팩트 재게시 |

**방송(공방) 배너** — `events/banners.js` 의 `hero: true` 항목에 `at`(방송 날짜 `'MM/DD'`) · `time`(시작 시각 `'HH:MM'`, 한국 시간) · `dur`(예상 방송 길이, 분 · 없으면 60) 를 적으면 시간에 따라 저절로 바뀌어요(`calendar/banner-air.js`, 시험 `tests/web/banner-air.test.mjs`).

| 때 | 배너 표시 |
|---|---|
| 방송 전날까지 | `D-n` 칩 · 「시청하기」 |
| 방송 당일(한국 05:00~) ~ 시작 전 | 배너 테두리 금빛 강조 · 「오늘 20:30」 + 「방송까지 N시간 M분」 · 빛이 지나가는 효과 · 첫 칸에 두 배로 머묾 |
| 시작 ~ 시작 + `dur` | 붉은 테두리 · 깜빡이는 **ON AIR** 칩 · 「지금 시청하기」(`ctaLive` 로 글자 변경) |
| 그 뒤 ~ `end` | **다시보기** 칩 · 「다시보기」(`ctaReplay`). 링크는 그대로(유튜브는 방송이 끝나면 같은 주소가 다시보기) — 다른 주소면 `replay: 'https://…'` |

`end` 는 다시보기를 보여 줄 마지막 날이에요. 방송 시각이 되면 새로 고침 없이 알아서 바뀌고, 길이(`dur`)는 실제 방송에 맞게 고치면 돼요.

**캐릭터 정보(`characters.json`)는 여기에 없어요.** GitHub Pages 가 `character-site/` 폴더를 그대로 게시하고 페이지가 `data/characters.json` 을 직접 읽어서,
영상·일러스트 자동 반영(Actions·예약 작업)이 그 파일을 바로 고치게 해 뒀어요. 자세한 이유와 옮기는 순서는 `docs/architecture.md`.
