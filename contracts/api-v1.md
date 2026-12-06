# 새 API `/api/v1` (apps/worker)

이슈 #2 의 7번 제안을 구현한 것이에요. **구형 `/c/…` 와 같은 저장 파일·같은 쓰기 규칙을 쓰는 한 구현**이라(코드: `applyAdd/applyEdit/applyDelete/applyVote`) 두 방식이 섞여도 결과가 어긋나지 않아요.
자동 검증: `tests/worker/api-v1.test.mjs`(구형과의 중복 방지·호환 포함). 아직 **화면(브라우저 코드)은 구형을 써요** — 아래 '전환' 참고.

## 공통
- **글 ID**: `<게시판>.<작업키>` (예: `p18.k3x9…`, 파티는 `party.<작업키>`). 작업키는 브라우저가 만든 영문·숫자 40자 이하이고 재시도할 때 **그대로 다시 보내요**.
- **작성자**: 요청 헤더 `X-Author-Key`(브라우저의 비밀값, 32자리 16진수). 쓰기에는 필수, 읽기에서는 "내 선택(`myVote`)·내 글(`mine`)" 표시용(선택).
- **본문**: 브라우저가 암호화한 `iv`·`data`. 서버는 읽지 못해요(구형과 같음).
- **응답의 글 모양**: `id, boardId, workKey, parentId, authorId, createdAt, editedAt, rev, deleted, iv, data, counts{up,down}, replyCount` + (키를 보냈을 때) `mine, myVote` + (파티 글) `meta`.
  추천·비추천을 한 사람의 번호는 **싣지 않아요**(개수와 내 선택만). `authorId` 는 닉네임 계산용 작성자 공개 번호로 구형과 같은 수준이에요.
- **목록**: `{ items, nextCursor }`. `limit`(1~100, 기본 20), `cursor`(불투명 문자열, 마지막으로 본 위치 — 번호 위치가 아니라서 글이 새로 올라오거나 지워져도 겹치거나 빠지지 않아요), `sort`.
  정렬은 항상 `정렬 기준 → 작성 시각 → 글 ID` 순으로 총순서를 만들어서 같은 시각의 글도 안정적이에요. 커서는 만든 때의 `sort` 와 같을 때만 쓸 수 있어요.
- **오류**: `{ "error": { "code", "message", "retryable", "field"?, "retryAfterMs"?, "currentRev"? } }`
  | code | HTTP | retryable | 뜻 |
  |---|---|---|---|
  | `invalid_request` | 400 | 아니오 | 입력 오류. `field` 는 `body.iv`, `query.cursor`, `header.X-Author-Key` 처럼 위치 |
  | `invalid_json` / `too_large` | 400 / 413 | 아니오 | |
  | `author_key_required` | 401 | 아니오 | 쓰기에 작성자 키 없음 |
  | `forbidden_origin` / `not_author` / `self_vote` | 403 | 아니오 | 사이트 허용 안 됨 / 작성자 아님 / 내 글에 투표 |
  | `not_found` | 404 | 아니오 | 없거나 지워짐, 또는 댓글 API 로 파티 글을(반대도) 다룸 |
  | `revision_conflict` | 409 | 아니오 | 그 사이 수정됨. `currentRev` 를 주니 다시 불러온 뒤 고치세요(권한 오류 403 과 구분) |
  | `duplicate_key` | 409 | 아니오 | 같은 작업키로 **다른 내용**이 이미 있음(같은 내용 재전송은 성공) |
  | `rate_limited` | 429 | **예** | 같은 작성자의 연속 작성. `retryAfterMs` |
  | `board_full` | 507 | 아니오 | |
  | `upstream` | 502 | **예** | 저장소 연결 실패·시간 초과. 같은 작업키로 다시 보내도 중복되지 않아요 |
  | `corrupt` | 503 | 아니오 | 저장 파일을 읽을 수 없어 멈춤(덮어쓰지 않음) |

