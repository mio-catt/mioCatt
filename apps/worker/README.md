# 코멘트 중계 서버 (apps/worker) 배포 — Cloudflare Workers, 무료

구조: `src/worker.js`(서버 코드, 대시보드에 붙여 넣는 파일) · `wrangler.toml`(CLI 배포용, 선택) · API 설명은 `contracts/comments-api.md` · 테스트는 `tests/worker/`.

사이트 코드에는 GitHub 토큰이 들어가지 않습니다. 토큰은 이 서버의 **비밀 변수**에만 둡니다.

1. https://dash.cloudflare.com → Workers & Pages → Create → **Create Worker** (이름 예: `nte-comments`) → Deploy → **Edit code**
2. 편집기의 내용을 모두 지우고 `apps/worker/src/worker.js` 전체를 붙여 넣은 뒤 **Deploy**
3. Settings → **Variables and Secrets** 에서 추가
   - `GITHUB_TOKEN` — 종류 **Secret**, 값은 `nte-comments` 저장소 하나에만 Contents(읽기·쓰기) 권한을 준 토큰
   - `REPO` — 종류 Text, 값 `mio-catt/nte-comments`
   - `ALLOWED_ORIGINS` — 종류 Text, 값 `https://nteworld.cloud` (끝에 `/` 를 붙이지 마세요. 주소 끝의 `/` 는 브라우저 출처와 일치하지 않아요)
   - `BOARD_PATTERN` — (선택) 허용할 게시판 ID 정규식. 예: `^(party|p\d{2,3}|play|pinkpus|karma|illusion|customParty)$` (캐릭터 `pNN`, 파티 구성, 유틸리티 게시판 연주·핑크퍼스, 파티 편성 게시판 궤도 너머-침묵의 고리·과거의 잔상, 대회 들머리 아래 나만의 조합). 비워 두면 형식만 검사해요. **설정한다면 `play`, `pinkpus`, `karma`, `illusion`, `customParty` 를 꼭 넣으세요**(빠지면 그 게시판이 404 가 돼요. 예전 `guitar` 는 더 쓰지 않아요. `pcontest` 는 들머리 화면일 뿐 글이 없는 게시판이라 넣지 않아도 돼요)
     - 이미 예전 값(`^(party|p\d{2,3})$` 등)을 넣어 두었다면 **대시보드 → Worker → Settings → Variables and Secrets → `BOARD_PATTERN` → Edit** 에서 위 예시처럼 `|play|pinkpus|karma|illusion|customParty` 를 추가하고 Deploy 하세요(변수만 바꿔도 즉시 적용, 코드 재배포 불필요). `wrangler deploy` 로 배포한다면 `wrangler.toml` 의 값이 대시보드 값을 덮어써요(이미 `play|pinkpus|karma|illusion|customParty` 포함).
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

## 운영 정책: 신고 기능은 두지 않아요 (이슈 #2 COM-05 결정)
- 화면에 **신고·중재 버튼과 투표 숨김 기준은 만들지 않기로** 했어요. 글은 **작성자 본인만** 고치고 지울 수 있고(브라우저 비밀값 기준), 추천·비추천 숫자는 그대로 보여요. 서버는 요청 한도(`RATE_READ`/`RATE_WRITE`)로만 막아요.
- 문제가 되는 글(광고·욕설·개인 정보 등)은 **운영자가 비공개 저장소에서 직접 지워요.** 순서:
  1. 비공개 저장소 `mio-catt/nte-comments` 의 `comments/<게시판 id>.json`(예: `comments/play.json`, 캐릭터 글은 `comments/p01.json`)을 열어요.
  2. 글 내용(`d`)은 암호문이라 GitHub 에서는 읽을 수 없어요. 글 번호(`i`)와 작성 시각(`t`, 밀리초 시각)·작성자 해시(`u`)로 찾고, 사이트에서 글 내용을 확인해 같은 시각대의 항목을 고르세요.
  3. **답글이 없는 글**은 그 항목(`{…}` 한 덩어리)을 통째로 지워요.
  4. **답글이 달린 글**은 지우지 말고 `v` 와 `d` 를 빈 문자열(`""`)로, `g` 를 `1` 로 바꾸세요(작성자가 직접 지웠을 때 Worker 가 남기는 모양과 같아요). 항목을 통째로 지우면 부모를 잃은 답글이 화면에서 사라져요. 이렇게 하면 화면에는 "삭제된 코멘트입니다." 와 답글이 그대로 남아요.
  5. 커밋하면 Worker 가 15초 안팎에 새 내용을 읽어요(Worker 재배포 불필요). 잘못 지웠으면 그 파일의 커밋 이력에서 되돌릴 수 있어요.
- 이 정책은 글이 늘어 감당하기 어려워지면 바꿀 수 있어요(신고 접수·숨김 상태·운영자 화면). 그때는 `docs/data-model.md` 의 '삭제·보관' 항목부터 다시 정해요.
- 신고·숨김 상태는 여전히 없지만, **관리자가 직접 지우는 기능**이 더해졌어요(아래 '관리자 삭제'). 저장소를 직접 고치는 위 순서는 그대로 쓸 수 있어요.

