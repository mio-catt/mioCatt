# 현재 구조(AS-IS) 확인 (이슈 #2 의 3번)

이슈 3번은 현재 구조를 서술하고 **"공개 진입점을 어디로 설정했는지는 배포 설정을 확인해 달라"** 고 해요. 서술을 지금 코드·데이터·배포 설정과 하나씩 대조해서, 맞는 것·보완할 것·**새로 알게 된 것**으로 정리했어요. (이슈의 줄 번호 링크는 커밋 `4ea54ec` 기준이에요. 그 뒤 페이지가 조각(`apps/web`)으로 나뉘고 Worker 가 `apps/worker` 로 옮겨져서 줄 번호가 맞지 않아요 — 아래 '코드 위치'에서 현재 위치로 이어 놨어요.)

## 1. 공개 진입점 (배포 설정 확인)
GitHub 저장소 설정(Settings → Pages)을 읽기만 해서 확인했어요(바꾸지 않았어요).
- **Source: Deploy from a branch · 브랜치 `main` · 폴더 `/ (root)`**, 배포는 기본 `pages build and deployment` 워크플로.
- 그래서 **저장소 루트가 그대로 게시돼요**:
  | 주소 | 무엇이 열리나 |
  |---|---|
  | `https://mio-catt.github.io/mioCatt/` | **자동 이동 안내** — 저장소 루트의 `index.html` 이 `/character-site/` 로 보내요(주소 조각·쿼리 유지, JS 없으면 meta refresh). 예전 레거시 화면(`data.js`·`style.css`·`icons.js`)은 정리했어요(OPS-03) |
  | **`https://mio-catt.github.io/mioCatt/character-site/`** | **최신 페이지**(생성된 `character-site/index.html`, 정적 JSON 모드, 카탈로그 리비전 `a1ae756332ac905a` 확인) |
  | `https://claude.ai/artifact/LCtCi8mwA9Ka76pnnjN8nb` | 같은 최신 페이지의 아티팩트판(아티팩트 DB 모드) |
- 저장소 이름이 `mioCatt` 로 바뀌었어요. 게시 주소는 **대소문자를 구분**해서 예전 `/miocatt/` 는 "Site not found" 가 나와요(GitHub 가 저장소 주소는 이어 주지만 Pages 주소는 이어 주지 않아요).
- 결정이 필요한 것(바꾸지 않았어요 — 공유된 링크가 깨질 수 있어서): ① 지금처럼 두 주소를 두기 ② 루트 `index.html` 을 `character-site/` 로 넘기는 안내(리다이렉트) 페이지로 바꾸기 ③ Pages 를 Actions 배포로 바꿔 `character-site/` 를 루트로 게시하기(`docs/architecture.md` '다음 순서' 4번). Worker 의 `ALLOWED_ORIGINS` 는 주소의 **경로가 아니라 호스트**(`https://mio-catt.github.io`)만 보므로 어느 쪽이든 영향이 없어요.

## 2. 이슈 서술 대조
| 이슈의 서술 | 판정 | 현재 코드에서 확인한 것 |
|---|---|---|
| 일반 웹: 브라우저가 공개 카탈로그를 내려받는다 | 맞음 | `data/characters.json` 한 파일을 `fetch`(`loadStatic`). 404·500·형식 오류는 빈 카탈로그와 구분하고 일시 오류는 자동 재시도. 목록·상세로 나눈 `data/catalog/` 는 **계약만 있고 화면은 아직 안 읽어요** |
| 사용자 작성 데이터는 Worker 를 거쳐 별도 GitHub 저장소에 기록 | 맞음 | `CM_API`(Worker) → GitHub 비공개 저장소의 `comments/<게시판>.json`. 토큰은 Worker 비밀 변수에만 있음 |
| 아티팩트: 캐릭터·작성 데이터 조회가 아티팩트 DB 로 연결 | 맞음, **보완** | 분기는 `window.claude.use('db')` 가 있을 때만. **없으면 정적 JSON 으로 대신 읽고(`loadStatic`), 그 경우 댓글도 Worker 경로로 가요**(`isStaticMode`) |
| 정적 JSON·아티팩트 `characters` 문서는 캐릭터 안에 미디어·스킬 등을 넣는다 | 맞음 | 캐릭터 문서 하나에 `videos`·`illusts`·`skills`·`skins`·`passives`·`awakenEffects`·`themes`·`synergy`·`voiceLines`·`profileInfo`·`consoleInfo`·`arkInfo`·`growth`(선택) 등이 **내장**. 미디어는 별도 행이 없어서 같은 일러스트 4건이 캐릭터마다 복사돼 있어요(`docs/data-model.md`) |
| HTML 에 선언된 일정은 캐릭터의 표시 이름으로 연결 | 맞음, **좁힘** | 연결되는 건 **픽업(`c`) 일정뿐**: 제목 끝 `(표시 이름)` 을 `name` 과 비교(`bnFind`). 지금 **17건 모두 연결, 이름 중복 없음**. 다른 일정(`e` 버전·`m` 커뮤니티·`p` 상시)은 캐릭터와 무관 |
| Worker 는 게시판 키별 파일에 게시물을 저장 | 맞음 | 파일 하나 = 게시판 하나(캐릭터 ID 또는 `party`), `{ items: [...] }`. 게시판당 1,000건·900KB 상한 |
| 아티팩트 백엔드는 한 작성자 문서에 여러 게시판의 게시물을 저장 | 맞음 | `comments/<계정 번호>` 문서 하나에 `items` 배열, 글마다 `k` 가 게시판. **작성자당 200건 상한**(`CM_CAP`) — 넘으면 가장 오래된 글이 **조용히 잘려 나가요** |
| 파티 슬롯은 게시물 본문을 브라우저에서 읽을 때 확인 | 맞음, **변경됨** | 본문(암호문)을 풀어 `ptParse` 로 슬롯을 읽는 건 그대로예요. **그 뒤로 슬롯 정보의 평문 사본 `pm`(설명 제외)이 서버에도 저장돼요**(새 API 의 조건 검색용 — 지금 화면은 `pm` 을 읽지 않고 본문에서 읽어요). 아래 '새로 알게 된 것' 참고 |