## 엔드포인트
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/v1/characters/:id/comments?sort=new\|old\|up` | 캐릭터 댓글(최상위) 목록 + 다음 커서. 각 글의 `replyCount` 포함 |
| POST | `/api/v1/characters/:id/comments` | 작성. 본문 `{ workKey, iv, data }`. 새로 저장 201, **같은 내용 재전송 200 + `replayed:true`** |
| GET | `/api/v1/comments/:id/replies?sort=old\|new\|up` | 답글을 커서 단위로 |
| POST | `/api/v1/comments/:id/replies` | 답글 작성(표에는 없지만 지금 기능에 필요해서 추가). 답글에 단 답글은 맨 위 글 아래로 모여요 |
| PATCH | `/api/v1/comments/:id` | 수정. 본문 `{ rev, iv, data }` — `rev` 는 조회 당시 값(필수) |
| DELETE | `/api/v1/comments/:id` | 삭제. 답글이 달려 있으면 내용을 비운 삭제 표시로 남김(`tombstone:true`) |
| PUT / DELETE | `/api/v1/comments/:id/vote` | 추천·비추천 등록 `{ value: "up" \| "down" }` / 취소. 응답은 갱신된 글 |
| GET | `/api/v1/parties?sort=up\|new\|old\|comments&char=…&maxAwakening=N` | 공개 파티 목록. `char`: 쉼표로 이은 캐릭터 ID, 모두 포함(대체 후보 포함). `maxAwakening`: 각 슬롯에서 요구 돌파가 가장 낮은 후보를 골랐을 때 필요한 가장 높은 돌파가 N 이하. **개인 보유 캐릭터는 받지 않아요** |
| GET | `/api/v1/parties/:id` | 한 파티: 본문(`iv`,`data`), `meta`(슬롯·후보), 집계(`counts`,`replyCount`) |
| POST | `/api/v1/parties` | 본문과 슬롯을 한 번에 저장 `{ workKey, iv, data, meta }`. `meta` 필수 |
| PATCH / DELETE | `/api/v1/parties/:id` | 수정(`{ rev, iv, data, meta }`)·삭제 |
| GET / POST | `/api/v1/parties/:id/comments` | 파티 댓글 조회·작성 |
| PUT / DELETE | `/api/v1/parties/:id/vote` | 파티 투표 등록·취소 |

`meta` 형식(평문, 검색용): `{ "ti": "제목(40자)", "m": [ { "r": "역할(12자)", "o": [["캐릭터ID", 최소돌파0~6], …최대 4] }, …최대 4 ] }` — 현재 화면의 파티 글 JSON 에서 설명(`ds`)만 뺀 것이에요.
파티 목록에서 `char`/`maxAwakening` 조건을 쓰면 `unindexedExcluded`(슬롯 정보가 없어 검색에서 빠진 예전 글 수)를 같이 돌려줘요.

## 구형과의 호환
- 구형 `/c/…` 요청과 응답 모양은 그대로예요. 새 필드(`r`·`pm`)는 저장만 되고 구형 응답에는 나가지 않아요.
- 같은 작업키(구형의 `item.i` = 새 API 의 `workKey`)가 **어느 쪽으로 먼저 오든 한 번만 저장돼요**(같은 내용이면 성공으로 응답, 다르면 409). 시험으로 확인했어요.
- 구형 클라이언트의 수정도 `rev` 를 올려요. 구형이 파티 글 본문만 고치면 낡은 슬롯 정보가 남지 않도록 그 글은 조건 검색에서 빠져요.
- **구형 경로로도 슬롯 정보를 보낼 수 있어요**: 파티 글 작성(`POST /c/party` 의 `item.pm`)·수정(`PUT /c/party/:id` 의 `pm`)에 선택 필드 `pm` = 위 `meta` 형식. 지금 화면이 이렇게 보내요. 예전 Worker 는 모르는 필드를 무시해서 배포 순서와 상관없이 안전해요. 잘못된 `pm` 은 글만 저장하고 검색 정보는 빼요(글쓰기를 막지 않음).
- **예전에 올라온 파티 글은 슬롯 정보가 없어서(암호문뿐)** 조건 검색에는 안 나와요. 정렬·전체 목록에는 나와요(`meta:null`). 서버는 암호를 풀지 않아요(키 유도에 CPU 시간이 많이 들어 무료 플랜 한도가 걱정돼서). 대신 **`tools/migrate/backfill_party_meta.mjs`** 가 내려받은 `comments/party.json` 에서 한 번에 채워 줘요(아래 '전환').

## 전환(아직 안 한 일)
1. 새 `worker.js` 를 Cloudflare 에 배포 — 구형 화면은 그대로 동작해요. (화면은 이미 파티 글을 올리거나 고칠 때 `pm` 을 같이 보내요. 새 Worker 부터 저장돼요.)
2. 예전 파티 글의 슬롯 정보 채우기: 비공개 저장소 `nte-comments` 를 내려받아 `node tools/migrate/backfill_party_meta.mjs comments/party.json`(미리보기) → 결과가 맞으면 `--write` → 커밋·푸시. 여러 번 돌려도 결과가 같고, 해독이 안 되거나 형식이 다른 글은 건드리지 않고 개수만 알려 줘요. 도구는 이 저장소에서 만든 암호문으로만 시험했어요(실제 저장소는 접근할 수 없어서 못 해 봤어요).
3. 화면의 목록 읽기·댓글을 새 API(커서)로 바꾸기: 배포한 Worker 에서 먼저 확인한 뒤에 진행해요. 그 뒤 구형 `/c/…` 경로를 제거해요.
