# mioCatt · NTE World (이환 캐릭터 정보 · 공략 게시판)

## 어디가 '진짜' 페이지인가요?
- **공개 주소: https://nteworld.cloud/** (`character-site/` 폴더를 GitHub Actions로 사이트 루트에 배포해요. 주소는 `https://nteworld.cloud/`이고 화면 이동은 `#캐릭터-목록` 같은 해시로 표현해요. 이전 `/character-site/` 주소도 루트로 자동 이동하며, 사용자 도메인 `CNAME`은 배포물에 자동 포함돼요.)
- **대표 페이지: `character-site/index.html`** (최신 페이지이고, **`apps/web` 의 조각을 `node tools/deploy/build.mjs` 로 조립한 생성물**이라 직접 고치지 않아요). 큰 이미지 75개는 `character-site/assets/inline/` 의 파일로 분리돼 있어서 페이지 자체는 약 0.7MB 예요. **이미지 파일 이름은 모두 `NTE_img_(사용처)_(이름).확장자`**(예: `NTE_img_Skill_라크리모사-일반-새콤달콤한-제재.webp`) 이고, 데이터가 쓰는 에셋 id → 파일 이름 대응은 `apps/web/src/shared/asset-names.js` 에 있어요(규칙·사용처 표: `docs/data-model.md` '이미지 파일 이름'). 데이터는 `character-site/data/characters.json` 을 읽어요.
- **Claude 아티팩트용 한 파일은 `dist/artifact.html`** 이에요(빌드가 함께 만들고 저장소에는 올리지 않아요). 아티팩트는 외부 이미지를 불러올 수 없어서 이미지가 전부 안에 들어 있는 한 파일이 필요해요.
- 저장소 루트의 `index.html` 은 **이전 배포 방식용 자동 이동 안내 페이지**예요(예전 "캐릭터 정보" 화면과 그 `data.js`·`icons.js`·`style.css` 는 정리했어요. 필요하면 git 기록에서 볼 수 있어요). `character-site/site/` 는 **예전 버전(레거시)** 이라 더 이상 갱신하지 않아요. 일부 이미지 경로가 맞지 않을 수 있습니다.
- 화면 이름은 **NTE World** 예요. 캐릭터 소개에서 시작해 파티 구성·유틸리티(연주, 핑크퍼스) 같은 공유 게시판까지 넓어졌어요. (댓글 암호 키 문자열과 저장소 키 이름은 기존 글을 읽으려고 예전 이름 그대로 두었어요)
- Claude 아티팩트로 게시된 같은 페이지는 아티팩트 DB 를 쓰고, GitHub Pages 는 `characters.json` 을 읽어요. 기능은 같고, 데이터 출처만 달라요.

## 폴더 구조 (이슈 #2 의 8번 제안을 현재 배포 방식에 맞게 적용)
```
apps/web/        페이지 조각(src/app·features·shared)과 조립 순서(manifest.json)  ← 화면 코드는 여기서 고쳐요
apps/worker/     댓글·파티 서버(Cloudflare Worker): src/worker.js, wrangler.toml, README
content/         사람이 고치는 콘텐츠: 캘린더 일정·배너·공식 일러스트 목록 (README 참고)
contracts/       화면·서버·도구가 같이 지키는, 확정된 형식(스키마·API 설명)
tools/           backup/ deploy/(빌드·카탈로그·공개 파일 검사) sync/(영상 동기화) migrate/(예전 파티 글 슬롯 정보 채우기)
tests/           tools/(Python) worker/(Node) — 한꺼번에 돌리는 법은 아래
docs/            architecture.md(구조·의존 방향·이전 순서), as-is-architecture.md(현재 구조·공개 진입점·논리 ERD), to-be-architecture.md(제안 구조 반영 현황·모듈 책임·데이터 흐름), d1-evaluation.md(D1 검토), data-model.md, data-flow.md, issue-2-status.md
character-site/  최신 페이지 폴더(GitHub Actions가 도메인 루트로 배포): 생성된 index.html + data/ art/ assets/ 및 이전 주소 이동용 404.html (이유는 docs/architecture.md)
```
화면을 고치는 순서: `apps/web`(또는 `content`) 수정 → `node tools/deploy/build.mjs` → 테스트 → 커밋(생성된 `character-site/index.html` 과 `character-site/assets/inline/` 도 함께) → 아티팩트 재게시(`dist/artifact.html` 을 올려요). 푸시하면 CI 가 "생성물이 조각과 같은지" 도 확인해요.

