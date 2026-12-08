# 제안 구조(TO-BE) 반영 현황 (이슈 #2 의 4번)

이슈 4번의 요구는 네 가지예요. 아래에 **요구 → 지금 상태 → 무엇으로 확인했는지 → 남은 것** 순서로 정리했어요. (현재 구조·공개 진입점은 `docs/as-is-architecture.md`, 폴더 구조는 `docs/architecture.md`, 데이터 모델은 `docs/data-model.md`, 데이터 흐름은 `docs/data-flow.md`, D1 검토는 `docs/d1-evaluation.md`)

| 요구 | 상태 | 확인 방법 |
|---|---|---|
| 공개 콘텐츠: Git 이력 관리 + 배포 검증을 마친 **읽기 전용 JSON** | **됨**: `characters.json`(정본) + 생성물 `data/catalog/`(목록 1 + 상세 28), CI 가 정본과의 일치·리비전·관계 일관성을 매번 검사 | `build_catalog.mjs --check`, `model_check.py`, `catalog_check.py` |
| **캐릭터 ID** 를 공통 참조로(목록=요약, 상세=캐릭터별) | **됨(계약·검사)**: 목록·상세·글·파티 후보가 같은 ID 를 쓰고, 사라진 ID 는 은퇴 목록으로 해석. **화면은 아직 `characters.json` 한 개를 읽어요**(상세를 필요할 때 읽도록 바꾸려면 목록·필터·갤러리·캘린더가 상세 필드를 목록 단계에서 쓰는 것부터 풀어야 해요) | `contracts/catalog-read.md`, `tests/tools/catalog-build.test.mjs` |
| 사용자 작성 데이터: **Worker HTTP API**, 파일 저장소 오류·호환 문제를 먼저 해결, D1 검토 | **됨**: `/api/v1` 구현·배포, 오류·충돌·중복 방지 시험. 화면은 아직 구형 `/c/…` 를 써요(`contracts/api-v1.md` '전환'). D1 은 **검토만**(이전 안 함) | `tests/worker/*`, `docs/d1-evaluation.md` |
| **화면 모듈은 DOM, 계산 로직은 입력·출력만** / 정적 JSON·아티팩트 DB 가 **같은 카탈로그 모델** 반환 | **일부 됨**: 계산 4개(파티 매칭·스킬 수치·육성 합산·카탈로그 읽기)를 DOM 없는 파일로 뗐고 DOM 없이 시험해요. 읽기 경계는 `characters/repository.js` 하나로 맞췄어요. 나머지는 아래 표 | `tests/web/*` |

## 모듈 책임 (이슈 표 기준)
상태: **분리됨** = DOM·저장소·네트워크를 쓰지 않는 파일로 옮기고 DOM 없는 시험이 있음 · **부분** = 순수한 부분만 뗐거나 화면 상태에 기대 있음 · **아직** = DOM 과 얽혀 있어 옮기지 않음

