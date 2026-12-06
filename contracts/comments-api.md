# 댓글·파티 게시판 구형 API (Cloudflare Worker)

> 새 API 는 `api-v1.md`. 이 구형 경로는 지금 화면이 쓰고 있어서 전환이 끝날 때까지 그대로 둡니다.

구현: `apps/worker/src/worker.js` · 자동 검증: `tests/worker/worker.test.mjs` · 호출하는 쪽: 페이지의 `features/comments/relay-backend.js`.
아래는 **지금 코드가 실제로 처리하는 것만** 적었어요(새 기능의 약속이 아니에요).

| 메서드·경로 | 하는 일 | 오류 |
|---|---|---|
| `GET /c/:cid` | 게시판 `cid` 의 글 목록 | 503 `corrupt`(저장 파일을 읽을 수 없음) |
| `POST /c/:cid` | 글·답글 추가 | 409 `dup`, 404 `gone`(부모 없음), 429 `too_fast`, 507 `full` |
| `PUT /c/:cid/:id` | 글 수정(작성자만) | 403 `not_yours`, 404 `gone` |
| `DELETE /c/:cid/:id` | 글 삭제(작성자만, 내용을 비우고 `g:1` 표시) | 403, 404 |
| `POST /c/:cid/:id/vote` | 좋아요·추천(`v` = `up`/`down`/`none`) | 403 `self_vote`, 404 `gone`, 507 `full` |

- `cid`: 영문·숫자·`_`·`-` 40자 이하. `BOARD_PATTERN` 변수가 있으면 그 정규식도 통과해야 해요. 지금 화면이 쓰는 게시판: 캐릭터 `pNN`, `party`, `guitar`, `pinkpus`.
- 본문(`v`, `d`)은 브라우저에서 AES-GCM 으로 암호화돼 오고, 서버는 평문을 보지 못해요. 본문 상한 8KB.
- 같은 작업 ID(`i`)를 같은 내용으로 다시 보내면 중복 없이 성공으로 답해요.
- 허용 출처는 `ALLOWED_ORIGINS` 변수의 사이트만(그 밖은 CORS 헤더 없음, 쓰기 403).

## 추가: 수정 번호(`r`)와 수정 충돌 검사
- 목록 응답의 각 글에 `r`(수정 번호, 처음 1, 수정할 때마다 +1)이 더해졌어요. 예전 화면은 모르는 필드라 무시해요.
- `PUT /c/:cid/:id` 는 선택 필드 `rev`(보던 시점의 `r`, 1 이상의 정수)를 받아요. 현재 번호와 다르면 **409 `{ "error": "rev", "currentRev": N }`** 이고 저장 내용은 바뀌지 않아요. 정수가 아니면 400 `bad_item`. `rev` 를 안 보내면(예전 화면) 검사 없이 지금처럼 동작해요.