GitHub Pages는 처음 한 번만 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정하세요. 이후 `.github/workflows/pages.yml` 이 `character-site/`를 배포물의 루트로 올리고, 기존 `/character-site/` 주소는 `404.html`이 `/`로 보냅니다.

주소가 `https://nteworld.cloud/character-site/` 로 나온다면 Source 가 아직 **Deploy from a branch** 인 거예요 — 푸시마다 예전 방식 배포(`pages build and deployment`)가 저장소 맨 위 `index.html`(→ `character-site/` 이동 안내)을 사이트에 덮어써요. 근본 해결은 Source 를 **GitHub Actions** 로 바꾸는 것(바꾸면 Actions 탭에 `pages build and deployment` 실행이 더 안 생겨요)이고, 바꾸기 전에도 `pages.yml` 이 푸시마다 그 배포가 끝나길 기다렸다가 맨 마지막에 올려서 `/` 가 남게 해요(봇 워크플로 `sync-youtube`·`catalog-build` 도 푸시 뒤에 `pages.yml` 을 직접 실행해요).

`character-site/index.html` 은 빌드가 만드는 파일이라 직접 고치면 다음 빌드에서 사라져요. 구글 태그 매니저(분석) 코드는 `apps/web/src/app/head-analytics.html` 에 있고, 빌드가 Pages 용 `index.html` 의 `<head>` 맨 앞에만 넣어요(Claude 아티팩트 `dist/artifact.html` 에는 안 들어가요). 코드를 바꾸려면 이 파일을 고치고 다시 빌드하세요.

새 캐릭터 일러스트를 넣거나 카드 확대·위치(`cardZoom`·`cardX`·`cardY`)를 고쳤을 때는 `python3 tools/deploy/make_card_thumbs.py make` 로 목록 카드·파티 아바타용 작은 그림(전송량 절약)을 다시 만들어요. 아티팩트에 올려 받은 id 를 `apply` 로 넣는 순서는 도구 맨 위 설명에 있어요. 안 만들어도 화면은 원본 그림으로 정상 동작하지만(자동 복귀), `tests/web/card-thumbs.test.mjs` 가 빠진 것을 알려 줘요.

콘솔 칸의 **추천 콘솔 배치**(`apps/web/src/features/characters/console-layouts.js`)는 사진·계산으로 만든 표라서 손으로 고치지 않고 `python3 tools/deploy/make_console_layouts.py` 로 다시 만들어요(자세히는 docs/data-model.md 「추천 콘솔 배치」). 캐릭터 문서(`consoleInfo.sets[].layouts`)에 직접 적은 배치가 있으면 그게 우선이에요.

## 게시판(커뮤니티)
메뉴의 **파티 구성**, **유틸리티**(연주 · 핑크퍼스), **나만의 조합**(대회 들머리 아래)은 같은 방식의 글·댓글·추천 게시판이에요. 글은 브라우저에서 암호화돼 댓글 Worker(`apps/worker`)를 거쳐 비공개 저장소에 저장돼요.

**유틸리티** 메뉴 맨 위의 **NAPS**는 게임 속 지도 메뉴예요(`#NAPS`, 사이트맵에서도 유틸리티 아래에 있어요). 끌어서 이동 · 휠/두 손가락 확대·축소 · 핀(분류 단추 · 검색 · 목록) · 크게 보기를 지원하는 지도 뷰어(`apps/web/src/features/map/`)예요. 지도 그림은 게임 타일 원본(`content/map/source/tiles/main/<단계>_<가로>_<세로>.jpg`)을 손대지 않고 한 장의 SVG 로 깔아 만들어요(`python3 tools/deploy/tile_map.py content/map/source/tiles/main --embed main` → `apps/web/src/shared/assets/map-art.js`; 자리마다 가장 자세한 타일이 보여요; 칸 크기가 다른 512px webp 타일 묶음 `content/map/source/tiles/main-512` 도 같이 깔아요. 비트맵 한 장뿐일 땐 `tools/deploy/trace_map.py` 로 벡터를 만들 수도 있어요), 핀·분류는 `content/map/map.js` 에 넣고(자세히는 `content/README.md` 의 '지도'), 그림이 없으면 "이미지 준비 중" 화면이 나와요.

**대회** 메뉴는 **파티 편성·유틸리티와 같은 들머리(선택 화면)**예요. 지금은 카드가 하나(**나만의 조합**)뿐이지만, 앞으로 대회가 늘어나면 들머리에 카드를 더 추가하는 구조예요(`apps/web/src/app/main.html` 의 `pcontest-view`, `ph-row`/`ph-card`).