## 3. 현재 논리 ERD
키는 데이터베이스 제약이 아니라 **코드가 관계를 찾는 논리 키**예요(이슈와 같은 전제).
```mermaid
erDiagram
  CHARACTER {
    string id PK "예: p11 (카탈로그 키)"
    string name "표시 이름(일정이 이걸로 찾음)"
    int order
    string version
  }
  CHARACTER_EMBEDDED {
    array videos "영상 URL 등, 행 아님"
    array illusts "일러스트, 캐릭터마다 복사"
    array skills_skins_passives "스킬·스킨·패시브·보이스…"
    object growth "육성 비용(선택, 지금 0건)"
  }
  GLOBAL_ILLUST {
    string url "캐릭터 없는 공용 일러스트(content/media)"
  }
  EVENT {
    string version "1.0 ~ 1.5"
    string kind "c 픽업 · e 버전 · m 커뮤니티 · p 상시"
    string title "c 는 끝에 (표시 이름)"
    string start_end "연도 없는 M/D"
  }
  VERSION_SERVER {
    string name "중국 · 그 외 서버"
    string tz "GMT+8 · GMT+9"
  }
  COMMENT_ITEM {
    string k "게시판 = 캐릭터 ID 또는 party"
    string i "작업키(게시판 안에서 유일)"
    string p "부모 글 i(답글)"
    string u "작성자 번호"
    int t "작성 시각 ms"
    string v_d "iv + 암호문 본문"
    array up_dn "추천·비추천 투표자 앞 12자리"
    int r "수정 번호(rev)"
    object pm "파티 글만: 평문 슬롯 정보"
  }
  PARTY_SLOT {
    int slot "1~4"
    string role "역할(12자)"
  }
  SLOT_CANDIDATE {
    string characterId FK
    int minAwakening "0~6"
  }
  WORKER_FILE {
    string path "comments/게시판.json (GitHub 비공개 저장소)"
  }
  ARTIFACT_AUTHOR_DOC {
    string path "comments/계정번호 (아티팩트 DB)"
  }
  OWNED_LOCAL {
    string key "localStorage nte-owned"
    map charId_awakening "내가 가진 캐릭터와 돌파"
  }
  CHARACTER ||--|| CHARACTER_EMBEDDED : "내장(별도 행 없음)"
  CHARACTER ||..o{ EVENT : "픽업만: 제목 끝 표시 이름 문자열"
  EVENT }o--|| VERSION_SERVER : "서버별 기간(1.5 부터)"
  COMMENT_ITEM }o--o| CHARACTER : "k 가 캐릭터 ID 인 게시판"
  COMMENT_ITEM ||--o{ COMMENT_ITEM : "p 답글(한 단계)"
  COMMENT_ITEM ||--o{ PARTY_SLOT : "party 게시판 글: 암호화 본문 안 + 평문 pm"
  PARTY_SLOT ||--|{ SLOT_CANDIDATE : "슬롯당 1~4"
  SLOT_CANDIDATE }o--|| CHARACTER : "characterId"
  WORKER_FILE ||--o{ COMMENT_ITEM : "웹: 게시판 하나 = 파일 하나"
  ARTIFACT_AUTHOR_DOC ||--o{ COMMENT_ITEM : "아티팩트: 작성자 하나 = 문서 하나(여러 게시판)"
  OWNED_LOCAL }o--o{ CHARACTER : "파티 매칭에만 쓰임(서버로 안 감)"
```
브라우저 로컬 저장은 `nte-owned`(보유 캐릭터), `nte-cm-key`(작성자 비밀값), `theme`, `nte_xi`(갤러리 캐시) 네 가지예요. 보유 캐릭터는 서버로 보내지 않아요.

