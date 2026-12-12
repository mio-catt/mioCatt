# content — 사람이 고치는 콘텐츠

코드와 분리해 두었고, `node tools/deploy/build.mjs` 가 페이지(`character-site/index.html` 과 아티팩트용 `dist/artifact.html`)에 그대로 끼워 넣어요.

| 파일 | 내용 | 고친 뒤 |
|---|---|---|
| `events/calendar-events.js` | 버전 캘린더 일정(`CALT`·`CALD`·`CALV`) | 빌드 → 아티팩트 재게시 |
| `events/banners.js` | 기본 소식 배너(`window.NTE_BANNERS`) | 빌드 → 아티팩트 재게시 |
| `events/banner-focus.js` | 이벤트 배너 배경 초점(`BN_EVP`) | 빌드 → 아티팩트 재게시 |
| `media/global-illusts.js` | 캐릭터를 특정하지 않은 공식 일러스트·월페이퍼(`window.NTE_ILLUSTS`) | 빌드 → 아티팩트 재게시 |
| `updates/versions.js` | 업데이트 게시판 — 버전별 내역(`window.NTE_UPDATES`) | 빌드 → 아티팩트 재게시 |
| `notices/notices.js` | 공지 게시판 — 홈페이지 변경·점검·안내(`window.NTE_NOTICES`) | 빌드 → 아티팩트 재게시 |

**방송(공방) 배너** — `events/banners.js` 의 `hero: true` 항목에 `at`(방송 날짜 `'MM/DD'`) · `time`(시작 시각 `'HH:MM'`, 한국 시간) · `dur`(예상 방송 길이, 분 · 없으면 60) 를 적으면 시간에 따라 저절로 바뀌어요(`calendar/banner-air.js`, 시험 `tests/web/banner-air.test.mjs`).

| 때 | 배너 표시 |
|---|---|
| 방송 전날까지 | `D-n` 칩 · 「시청하기」 |
| 방송 당일(한국 05:00~) ~ 시작 전 | 배너 테두리 금빛 강조 · 「오늘 20:30」 + 「방송까지 N시간 M분」 · 빛이 지나가는 효과 · 첫 칸에 두 배로 머묾 |
| 시작 ~ 시작 + `dur` | 붉은 테두리 · 깜빡이는 **ON AIR** 칩 · 「지금 시청하기」(`ctaLive` 로 글자 변경) |
| 그 뒤 ~ `end` | **다시보기** 칩 · 「다시보기」(`ctaReplay`). 링크는 그대로(유튜브는 방송이 끝나면 같은 주소가 다시보기) — 다른 주소면 `replay: 'https://…'` |

`end` 는 다시보기를 보여 줄 마지막 날이에요. 방송 시각이 되면 새로 고침 없이 알아서 바뀌고, 길이(`dur`)는 실제 방송에 맞게 고치면 돼요.

**업데이트 게시판(`updates/versions.js`)** — 배열 맨 앞에 새 버전을 넣으면 돼요(최신이 위). `v`(예: `'1.7'`) · `title` · `cn`/`gl`(중국·글로벌 출시일 `YYYY-MM-DD`) · `vids`(유튜브 11자 영상 ID, 작은 버튼으로만 보여요) · `blocks`(소제목 `h` + 줄글 문단 `p`). 표가 꼭 필요한 곳(한정 보드·코스튬처럼 짝이 있는 자료)에만 `t:{head, rows}` 를 쓰고, 칸 글자에 `[신규]` / `[복각]` 을 적으면 작은 꼬리표가 붙어요. 아직 나오지 않은 예고는 블록에 `soon: 1`. 주소는 `#업데이트-1-6` 꼴이에요(시험 `tests/web/updates.test.mjs`).

**공지 게시판(`notices/notices.js`)** — 역시 맨 앞에 새 공지를 넣어요. `id`(주소 `#공지-<id>`에 쓰여서 겹치면 안 돼요) · `date` · `cat`(`'추가'` · `'개선'` · `'점검'` · `'안내'`) · `title` · `body`(문단) · `list`(항목). 점검 공지는 `cat:'점검'` 에 `mt:{from:'2026-12-14 03:00', to:'2026-12-14 05:30', note}` 를 적으면 「12월 14일(월) 03:00 ~ 05:30 (한국 시간 · 2시간 30분)」 으로 보여요. 중요한 글은 `pin: true`.

**캐릭터 정보(`characters.json`)는 여기에 없어요.** GitHub Pages 가 `character-site/` 폴더를 그대로 게시하고 페이지가 `data/characters.json` 을 직접 읽어서,
영상·일러스트 자동 반영(Actions·예약 작업)이 그 파일을 바로 고치게 해 뒀어요. 자세한 이유와 옮기는 순서는 `docs/architecture.md`.