| 게시판 | 해시 | 코드 | 올리는 것 |
|---|---|---|---|
| 파티 구성 | `#파티-구성` | `apps/web/src/features/parties/` | 파티 편성·슬롯 정보 |
| 연주 | `#연주` | `apps/web/src/features/boards/play.js` | 악기(기타·피아노·드럼)별 악보. 기타는 게임의 건반 모드(3줄×12칸, 키보드 1~= · Q~] · A~Enter)와 프렛 모드(코드 휠 I~XXX), 피아노는 3줄×7음(Q~U · A~J · Z~M, ♯·♭), 드럼은 자유 입력. 악기별 분류 보기(영상 있음은 악기와 겹쳐 선택), 공유 코드(영문 알파벳+숫자 32자리), 유튜브 링크. 악보 입력은 **버튼(패드·코드 휠)·키보드로 바로 치기(게임 키 그대로, 한글 입력 상태 가능)·악보 칸에 글자로 쓰기** 세 가지 |
| 핑크퍼스 | `#핑크퍼스` | `apps/web/src/features/boards/pinkpus.js` | 최대 4명의 파티 구성(캐릭터·역할) + 파밍 루트(단계별 장소·소요 시간·예상 수익·주의점), 4인 파티·1~3인 분류 보기(영상 있음·10분 이내는 겹쳐 선택), 유튜브 링크 |
| 나만의 조합 | `#나만의-조합`(대회 들머리 아래) | `apps/web/src/features/boards/customParty.js` | 대회에서 쓰는 **나만의 조합**(정확히 4명, 중복 캐릭터 불가) + 역할(선택) + 운용법 설명. 파티 구성·핑크퍼스와 달리 대체 캐릭터·보유 캐릭터 매칭은 없어요 |

- 연주·핑크퍼스·나만의 조합은 공용 엔진 `boards/board-kit.js` 위에 **게시판 설정 하나**(`PLAY`, `PINKPUS`, `CUSTOMPARTY`)로 만들어졌어요. 새 게시판은 설정을 하나 더 정의해 같은 규칙(쓰기 줄·수정 충돌 검사·추천·딥링크)을 그대로 받아요.
- 게시판 ID 는 Worker 의 `/c/<게시판>` 경로를 그대로 써서 **Worker 코드를 바꾸지 않아도 돼요**. 다만 `BOARD_PATTERN` 을 설정했다면 `play`, `pinkpus`, `customParty` 도 허용해야 해요(예: `^(party|p\d{2,3}|play|pinkpus|customParty)$`). `pcontest`(대회 들머리)·`partyhub`·`utilhub` 는 글이 없는 선택 화면이라 넣지 않아도 돼요.
- 예전 주소 `#guitar` 는 `#play` 로 이어져요. 옛 기타 게시판(`guitar`)에는 저장된 글이 한 번도 없었어요(글 저장소의 전체 기록 확인, 2026-12-07) — 그래서 옮길 글이 없어요.
- 영상은 **유튜브 링크만** 받아요(파일 업로드 저장소가 없어요). 글 하나는 암호화 전 JSON 이 약 2.9KB(한글 약 950자) 까지이고, 게시판 파일 하나는 1000개/900KB 상한이에요.

## 홈 배경 영상
홈 화면(`#home`)에는 유튜브 영상(`sAkOKhmkwww` — 「이능력자 IMPRESSIONS · 게흐로스 섬 방문」)이 **소리 없이** 배경으로 반복 재생돼요(`apps/web/src/app/home-video.js`). 영상이 실제로 재생되기 시작한 뒤에야 서서히 나타나고, 그 전에는 기존 배경이 그대로 보여요. 한 번 불러온 영상은 **다른 화면으로 가도 계속 재생**돼요(화면에서만 감췄다가, 홈으로 돌아오면 다시 불러오거나 기다리지 않고 이어서 보여 줘요). 원본의 2분 37초 이후(끝 구간)는 보이지 않게 하되 **영상이 끊긴 것처럼 보이지 않도록**, 끝 구간에 닿기 전에 같은 영상을 처음부터 하나 더 보이지 않게 틀어 두었다가 겹쳐서(크로스페이드) 바꿔요. 미리 틀어 둔 영상은 이미 10초 넘게 흘러 있으므로 바꾸기 3초 전에 보이지 않는 상태로 되감아, 두 번째 반복부터도 **첫 재생과 같은 장면(약 4.6초)에서** 시작해요. 그 영상이 제때 준비되지 않으면 숨겼다가 처음부터 다시 재생해요.
- 접속 환경이 데이터 절약 모드·느린 연결(2g)이거나 '동작 줄이기'를 켰다면 영상을 아예 불러오지 않아요. 홈을 한 번도 열지 않았다면 영상을 불러오지 않아요.
- 원본 영상의 **1분 44초~끝(1분 50초)** 구간(검은 화면과 끝 로고)은 보여 주지 않아요: 1분 44초 직전에 화면을 숨기고 처음부터 다시 재생해요. 재생이 시작된 직후(약 4.5초)에도 플레이어가 잠깐 띄우는 재생·일시정지 표시가 사라진 뒤에야 보여 줘요. 구간을 바꾸려면 `HV.cut`(초) 값을 고치세요(겹쳐 바꾸는 시점은 그보다 `HV.xb`초 앞).
- 영상 주인이 퍼가기를 막았거나(재생 오류) 15초 안에 재생이 확인되지 않으면 조용히 포기하고 기존 배경을 써요.
- 유튜브 프레임을 막는 환경(예: Claude 아티팩트 미리보기)에서는 영상이 나오지 않아요. GitHub Pages 에서는 나와요. 다른 영상으로 바꾸려면 `home-video.js` 의 `HV.id` 만 고치세요.