## 관리자 삭제: "수감된 댓글입니다." (2026-12-13.1~)
- 관리자가 **남이 쓴 댓글·답글**을 사이트에서 바로 지울 수 있어요. 지우면 목록에서 빠지는 게 아니라 **내용(`v`·`d`)과 추천 기록을 비우고 `g: 2`** 로 바꿔 두며, 화면에는 **"수감된 댓글입니다."** 가 보여요. 작성자가 직접 지운 `g: 1`("삭제된 코멘트입니다.")과 구분돼요. 답글이 달린 글이면 답글은 그대로 붙어 있고(`p` 유지), 작성자 해시(`u`)·시각(`t`)은 남아 있어요.
- `g: 2` 인 항목은 수정·추천·답글·다시 삭제가 모두 막혀요. 마지막 답글이 지워져도 `g: 2` 자리는 자동으로 정리되지 않아요(`g: 1` 부모만 정리돼요).
- 범위: 캐릭터 페이지 코멘트(글·답글)와 파티·연주·핑크퍼스 게시판의 **글과 댓글** 모두예요. 게시판 **글**을 지우면 그 자리에 "수감된 글입니다." 카드만 남고(글 개수·검색 집계에서는 빠져요), 달려 있던 댓글은 저장소에는 남지만 화면에는 글과 함께 보이지 않아요. 분류·필터를 거는 동안에는 수감된 글 카드를 숨겨요.
- 누가 관리자인가: **사이트의 `https://nteworld.cloud/?admin` 에서 점검 관리와 같은 관리자 열쇠를 넣어 연 브라우저만**이에요. 아티팩트(DB 연결)에서는 소유자여도 관리자 삭제가 없어요(버튼이 안 보여요). 브라우저가 열쇠에서 만든 표식(`adm`)을 `DELETE` 본문에 실어 보내고, Worker 가 `sha256('nte-adm-srv:' + 표식)` 을 Secret `ADMIN_HASH` 와 같은지 확인해요. **표식·열쇠는 저장소에 없고**, `ADMIN_HASH` 는 Cloudflare 설정에만 둬요.
- **켜는 법(한 번만)**
  1. 이 폴더에서 `node tools/deploy/maint_key.mjs --worker` 를 실행하고 열쇠를 입력해요 → 64자리 값이 한 줄 나와요.
  2. Cloudflare → Worker → Settings → Variables and Secrets → **Add** → 종류 **Secret**, 이름 `ADMIN_HASH`, 값은 위 64자리 → Deploy
  3. 새 `src/worker.js` 를 붙여 넣어 **다시 배포**해요(`GET /meta` 의 `features` 에 `admin-delete` 가 보이면 적용된 거예요).
  - `ADMIN_HASH` 가 없거나 형식이 틀리면 관리자 삭제는 `403 admin_off` 로 거절돼요(작성자 삭제로 대신 처리하지 않아요). 열쇠를 바꾸면 `ADMIN_HASH` 도 새로 만들어 바꿔요.
- 오류 코드: `403 admin_off`(서버에 `ADMIN_HASH` 없음) · `403 not_admin`(표식이 안 맞음) · `404 gone`(없거나 이미 수감) · `400 bad_item`(`adm` 를 `DELETE /c/:cid/:id` 말고 다른 요청에 실음).
- 시험: `tests/worker/worker.test.mjs`(서버), `tests/web/comments-client.test.mjs`(화면 쪽 요청·표시), `tests/web/maintenance.test.mjs`(표식).

## 부모 글이 지워진 뒤 남는 답글 (이슈 #2 COM-04)
- 새로 정할 것은 없고 **지금 동작이 정책이에요.** 답글이 달린 글을 작성자가 지우면 내용은 비우고 자리만 남겨 화면에 "삭제된 코멘트입니다." 로 보이며 **답글은 그대로 보여요.** 그 뒤 마지막 답글까지 지워지면 남아 있던 삭제 자리도 자동으로 사라져요(관리자가 지운 `g: 2` 자리는 예외로 남아요). 답글이 없는 글은 바로 없어져요.
- 시험: `tests/worker/api-v1.test.mjs` 의 "부모를 지우면 삭제 표시로 남고 답글 수가 맞는다".

## 시험
- `node --test tests/worker/*.test.mjs` — (`worker.test.mjs`: 저장 안전·구형 API, `api-v1.test.mjs`: 새 API·호환) GitHub 를 흉내 내는 가짜 fetch 로 위 원칙을 단언하는 자동 테스트(배포하지 않음).
- `node tests/worker/mock_server.mjs` — 사이트를 로컬에서 띄워 볼 때 쓰는 모조 서버(포트 8790, 단언 없음, 배포하지 않음).
- 배포 후 확인: 허용한 사이트에서 읽기·쓰기가 되는지, `ALLOWED_ORIGINS` 가 틀렸을 때 쓰기가 403 으로 거절되는지. 이전 버전으로 되돌리려면 대시보드의 Deployments 에서 이전 배포를 선택하세요.