| 이슈의 책임 | 함수 | 지금 위치 | 상태 | 메모 |
|---|---|---|---|---|
| 라우터 | `route` | `app/router-data.js` | 아직 | `location`·화면 전환과 얽혀 있어요. 데이터 읽기(`onData`·`loadStatic`)만 repository 쪽으로 뗐어요 |
| 캐릭터 목록 | `render` | `characters/list.js` | 아직 | DOM 조립 |
| 필터 | `matches`, `pathsOf` | `characters/filters.js` | 부분 | `pathsOf(c, grp)` 는 입력만 쓰고, `matches` 는 화면의 선택 상태(`sel`)를 읽어요. 시험 없음 |
| 카탈로그 저장소 | `onData`, `loadStatic` | `characters/repository.js`(정규화·ID 인덱스·상태·리비전) + `app/router-data.js`(읽기 어댑터: fetch / 아티팩트 `onSnapshot`) | **분리됨** | 모델 하나를 두 읽기 경로가 공유. `window.NTE_CAT` 로 상태·출처·리비전 조회 |
| 돌파 | `awakenClick`, `awSync` | `awakening/awakening.js` | 아직 | 클릭·저장·화면 동기화가 한 함수 안에 있어요 |
| 스킬 수치 | `skVal` | `skills/calculator.js` | **분리됨** | `skillsHtml`(`skills/skills.js`)은 화면 쪽 |
| 육성 | `gwState`, `gwSum` | `growth/calculator.js`(`gwClamp`, `gwSum`, `gwRuns`) + `growth/growth.js`(`gwState`: 화면 상태 `GW.st` 에 쓰는 얇은 껍데기) | **분리됨** | 계산은 입력을 바꾸지 않아요(시험) |
| 파티 매칭 | `ptMatch` | `parties/matcher.js` | **분리됨** | 입력: 슬롯·보유 캐릭터 → 출력: 슬롯별 배정 |
| 파티 작성·목록 | `ptSubmit`, `ptList` | `parties/board.js` | 아직 | 양식 읽기·암호화·전송·렌더가 섞여 있어요 |
| 구형 형식 암복호 | `cmSeal`, `cmOpen` | `comments/core.js` | 부분 | 입력→출력이지만 같은 파일 안에서 화면·저장소 코드와 섞여 있고 시험이 없어요(`§6` 정책 결정 후 `legacy-format` 으로 옮기는 게 맞아요) |
| 댓글 어댑터 / API | `cmStart`, `ghCall`, `cmList` | `comments/core.js`, `comments/relay-backend.js`(`ghCall`: 구형 어댑터), `comments/ui.js`(`cmList`) | 부분 | 백엔드 호출(`relay-backend`)과 화면(`ui`)은 파일이 나뉘어 있어요. 새 API(커서)로 갈아탈 때 어댑터만 바꾸도록 `parties → comments` 접점을 공개 함수로 정리하는 것이 선행돼요 |
| 캘린더·소식 | `calRender`, `bnItems` | `calendar/calendar.js`, `calendar/banner-render.js`, `calendar/banner-motion.js`, `calendar/banner-air.js` | 부분 | 소식 배너의 칸 이동 계산(`bnPhys`·`bnIdxOf`·`bnAim`: 끝↔처음 연타 시 되감기 방지)은 `banner-motion.js` 로 떼어 DOM 없이 시험해요(`tests/web/banner-motion.test.mjs`). 방송 배너의 상태 판정(`bnAir`: 당일·방송 중 On Air·종료 다시보기, `bnCount`, `bnAirNext`)은 `banner-air.js` 로 떼어 시각을 바꿔 가며 시험해요(`tests/web/banner-air.test.mjs`). 날짜 판정(`calToday`, 서버 시차)·렌더는 같은 파일에 있어요 |
| 갤러리·미디어 | `galRender`, `openVideo`, `themeUpdate` | `media/gallery.js`, `media/video-modal.js`, `media/player.js` | 아직 | 화면·재생기 |

**계산 파일이 지켜야 할 규칙(자동 확인)**: `document`·`window`·`localStorage`·`fetch`·화면 상태 변수(`GW`, `PT`, `CM`)·공용 화면 함수(`esc`, `safeUrl`)를 쓰지 않는다. `tests/web/calculators.test.mjs` 가 세 계산 파일(육성·스킬·파티 매칭)의 내용을 검사하고, 네 파일(위 셋 + `repository.js`) 모두 **`document` 가 없는 `vm` 컨텍스트**에서 실행해 시험해요(매칭에는 `localStorage` 만, repository 에는 `window` 객체만 줘요). DOM 에 몰래 기대면 시험이 실패해요.

## 같은 카탈로그 모델을 만드는 두 읽기 경로
```mermaid
flowchart LR
  subgraph 정적["정적 사이트(GitHub Pages)"]
    J["data/characters.json"] --> F["fetch + 에셋 주소 치환<br/>catFromText"]
  end
  subgraph 아티팩트["아티팩트 환경"]
    D["DB 컬렉션 characters<br/>문서 id = 캐릭터 id"] --> S["onSnapshot 문서 묶음<br/>(한 시점)"]
  end
  F --> R{{"repository.js<br/>catRows → catIndex → 리비전"}}
  S --> R
  R --> M["모델: store[] · CAT.byId[id] · state · revision"]
  M --> UI["화면 모듈(목록·상세·필터·갤러리·캘린더)"]
  M --> N["window.NTE_CAT (읽기 전용 조회)"]
```
두 경로는 **읽는 방법만 다르고** 같은 `{docs:[{id,data()}], raw()}` 모양으로 repository 에 넘겨요. 같은 자료를 어느 쪽으로 읽어도 `store`(order → id 정렬)·ID 인덱스·**리비전**이 같다는 것을 `tests/web/repository.test.mjs` 가 확인해요. 정적 모드에서 브라우저가 계산한 리비전(`a1ae756332ac905a`)이 `data/catalog/index.json` 의 `revision` 과 같은 것도 실제 페이지로 확인했어요. 8개 화면의 렌더 결과가 분리 전 빌드와 같다는 것도 브라우저로 대조했어요.

