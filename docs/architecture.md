# 구조와 의존 방향

이슈 #2 의 8번(제안 구조)을 **지금 배포 방식을 깨지 않는 범위에서** 적용했어요. (4번 '제안 구조(TO-BE)': 모듈 책임·데이터 흐름은 `docs/to-be-architecture.md`)

## 폴더
```
apps/web/            manifest.json(조립 순서) · src/app(진입·라우팅·HTML 뼈대) · src/features/<기능>/ · src/shared/(공통 스타일·이미지 데이터)
apps/worker/         댓글·파티 서버. src/worker.js 가 Cloudflare 에 붙여 넣는 파일
content/             events/(캘린더·배너) · media/(공식 일러스트 전역 목록)
contracts/           확정된 형식: illust·video 스키마, comments-api.md
tools/               backup/ deploy/(build.mjs, catalog_check.py, deps.mjs) sync/ migrate/ media/
tests/               tools/ worker/
character-site/      GitHub Pages 게시 폴더: index.html(생성물, 가벼운 Pages 용) · assets/inline/(생성물, 페이지에서 뺀 큰 이미지) · data/characters.json(+백업 .enc) · art/ · assets/
```
기능 폴더: `characters`(목록·상세·스킨·파일·인연·아크/콘솔·속성·시너지), `awakening`, `skills`, `growth`, `comments`, `parties`, `calendar`(일정·소식 배너), `media`(영상·테마곡·갤러리).

## 조립 방식과 안전장치
- `node tools/deploy/build.mjs` 는 `manifest.json` 순서대로 조각을 **가공 없이 이어 붙여** 두 가지를 만들어요(WEB-01). ① **GitHub Pages 용** `character-site/index.html` — 3,000바이트 이상의 base64 이미지를 `character-site/assets/inline/NTE_img_(사용처)_(이름).webp` 같은 파일(이름은 `apps/web/inline-names.json` 의 내용 해시 → 이름표, 없으면 `NTE_img_Inline_<해시>`)로 빼서 약 0.7MB 예요(같은 이미지는 한 파일로 합쳐요, `tools/deploy/split_assets.mjs`). ② **아티팩트용** `dist/artifact.html` — 이미지가 모두 안에 들어 있는 한 파일(아티팩트는 외부 이미지를 못 불러와요. 저장소에는 올리지 않아요).
- 처음 나눌 때 조립 결과가 기존 파일과 **글자 단위로 같은 것**을 확인했어요(88개 조각, 3,619,908자). 그래서 화면 동작은 그대로예요.
- CI(`validate.yml`)가 `build.mjs --check` 로 "Pages 용 페이지와 분리된 이미지 파일이 조각과 같은지"를 매번 봐요. 조각만 고치고 빌드를 잊으면 실패해요.
- 조각 순서는 의미가 있어요. 함수 선언은 어디 있어도 되지만 `var` 초기화는 위에서 아래로 실행돼서, 순서를 바꾸면 동작이 달라질 수 있어요.

## 지금의 의존 방향 (`node tools/deploy/deps.mjs` 가 출력)
조각들은 하나의 범위를 공유해서 모든 기능이 서로를 부를 수 있고, 실제로도 얽혀 있어요. 정리가 필요한 곳:
- **공통으로 빼야 할 것**: `esc`·`safeUrl`·`store`·`open`·`sel`(characters/media 에 있는데 거의 모든 기능이 씀) → `shared/` 로.
- **양방향 의존**: `characters ↔ calendar`(배너 날짜 함수), `characters ↔ media`(`galRender`/`safeUrl`), `characters ↔ awakening`(`awCur`), `skills → awakening`(공명 보너스).
- **`media/video-modal.js` 가 상세 페이지 전체를 조립**: `mediaUpdate` 가 각 기능의 `…Update` 를 호출해요. 이 부분이 상세 화면의 "조립 지점"이라 `app/` 로 올리는 게 맞아요.
- **`parties → comments`**: 파티 게시판이 댓글의 암호화·백엔드 함수(`cmSeal`, `cmAdd` 등)를 직접 써요. 이 둘이 쓰는 부분을 `comments/relay-backend.js` 의 공개 함수로 정하고 거기까지만 쓰게 해야 해요.

## 일부러 옮기지 않은 것과 이유
1. **`characters.json` 은 `content/` 가 아니라 `character-site/data/` 에 있어요.** GitHub Pages 가 이 폴더를 그대로 게시하고 페이지가 `data/characters.json` 을 직접 읽어요. 영상 자동 반영(Actions)과 일러스트 예약 작업이 그 파일을 바로 고치므로, 옮기면 둘 다 경로를 바꿔야 하고 "빌드가 따로 필요한" 데이터가 돼 자동 반영이 막혀요. `content/characters/` 로 옮기려면 **Pages 를 Actions 배포로 바꾸는 설정(저장소 설정, 직접 해야 해요)** 이 먼저 필요해요.
2. **저장소 루트와 `character-site/site/` 의 예전 버전(레거시)** 은 그대로 뒀어요. 지금 공개 주소가 루트를 가리키는지 확인하지 못해서, 지우면 공유한 링크가 깨질 수 있어요.
3. **`apps/worker/migrations/`** 는 만들지 않았어요. 지금 저장소(GitHub 파일)는 스키마 이전이 없어서 비어 있는 폴더가 될 뿐이에요.
4. **조각의 ES 모듈 전환**(import/export, 번들러)은 하지 않았어요. 위의 의존 정리를 먼저 하고 나서 한 기능씩 옮겨야 안전해요.
5. **`wrangler.toml`** 은 만들었지만 `wrangler deploy` 는 시험하지 못했어요(Cloudflare 접속 불가). README 의 대시보드 방식이 그대로 유효해요.

## 다음 순서(작은 PR 단위)
1. `shared/` 로 공통 함수 이동(순서만 바꾸지 않게 `var` 와 함수 선언을 구분해서).
2. `…Update` 호출 조립부를 `app/` 로, `parties → comments` 접점을 공개 함수로 정리.
3. 한 기능씩 ES 모듈로(`comments` 부터: 이미 `relay-backend` 가 분리돼 있어요).
4. Pages 를 Actions 배포로 바꾸고 `character-site/` 를 `dist/` 로, `data/` 를 `content/characters/` 로.