## 4. 두 저장소의 차이 (실제 코드 기준)
| | 웹(Worker + GitHub) | 아티팩트(DB) |
|---|---|---|
| 저장 단위 | 게시판 하나 = 파일 하나 | 작성자 하나 = 문서 하나(여러 게시판 글) |
| 작성자 식별 | 브라우저 비밀값의 해시 24자리 | 아티팩트 계정 번호 |
| 한도 | 게시판당 1,000건·900KB, 요청 본문 8,192자 | 작성자당 **200건**(넘으면 오래된 글 삭제), 글 본문 암호문 4,000자 |
| 추천·비추천 | **있음**(`/c/…/vote`, 수정 `rev` 검사) | **없음**(`cmVote` 가 `novote` 로 거절) |
| 수정 충돌 검사 | `rev` 불일치 409 | 없음(문서 통째 덮어쓰기, 한 사람의 문서라 동시 수정이 드묾) |
| 서버 쪽 파티 검색 | Worker 에 `/api/v1/parties`(평문 `pm` 사용)가 **있지만 화면은 아직 안 써요** | 없음 |
| 파티 목록 거르기·정렬 | 화면이 전체 목록을 받아 본문(암호문을 푼 슬롯)으로 직접 거름 | 같음 |
| 서로 보이나 | **아니요 — 두 저장소는 동기화되지 않아요.** 아티팩트에서 쓴 글은 Pages 에서 안 보이고 그 반대도 같아요 |

## 5. 새로 알게 된 것 · 조치
1. **공개 진입점이 두 개**(위 1번). 루트는 예전 버전이라 새 기능이 없는데, 같은 사이트의 첫 주소예요. → 결정 필요(리다이렉트 등). README 에 최신 주소를 적었어요.
2. **픽업 일정↔캐릭터 연결은 이름 문자열**이라 표시 이름을 고치면 **조용히 끊겨요**(배너에서 캐릭터가 빠짐). → **`model_check.py` 에 검사를 추가**했어요: 이름이 없거나 모호하면 경고(신규 캐릭터를 먼저 적는 경우가 있어서 오류가 아니라 경고). 지금은 17/17 연결. 시험 4개 추가.
3. **파티 슬롯 정보가 두 군데**(암호화 본문 + 평문 `pm`)에 있고 서버는 본문을 풀 수 없어 **서로 같은지 검증하지 못해요.** 지금 화면은 `pm` 을 쓰지 않고 본문에서 슬롯을 읽어서 영향이 없지만, **새 API(`/api/v1/parties` 조건 검색)로 화면을 옮기면** 수정된 브라우저가 본문과 다른 `pm` 을 보냈을 때 검색 결과와 본문이 어긋날 수 있어요. 화면이 검색 결과를 본문(`ptParse`)으로 다시 확인하는 구조로 옮기면 안전해요. 이전(D1) 설계도 같은 한계예요(`docs/d1-evaluation.md`).
4. **아티팩트 모드의 200건 상한은 조용한 삭제**예요(글을 추가할 때 가장 오래된 것을 잘라 냄). 공개 규모에서는 드물지만 알림이 없어요. → 지금은 기록만 했어요.
5. **파티 글 크기 안전선**: 화면이 본문 2,900바이트(`PT_BYTES`)로 제한해서 암호문이 최대 약 3,890자예요. 아티팩트의 글 검증 상한 4,000자 아래이고(여유 약 3%), 후보 캐릭터 ID 가 길어지면 여유가 줄어요. 상한을 넘는 글은 아티팩트에서 읽을 때 **걸러져서 사라진 것처럼 보여요**(`cmValid`).
6. 이슈가 가리킨 옛 Worker 경로(`character-site/tools/comments-worker/worker.js`)의 사본은 저장소에 **없어요**(`apps/worker/src/worker.js` 하나뿐).

## 코드 위치 (이슈 링크 → 현재)
| 이슈의 링크 | 현재 위치 |
|---|---|
| 데이터 공급원 분기 L4079-4095 / 캐릭터 데이터 로딩 L4060-4095 | `apps/web/src/app/router-data.js`(`window.claude.use('db')` → `characters` 구독 / `loadStatic`), 모델 정규화는 `apps/web/src/features/characters/repository.js` |
| 게시판 백엔드 분기 L2598-2621 / 아티팩트 댓글 L2598-2616 | `apps/web/src/features/comments/core.js` `cmStart`(분기), `relay-backend.js`(Worker 경로 `ghStart`·`cmAdd`·`cmReplace`·`cmRemove`), `ui.js` `cmSave`(아티팩트 문서 쓰기) |
| Worker 저장소 접근 L27-56 / Worker 파일 형식 L27-49 | `apps/worker/src/worker.js`(`gh`·`load`·`save`·`parseStored`), 형식은 `contracts/comments-api.md` |
| 파티 본문 파싱 L2888-2913 | `apps/web/src/features/parties/board.js` `ptParse`, 매칭은 `parties/matcher.js` |
