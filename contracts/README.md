# 공통 계약

화면(`apps/web`), 서버(`apps/worker`), 도구(`tools/`)가 **같이 지켜야 하는 형식 중, 이미 코드가 쓰고 있어서 확정된 것만** 둡니다.

| 파일 | 내용 | 확인하는 곳 |
|---|---|---|
| `illust.schema.json` | 갤러리 일러스트 항목 | `tests/tools/test_contracts.py` (실제 데이터 200건 전부 검사) |
| `video.schema.json` | 영상 모음 항목 | 같은 테스트 |
| `comments-api.md` | 댓글·파티 게시판 **구형** API(`/c/…`, 지금 화면이 씀) | `tests/worker/worker.test.mjs` |
| `api-v1.md` | 새 API(`/api/v1`, 이슈 7번) — 구형과 같은 저장소·규칙, 오류 형식·커서·리비전 | `tests/worker/api-v1.test.mjs` |
| (카탈로그 최소 형식) | 최상위 객체, `name`, `videos` | `tools/deploy/catalog_check.py` — 영상 동기화·백업·CI 가 같은 함수를 써요 |

새 필드를 쓰기 시작할 때만 여기에 올려요. 아직 쓰지 않는 약속은 적지 않아요.
