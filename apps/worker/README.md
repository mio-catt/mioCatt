# 코멘트 중계 서버 (apps/worker) 배포 — Cloudflare Workers, 무료

구조: `src/worker.js`(서버 코드, 대시보드에 붙여 넣는 파일) · `wrangler.toml`(CLI 배포용, 선택) · API 설명은 `contracts/comments-api.md` · 테스트는 `tests/worker/`.

사이트 코드에는 GitHub 토큰이 들어가지 않습니다. 토큰은 이 서버의 **비밀 변수**에만 둡니다.

1. https://dash.cloudflare.com → Workers & Pages → Create → **Create Worker** (이름 예: `nte-comments`) → Deploy → **Edit code**
2. 편집기의 내용을 모두 지우고 `apps/worker/src/worker.js` 전체를 붙여 넣은 뒤 **Deploy**
3. Settings → **Variables and Secrets** 에서 추가
   - `GITHUB_TOKEN` — 종류 **Secret**, 값은 `nte-comments` 저장소 하나에만 Contents(읽기·쓰기) 권한을 준 토큰
   - `REPO` — 종류 Text, 값 `mio-catt/nte-comments`
   - `ALLOWED_ORIGINS` — 종류 Text, 값 `https://mio-catt.github.io`
   - `BOARD_PATTERN` — (선택) 허용할 게시판 ID 정규식. 예: `^(party|p\d{2,3}|play|pinkpus)$` (캐릭터 `pNN`, 파티, 유틸리티 게시판 연주·핑크퍼스). 비워 두면 형식만 검사해요. **설정한다면 `play`, `pinkpus` 를 꼭 넣으세요**(빠지면 두 게시판이 404 가 돼요. 예전 `guitar` 는 더 쓰지 않아요)
     - 이미 예전 값(`^(party|p\d{2,3})$` 등)을 넣어 두었다면 **대시보드 → Worker → Settings → Variables and Secrets → `BOARD_PATTERN` → Edit** 에서 위 예시처럼 `|play|pinkpus` 를 추가하고 Deploy 하세요(변수만 바꿔도 즉시 적용, 코드 재배포 불필요). `wrangler deploy` 로 배포한다면 `wrangler.toml` 의 값이 대시보드 값을 덮어써요(이미 `play|pinkpus` 포함).
4. 배포된 주소(`https://nte-comments.<계정>.workers.dev`)를 `index.html` 의 `var CM_API = '';` 에 넣으면 코멘트가 켜집니다.

## API
- 구형 `/c/…`(지금 화면이 씀)과 새 `/api/v1/…`(이슈 7번)가 **같은 저장 파일·같은 쓰기 규칙**을 써요. 새 `worker.js` 를 배포해도 구형 화면은 그대로 동작해요. 자세한 내용은 `contracts/api-v1.md`.
- 새 API 용 설정은 따로 없어요(같은 변수). 브라우저가 보내는 `X-Author-Key` 헤더와 `PATCH` 는 CORS 로 허용돼 있어요.

## 게시판 크기 한도
- 글 한 개의 암호화 전 JSON 은 약 2.9KB(한글 약 950자), 요청 본문은 8KB, 게시판 파일 하나는 1000개·900KB 까지예요. 큰 글(기타 악보·핑크퍼스 루트)만 모이면 게시판당 약 230개에서 가득 차고, 그때는 오래된 글을 지우지 않고 507 `full` 로 알려요.
- 요청 한도(1분 단위): 조회는 IP 별 `RATE_READ`, 쓰기는 작성자 별 `RATE_WRITE`(Text 변수, 비우면 기본값). `GET /meta` 로 배포된 버전·기능 목록·한도를 확인할 수 있어요.

## 동작 원칙(저장 안전)
- 저장 파일이 **없으면(404)** 새로 만들고, 있는데 **읽거나 해석할 수 없으면** 쓰지 않고 `503 corrupt` 로 멈춰요(손상된 파일 위에 새 글만 덮어쓰지 않도록). 복구는 비공개 저장소의 해당 파일 커밋 이력에서 하세요.
- 요청 본문은 8KB 까지, 필드 타입을 먼저 검사한 뒤 GitHub 를 호출해요. GitHub 요청은 8초 안에 끝나지 않으면 중단(502).
- 같은 작업 ID(글 `i`)를 같은 내용으로 다시 보내면 중복 저장 없이 성공으로 답해요(응답이 유실돼 재시도해도 글이 두 개가 되지 않음). 내용이 다르면 409.
- 이미 같은 투표 상태이거나 바뀐 내용이 없으면 GitHub 에 쓰지 않아요. 409(충돌)는 다시 시도하고, 그 밖의 422 는 재시도하지 않아요.
- 서버 메모리 캐시는 게시판 100개까지이고, 조회 도중 저장이 끝났다면 그 조회 결과는 캐시하지 않아요.

## 시험
- `node --test tests/worker/*.test.mjs` — (`worker.test.mjs`: 저장 안전·구형 API, `api-v1.test.mjs`: 새 API·호환) GitHub 를 흉내 내는 가짜 fetch 로 위 원칙을 단언하는 자동 테스트(배포하지 않음).
- `node tests/worker/mock_server.mjs` — 사이트를 로컬에서 띄워 볼 때 쓰는 모조 서버(포트 8790, 단언 없음, 배포하지 않음).
- 배포 후 확인: 허용한 사이트에서 읽기·쓰기가 되는지, `ALLOWED_ORIGINS` 가 틀렸을 때 쓰기가 403 으로 거절되는지. 이전 버전으로 되돌리려면 대시보드의 Deployments 에서 이전 배포를 선택하세요.