## 하단 제작자 표시(푸터)
모든 화면(홈 제외) 맨 아래에 제작자 표시 영역이 있어요: `NTE World · 이환 비공식 팬 사이트` / `Made with ♥ by mioCatt`(GitHub 프로필로 연결) / 비공식 사이트·저작권 안내 / 바로가기 줄(홈·캐릭터 목록·버전 캘린더 일정·갤러리·파티 구성·GitHub) / `사이트 제작 © 2026 mioCatt` / 맨 위로 버튼.
- 조각: `apps/web/src/app/footer.html`(내용) · `footer.css`(모양) · `footer.js`(맨 위로 버튼). 이름·링크·연도는 `footer.html` 에서 바로 고치면 돼요(홈 화면 하단의 한 줄 크레딧은 `home.html` 의 `.home-credit`).
- 홈(`#home`)은 화면 한 장에 딱 맞아서 푸터 대신 하단에 `Made with ♥ by mioCatt` 한 줄만 보여요. 라우터(`router-data.js`)가 홈에서 푸터를 숨겨요.
- 내용이 짧은 화면(NAPS 등)에서도 푸터가 맨 아래에 붙도록 `body` 를 세로 flex 로 뒀어요(`footer.css` 맨 위).
- 바로가기 줄은 `<nav>` 태그를 쓰지 않아요 — 상단 메뉴(모바일 서랍)용 `nav` 규칙이 따라붙어 화면 밖으로 밀려나요. 테스트: `tests/web/footer.test.mjs`.

## 로컬에서 보기
```bash
cd character-site
python3 -m http.server 8128      # 브라우저에서 http://localhost:8128/index.html
```
`file://` 로 열면 `data/characters.json` 을 읽지 못하니 꼭 위처럼 간단한 서버로 여세요. 주소 뒤 `#잔홍`, `#파티-구성`, `#버전-캘린더-일정` 같은 해시로 화면을 직접 열 수 있어요. **화면 주소는 상단 메뉴 이름 그대로**예요(공백은 `-`): `#캐릭터-목록` · `#버전-캘린더-일정` · `#갤러리` · `#파티-구성` · `#NAPS` · `#연주` · `#핑크퍼스` (홈은 `#home` 이나 주소 없음). 글 번호로 바로 가는 주소는 `#파티-구성-<글 번호>` · `#연주-<글 번호>` · `#핑크퍼스-<글 번호>` 예요. 예전 영문 주소(`#list` · `#calendar` · `#party-12` · `#play` 등)도 그대로 열리고 열리면 한국어로 바로잡혀요(`apps/web/src/shared/route-names.js`). 캐릭터 주소는 **한국어 이름 그대로**(공백은 `-`: `#아카네-린`)이고, 예전 주소(`#character-p23`)·번호(`#p23`)·영문 이름(`#Zankou`)도 그대로 열리며 열리면 주소창이 `#잔홍` 으로 바로잡혀요(`apps/web/src/shared/char-hash.js`). 화면 주소와 플랫폼이 쓰는 `#settings`·`#comment-…` 는 이름으로 보지 않아요.