## System Data Flow
```mermaid
flowchart TB
  subgraph 공개["공개 콘텐츠 (Git 이력 · 배포 전 검증 · 읽기 전용)"]
    SRC["characters.json 정본<br/>content/events · content/media"] --> CI["CI 검증<br/>catalog_check · model_check · build --check · build_catalog --check"]
    CI --> CAT["data/catalog/ (목록 + 캐릭터별 상세, 같은 리비전)"]
    CI --> PAGE["index.html (조각 93개 조립)"]
    BOT["영상 자동 반영 · 갤러리 예약 작업"] --> SRC
  end
  subgraph 브라우저["브라우저"]
    REPO["catalog repository<br/>(DOM 없음)"]
    CALC["계산 모듈 (DOM 없음)<br/>파티 매칭 · 스킬 수치 · 육성 합산"]
    VIEW["화면 모듈 (DOM)<br/>목록 · 상세 · 파티 · 댓글 · 캘린더 · 갤러리"]
    REPO --> VIEW
    REPO --> CALC
    CALC --> VIEW
  end
  PAGE --> REPO
  CAT -. "계약만 확정 · 화면은 아직 안 읽음" .-> REPO
  subgraph 사용자["사용자 작성 데이터 (캐릭터 ID 를 참조)"]
    API["Worker HTTP API<br/>/api/v1 (커서·rev·오류 코드) + 구형 /c/…"]
    GH[("GitHub 비공개 저장소<br/>comments/&lt;게시판&gt;.json")]
    D1[("Cloudflare D1 — 검토만<br/>apps/worker/d1/schema.sql")]
    API --> GH
    API -. "이전 시" .-> D1
  end
  VIEW -- "암호화한 본문 + 작성자 키 헤더" --> API
  API -- "본문은 읽지 못함 · 슬롯 정보는 평문 meta" --> VIEW
```
- **공개 콘텐츠**는 사람과 봇이 Git 에 고치고, CI 를 통과한 것만 게시돼요. 읽는 쪽은 쓸 수 없어요.
- **사용자 데이터**는 항상 Worker 를 거쳐요(브라우저가 저장소에 직접 쓰지 않음, 토큰은 Worker 에만). 본문은 브라우저가 암호화해서 보내고 서버는 읽지 못해요.
- **캐릭터 ID** 가 두 영역을 잇는 유일한 열쇠예요: 댓글 게시판 이름과 파티 후보가 같은 ID 를 가리키고, 사라진 ID 는 `contracts/retired-characters.json` 으로 풀어요.

## 의존 방향
`화면 모듈 → 계산 모듈·repository` 방향만 허용하고, 계산 모듈과 repository 는 화면·저장소·네트워크를 부르지 않아요(위 규칙으로 자동 확인). 아직 한 범위를 공유하는 조각 구조라 나머지 기능끼리의 양방향 의존은 `docs/architecture.md` 의 '지금의 의존 방향'에 그대로 남아 있어요.

## 남은 것 (이슈 4번 기준)
1. **DOM 과 얽힌 함수 분리**: 위 표의 '아직'/'부분'. 가장 효과가 큰 순서는 ① `ptSubmit`/`ptList`(양식·암호화·전송 분리, 새 API 전환의 선행) ② `awakenClick`/`awSync` ③ 캘린더의 날짜 판정(`calToday`·서버 시차)을 DOM 없는 파일로 ④ `matches` 의 선택 상태를 인자로.
2. **화면이 카탈로그 파일(목록+상세)을 읽도록 전환**: 목록 단계에서 상세 필드를 쓰는 화면(필터·갤러리·캘린더)을 먼저 손봐야 해요(`contracts/catalog-read.md` '아직 안 한 것').
3. **화면의 댓글·파티 목록을 새 API(커서)로 전환**(`docs/issue-2-status.md`).
4. **D1 이전 여부**: `docs/d1-evaluation.md` 의 시작 신호·확인표.