## 데이터 수정
- 캐릭터 정보: `character-site/data/characters.json` (캐릭터 ID → 정보). 육성(`growth`) 항목의 형식은 `apps/web/src/features/growth/growth.js` 안 `데이터(선택): growth = {` 주석에 있어요.
- 육성 가이드(`growthGuide`): 원작자 카드를 글로 옮겨 정리한 칸이에요(육성 재료 영역 맨 위). 출처는 원작자·사이트가 필수이고(링크·글 제목·적용 버전·날짜는 원본에 있을 때만, 없는 값은 지어 쓰지 않아요), 형식은 `docs/data-model.md` 의 '육성 가이드'에 있어요. 카드 사진을 올릴 때는 파일을 `character-site/assets/guide/<캐릭터ID>.webp` 처럼 두고 그 캐릭터의 `growthGuide.img` 에 `assets/guide/…` 주소를 적으면 '원본 카드 이미지 보기'로 나와요.
- 수정한 뒤에는 `python3 tools/deploy/catalog_check.py character-site/data/characters.json` 로 형식을 확인하세요(푸시하면 자동으로도 확인돼요).

## 자동화
| 무엇 | 어디 | 비고 |
|---|---|---|
| 공식 유튜브 새 영상 자동 반영 | `.github/workflows/sync-youtube.yml`, `tools/sync/sync_youtube.py` | 15분마다. 수동 실행은 기본이 **미리보기**(저장소를 바꾸지 않음). "실제로 반영"을 켜야 커밋해요. 실행 요약에 상태(unchanged/changed/feed_error/…)가 남아요 |
| 데이터·도구 검증 | `.github/workflows/validate.yml` | 카탈로그 형식, 영상 동기화, 백업 도구, Worker 테스트 |
| 댓글·파티 게시판 | `apps/worker/` | Cloudflare Worker. 배포·설정은 그 폴더의 README |
| 백업 암호화/복원 | `tools/backup/backup_crypto.py` | 아래 '백업' 참고 |

## 테스트 한꺼번에 돌리기
```bash
node tools/deploy/build.mjs --check           # 생성된 페이지·분리된 이미지 파일이 조각과 같은지
node tools/deploy/check_public.mjs            # 공개해도 되는 파일만 있는지(contracts/public-files.json)
python3 tools/deploy/model_check.py           # 카탈로그 관계·일관성(미디어·캘린더·육성·참조)
python3 tests/tools/test_contracts.py
python3 tests/tools/test_model_check.py
python3 tests/tools/test_sync_youtube.py
python3 tests/tools/test_backup_crypto.py     # cryptography 패키지 필요
node --test tests/worker/*.test.mjs                        # 댓글 Worker·새 API·D1 제안 스키마(node:sqlite 를 쓰므로 Node 22.13 이상)
node --test tests/web/*.test.mjs tests/tools/*.test.mjs   # 파티 매칭·계산 로직·카탈로그 읽기·카탈로그 생성
node tools/deploy/build_catalog.mjs --check   # 목록·상세(읽기 계약)가 정본과 같은지
node tools/migrate/d1_dryrun.mjs <comments 폴더>   # (선택) 실제 저장 데이터를 메모리 DB 로 옮겨 원본과 대조 — 운영 저장소는 건드리지 않아요
```

## 백업과 복원
`character-site/data/characters.json.enc` 는 카탈로그의 암호화 사본이에요(AES-256-GCM, PBKDF2). 비밀번호는 **저장소·파일·채팅에 적지 말고** 환경변수 `BACKUP_PASSPHRASE` 로만 넘기세요.
```bash
# 복원 연습(운영 파일이 아닌 다른 경로에!): 복호화·검증이 끝난 뒤에만 파일을 만들고, 실패하면 아무것도 바꾸지 않아요
BACKUP_PASSPHRASE=… python3 tools/backup/backup_crypto.py dec character-site/data/characters.json.enc /tmp/restored.json
# 쓰지 않고 검증만
BACKUP_PASSPHRASE=… python3 tools/backup/backup_crypto.py verify character-site/data/characters.json.enc
```
새로 만든 백업에는 원본 커밋·생성 시각·캐릭터/영상 수·체크섬이 같이 기록돼요. 영상 자동 반영은 평문(`characters.json`)만 갱신하므로, 백업은 필요할 때 다시 만들어 주세요(`enc`). 비밀번호를 잃어버리면 이 사본은 열 수 없어요.

## 알려진 한계 · 앞으로 할 일
이슈 #2 의 77개 항목 가운데 큰 구조 변경(카탈로그 읽기 계약의 화면 연결, 갤러리 가상 목록, 데이터 모델 재설계 등)은 아직 하지 않았어요. 항목별 반영·일부·보류와 그 사유는 `docs/issue-2-status.md` 에 있어요. 화면별 첫 로딩 전송량의 전후 비교와 측정 방법(`python3 tools/deploy/measure_load.py`)은 `docs/performance.md` 에 있어요.
